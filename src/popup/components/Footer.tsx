import React, { useState } from 'react';
import { RefreshCw, Download, Settings, BarChart3, Upload, Tag } from 'lucide-react';
import type { SyncStatus } from '@/types';

interface FooterProps {
  syncStatus: SyncStatus;
  bookmarkCount: number;
  onSync: () => void;
  onExport: () => void;
  onOpenTagManager?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  syncStatus,
  bookmarkCount,
  onSync,
  onExport,
  onOpenTagManager
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleSync = () => {
    setIsDropdownOpen(false);
    onSync();
  };

  const handleExport = () => {
    setIsDropdownOpen(false);
    onExport();
  };

  const canSync = !syncStatus.is_syncing && navigator.onLine;

  return (
    <footer className="popup-padding border-t border-gray-200 bg-gray-50">
      <div className="flex items-center justify-between">
        {/* Stats */}
        <div className="flex items-center space-x-3 text-xs text-gray-600">
          <div className="flex items-center space-x-1">
            <BarChart3 className="w-3 h-3" />
            <span>{bookmarkCount} 个书签</span>
          </div>
          
          {syncStatus.pending_operations > 0 && (
            <div className="flex items-center space-x-1 text-yellow-600">
              <Upload className="w-3 h-3" />
              <span>{syncStatus.pending_operations} 待同步</span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-2">
          {/* Sync Button */}
          <button
            onClick={handleSync}
            disabled={!canSync}
            className={`btn-icon ${
              canSync 
                ? 'text-blue-600 hover:text-blue-700 hover:bg-blue-50' 
                : 'text-gray-400 cursor-not-allowed'
            }`}
            title={canSync ? '立即同步' : syncStatus.is_syncing ? '同步中...' : '网络未连接'}
          >
            <RefreshCw className={`w-4 h-4 ${syncStatus.is_syncing ? 'animate-spin' : ''}`} />
          </button>

          {/* More Actions Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="btn-icon text-gray-600 hover:text-gray-700 hover:bg-gray-100"
              title="更多操作"
            >
              <Settings className="w-4 h-4" />
            </button>

            {isDropdownOpen && (
              <>
                {/* Backdrop */}
                <div 
                  className="fixed inset-0 z-10"
                  onClick={() => setIsDropdownOpen(false)}
                />
                
                {/* Dropdown Menu */}
                <div className="absolute bottom-full right-0 mb-2 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-20">
                  <button
                    onClick={handleExport}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出数据</span>
                  </button>
                  
                  {onOpenTagManager && (
                    <button
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onOpenTagManager();
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                    >
                      <Tag className="w-3 h-3" />
                      <span>标签管理</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setIsDropdownOpen(false);
                      chrome.tabs.create({
                        url: chrome.runtime.getURL('src/options/index.html')
                      });
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <Settings className="w-3 h-3" />
                    <span>设置</span>
                  </button>

                  <div className="border-t border-gray-100" />
                  
                  <button
                    onClick={() => {
                      setIsDropdownOpen(false);
                      chrome.tabs.create({
                        url: 'https://github.com/your-repo/feishu-bookmark-sync'
                      });
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 text-gray-600"
                  >
                    关于插件
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sync Status Details */}
      {(syncStatus.is_syncing || syncStatus.failed_operations > 0) && (
        <div className="mt-2 pt-2 border-t border-gray-200">
          {syncStatus.is_syncing && (
            <div className="flex items-center justify-center text-xs text-blue-600">
              <RefreshCw className="w-3 h-3 animate-spin mr-1" />
              <span>正在同步到飞书...</span>
            </div>
          )}
          
          {syncStatus.failed_operations > 0 && !syncStatus.is_syncing && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-red-600">
                {syncStatus.failed_operations} 项同步失败
              </span>
              <button
                onClick={handleSync}
                className="text-blue-600 hover:text-blue-700"
                disabled={!canSync}
              >
                重试
              </button>
            </div>
          )}
        </div>
      )}
    </footer>
  );
};