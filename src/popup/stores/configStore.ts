import { create } from 'zustand';
import type { UserPreferences, PrivacySettings } from '@/types';

interface ConfigStore {
  // 配置状态
  config: {
    user_preferences: UserPreferences;
    privacy_settings: PrivacySettings;
  };
  
  isLoading: boolean;
  error: string | null;
  
  // 操作
  loadConfig: () => Promise<void>;
  updateUserPreferences: (preferences: Partial<UserPreferences>) => Promise<void>;
  updatePrivacySettings: (settings: Partial<PrivacySettings>) => Promise<void>;
  resetToDefaults: () => Promise<void>;
  
  // 便捷方法
  getQuickTags: () => string[];
  getDefaultTags: () => string[];
  getExcludedDomains: () => string[];
  isFeatureEnabled: (feature: string) => boolean;
}

const defaultUserPreferences: UserPreferences = {
  default_tags: [],
  quick_tags: ['工作', '学习', '工具', '参考'],
  excluded_domains: ['localhost', '127.0.0.1'],
  hotkeys: {
    'save-bookmark': 'Ctrl+Shift+S',
    'quick-save': 'Ctrl+Shift+Q'
  },
  theme: 'auto',
  language: 'zh-CN',
  
  ui_preferences: {
    popup_width: 320,
    popup_height: 480,
    show_favicon: true,
    show_preview: true,
    compact_mode: false,
    items_per_page: 20
  },
  
  feature_flags: {
    ai_suggestions: false,
    auto_categorize: false,
    duplicate_detection: true,
    reading_time_estimation: true,
    offline_mode: true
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

export const useConfigStore = create<ConfigStore>((set, get) => ({
  // 初始状态
  config: {
    user_preferences: defaultUserPreferences,
    privacy_settings: defaultPrivacySettings
  },
  
  isLoading: false,
  error: null,

  // 加载配置
  loadConfig: async () => {
    set({ isLoading: true, error: null });
    
    try {
      // 并行加载用户偏好和隐私设置
      const [userPrefResponse, privacyResponse] = await Promise.all([
        chrome.runtime.sendMessage({
          type: 'GET_CONFIG',
          payload: { key: 'user_preferences' }
        }),
        chrome.runtime.sendMessage({
          type: 'GET_CONFIG',
          payload: { key: 'privacy_settings' }
        })
      ]);

      const userPreferences = userPrefResponse.success && userPrefResponse.data 
        ? { ...defaultUserPreferences, ...userPrefResponse.data }
        : defaultUserPreferences;

      const privacySettings = privacyResponse.success && privacyResponse.data
        ? { ...defaultPrivacySettings, ...privacyResponse.data }
        : defaultPrivacySettings;

      set({
        config: {
          user_preferences: userPreferences,
          privacy_settings: privacySettings
        },
        isLoading: false
      });

    } catch (error) {
      console.error('Error loading config:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to load config',
        isLoading: false
      });
    }
  },

  // 更新用户偏好
  updateUserPreferences: async (preferenceUpdates) => {
    try {
      const currentPreferences = get().config.user_preferences;
      const newPreferences = { ...currentPreferences, ...preferenceUpdates };

      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_CONFIG',
        payload: {
          key: 'user_preferences',
          value: newPreferences
        }
      });

      if (response.success) {
        set({
          config: {
            ...get().config,
            user_preferences: newPreferences
          }
        });
      } else {
        throw new Error(response.error || 'Failed to update user preferences');
      }
    } catch (error) {
      console.error('Error updating user preferences:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to update preferences' });
      throw error;
    }
  },

  // 更新隐私设置
  updatePrivacySettings: async (settingUpdates) => {
    try {
      const currentSettings = get().config.privacy_settings;
      const newSettings = { ...currentSettings, ...settingUpdates };

      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_CONFIG',
        payload: {
          key: 'privacy_settings',
          value: newSettings
        }
      });

      if (response.success) {
        set({
          config: {
            ...get().config,
            privacy_settings: newSettings
          }
        });
      } else {
        throw new Error(response.error || 'Failed to update privacy settings');
      }
    } catch (error) {
      console.error('Error updating privacy settings:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to update settings' });
      throw error;
    }
  },

  // 重置为默认值
  resetToDefaults: async () => {
    try {
      const resetConfig = {
        user_preferences: defaultUserPreferences,
        privacy_settings: defaultPrivacySettings
      };

      const [userPrefResponse, privacyResponse] = await Promise.all([
        chrome.runtime.sendMessage({
          type: 'UPDATE_CONFIG',
          payload: {
            key: 'user_preferences',
            value: defaultUserPreferences
          }
        }),
        chrome.runtime.sendMessage({
          type: 'UPDATE_CONFIG',
          payload: {
            key: 'privacy_settings',
            value: defaultPrivacySettings
          }
        })
      ]);

      if (userPrefResponse.success && privacyResponse.success) {
        set({ config: resetConfig });
      } else {
        throw new Error('Failed to reset configuration');
      }
    } catch (error) {
      console.error('Error resetting config:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to reset config' });
      throw error;
    }
  },

  // 获取快速标签
  getQuickTags: () => {
    return get().config.user_preferences.quick_tags || [];
  },

  // 获取默认标签
  getDefaultTags: () => {
    return get().config.user_preferences.default_tags || [];
  },

  // 获取排除域名
  getExcludedDomains: () => {
    return get().config.user_preferences.excluded_domains || [];
  },

  // 检查功能是否启用
  isFeatureEnabled: (feature: string) => {
    const featureFlags = get().config.user_preferences.feature_flags;
    return featureFlags ? featureFlags[feature as keyof typeof featureFlags] || false : false;
  }
}));