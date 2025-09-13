/**
 * 配置相关类型定义
 */

export interface SyncConfig {
  auto_sync: boolean;
  sync_interval: number;
  batch_size: number;
  conflict_resolution: 'manual' | 'local_wins' | 'remote_wins' | 'merge';
  sync_on_startup: boolean;
  retry_failed: boolean;
  max_retries: number;
}

export interface SyncStatus {
  is_syncing: boolean;
  last_sync_time?: string;
  next_sync_time?: string;
  pending_operations: number;
  failed_operations: number;
  sync_start_time?: string;
}

export interface ExtendedUserPreferences extends UserPreferences {
  dataEncryption: boolean;
  anonymousStats: boolean;
  errorReporting: boolean;
  contentAnalysis: boolean;
}

// Re-export from user types
export type { UserPreferences, PrivacySettings } from './user';