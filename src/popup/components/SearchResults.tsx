import React from 'react';
import { Search, Tag, Clock, ExternalLink } from 'lucide-react';
import { useSearchStore } from '../../stores/search';
import { BookmarkCard } from './BookmarkCard';

interface SearchResultsProps {
  className?: string;
}

export const SearchResults: React.FC<SearchResultsProps> = ({ className = '' }) => {
  const { query, results, totalResults, isSearching } = useSearchStore();

  // 如果没有查询，不显示搜索结果
  if (!query && !isSearching) {
    return null;
  }

  // 搜索中状态
  if (isSearching) {
    return (
      <div className={`p-6 text-center ${className}`}>
        <div className="inline-flex items-center space-x-2 text-gray-600">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
          <span>搜索中...</span>
        </div>
      </div>
    );
  }

  // 无结果状态
  if (results.length === 0) {
    return (
      <div className={`p-6 text-center ${className}`}>
        <div className="max-w-sm mx-auto">
          <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">未找到相关书签</h3>
          <p className="text-gray-500 text-sm mb-4">
            尝试使用不同的关键词或调整筛选条件
          </p>
          <div className="text-xs text-gray-400">
            搜索词："{query}"
          </div>
        </div>
      </div>
    );
  }

  // 有结果状态
  return (
    <div className={className}>
      {/* 结果统计 */}
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Search className="w-4 h-4" />
            <span>找到 {totalResults} 个结果</span>
            {query && (
              <span className="text-gray-400">
                关于 "<span className="font-medium text-gray-600">{query}</span>"
              </span>
            )}
          </div>
          
          <div className="text-xs text-gray-400">
            按相关性排序
          </div>
        </div>
      </div>

      {/* 搜索结果列表 */}
      <div className="divide-y divide-gray-100">
        {results.map((result, index) => (
          <SearchResultItem 
            key={result.bookmark.id} 
            result={result} 
            index={index}
          />
        ))}
      </div>
    </div>
  );
};

interface SearchResultItemProps {
  result: {
    bookmark: any;
    score: number;
    matches: string[];
  };
  index: number;
}

const SearchResultItem: React.FC<SearchResultItemProps> = ({ result, index }) => {
  const { bookmark, matches, score } = result;

  const getMatchBadges = () => {
    const badgeMap = {
      title: { label: '标题', className: 'bg-blue-100 text-blue-700' },
      tags: { label: '标签', className: 'bg-green-100 text-green-700' },
      remark: { label: '备注', className: 'bg-yellow-100 text-yellow-700' },
      url: { label: 'URL', className: 'bg-gray-100 text-gray-700' }
    };

    return matches.map(match => badgeMap[match as keyof typeof badgeMap]).filter(Boolean);
  };

  const matchBadges = getMatchBadges();

  return (
    <div className="p-4 hover:bg-gray-50 transition-colors">
      <div className="space-y-3">
        {/* 书签标题和链接 */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-medium text-gray-900 truncate">
              {bookmark.title}
            </h3>
            <p className="text-xs text-gray-500 truncate mt-1">
              {bookmark.url}
            </p>
          </div>
          
          <div className="flex items-center space-x-2 ml-3">
            {/* 相关性分数（开发模式显示） */}
            {process.env.NODE_ENV === 'development' && (
              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded">
                {Math.round(score)}
              </span>
            )}
            
            <button
              onClick={() => window.open(bookmark.url, '_blank')}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
              title="在新标签页打开"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 备注 */}
        {bookmark.remark && (
          <p className="text-sm text-gray-600 line-clamp-2">
            {bookmark.remark}
          </p>
        )}

        {/* 标签和元信息 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {/* 标签 */}
            {bookmark.tags.length > 0 && (
              <div className="flex items-center space-x-1">
                <Tag className="w-3 h-3 text-gray-400" />
                <div className="flex flex-wrap gap-1">
                  {bookmark.tags.slice(0, 3).map((tag: string) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                  {bookmark.tags.length > 3 && (
                    <span className="text-xs text-gray-400">
                      +{bookmark.tags.length - 3}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {/* 匹配标识 */}
            {matchBadges.length > 0 && (
              <div className="flex space-x-1">
                {matchBadges.map((badge, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center px-1.5 py-0.5 text-xs rounded ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                ))}
              </div>
            )}

            {/* 创建时间 */}
            <div className="flex items-center space-x-1 text-xs text-gray-400">
              <Clock className="w-3 h-3" />
              <span>
                {new Date(bookmark.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </div>
          </div>
        </div>

        {/* 优先级指示器 */}
        {bookmark.priority && bookmark.priority !== 'medium' && (
          <div className="flex items-center space-x-1">
            <div
              className={`w-2 h-2 rounded-full ${
                bookmark.priority === 'high'
                  ? 'bg-red-400'
                  : bookmark.priority === 'low'
                  ? 'bg-green-400'
                  : 'bg-yellow-400'
              }`}
            />
            <span className="text-xs text-gray-500 capitalize">
              {bookmark.priority === 'high' ? '高优先级' : 
               bookmark.priority === 'low' ? '低优先级' : '中等优先级'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};