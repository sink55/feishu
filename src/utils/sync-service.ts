/**
 * 同步服务模块
 */

import type { 
  BookmarkItem, 
  SyncConfig, 
  SyncResult, 
  SyncOperation, 
  SyncStatus,
  BookmarkConflict,
  SyncBatch
} from '@/types';
import { StorageManager } from './storage';
import { FeishuClient } from './feishu-client';
import { UUIDUtils } from './uuid';
import { chunk, retry } from './index';

export class SyncService {
  private feishuClient: FeishuClient | null = null;
  private isInitialized = false;
  private currentSyncId: string | null = null;
  private syncQueue: SyncOperation[] = [];
  private batchQueue: SyncBatch[] = [];

  /**
   * 初始化同步服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // 加载飞书配置
      const feishuConfig = await StorageManager.getConfig('feishu_config');
      
      if (feishuConfig && feishuConfig.app_id && feishuConfig.app_secret) {
        this.feishuClient = new FeishuClient(feishuConfig);
      }

      // 恢复同步队列
      await this.loadSyncQueue();
      
      // 恢复批处理队列
      await this.loadBatchQueue();

      this.isInitialized = true;
      console.log('Sync service initialized');

    } catch (error) {
      console.error('Failed to initialize sync service:', error);
      throw error;
    }
  }

  /**
   * 启动同步
   */
  async startSync(options: {
    force?: boolean;
    incremental?: boolean;
    batchSize?: number;
  } = {}): Promise<SyncResult> {
    if (!this.feishuClient) {
      throw new Error('Feishu client not configured');
    }

    // 检查是否已在同步中
    const currentStatus = await this.getSyncStatus();
    if (currentStatus.is_syncing && !options.force) {
      throw new Error('Sync already in progress');
    }

    const syncId = UUIDUtils.generate();
    this.currentSyncId = syncId;

    try {
      // 更新同步状态
      await this.updateSyncStatus({
        is_syncing: true,
        sync_progress: {
          total: 0,
          completed: 0,
          current_operation: '准备同步...'
        }
      });

      const syncConfig = await this.getSyncConfig();
      let result: SyncResult;

      if (options.incremental) {
        result = await this.performIncrementalSync(syncConfig, syncId);
      } else {
        result = await this.performFullSync(syncConfig, syncId);
      }

      // 更新同步状态
      await this.updateSyncStatus({
        is_syncing: false,
        last_sync_time: new Date().toISOString(),
        sync_progress: undefined
      });

      return result;

    } catch (error) {
      console.error('Sync failed:', error);
      
      // 更新同步状态
      await this.updateSyncStatus({
        is_syncing: false,
        sync_progress: undefined
      });

      throw error;
    } finally {
      this.currentSyncId = null;
    }
  }

  /**
   * 执行增量同步
   */
  private async performIncrementalSync(
    config: SyncConfig, 
    syncId: string
  ): Promise<SyncResult> {
    const startTime = Date.now();
    let syncedCount = 0;
    let failedCount = 0;
    const errors: any[] = [];
    const conflicts: BookmarkConflict[] = [];

    try {
      // 获取待同步的本地数据
      const pendingBookmarks = await this.getPendingBookmarks();
      const totalOperations = pendingBookmarks.length + this.syncQueue.length;

      await this.updateSyncProgress({
        total: totalOperations,
        completed: 0,
        current_operation: '获取本地变更...'
      });

      // 处理待同步的书签
      for (let i = 0; i < pendingBookmarks.length; i++) {
        if (this.currentSyncId !== syncId) {
          throw new Error('Sync cancelled');
        }

        const bookmark = pendingBookmarks[i];
        
        await this.updateSyncProgress({
          total: totalOperations,
          completed: i,
          current_operation: `同步: ${bookmark.title}`
        });

        try {
          await this.syncBookmarkToRemote(bookmark);
          syncedCount++;
        } catch (error) {
          console.error(`Failed to sync bookmark ${bookmark.id}:`, error);
          failedCount++;
          errors.push({
            operation_id: UUIDUtils.generate(),
            bookmark_id: bookmark.id,
            error_code: 'SYNC_FAILED',
            error_message: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString(),
            retry_count: 0
          });
        }
      }

      // 处理同步队列中的操作
      const queueOperations = [...this.syncQueue];
      this.syncQueue = [];

      for (let i = 0; i < queueOperations.length; i++) {
        if (this.currentSyncId !== syncId) {
          throw new Error('Sync cancelled');
        }

        const operation = queueOperations[i];
        
        await this.updateSyncProgress({
          total: totalOperations,
          completed: pendingBookmarks.length + i,
          current_operation: `执行操作: ${operation.type}`
        });

        try {
          await this.executeOperation(operation);
          syncedCount++;
        } catch (error) {
          console.error(`Failed to execute operation ${operation.id}:`, error);
          failedCount++;
          
          // 重新加入队列进行重试
          operation.retry_count = (operation.retry_count || 0) + 1;
          if (operation.retry_count < config.max_retries) {
            this.syncQueue.push(operation);
          }
        }
      }

      // 保存同步队列
      await this.saveSyncQueue();

      return {
        success: errors.length === 0,
        synced_count: syncedCount,
        failed_count: failedCount,
        conflict_count: conflicts.length,
        errors,
        conflicts,
        duration: Date.now() - startTime
      };

    } catch (error) {
      throw error;
    }
  }

