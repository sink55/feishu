import React, { useState, useMemo } from 'react';
import { Search, Filter, MoreVertical, ExternalLink, Edit3, Trash2, Copy, Star } from 'lucide-react';
import { BookmarkCard } from './BookmarkCard';
import { SearchBar } from './SearchBar';
import { FilterPanel } from './FilterPanel';
import type { BookmarkItem } from '@/types';

interface BookmarkListProps {
  bookmarks: BookmarkItem[];
  searchQuery: string;
  selectedTags: string[];
  onSearchChange: (query: string) => void;
  onTagsChange: (tags: string[]) => void;
}

export const BookmarkList: React.FC<BookmarkListProps> = ({
  bookmarks,
  searchQuery,
  selectedTags,
  onSearchChange,
  onTagsChange
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'created_at' | 'updated_at' | 'title' | 'access_count'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // 过滤和排序书签
  const filteredAndSortedBookmarks = useMemo(() => {
    let filtered = [...bookmarks];

    // 应用搜索
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(bookmark =>
        bookmark.title.toLowerCase().includes(query) ||
        bookmark.url.toLowerCase().includes(query) ||
        bookmark.remark.toLowerCase().includes(query) ||
        bookmark.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }

    // 应用标签筛选
    if (selectedTags.length > 0) {
      filtered = filtered.filter(bookmark =>
        selectedTags.some(tag => bookmark.tags.includes(tag))
      );
    }

    // 应用排序
    filtered.sort((a, b) => {
      let aValue: any = a[sortBy];
      let bValue: any = b[sortBy];

      // 处理日期字段
      if (sortBy.includes('_at')) {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      // 处理字符串字段
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [bookmarks, searchQuery, selectedTags, sortBy, sortOrder]);

  const handleBookmarkAction = async (action: string, bookmark: BookmarkItem) => {
    switch (action) {
      case 'open':
        await chrome.tabs.create({ url: bookmark.url });
        break;
      case 'copy':
        await navigator.clipboard.writeText(bookmark.url);
        break;
      case 'edit':
        // TODO: 实现编辑功能
        break;
      case 'delete':
        // TODO: 实现删除功能
        break;
    }
  };

  // 获取所有可用标签
  const allTags = useMemo(() => {
    const tags = bookmarks.flatMap(bookmark => bookmark.tags);
    return Array.from(new Set(tags)).sort();
  }, [bookmarks]);

  return (
    <div className="flex flex-col h-full">
      {/* Search and Filter Bar */}
      <div className="popup-padding border-b border-gray-200 space-y-2">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="搜索书签..."
        />
        
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-ghost text-xs flex items-center space-x-1 ${
              showFilters ? 'bg-gray-100' : ''
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>筛选</span>
            {selectedTags.length > 0 && (
              <span className="bg-blue-100 text-blue-700 px-1 rounded text-xs">
                {selectedTags.length}
              </span>
            )}
          </button>

          <select
            value={`${sortBy}-${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split('-');
              setSortBy(field as typeof sortBy);
              setSortOrder(order as typeof sortOrder);
            }}
            className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
          >
            <option value="created_at-desc">创建时间 ↓</option>
            <option value="created_at-asc">创建时间 ↑</option>
            <option value="updated_at-desc">更新时间 ↓</option>
            <option value="updated_at-asc">更新时间 ↑</option>
            <option value="title-asc">标题 A-Z</option>
            <option value="title-desc">标题 Z-A</option>
            <option value="access_count-desc">访问次数 ↓</option>
            <option value="access_count-asc">访问次数 ↑</option>
          </select>
        </div>

        {showFilters && (
          <FilterPanel
            allTags={allTags}
            selectedTags={selectedTags}
            onTagsChange={onTagsChange}
            onClearFilters={() => {
              onTagsChange([]);
              onSearchChange('');
            }}
          />
        )}
      </div>

      {/* Bookmark List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {filteredAndSortedBookmarks.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {bookmarks.length === 0 ? (
              <div>
                <p className="text-sm mb-2">还没有保存任何书签</p>
                <p className="text-xs text-gray-400">点击上方的"快速保存"开始收藏</p>
              </div>
            ) : (
              <div>
                <p className="text-sm mb-2">没有找到匹配的书签</p>
                <p className="text-xs text-gray-400">尝试修改搜索条件或清除筛选</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1 p-2">
            {filteredAndSortedBookmarks.map((bookmark) => (
              <BookmarkCard
                key={bookmark.id}
                bookmark={bookmark}
                onAction={(action) => handleBookmarkAction(action, bookmark)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Summary */}
      {filteredAndSortedBookmarks.length > 0 && (
        <div className="popup-padding border-t border-gray-200 bg-gray-50">
          <p className="text-xs text-gray-600 text-center">
            {filteredAndSortedBookmarks.length === bookmarks.length 
              ? `共 ${bookmarks.length} 个书签`
              : `显示 ${filteredAndSortedBookmarks.length} / ${bookmarks.length} 个书签`
            }
          </p>
        </div>
      )}
    </div>
  );
};