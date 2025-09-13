/**
 * 消息处理器
 */

import type { CustomEvent } from '@/types';
import { StorageManager } from '@/utils/storage';

export interface MessagePayload {
  type: string;
  payload?: any;
  requestId?: string;
}

export class MessageHandler {
  private connections = new Map<string, chrome.runtime.Port>();
  private requestCallbacks = new Map<string, (response: any) => void>();

  /**
   * 处理消息
   */
  async handleMessage(
    message: MessagePayload,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<void> {
    try {
      console.log('Received message:', message.type, message.payload);

      const response = await this.processMessage(message, sender);
      sendResponse(response);
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * 处理外部消息
   */
  async handleExternalMessage(
    message: MessagePayload,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<void> {
    // 验证发送者权限
    if (!this.isValidExternalSender(sender)) {
      sendResponse({
        success: false,
        error: 'Unauthorized external sender'
      });
      return;
    }

    await this.handleMessage(message, sender, sendResponse);
  }

  /**
   * 处理连接
   */
  handleConnection(port: chrome.runtime.Port): void {
    console.log('New connection:', port.name);

    const connectionId = this.generateConnectionId();
    this.connections.set(connectionId, port);

    port.onMessage.addListener((message) => {
      this.handlePortMessage(connectionId, message);
    });

    port.onDisconnect.addListener(() => {
      console.log('Connection disconnected:', connectionId);
      this.connections.delete(connectionId);
    });

    // 发送连接确认
    port.postMessage({
      type: 'CONNECTION_ESTABLISHED',
      connectionId
    });
  }

  /**
   * 处理端口消息
   */
  private async handlePortMessage(
    connectionId: string,
    message: MessagePayload
  ): Promise<void> {
    const port = this.connections.get(connectionId);
    if (!port) return;

    try {
      const response = await this.processMessage(message, { tab: undefined });
      port.postMessage({
        type: 'RESPONSE',
        requestId: message.requestId,
        payload: response
      });
    } catch (error) {
      port.postMessage({
        type: 'ERROR',
        requestId: message.requestId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * 处理具体消息类型
   */
  private async processMessage(
    message: MessagePayload,
    sender: chrome.runtime.MessageSender
  ): Promise<any> {
    switch (message.type) {
      case 'GET_BOOKMARKS':
        return await this.handleGetBookmarks(message.payload);

      case 'SAVE_BOOKMARK':
        return await this.handleSaveBookmark(message.payload);

      case 'UPDATE_BOOKMARK':
        return await this.handleUpdateBookmark(message.payload);

      case 'DELETE_BOOKMARK':
        return await this.handleDeleteBookmark(message.payload);

      case 'SEARCH_BOOKMARKS':
        return await this.handleSearchBookmarks(message.payload);

      case 'SYNC_BOOKMARKS':
        return await this.handleSyncBookmarks(message.payload);

      case 'GET_SYNC_STATUS':
        return await this.handleGetSyncStatus();

      case 'GET_CONFIG':
        return await this.handleGetConfig(message.payload);

      case 'UPDATE_CONFIG':
        return await this.handleUpdateConfig(message.payload);

      case 'EXPORT_DATA':
        return await this.handleExportData();

      case 'IMPORT_DATA':
        return await this.handleImportData(message.payload);

      case 'GET_STORAGE_STATS':
        return await this.handleGetStorageStats();

      case 'QUICK_SAVE_BOOKMARK':
        return await this.handleQuickSaveBookmark(message.payload);

      case 'CHECK_SYNC_STATUS':
        return await this.handleCheckSyncStatus();

      case 'EXTRACT_PAGE_INFO':
        return await this.handleExtractPageInfo(message.payload, sender);

      default:
        throw new Error(`Unknown message type: ${message.type}`);
    }
  }

  /**
   * 获取书签列表
   */
  private async handleGetBookmarks(payload: {
    page?: number;
    pageSize?: number;
    filter?: any;
  } = {}): Promise<any> {
    const { page = 0, pageSize = 50, filter } = payload;

    if (filter) {
      // 如果有过滤条件，先获取所有书签再过滤
      const allBookmarks = await StorageManager.getAllBookmarks();
      const filteredBookmarks = this.applyFilter(allBookmarks, filter);
      
      const start = page * pageSize;
      const end = start + pageSize;
      
      return {
        success: true,
        data: {
          items: filteredBookmarks.slice(start, end),
          total: filteredBookmarks.length,
          page,
          pageSize,
          hasNext: end < filteredBookmarks.length
        }
      };
    } else {
      const result = await StorageManager.getBookmarksByPage(page, pageSize);
      return {
        success: true,
        data: result
      };
    }
  }

  /**
   * 保存书签
   */
  private async handleSaveBookmark(payload: any): Promise<any> {
    await StorageManager.setBookmark(payload);
    
    // 通知其他组件
    this.broadcastMessage({
      type: 'BOOKMARK_SAVED',
      payload
    });

    return {
      success: true,
      data: payload
    };
  }

  /**
   * 更新书签
   */
  private async handleUpdateBookmark(payload: any): Promise<any> {
    await StorageManager.setBookmark(payload);
    
    this.broadcastMessage({
      type: 'BOOKMARK_UPDATED',
      payload
    });

    return {
      success: true,
      data: payload
    };
  }

  /**
   * 删除书签
   */
  private async handleDeleteBookmark(payload: { id: string }): Promise<any> {
    await StorageManager.removeBookmark(payload.id);
    
    this.broadcastMessage({
      type: 'BOOKMARK_DELETED',
      payload
    });

    return {
      success: true
    };
  }

  /**
   * 搜索书签
   */
  private async handleSearchBookmarks(payload: { query: string }): Promise<any> {
    const results = await StorageManager.searchBookmarks(payload.query);
    
    return {
      success: true,
      data: results
    };
  }

  /**
   * 同步书签
   */
  private async handleSyncBookmarks(payload: any): Promise<any> {
    // 这里会调用同步服务
    // 暂时返回模拟数据
    return {
      success: true,
      data: {
        synced: 0,
        failed: 0,
        conflicts: 0
      }
    };
  }

  /**
   * 获取同步状态
   */
  private async handleGetSyncStatus(): Promise<any> {
    const syncStatus = await StorageManager.getConfig('sync_status', {
      is_syncing: false,
      last_sync_time: null,
      next_sync_time: null,
      pending_operations: 0,
      failed_operations: 0
    });

    return {
      success: true,
      data: syncStatus
    };
  }

  /**
   * 获取配置
   */
  private async handleGetConfig(payload: { key: string }): Promise<any> {
    const config = await StorageManager.getConfig(payload.key);
    
    return {
      success: true,
      data: config
    };
  }

  /**
   * 更新配置
   */
  private async handleUpdateConfig(payload: { key: string; value: any }): Promise<any> {
    await StorageManager.setConfig(payload.key, payload.value);
    
    this.broadcastMessage({
      type: 'CONFIG_UPDATED',
      payload
    });

    return {
      success: true
    };
  }

  /**
   * 导出数据
   */
  private async handleExportData(): Promise<any> {
    const exportData = await StorageManager.exportData();
    
    return {
      success: true,
      data: exportData
    };
  }

  /**
   * 导入数据
   */
  private async handleImportData(payload: { data: string }): Promise<any> {
    const result = await StorageManager.importData(payload.data);
    
    this.broadcastMessage({
      type: 'DATA_IMPORTED',
      payload: result
    });

    return {
      success: true,
      data: result
    };
  }

  /**
   * 获取存储统计
   */
  private async handleGetStorageStats(): Promise<any> {
    const stats = await StorageManager.getStorageStats();
    
    return {
      success: true,
      data: stats
    };
  }

  /**
   * 快速保存书签
   */
  private async handleQuickSaveBookmark(payload: any): Promise<any> {
    // 获取默认标签
    const userPrefs = await StorageManager.getConfig('user_preferences', {});
    const defaultTags = userPrefs.quick_tags || [];

    const bookmark = {
      ...payload,
      tags: defaultTags,
      remark: '',
      priority: 'medium' as const,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await this.handleSaveBookmark(bookmark);

    // 显示保存成功通知
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: '书签已保存',
      message: `已将"${bookmark.title}"保存到飞书`
    });

    return {
      success: true,
      data: bookmark
    };
  }

  /**
   * 检查同步状态
   */
  private async handleCheckSyncStatus(): Promise<any> {
    // 触发同步检查逻辑
    console.log('Checking sync status...');
    
    return {
      success: true,
      data: {
        message: 'Sync status check initiated'
      }
    };
  }

  /**
   * 提取页面信息
   */
  private async handleExtractPageInfo(
    payload: { tabId: number },
    sender: chrome.runtime.MessageSender
  ): Promise<any> {
    try {
      // 向content script发送消息提取页面信息
      const pageInfo = await chrome.tabs.sendMessage(payload.tabId, {
        type: 'EXTRACT_PAGE_INFO'
      });

      return {
        success: true,
        data: pageInfo
      };
    } catch (error) {
      return {
        success: false,
        error: 'Unable to extract page info'
      };
    }
  }

  /**
   * 应用过滤条件
   */
  private applyFilter(bookmarks: any[], filter: any): any[] {
    return bookmarks.filter(bookmark => {
      // 文本搜索
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        const matchesSearch = 
          bookmark.title.toLowerCase().includes(searchLower) ||
          bookmark.url.toLowerCase().includes(searchLower) ||
          bookmark.remark.toLowerCase().includes(searchLower) ||
          bookmark.tags.some((tag: string) => tag.toLowerCase().includes(searchLower));
        
        if (!matchesSearch) return false;
      }

      // 标签过滤
      if (filter.tags && filter.tags.length > 0) {
        const hasTag = filter.tags.some((tag: string) => bookmark.tags.includes(tag));
        if (!hasTag) return false;
      }

      // 优先级过滤
      if (filter.priority && bookmark.priority !== filter.priority) {
        return false;
      }

      // 日期范围过滤
      if (filter.dateRange) {
        const bookmarkDate = new Date(bookmark.created_at);
        const startDate = new Date(filter.dateRange.start);
        const endDate = new Date(filter.dateRange.end);
        
        if (bookmarkDate < startDate || bookmarkDate > endDate) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * 广播消息给所有连接
   */
  private broadcastMessage(message: any): void {
    this.connections.forEach(port => {
      try {
        port.postMessage(message);
      } catch (error) {
        console.error('Error broadcasting message:', error);
      }
    });

    // 也通过runtime消息发送
    chrome.runtime.sendMessage(message).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 验证外部发送者
   */
  private isValidExternalSender(sender: chrome.runtime.MessageSender): boolean {
    // 实现外部发送者验证逻辑
    // 例如检查发送者的origin是否在白名单中
    return true; // 临时返回true
  }

  /**
   * 生成连接ID
   */
  private generateConnectionId(): string {
    return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 发送请求并等待响应
   */
  async sendRequest(message: MessagePayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      message.requestId = requestId;

      this.requestCallbacks.set(requestId, (response) => {
        this.requestCallbacks.delete(requestId);
        if (response.success) {
          resolve(response.data);
        } else {
          reject(new Error(response.error));
        }
      });

      chrome.runtime.sendMessage(message).catch(reject);

      // 设置超时
      setTimeout(() => {
        if (this.requestCallbacks.has(requestId)) {
          this.requestCallbacks.delete(requestId);
          reject(new Error('Request timeout'));
        }
      }, 30000); // 30秒超时
    });
  }

  /**
   * 处理响应
   */
  handleResponse(message: { requestId: string; payload?: any; error?: string }): void {
    const callback = this.requestCallbacks.get(message.requestId);
    if (callback) {
      callback(message);
    }
  }
}