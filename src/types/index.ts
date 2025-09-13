// 导出所有类型定义
export * from './bookmark';
export * from './sync';
export * from './feishu';
export * from './user';
export * from './search';
export * from './ai';
export * from './config';

// 通用类型定义
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  code?: number;
  message?: string;
  timestamp: string;
}

export interface PaginationParams {
  page: number;
  page_size: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginationResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface OperationResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: ValidationError[];
  duration?: number;
  timestamp: string;
}

// 浏览器相关类型
export interface TabInfo {
  id: number;
  url: string;
  title: string;
  favicon?: string;
  active: boolean;
  incognito: boolean;
}

export interface ContextMenuInfo {
  menuItemId: string;
  selectionText?: string;
  pageUrl: string;
  frameUrl?: string;
  linkUrl?: string;
}

// 存储相关类型
export interface StorageQuota {
  used: number;
  available: number;
  total: number;
  percentage: number;
}

export interface StorageStats {
  bookmarks_count: number;
  total_size: number;
  average_size: number;
  largest_item: number;
  storage_quota: StorageQuota;
}

// 通知相关类型
export interface NotificationOptions {
  type: 'basic' | 'image' | 'list' | 'progress';
  iconUrl?: string;
  title: string;
  message: string;
  contextMessage?: string;
  priority?: number;
  eventTime?: number;
  buttons?: Array<{
    title: string;
    iconUrl?: string;
  }>;
  imageUrl?: string;
  items?: Array<{
    title: string;
    message: string;
  }>;
  progress?: number;
  isClickable?: boolean;
  requireInteraction?: boolean;
  silent?: boolean;
}

// 性能监控类型
export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface MemoryUsage {
  used_heap_size: number;
  total_heap_size: number;
  heap_size_limit: number;
  percentage: number;
}

// 错误处理类型
export interface ErrorInfo {
  code: string;
  message: string;
  stack?: string;
  timestamp: string;
  user_agent?: string;
  url?: string;
  user_id?: string;
  session_id?: string;
  additional_data?: Record<string, any>;
}

export interface ErrorReport {
  error: ErrorInfo;
  context: {
    action: string;
    component: string;
    props?: Record<string, any>;
    state?: Record<string, any>;
  };
  user_feedback?: string;
}

// 事件类型
export interface CustomEvent<T = any> {
  type: string;
  payload: T;
  timestamp: string;
  source: string;
  metadata?: Record<string, any>;
}

// 配置类型
export interface AppConfig {
  version: string;
  build_time: string;
  environment: 'development' | 'production' | 'staging';
  api_endpoints: {
    feishu_base_url: string;
    ai_service_url?: string;
    analytics_url?: string;
  };
  feature_flags: Record<string, boolean>;
  limits: {
    max_bookmarks: number;
    max_tags_per_bookmark: number;
    max_tag_length: number;
    max_remark_length: number;
    sync_batch_size: number;
    request_timeout: number;
  };
}