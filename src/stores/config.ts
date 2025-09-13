import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserPreferences, PrivacySettings, SyncConfig, FeishuConfig } from '../types';
import { StorageManager } from '../utils/storage';

interface ConfigState {
  // 用户偏好设置
  preferences: UserPreferences;
  privacySettings: PrivacySettings;
  syncConfig: SyncConfig;
  feishuConfig: FeishuConfig | null;
  
  // 操作方法
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  updatePrivacySettings: (updates: Partial<PrivacySettings>) => void;
  updateSyncConfig: (updates: Partial<SyncConfig>) => void;
  updateFeishuConfig: (config: Partial<FeishuConfig>) => void;
  loadConfig: () => Promise<void>;
  saveConfig: () => Promise<void>;
  resetConfig: () => Promise<void>;
}

// 默认配置
const defaultPreferences: UserPreferences = {
  default_tags: [],
  quick_tags: ['技术', '工作', '学习', '娱乐'],
  excluded_domains: ['localhost', '127.0.0.1'],
  hotkeys: {
    save_bookmark: 'Ctrl+Shift+S',
    quick_save: 'Ctrl+Shift+Q'
  },
  theme: 'auto',
  language: 'zh-CN',
  
  ui_preferences: {
    popup_width: 400,
    popup_height: 600,
    show_favicon: true,
    show_preview: true,
    compact_mode: false,
    items_per_page: 20
  },
  
  feature_flags: {
    ai_suggestions: false,
    auto_categorize: true,
    duplicate_detection: true,
    reading_time_estimation: true,
    offline_mode: false
  },
  
  notifications: {
    sync_success: true,
    sync_failure: true,
    daily_summary: false,
    weekly_report: false
  }
};

const defaultPrivacySettings: PrivacySettings = {
  data_retention_days: 365,
  auto_delete_failed: false,
  exclude_incognito: true,
  anonymize_analytics: true,
  local_only_mode: false,
  encrypt_sensitive_data: true,
  
  data_sharing: {
    usage_analytics: false,
    error_reporting: true,
    feature_usage: false
  }
};

const defaultSyncConfig: SyncConfig = {
  autoSync: true,
  syncInterval: 30,
  bidirectionalSync: true,
  incrementalSync: true,
  conflictResolution: 'remote',
  batchSize: 50,
  retryAttempts: 3,
  retryDelay: 1000
};

// 为了兼容设置页面组件，我们添加一些扩展属性
interface ExtendedPreferences extends UserPreferences {
  autoSave: boolean;
  showNotifications: boolean;
  smartCategories: boolean;
  duplicateDetection: boolean;
  dataEncryption: boolean;
  anonymousStats: boolean;
  errorReporting: boolean;
  contentAnalysis: boolean;
}

const getExtendedPreferences = (prefs: UserPreferences): ExtendedPreferences => ({
  ...prefs,
  autoSave: prefs.feature_flags.auto_categorize,
  showNotifications: prefs.notifications.sync_success,
  smartCategories: prefs.feature_flags.auto_categorize,
  duplicateDetection: prefs.feature_flags.duplicate_detection,
  dataEncryption: true, // 从隐私设置映射
  anonymousStats: false, // 从隐私设置映射
  errorReporting: true, // 从隐私设置映射
  contentAnalysis: prefs.feature_flags.ai_suggestions
});

const updateUserPreferencesFromExtended = (
  current: UserPreferences, 
  extended: Partial<ExtendedPreferences>
): UserPreferences => {
  const updated = { ...current };
  
  if (extended.autoSave !== undefined) {
    updated.feature_flags.auto_categorize = extended.autoSave;
  }
  if (extended.showNotifications !== undefined) {
    updated.notifications.sync_success = extended.showNotifications;
    updated.notifications.sync_failure = extended.showNotifications;
  }
  if (extended.smartCategories !== undefined) {
    updated.feature_flags.auto_categorize = extended.smartCategories;
  }
  if (extended.duplicateDetection !== undefined) {
    updated.feature_flags.duplicate_detection = extended.duplicateDetection;
  }
  if (extended.contentAnalysis !== undefined) {
    updated.feature_flags.ai_suggestions = extended.contentAnalysis;
  }
  if (extended.theme !== undefined) {
    updated.theme = extended.theme as 'light' | 'dark' | 'auto';
  }
  if (extended.language !== undefined) {
    updated.language = extended.language as 'zh-CN' | 'en-US';
  }
  
  return updated;
};

export const useConfigStore = create<ConfigState>()(
  persist(
    (set, get) => ({
      preferences: defaultPreferences,
      privacySettings: defaultPrivacySettings,
      syncConfig: defaultSyncConfig,
      feishuConfig: null,

      updatePreferences: (updates) => {
        set((state) => {
          const currentExtended = getExtendedPreferences(state.preferences);
          const updatedExtended = { ...currentExtended, ...updates };
          const updatedPreferences = updateUserPreferencesFromExtended(
            state.preferences,
            updatedExtended
          );
          
          return {
            preferences: {
              ...updatedPreferences,
              ...Object.fromEntries(
                Object.entries(updates).filter(([key]) => 
                  !['autoSave', 'showNotifications', 'smartCategories', 'duplicateDetection', 
                    'dataEncryption', 'anonymousStats', 'errorReporting', 'contentAnalysis'].includes(key)
                )
              ) as Partial<UserPreferences>
            }
          };
        });
        get().saveConfig();
      },

      updatePrivacySettings: (updates) => {
        set((state) => ({
          privacySettings: { ...state.privacySettings, ...updates }
        }));
        get().saveConfig();
      },

      updateSyncConfig: (updates) => {
        set((state) => ({
          syncConfig: { ...state.syncConfig, ...updates }
        }));
        get().saveConfig();
      },

      updateFeishuConfig: (config) => {
        set((state) => ({
          feishuConfig: state.feishuConfig 
            ? { ...state.feishuConfig, ...config }
            : config as FeishuConfig
        }));
        get().saveConfig();
      },

      loadConfig: async () => {
        try {
          const [preferences, privacySettings, syncConfig, feishuConfig] = await Promise.all([
            StorageManager.get('user_preferences'),
            StorageManager.get('privacy_settings'),
            StorageManager.get('sync_config'),
            StorageManager.get('feishu_config')
          ]);

          set({
            preferences: preferences || defaultPreferences,
            privacySettings: privacySettings || defaultPrivacySettings,
            syncConfig: syncConfig || defaultSyncConfig,
            feishuConfig: feishuConfig || null
          });
        } catch (error) {
          console.error('Failed to load config:', error);
        }
      },

      saveConfig: async () => {
        try {
          const { preferences, privacySettings, syncConfig, feishuConfig } = get();
          
          await Promise.all([
            StorageManager.set('user_preferences', preferences),
            StorageManager.set('privacy_settings', privacySettings),
            StorageManager.set('sync_config', syncConfig),
            feishuConfig ? StorageManager.set('feishu_config', feishuConfig) : Promise.resolve()
          ]);
        } catch (error) {
          console.error('Failed to save config:', error);
        }
      },

      resetConfig: async () => {
        set({
          preferences: defaultPreferences,
          privacySettings: defaultPrivacySettings,
          syncConfig: defaultSyncConfig,
          feishuConfig: null
        });
        
        await get().saveConfig();
      }
    }),
    {
      name: 'feishu-bookmark-config',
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
      }
    }
  )
);

// 为设置页面提供兼容的接口
export const useConfigStoreWithExtended = () => {
  const store = useConfigStore();
  
  return {
    ...store,
    preferences: getExtendedPreferences(store.preferences)
  };
};