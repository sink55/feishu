import { create } from 'zustand';
import type { SyncStatus, SyncResult, SyncConfig } from '@/types';

interface SyncStore {
  // 状态
  syncStatus: SyncStatus;
  syncConfig: SyncConfig;
  lastSyncResult: SyncResult | null;
  isOnline: boolean;
  
  // 操作
  loadSyncStatus: () => Promise<void>;
  loadSyncConfig: () => Promise<void>;
  updateSyncConfig: (config: Partial<SyncConfig>) => Promise<void>;
  
  // 同步操作
  startSync: (force?: boolean) => Promise<void>;
  stopSync: () => Promise<void>;
  
  // 网络状态
  setOnlineStatus: (online: boolean) => void;
  
  // 实时更新
  subscribeToSyncUpdates: () => void;
  unsubscribeFromSyncUpdates: () => void;
}

export const useSyncStore = create<SyncStore>((set, get) => ({
  // 初始状态
  syncStatus: {
    is_syncing: false,
    last_sync_time: undefined,
    next_sync_time: undefined,
    pending_operations: 0,
    failed_operations: 0
  },
  
  syncConfig: {
    auto_sync: true,
    sync_interval: 30,
    batch_size: 50,
    conflict_resolution: 'manual',
    sync_on_startup: true,
    retry_failed: true,
    max_retries: 3
  },
  
  lastSyncResult: null,
  isOnline: navigator.onLine,

  // 加载同步状态
  loadSyncStatus: async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_SYNC_STATUS'
      });

      if (response.success) {
        set({ syncStatus: response.data });
      }
    } catch (error) {
      console.error('Error loading sync status:', error);
    }
  },

  // 加载同步配置
  loadSyncConfig: async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_CONFIG',
        payload: { key: 'sync_config' }
      });

      if (response.success && response.data) {
        set({ syncConfig: response.data });
      }
    } catch (error) {
      console.error('Error loading sync config:', error);
    }
  },

  // 更新同步配置
  updateSyncConfig: async (configUpdates) => {
    try {
      const newConfig = { ...get().syncConfig, ...configUpdates };
      
      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_CONFIG',
        payload: {
          key: 'sync_config',
          value: newConfig
        }
      });

      if (response.success) {
        set({ syncConfig: newConfig });
      } else {
        throw new Error(response.error || 'Failed to update sync config');
      }
    } catch (error) {
      console.error('Error updating sync config:', error);
      throw error;
    }
  },

  // 开始同步
  startSync: async (force = false) => {
    try {
      set({ 
        syncStatus: { 
          ...get().syncStatus, 
          is_syncing: true 
        } 
      });

      const response = await chrome.runtime.sendMessage({
        type: 'SYNC_BOOKMARKS',
        payload: { force }
      });

      if (response.success) {
        set({ lastSyncResult: response.data });
      } else {
        throw new Error(response.error || 'Sync failed');
      }
    } catch (error) {
      console.error('Error starting sync:', error);
      set({ 
        syncStatus: { 
          ...get().syncStatus, 
          is_syncing: false 
        } 
      });
      throw error;
    }
  },

  // 停止同步
  stopSync: async () => {
    try {
      await chrome.runtime.sendMessage({
        type: 'STOP_SYNC'
      });

      set({ 
        syncStatus: { 
          ...get().syncStatus, 
          is_syncing: false 
        } 
      });
    } catch (error) {
      console.error('Error stopping sync:', error);
    }
  },

  // 设置在线状态
  setOnlineStatus: (online) => {
    set({ isOnline: online });
  },

  // 订阅同步更新
  subscribeToSyncUpdates: () => {
    const handleMessage = (message: any) => {
      switch (message.type) {
        case 'SYNC_STATUS_CHANGED':
          set({ syncStatus: message.payload });
          break;
        case 'SYNC_COMPLETED':
          set({ 
            lastSyncResult: message.payload,
            syncStatus: {
              ...get().syncStatus,
              is_syncing: false,
              last_sync_time: new Date().toISOString()
            }
          });
          break;
        case 'SYNC_PROGRESS':
          set({
            syncStatus: {
              ...get().syncStatus,
              sync_progress: message.payload
            }
          });
          break;
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);
    
    // 监听网络状态变化
    const handleOnline = () => get().setOnlineStatus(true);
    const handleOffline = () => get().setOnlineStatus(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 存储清理函数
    (get() as any)._messageListener = handleMessage;
    (get() as any)._onlineListener = handleOnline;
    (get() as any)._offlineListener = handleOffline;
  },

  // 取消订阅同步更新
  unsubscribeFromSyncUpdates: () => {
    const state = get() as any;
    
    if (state._messageListener) {
      chrome.runtime.onMessage.removeListener(state._messageListener);
    }
    
    if (state._onlineListener) {
      window.removeEventListener('online', state._onlineListener);
    }
    
    if (state._offlineListener) {
      window.removeEventListener('offline', state._offlineListener);
    }
  }
}));