import React from 'react';
import { X, Tag, Calendar, Star, FileText, Globe } from 'lucide-react';
import { useSearchStore } from '../../stores/search';
import type { BookmarkPriority, ContentType } from '../../types';

interface FilterPanelProps {
  className?: string;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  className = ''
}) => {
  const {
    filters,
    setFilters,
    allTags,
    popularTags,
    clearSearch
  } = useSearchStore();

  const toggleTag = (tag: string) => {
    const currentTags = filters.tags || [];
    if (currentTags.includes(tag)) {
      setFilters({ tags: currentTags.filter(t => t !== tag) });
    } else {
      setFilters({ tags: [...currentTags, tag] });
    }
  };

  const handlePriorityChange = (priority: BookmarkPriority | undefined) => {
    setFilters({ priority });
  };

  const handleContentTypeChange = (contentType: ContentType | undefined) => {
    setFilters({ contentType });
  };

  const handleDateRangeChange = (dateRange: string | undefined) => {
    setFilters({ dateRange });
  };

  const handleRemarkFilterChange = (hasRemark: boolean | undefined) => {
    setFilters({ hasRemark });
  };

  const clearAllFilters = () => {
    clearSearch();
  };

  const hasActiveFilters = !!(
    (filters.tags && filters.tags.length > 0) ||
    filters.priority ||
    filters.contentType ||
    filters.hasRemark !== undefined ||
    filters.dateRange
  );

  return (
    <div className={`fade-in bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-gray-700 flex items-center space-x-2">
          <Tag className="w-4 h-4" />
          <span>筛选条件</span>
        </h4>
        
        {hasActiveFilters && (
          <button
            onClick={clearAllFilters}
            className="text-xs text-blue-600 hover:text-blue-800 flex items-center space-x-1"
          >
            <X className="w-3 h-3" />
            <span>清除全部</span>
          </button>
        )}
      </div>

      {/* Priority Filter */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-2">优先级</label>
        <div className="flex flex-wrap gap-2">
          {[
            { value: undefined, label: '全部', icon: null },
            { value: 'high', label: '高', icon: Star },
            { value: 'medium', label: '中', icon: Star },
            { value: 'low', label: '低', icon: Star }
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value || 'all'}
              onClick={() => handlePriorityChange(value as BookmarkPriority | undefined)}
              className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                filters.priority === value
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {Icon && <Icon className="w-3 h-3 mr-1" />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Type Filter */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-2">内容类型</label>
        <div className="flex flex-wrap gap-2">
          {[
            { value: undefined, label: '全部', icon: Globe },
            { value: 'article', label: '文章', icon: FileText },
            { value: 'video', label: '视频', icon: FileText },
            { value: 'tool', label: '工具', icon: FileText },
            { value: 'documentation', label: '文档', icon: FileText }
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value || 'all'}
              onClick={() => handleContentTypeChange(value as ContentType | undefined)}
              className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                filters.contentType === value
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3 h-3 mr-1" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Date Range Filter */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-2">时间范围</label>
        <div className="flex flex-wrap gap-2">
          {[
            { value: undefined, label: '全部' },
            { value: 'today', label: '今天' },
            { value: 'week', label: '本周' },
            { value: 'month', label: '本月' },
            { value: 'year', label: '今年' }
          ].map(({ value, label }) => (
            <button
              key={value || 'all'}
              onClick={() => handleDateRangeChange(value)}
              className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                filters.dateRange === value
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Calendar className="w-3 h-3 mr-1" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Remark Filter */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-2">备注</label>
        <div className="flex flex-wrap gap-2">
          {[
            { value: undefined, label: '全部' },
            { value: true, label: '有备注' },
            { value: false, label: '无备注' }
          ].map(({ value, label }) => (
            <button
              key={label}
              onClick={() => handleRemarkFilterChange(value)}
              className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                filters.hasRemark === value
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <FileText className="w-3 h-3 mr-1" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-2">标签</label>
        {popularTags.length > 0 ? (
          <div>
            <div className="flex flex-wrap gap-1 mb-2">
              {popularTags.slice(0, 10).map((tag) => (
                <button
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                    filters.tags?.includes(tag)
                      ? 'bg-blue-100 text-blue-700 border border-blue-200'
                      : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
            
            {popularTags.length > 10 && (
              <p className="text-xs text-gray-500">
                还有 {popularTags.length - 10} 个标签...
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-500 text-center py-2">
            暂无可用标签
          </p>
        )}

        {/* Selected Tags Summary */}
        {filters.tags && filters.tags.length > 0 && (
          <div className="pt-2 border-t border-gray-200 mt-2">
            <p className="text-xs text-gray-600">
              已选择 {filters.tags.length} 个标签：
              <span className="ml-1 text-blue-600">
                {filters.tags.join(', ')}
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};