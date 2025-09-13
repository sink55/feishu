import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SyncStatus, SyncResult, SyncStats } from '../types';
import { StorageManager } from '../utils/storage';
import { SyncService } from '../utils/sync-service';

interface SyncState {
  // 同步状态
  syncStatus: SyncStatus;
  lastSyncTime: number | null;
  lastSyncResult: SyncResult | null;
  syncProgress: number;
  syncStats: SyncStats | null;
  isFirstSync: boolean;
  
  // 错误信息
  lastError: string | null;
  retryCount: number;
  
  // 操作方法
  startSync: (type?: 'full' | 'incremental') => Promise<void>;
  stopSync: () => void;
  resetSyncData: () => Promise<void>;
  updateSyncProgress: (progress: number) => void;
  updateSyncStatus: (status: SyncStatus) => void;
  setSyncResult: (result: SyncResult) => void;
  setError: (error: string | null) => void;
  loadSyncState: () => Promise<void>;
  saveSyncState: () => Promise<void>;
}

const defaultSyncStats: SyncStats = {
  total_synced: 0,
  total_uploaded: 0,
  total_downloaded: 0,
  total_conflicts: 0,
  total_errors: 0,
  last_full_sync: null,
  sync_frequency: 0,
  average_sync_time: 0,
  data_size_synced: 0
};

export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      syncStatus: 'idle',
      lastSyncTime: null,
      lastSyncResult: null,
      syncProgress: 0,
      syncStats: defaultSyncStats,
      isFirstSync: true,
      lastError: null,
      retryCount: 0,

      startSync: async (type = 'incremental') => {
        const state = get();
        
        if (state.syncStatus === 'syncing') {
          console.warn('Sync already in progress');
          return;
        }

        try {
          set({ 
            syncStatus: 'syncing', 
            syncProgress: 0, 
            lastError: null,
            retryCount: 0
          });

          // 获取同步服务实例
          const syncService = SyncService.getInstance();
          
          // 监听同步进度
          const unsubscribe = syncService.onProgress((progress) => {
            get().updateSyncProgress(progress);
          });

          // 执行同步
          const result = await syncService.sync(type);
          
          // 更新状态
          set({
            syncStatus: 'success',
            lastSyncTime: Date.now(),
            lastSyncResult: result,
            syncProgress: 100,
            isFirstSync: false
          });

          // 更新统计信息
          const currentStats = get().syncStats || defaultSyncStats;
          const updatedStats: SyncStats = {
            ...currentStats,
            total_synced: currentStats.total_synced + 1,
            total_uploaded: currentStats.total_uploaded + (result.uploaded || 0),
            total_downloaded: currentStats.total_downloaded + (result.downloaded || 0),
            total_conflicts: currentStats.total_conflicts + (result.conflicts || 0),
            last_full_sync: type === 'full' ? Date.now() : currentStats.last_full_sync,
            sync_frequency: currentStats.sync_frequency + 1,
            average_sync_time: result.duration || 0,
            data_size_synced: currentStats.data_size_synced + (result.dataSize || 0)
          };

          set({ syncStats: updatedStats });
          
          // 保存状态
          await get().saveSyncState();
          
          // 清理监听器
          unsubscribe();

        } catch (error) {
          console.error('Sync failed:', error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown sync error';
          
          set({
            syncStatus: 'error',
            lastError: errorMessage,
            retryCount: state.retryCount + 1
          });
          
          // 更新错误统计
          const currentStats = get().syncStats || defaultSyncStats;
          set({
            syncStats: {
              ...currentStats,
              total_errors: currentStats.total_errors + 1
            }
          });

          await get().saveSyncState();
          throw error;
        }
      },

      stopSync: () => {
        const syncService = SyncService.getInstance();
        syncService.cancelSync();
        
        set({
          syncStatus: 'idle',
          syncProgress: 0
        });
      },

      resetSyncData: async () => {
        try {
          // 清除同步相关的存储数据
          await Promise.all([
            StorageManager.remove('sync_state'),
            StorageManager.remove('last_sync_time'),
            StorageManager.remove('sync_log'),
            StorageManager.remove('sync_lock'),
            StorageManager.remove('conflict_queue')
          ]);

          // 重置状态
          set({
            syncStatus: 'idle',
            lastSyncTime: null,
            lastSyncResult: null,
            syncProgress: 0,
            syncStats: defaultSyncStats,
            isFirstSync: true,
            lastError: null,
            retryCount: 0
          });

          await get().saveSyncState();
        } catch (error) {
          console.error('Failed to reset sync data:', error);
          throw error;
        }
      },

      updateSyncProgress: (progress) => {
        set({ syncProgress: Math.max(0, Math.min(100, progress)) });
      },

      updateSyncStatus: (status) => {
        set({ syncStatus: status });
      },

      setSyncResult: (result) => {
        set({ 
          lastSyncResult: result,
          lastSyncTime: Date.now() 
        });
      },

      setError: (error) => {
        set({ lastError: error });
        if (error) {
          set({ syncStatus: 'error' });
        }
      },

      loadSyncState: async () => {
        try {
          const [syncState, syncStats, lastSyncTime] = await Promise.all([
            StorageManager.get('sync_state'),
            StorageManager.get('sync_stats'),
            StorageManager.get('last_sync_time')
          ]);

          if (syncState || syncStats || lastSyncTime) {
            set({
              syncStatus: syncState?.status || 'idle',
              lastSyncTime: lastSyncTime || null,
              lastSyncResult: syncState?.lastResult || null,
              syncProgress: 0, // 重新加载时重置进度
              syncStats: syncStats || defaultSyncStats,
              isFirstSync: !lastSyncTime,
              lastError: syncState?.lastError || null,
              retryCount: syncState?.retryCount || 0
            });
          }
        } catch (error) {
          console.error('Failed to load sync state:', error);
        }
      },

      saveSyncState: async () => {
        try {
          const { 
            syncStatus, 
            lastSyncTime, 
            lastSyncResult, 
            syncStats, 
            lastError, 
            retryCount 
          } = get();

          await Promise.all([
            StorageManager.set('sync_state', {
              status: syncStatus,
              lastResult: lastSyncResult,
              lastError,
              retryCount,
              timestamp: Date.now()
            }),
            StorageManager.set('sync_stats', syncStats),
            StorageManager.set('last_sync_time', lastSyncTime)
          ]);
        } catch (error) {
          console.error('Failed to save sync state:', error);
        }
      }
    }),
    {
      name: 'feishu-bookmark-sync',
      storage: {
        getItem: async (name) => {
          const value = await StorageManager.get(name);
          return value ? JSON.stringify(value) : null;
        },
        setItem: async (name, value) => {
          await StorageManager.set(name, JSON.parse(value));
        },
        removeItem: async (name) => {
          await StorageManager.remove(name);
        }
      },
      // 不持久化某些状态
      partialize: (state) => ({
        lastSyncTime: state.lastSyncTime,
        lastSyncResult: state.lastSyncResult,
        syncStats: state.syncStats,
        isFirstSync: state.isFirstSync,
        lastError: state.lastError
      })
    }
  )
);

// 自动加载同步状态
setTimeout(() => {
  useSyncStore.getState().loadSyncState();
}, 100);