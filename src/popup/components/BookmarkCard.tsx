import React, { useState } from 'react';
import { ExternalLink, MoreVertical, Star, Clock, Eye, Copy, Edit3, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import type { BookmarkItem } from '@/types';

interface BookmarkCardProps {
  bookmark: BookmarkItem;
  onAction: (action: 'open' | 'copy' | 'edit' | 'delete') => void;
}

export const BookmarkCard: React.FC<BookmarkCardProps> = ({ bookmark, onAction }) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleAction = (action: 'open' | 'copy' | 'edit' | 'delete') => {
    setShowMenu(false);
    onAction(action);
  };

  const formatTimeAgo = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { 
        addSuffix: true, 
        locale: zhCN 
      });
    } catch {
      return '未知时间';
    }
  };

  const getSyncStatusColor = (status: string) => {
    switch (status) {
      case 'synced': return 'bg-green-500';
      case 'pending': return 'bg-yellow-500';
      case 'failed': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  const getSyncStatusText = (status: string) => {
    switch (status) {
      case 'synced': return '已同步';
      case 'pending': return '待同步';
      case 'failed': return '同步失败';
      default: return '未知状态';
    }
  };

  const getPriorityIcon = (priority: string) => {
    const className = "w-3 h-3";
    switch (priority) {
      case 'high':
        return <Star className={`${className} text-red-500 fill-current`} />;
      case 'medium':
        return <Star className={`${className} text-yellow-500`} />;
      case 'low':
        return <Star className={`${className} text-gray-400`} />;
      default:
        return null;
    }
  };

  return (
    <div className="card card-hover p-3 relative">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-start space-x-2 min-w-0 flex-1">
          {/* Favicon */}
          {bookmark.favicon && (
            <img 
              src={bookmark.favicon} 
              alt="" 
              className="w-4 h-4 mt-0.5 flex-shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          
          {/* Title and URL */}
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-medium text-gray-900 text-ellipsis-2 leading-tight">
              {bookmark.title}
            </h3>
            <p className="text-xs text-gray-500 truncate mt-0.5">
              {bookmark.url}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-1 flex-shrink-0">
          {/* Priority */}
          {getPriorityIcon(bookmark.priority)}
          
          {/* Sync Status */}
          <div 
            className={`status-dot ${getSyncStatusColor(bookmark.sync_status)}`}
            title={getSyncStatusText(bookmark.sync_status)}
          />
          
          {/* More Menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="btn-icon p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              aria-label="更多操作"
            >
              <MoreVertical className="w-3 h-3" />
            </button>
            
            {showMenu && (
              <>
                {/* Backdrop */}
                <div 
                  className="fixed inset-0 z-10"
                  onClick={() => setShowMenu(false)}
                />
                
                {/* Menu */}
                <div className="absolute right-0 top-full mt-1 w-32 bg-white border border-gray-200 rounded-lg shadow-lg z-20">
                  <button
                    onClick={() => handleAction('open')}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>打开</span>
                  </button>
                  <button
                    onClick={() => handleAction('copy')}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <Copy className="w-3 h-3" />
                    <span>复制链接</span>
                  </button>
                  <button
                    onClick={() => handleAction('edit')}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>编辑</span>
                  </button>
                  <div className="border-t border-gray-100" />
                  <button
                    onClick={() => handleAction('delete')}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-red-50 text-red-600 flex items-center space-x-2"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>删除</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Remark */}
      {bookmark.remark && (
        <p className="text-xs text-gray-600 mb-2 text-ellipsis-2">
          {bookmark.remark}
        </p>
      )}

      {/* Tags */}
      {bookmark.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {bookmark.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="tag text-xs">
              {tag}
            </span>
          ))}
          {bookmark.tags.length > 3 && (
            <span className="tag text-xs">
              +{bookmark.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-3">
          {/* Created Time */}
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{formatTimeAgo(bookmark.created_at)}</span>
          </div>
          
          {/* Access Count */}
          {bookmark.access_count > 0 && (
            <div className="flex items-center space-x-1">
              <Eye className="w-3 h-3" />
              <span>{bookmark.access_count}</span>
            </div>
          )}
        </div>

        {/* Quick Open */}
        <button
          onClick={() => handleAction('open')}
          className="text-blue-600 hover:text-blue-800 flex items-center space-x-1"
          title="打开链接"
        >
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>

      {/* Click to open */}
      <div 
        className="absolute inset-0 cursor-pointer"
        onClick={() => handleAction('open')}
      />
    </div>
  );
};