  /**
   * 执行全量同步
   */
  private async performFullSync(
    config: SyncConfig, 
    syncId: string
  ): Promise<SyncResult> {
    const startTime = Date.now();
    let syncedCount = 0;
    let failedCount = 0;
    const errors: any[] = [];
    const conflicts: BookmarkConflict[] = [];

    try {
      // 获取本地所有书签
      const localBookmarks = await StorageManager.getAllBookmarks();
      
      // 获取远程所有书签
      await this.updateSyncProgress({
        total: localBookmarks.length,
        completed: 0,
        current_operation: '获取远程数据...'
      });

      const remoteBookmarks = await this.getAllRemoteBookmarks();

      // 比较和合并
      const syncPlan = await this.createSyncPlan(localBookmarks, remoteBookmarks);
      
      await this.updateSyncProgress({
        total: syncPlan.operations.length,
        completed: 0,
        current_operation: '执行同步计划...'
      });

      // 执行同步计划
      for (let i = 0; i < syncPlan.operations.length; i++) {
        if (this.currentSyncId !== syncId) {
          throw new Error('Sync cancelled');
        }

        const operation = syncPlan.operations[i];
        
        await this.updateSyncProgress({
          total: syncPlan.operations.length,
          completed: i,
          current_operation: `${operation.type}: ${operation.bookmark_id}`
        });

        try {
          await this.executeOperation(operation);
          syncedCount++;
        } catch (error) {
          console.error(`Failed to execute operation ${operation.id}:`, error);
          failedCount++;
          errors.push({
            operation_id: operation.id,
            bookmark_id: operation.bookmark_id,
            error_code: 'OPERATION_FAILED',
            error_message: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString(),
            retry_count: 0
          });
        }
      }

      return {
        success: errors.length === 0,
        synced_count: syncedCount,
        failed_count: failedCount,
        conflict_count: conflicts.length,
        errors,
        conflicts,
        duration: Date.now() - startTime
      };

    } catch (error) {
      throw error;
    }
  }

  /**
   * 将书签同步到远程
   */
  private async syncBookmarkToRemote(bookmark: BookmarkItem): Promise<void> {
    if (!this.feishuClient) {
      throw new Error('Feishu client not available');
    }

    try {
      // 检查是否已存在
      const existingRecord = await this.findRemoteRecord(bookmark);

      if (existingRecord) {
        // 更新现有记录
        await this.feishuClient.updateRecord(existingRecord.record_id!, bookmark);
      } else {
        // 创建新记录
        await this.feishuClient.createRecord(bookmark);
      }

      // 更新本地状态
      bookmark.sync_status = 'synced';
      bookmark.updated_at = new Date().toISOString();
      await StorageManager.setBookmark(bookmark);

    } catch (error) {
      // 更新失败状态
      bookmark.sync_status = 'failed';
      await StorageManager.setBookmark(bookmark);
      throw error;
    }
  }

  /**
   * 获取所有远程书签
   */
  private async getAllRemoteBookmarks(): Promise<any[]> {
    if (!this.feishuClient) {
      throw new Error('Feishu client not available');
    }

    const allRecords: any[] = [];
    let pageToken: string | undefined;
    let hasMore = true;

    while (hasMore) {
      const result = await this.feishuClient.getRecords({
        pageToken,
        pageSize: 100
      });

      allRecords.push(...result.records);
      hasMore = result.hasMore;
      pageToken = result.pageToken;
    }

    return allRecords;
  }

