export interface UserPreferences {
  default_tags: string[];        // 默认标签
  quick_tags: string[];          // 快速标签
  excluded_domains: string[];    // 排除域名
  hotkeys: Record<string, string>; // 快捷键配置
  theme: 'light' | 'dark' | 'auto';
  language: 'zh-CN' | 'en-US';
  
  // 界面设置
  ui_preferences: {
    popup_width: number;
    popup_height: number;
    show_favicon: boolean;
    show_preview: boolean;
    compact_mode: boolean;
    items_per_page: number;
  };
  
  // 功能设置
  feature_flags: {
    ai_suggestions: boolean;
    auto_categorize: boolean;
    duplicate_detection: boolean;
    reading_time_estimation: boolean;
    offline_mode: boolean;
  };
  
  // 通知设置
  notifications: {
    sync_success: boolean;
    sync_failure: boolean;
    daily_summary: boolean;
    weekly_report: boolean;
  };
}

export interface PrivacySettings {
  data_retention_days: number;      // 数据保留天数
  auto_delete_failed: boolean;      // 自动删除失效链接
  exclude_incognito: boolean;       // 排除隐身模式
  anonymize_analytics: boolean;     // 匿名化统计
  local_only_mode: boolean;         // 仅本地模式
  encrypt_sensitive_data: boolean;  // 加密敏感数据
  
  // 数据共享设置
  data_sharing: {
    usage_analytics: boolean;
    error_reporting: boolean;
    feature_usage: boolean;
  };
}

export interface UserProfile {
  user_id: string;
  username?: string;
  email?: string;
  avatar_url?: string;
  created_at: string;
  last_active: string;
  
  // 使用统计
  statistics: {
    total_bookmarks: number;
    bookmarks_this_month: number;
    most_used_tags: string[];
    favorite_categories: string[];
    sync_frequency: number;
  };
  
  // 设备信息
  devices: DeviceInfo[];
}

export interface DeviceInfo {
  device_id: string;
  name: string;
  browser: string;
  os: string;
  last_sync: string;
  bookmark_count: number;
  is_current: boolean;
}

export interface UserSession {
  session_id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  device_info: DeviceInfo;
  is_active: boolean;
}

export interface UserActivity {
  activity_id: string;
  user_id: string;
  type: 'bookmark_created' | 'bookmark_updated' | 'bookmark_deleted' | 'sync_completed' | 'settings_changed';
  details: Record<string, any>;
  timestamp: string;
  device_info: DeviceInfo;
}