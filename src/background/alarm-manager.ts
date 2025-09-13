/**
 * 定时任务管理器
 */

import { StorageManager } from '@/utils/storage';

export class AlarmManager {
  private static readonly SYNC_ALARM = 'sync-alarm';
  private static readonly CLEANUP_ALARM = 'cleanup-alarm';
  private static readonly HEALTH_CHECK_ALARM = 'health-check-alarm';

  /**
   * 初始化定时任务
   */
  async initialize(): Promise<void> {
    try {
      // 设置同步定时任务
      await this.setupSyncAlarm();
      
      // 设置清理定时任务
      await this.setupCleanupAlarm();
      
      // 设置健康检查定时任务
      await this.setupHealthCheckAlarm();

      console.log('Alarm manager initialized');
    } catch (error) {
      console.error('Failed to initialize alarm manager:', error);
    }
  }

  /**
   * 处理定时任务触发
   */
  async handleAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
    console.log('Alarm triggered:', alarm.name);

    try {
      switch (alarm.name) {
        case AlarmManager.SYNC_ALARM:
          await this.handleSyncAlarm();
          break;

        case AlarmManager.CLEANUP_ALARM:
          await this.handleCleanupAlarm();
          break;

        case AlarmManager.HEALTH_CHECK_ALARM:
          await this.handleHealthCheckAlarm();
          break;

        default:
          console.log('Unknown alarm:', alarm.name);
      }
    } catch (error) {
      console.error('Error handling alarm:', alarm.name, error);
    }
  }

  /**
   * 设置同步定时任务
   */
  private async setupSyncAlarm(): Promise<void> {
    const syncConfig = await StorageManager.getConfig('sync_config', {
      auto_sync: true,
      sync_interval: 30 // 默认30分钟
    });

    if (syncConfig.auto_sync && syncConfig.sync_interval > 0) {
      await chrome.alarms.create(AlarmManager.SYNC_ALARM, {
        delayInMinutes: syncConfig.sync_interval,
        periodInMinutes: syncConfig.sync_interval
      });

      console.log(`Sync alarm set for ${syncConfig.sync_interval} minutes`);
    } else {
      // 如果禁用了自动同步，清除现有的同步定时任务
      await chrome.alarms.clear(AlarmManager.SYNC_ALARM);
      console.log('Sync alarm cleared');
    }
  }

  /**
   * 设置清理定时任务
   */
  private async setupCleanupAlarm(): Promise<void> {
    const privacySettings = await StorageManager.getConfig('privacy_settings', {
      data_retention_days: 365,
      auto_delete_failed: false
    });

    // 每天执行一次清理检查
    await chrome.alarms.create(AlarmManager.CLEANUP_ALARM, {
      delayInMinutes: 60, // 1小时后首次执行
      periodInMinutes: 24 * 60 // 每24小时执行一次
    });

    console.log('Cleanup alarm set for daily execution');
  }

  /**
   * 设置健康检查定时任务
   */
  private async setupHealthCheckAlarm(): Promise<void> {
    // 每5分钟进行一次健康检查
    await chrome.alarms.create(AlarmManager.HEALTH_CHECK_ALARM, {
      delayInMinutes: 5,
      periodInMinutes: 5
    });

    console.log('Health check alarm set for 5-minute intervals');
  }

  /**
   * 处理同步定时任务
   */
  private async handleSyncAlarm(): Promise<void> {
    console.log('Executing scheduled sync...');

    try {
      // 检查是否有待同步的数据
      const pendingCount = await this.getPendingOperationsCount();
      
      if (pendingCount === 0) {
        console.log('No pending operations, skipping sync');
        return;
      }

      // 检查网络连接
      if (!navigator.onLine) {
        console.log('Network offline, skipping sync');
        return;
      }

      // 检查是否已在同步中
      const syncStatus = await StorageManager.getConfig('sync_status', {});
      if (syncStatus.is_syncing) {
        console.log('Sync already in progress, skipping');
        return;
      }

      // 触发同步
      await chrome.runtime.sendMessage({
        type: 'SYNC_BOOKMARKS',
        payload: {
          auto: true,
          incremental: true
        }
      });

      console.log('Scheduled sync triggered');

    } catch (error) {
      console.error('Error in scheduled sync:', error);
      
      // 记录同步错误
      await this.logSyncError(error);
    }
  }

  /**
   * 处理清理定时任务
   */
  private async handleCleanupAlarm(): Promise<void> {
    console.log('Executing scheduled cleanup...');

    try {
      const privacySettings = await StorageManager.getConfig('privacy_settings', {
        data_retention_days: 365,
        auto_delete_failed: false
      });

      let cleanupCount = 0;

      // 清理过期数据
      if (privacySettings.data_retention_days > 0) {
        const expired = await StorageManager.cleanupExpiredData(
          privacySettings.data_retention_days
        );
        cleanupCount += expired;
        console.log(`Cleaned up ${expired} expired bookmarks`);
      }

      // 清理失败的同步记录
      if (privacySettings.auto_delete_failed) {
        const failedCount = await this.cleanupFailedOperations();
        cleanupCount += failedCount;
        console.log(`Cleaned up ${failedCount} failed operations`);
      }

      // 清理临时数据
      const tempCount = await this.cleanupTemporaryData();
      cleanupCount += tempCount;
      console.log(`Cleaned up ${tempCount} temporary items`);

      // 压缩存储
      await this.compactStorage();

      if (cleanupCount > 0) {
        console.log(`Cleanup completed: ${cleanupCount} items removed`);
        
        // 发送清理完成通知
        await chrome.runtime.sendMessage({
          type: 'CLEANUP_COMPLETED',
          payload: { count: cleanupCount }
        });
      }

    } catch (error) {
      console.error('Error in scheduled cleanup:', error);
    }
  }

  /**
   * 处理健康检查定时任务
   */
  private async handleHealthCheckAlarm(): Promise<void> {
    try {
      // 检查存储空间
      const storageStats = await StorageManager.getStorageStats();
      
      if (storageStats.storage_quota.percentage > 90) {
        console.warn('Storage quota almost full:', storageStats.storage_quota);
        
        // 发送存储空间警告
        await this.sendStorageWarning(storageStats.storage_quota);
      }

      // 检查同步状态
      await this.checkSyncHealth();

      // 检查错误率
      await this.checkErrorRate();

      // 更新健康状态
      await this.updateHealthStatus();

    } catch (error) {
      console.error('Error in health check:', error);
    }
  }

  /**
   * 获取待处理操作数量
   */
  private async getPendingOperationsCount(): Promise<number> {
    try {
      const allBookmarks = await StorageManager.getAllBookmarks();
      return allBookmarks.filter(bookmark => 
        bookmark.sync_status === 'pending' || bookmark.sync_status === 'failed'
      ).length;
    } catch (error) {
      console.error('Error getting pending operations count:', error);
      return 0;
    }
  }

  /**
   * 记录同步错误
   */
  private async logSyncError(error: any): Promise<void> {
    const errorLog = {
      timestamp: new Date().toISOString(),
      type: 'sync_error',
      message: error instanceof Error ? error.message : String(error),
      context: 'scheduled_sync'
    };

    // 获取现有错误日志
    const errorLogs = await StorageManager.getConfig('error_logs', []);
    errorLogs.push(errorLog);

    // 只保留最近100条错误记录
    const recentLogs = errorLogs.slice(-100);
    await StorageManager.setConfig('error_logs', recentLogs);
  }

  /**
   * 清理失败的操作
   */
  private async cleanupFailedOperations(): Promise<number> {
    try {
      const allBookmarks = await StorageManager.getAllBookmarks();
      const failedBookmarks = allBookmarks.filter(bookmark => 
        bookmark.sync_status === 'failed'
      );

      // 删除超过7天的失败记录
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);

      const toDelete = failedBookmarks.filter(bookmark => 
        new Date(bookmark.updated_at) < cutoffDate
      );

      if (toDelete.length > 0) {
        const idsToDelete = toDelete.map(b => b.id);
        await StorageManager.removeBookmarks(idsToDelete);
      }

      return toDelete.length;
    } catch (error) {
      console.error('Error cleaning up failed operations:', error);
      return 0;
    }
  }

  /**
   * 清理临时数据
   */
  private async cleanupTemporaryData(): Promise<number> {
    try {
      let cleanupCount = 0;

      // 清理过期的会话数据
      const allStorage = await chrome.storage.local.get(null);
      const sessionKeys = Object.keys(allStorage).filter(key => 
        key.startsWith('session_') || key.startsWith('temp_')
      );

      if (sessionKeys.length > 0) {
        await chrome.storage.local.remove(sessionKeys);
        cleanupCount += sessionKeys.length;
      }

      // 清理过期的缓存
      const cacheKeys = Object.keys(allStorage).filter(key => 
        key.startsWith('cache_')
      );

      for (const key of cacheKeys) {
        const cacheData = allStorage[key];
        if (cacheData && cacheData.expires && new Date(cacheData.expires) < new Date()) {
          await chrome.storage.local.remove(key);
          cleanupCount++;
        }
      }

      return cleanupCount;
    } catch (error) {
      console.error('Error cleaning up temporary data:', error);
      return 0;
    }
  }

  /**
   * 压缩存储
   */
  private async compactStorage(): Promise<void> {
    try {
      // 重新整理书签存储，移除碎片
      const allBookmarks = await StorageManager.getAllBookmarks();
      
      // 清空现有存储
      await StorageManager.clearAllBookmarks();
      
      // 重新保存所有书签
      if (allBookmarks.length > 0) {
        await StorageManager.setBookmarks(allBookmarks);
      }

      console.log('Storage compaction completed');
    } catch (error) {
      console.error('Error compacting storage:', error);
    }
  }

  /**
   * 发送存储空间警告
   */
  private async sendStorageWarning(quota: any): Promise<void> {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: '存储空间不足',
      message: `存储空间已使用 ${quota.percentage}%，建议清理旧数据`
    });
  }

  /**
   * 检查同步健康状态
   */
  private async checkSyncHealth(): Promise<void> {
    const syncStatus = await StorageManager.getConfig('sync_status', {});
    
    // 检查是否有长时间未完成的同步
    if (syncStatus.is_syncing && syncStatus.sync_start_time) {
      const startTime = new Date(syncStatus.sync_start_time);
      const now = new Date();
      const duration = now.getTime() - startTime.getTime();
      
      // 如果同步超过30分钟仍未完成，认为是异常状态
      if (duration > 30 * 60 * 1000) {
        console.warn('Sync process appears to be stuck, resetting status');
        
        await StorageManager.setConfig('sync_status', {
          ...syncStatus,
          is_syncing: false,
          sync_start_time: null,
          error: 'Sync timeout - reset by health check'
        });
      }
    }
  }

  /**
   * 检查错误率
   */
  private async checkErrorRate(): Promise<void> {
    const errorLogs = await StorageManager.getConfig('error_logs', []);
    
    // 检查最近1小时的错误数量
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);
    
    const recentErrors = errorLogs.filter((log: any) => 
      new Date(log.timestamp) > oneHourAgo
    );

    // 如果1小时内错误超过10个，发送警报
    if (recentErrors.length > 10) {
      console.warn('High error rate detected:', recentErrors.length);
      
      await chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
        title: '系统错误频发',
        message: '检测到多个错误，建议检查网络连接或重启插件'
      });
    }
  }

  /**
   * 更新健康状态
   */
  private async updateHealthStatus(): Promise<void> {
    const healthStatus = {
      last_check: new Date().toISOString(),
      storage_usage: await StorageManager.getStorageStats(),
      sync_status: await StorageManager.getConfig('sync_status', {}),
      error_count: (await StorageManager.getConfig('error_logs', [])).length
    };

    await StorageManager.setConfig('health_status', healthStatus);
  }

  /**
   * 恢复定时任务
   */
  async restoreAlarms(): Promise<void> {
    console.log('Restoring alarms...');
    await this.initialize();
  }

  /**
   * 更新同步间隔
   */
  async updateSyncInterval(intervalMinutes: number): Promise<void> {
    if (intervalMinutes > 0) {
      await chrome.alarms.clear(AlarmManager.SYNC_ALARM);
      await chrome.alarms.create(AlarmManager.SYNC_ALARM, {
        delayInMinutes: intervalMinutes,
        periodInMinutes: intervalMinutes
      });
      console.log(`Sync interval updated to ${intervalMinutes} minutes`);
    } else {
      await chrome.alarms.clear(AlarmManager.SYNC_ALARM);
      console.log('Sync alarm disabled');
    }
  }

  /**
   * 获取所有定时任务状态
   */
  async getAlarmStatus(): Promise<any> {
    const alarms = await chrome.alarms.getAll();
    
    return {
      sync: alarms.find(a => a.name === AlarmManager.SYNC_ALARM),
      cleanup: alarms.find(a => a.name === AlarmManager.CLEANUP_ALARM),
      healthCheck: alarms.find(a => a.name === AlarmManager.HEALTH_CHECK_ALARM)
    };
  }

  /**
   * 清理所有定时任务
   */
  async cleanup(): Promise<void> {
    await chrome.alarms.clearAll();
    console.log('All alarms cleared');
  }
}