  /**
   * 创建同步计划
   */
  private async createSyncPlan(
    localBookmarks: BookmarkItem[], 
    remoteRecords: any[]
  ): Promise<{ operations: SyncOperation[] }> {
    const operations: SyncOperation[] = [];

    // 将远程记录转换为书签格式
    const remoteBookmarks = remoteRecords.map(record => ({
      ...this.feishuClient!.transformRecordToBookmark(record),
      record_id: record.record_id
    }));

    // 创建映射以便快速查找
    const localMap = new Map(localBookmarks.map(b => [b.url, b]));
    const remoteMap = new Map(remoteBookmarks.map(b => [b.url, b]));

    // 处理本地书签
    for (const localBookmark of localBookmarks) {
      const remoteBookmark = remoteMap.get(localBookmark.url);

      if (!remoteBookmark) {
        // 本地新增，需要创建到远程
        operations.push({
          id: UUIDUtils.generate(),
          type: 'create',
          bookmark_id: localBookmark.id,
          data: localBookmark,
          timestamp: new Date().toISOString()
        });
      } else {
        // 检查是否需要更新
        const localTime = new Date(localBookmark.updated_at).getTime();
        const remoteTime = new Date(remoteBookmark.updated_at || 0).getTime();

        if (localTime > remoteTime) {
          // 本地更新，需要更新到远程
          operations.push({
            id: UUIDUtils.generate(),
            type: 'update',
            bookmark_id: localBookmark.id,
            data: { ...localBookmark, record_id: remoteBookmark.record_id },
            timestamp: new Date().toISOString()
          });
        } else if (remoteTime > localTime) {
          // 远程更新，需要更新到本地
          operations.push({
            id: UUIDUtils.generate(),
            type: 'update',
            bookmark_id: localBookmark.id,
            data: remoteBookmark,
            timestamp: new Date().toISOString()
          });
        }
      }
    }

    // 处理远程独有的书签
    for (const remoteBookmark of remoteBookmarks) {
      if (!localMap.has(remoteBookmark.url)) {
        // 远程新增，需要创建到本地
        operations.push({
          id: UUIDUtils.generate(),
          type: 'create',
          bookmark_id: UUIDUtils.generate(),
          data: remoteBookmark,
          timestamp: new Date().toISOString()
        });
      }
    }

    return { operations };
  }

  /**
   * 执行同步操作
   */
  private async executeOperation(operation: SyncOperation): Promise<void> {
    switch (operation.type) {
      case 'create':
        await this.executeCreateOperation(operation);
        break;
      case 'update':
        await this.executeUpdateOperation(operation);
        break;
      case 'delete':
        await this.executeDeleteOperation(operation);
        break;
      default:
        throw new Error(`Unknown operation type: ${operation.type}`);
    }
  }

  /**
   * 执行创建操作
   */
  private async executeCreateOperation(operation: SyncOperation): Promise<void> {
    const bookmark = operation.data as BookmarkItem;

    if (bookmark.record_id) {
      // 创建到本地
      bookmark.sync_status = 'synced';
      await StorageManager.setBookmark(bookmark);
    } else {
      // 创建到远程
      const record = await this.feishuClient!.createRecord(bookmark);
      bookmark.sync_status = 'synced';
      bookmark.updated_at = new Date().toISOString();
      // TODO: 保存 record_id 的映射关系
      await StorageManager.setBookmark(bookmark);
    }
  }

  /**
   * 执行更新操作
   */
  private async executeUpdateOperation(operation: SyncOperation): Promise<void> {
    const bookmark = operation.data as BookmarkItem;

    if (bookmark.record_id) {
      // 更新到远程
      await this.feishuClient!.updateRecord(bookmark.record_id, bookmark);
      bookmark.sync_status = 'synced';
      bookmark.updated_at = new Date().toISOString();
      await StorageManager.setBookmark(bookmark);
    } else {
      // 更新到本地
      bookmark.sync_status = 'synced';
      await StorageManager.setBookmark(bookmark);
    }
  }

  /**
   * 执行删除操作
   */
  private async executeDeleteOperation(operation: SyncOperation): Promise<void> {
    const bookmarkId = operation.bookmark_id;

    // TODO: 实现删除逻辑
    // 需要处理本地删除和远程删除
  }

