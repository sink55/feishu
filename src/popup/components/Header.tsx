import React from 'react';
import { Settings, Wifi, WifiOff, Loader2, CheckCircle, AlertCircle, XCircle } from 'lucide-react';
import type { SyncStatus } from '@/types';

interface HeaderProps {
  syncStatus: SyncStatus;
  onOpenOptions: () => void;
}

export const Header: React.FC<HeaderProps> = ({ syncStatus, onOpenOptions }) => {
  const getSyncStatusIcon = () => {
    if (syncStatus.is_syncing) {
      return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    }
    
    if (syncStatus.failed_operations > 0) {
      return <XCircle className="w-4 h-4 text-red-500" />;
    }
    
    if (syncStatus.pending_operations > 0) {
      return <AlertCircle className="w-4 h-4 text-yellow-500" />;
    }
    
    return <CheckCircle className="w-4 h-4 text-green-500" />;
  };

  const getSyncStatusText = () => {
    if (syncStatus.is_syncing) {
      return '同步中...';
    }
    
    if (syncStatus.failed_operations > 0) {
      return `${syncStatus.failed_operations} 项同步失败`;
    }
    
    if (syncStatus.pending_operations > 0) {
      return `${syncStatus.pending_operations} 项待同步`;
    }
    
    if (syncStatus.last_sync_time) {
      const lastSync = new Date(syncStatus.last_sync_time);
      const now = new Date();
      const diffMinutes = Math.floor((now.getTime() - lastSync.getTime()) / (1000 * 60));
      
      if (diffMinutes < 1) return '刚刚同步';
      if (diffMinutes < 60) return `${diffMinutes}分钟前同步`;
      if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)}小时前同步`;
      return `${Math.floor(diffMinutes / 1440)}天前同步`;
    }
    
    return '未同步';
  };

  const isOnline = navigator.onLine;

  return (
    <header className="popup-padding border-b border-gray-200 bg-white">
      <div className="flex items-center justify-between">
        {/* Logo and Title */}
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
            <span className="text-white text-xs font-bold">飞</span>
          </div>
          <h1 className="text-sm font-semibold text-gray-900">飞书书签</h1>
        </div>

        {/* Status and Actions */}
        <div className="flex items-center space-x-2">
          {/* Network Status */}
          <div className="flex items-center">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-green-500" title="网络连接正常" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-500" title="网络连接断开" />
            )}
          </div>

          {/* Sync Status */}
          <div 
            className="flex items-center space-x-1 text-xs text-gray-600"
            title={getSyncStatusText()}
          >
            {getSyncStatusIcon()}
            <span className="hidden sm:inline">{getSyncStatusText()}</span>
          </div>

          {/* Settings Button */}
          <button
            onClick={onOpenOptions}
            className="btn-icon text-gray-500 hover:text-gray-700"
            title="打开设置"
            aria-label="打开设置"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sync Progress Bar */}
      {syncStatus.is_syncing && syncStatus.sync_progress && (
        <div className="mt-2">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{syncStatus.sync_progress.current_operation}</span>
            <span>{syncStatus.sync_progress.completed}/{syncStatus.sync_progress.total}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1">
            <div 
              className="bg-blue-600 h-1 rounded-full transition-all duration-300"
              style={{
                width: `${(syncStatus.sync_progress.completed / syncStatus.sync_progress.total) * 100}%`
              }}
            />
          </div>
        </div>
      )}
    </header>
  );
};