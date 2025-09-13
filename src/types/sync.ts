export interface SyncConfig {
  auto_sync: boolean;            // 自动同步
  sync_interval: number;         // 同步间隔(分钟)
  batch_size: number;            // 批量同步大小
  conflict_resolution: 'local' | 'remote' | 'manual'; // 冲突解决策略
  last_sync_time?: string;       // 最后同步时间
  sync_on_startup: boolean;      // 启动时同步
  retry_failed: boolean;         // 重试失败项
  max_retries: number;           // 最大重试次数
}

export interface SyncOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  bookmark_id: string;
  data?: any;
  timestamp: string;
  retry_count?: number;
  error_message?: string;
}

export interface SyncResult {
  success: boolean;
  synced_count: number;
  failed_count: number;
  conflict_count: number;
  errors: SyncError[];
  conflicts: BookmarkConflict[];
  duration: number; // 同步耗时(毫秒)
}

export interface SyncError {
  operation_id: string;
  bookmark_id: string;
  error_code: string;
  error_message: string;
  timestamp: string;
  retry_count: number;
}

export interface SyncStatus {
  is_syncing: boolean;
  last_sync_time?: string;
  next_sync_time?: string;
  pending_operations: number;
  failed_operations: number;
  sync_progress?: {
    total: number;
    completed: number;
    current_operation: string;
  };
}

export interface SyncBatch {
  id: string;
  operations: SyncOperation[];
  created_at: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

export interface SyncMetrics {
  total_syncs: number;
  successful_syncs: number;
  failed_syncs: number;
  average_duration: number;
  last_24h_syncs: number;
  data_transferred: number; // 字节数
}

import type { BookmarkConflict } from './bookmark';