  /**
   * 查找远程记录
   */
  private async findRemoteRecord(bookmark: BookmarkItem): Promise<any> {
    if (!this.feishuClient) return null;

    try {
      const searchResult = await this.feishuClient.searchRecords(bookmark.url, {
        pageSize: 1
      });

      return searchResult.records.length > 0 ? searchResult.records[0] : null;
    } catch (error) {
      console.error('Failed to find remote record:', error);
      return null;
    }
  }

  /**
   * 获取待同步的书签
   */
  private async getPendingBookmarks(): Promise<BookmarkItem[]> {
    const allBookmarks = await StorageManager.getAllBookmarks();
    return allBookmarks.filter(bookmark => 
      bookmark.sync_status === 'pending' || bookmark.sync_status === 'failed'
    );
  }

  /**
   * 获取同步配置
   */
  private async getSyncConfig(): Promise<SyncConfig> {
    return await StorageManager.getConfig('sync_config', {
      auto_sync: true,
      sync_interval: 30,
      batch_size: 50,
      conflict_resolution: 'manual',
      sync_on_startup: true,
      retry_failed: true,
      max_retries: 3
    });
  }

  /**
   * 获取同步状态
   */
  async getSyncStatus(): Promise<SyncStatus> {
    return await StorageManager.getConfig('sync_status', {
      is_syncing: false,
      last_sync_time: undefined,
      next_sync_time: undefined,
      pending_operations: 0,
      failed_operations: 0
    });
  }

  /**
   * 更新同步状态
   */
  private async updateSyncStatus(updates: Partial<SyncStatus>): Promise<void> {
    const currentStatus = await this.getSyncStatus();
    const newStatus = { ...currentStatus, ...updates };
    await StorageManager.setConfig('sync_status', newStatus);

    // 发送状态更新消息
    chrome.runtime.sendMessage({
      type: 'SYNC_STATUS_CHANGED',
      payload: newStatus
    }).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 更新同步进度
   */
  private async updateSyncProgress(progress: {
    total: number;
    completed: number;
    current_operation: string;
  }): Promise<void> {
    await this.updateSyncStatus({
      sync_progress: progress
    });

    // 发送进度更新消息
    chrome.runtime.sendMessage({
      type: 'SYNC_PROGRESS',
      payload: progress
    }).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 添加操作到同步队列
   */
  async queueOperation(operation: Omit<SyncOperation, 'id' | 'timestamp'>): Promise<void> {
    const fullOperation: SyncOperation = {
      ...operation,
      id: UUIDUtils.generate(),
      timestamp: new Date().toISOString(),
      retry_count: 0
    };

    this.syncQueue.push(fullOperation);
    await this.saveSyncQueue();

    // 如果自动同步启用，触发同步
    const config = await this.getSyncConfig();
    if (config.auto_sync) {
      // 延迟同步以避免频繁触发
      setTimeout(() => {
        this.startSync({ incremental: true }).catch(console.error);
      }, 5000);
    }
  }

  /**
   * 保存同步队列
   */
  private async saveSyncQueue(): Promise<void> {
    await StorageManager.setConfig('sync_queue', this.syncQueue);
  }

  /**
   * 加载同步队列
   */
  private async loadSyncQueue(): Promise<void> {
    this.syncQueue = await StorageManager.getConfig('sync_queue', []);
  }

  /**
   * 保存批处理队列
   */
  private async saveBatchQueue(): Promise<void> {
    await StorageManager.setConfig('batch_queue', this.batchQueue);
  }

  /**
   * 加载批处理队列
   */
  private async loadBatchQueue(): Promise<void> {
    this.batchQueue = await StorageManager.getConfig('batch_queue', []);
  }

  /**
   * 停止同步
   */
  async stopSync(): Promise<void> {
    this.currentSyncId = null;
    
    await this.updateSyncStatus({
      is_syncing: false,
      sync_progress: undefined
    });
  }

  /**
   * 清除同步队列
   */
  async clearSyncQueue(): Promise<void> {
    this.syncQueue = [];
    await this.saveSyncQueue();
  }

  /**
   * 获取同步统计
   */
  async getSyncStats(): Promise<{
    pending_count: number;
    failed_count: number;
    queue_size: number;
    last_sync_duration?: number;
  }> {
    const pendingBookmarks = await this.getPendingBookmarks();
    const failedBookmarks = pendingBookmarks.filter(b => b.sync_status === 'failed');

    return {
      pending_count: pendingBookmarks.length,
      failed_count: failedBookmarks.length,
      queue_size: this.syncQueue.length,
      // TODO: 获取上次同步耗时
    };
  }
}