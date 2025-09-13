import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BookmarkItem, SearchFilters, SearchResult } from '../types';
import { StorageManager } from '../utils/storage';

interface SearchState {
  // 搜索状态
  query: string;
  filters: SearchFilters;
  results: SearchResult[];
  isSearching: boolean;
  totalResults: number;
  
  // 搜索历史
  searchHistory: string[];
  recentSearches: string[];
  
  // 标签相关
  allTags: string[];
  popularTags: string[];
  tagUsageCount: Record<string, number>;
  
  // 操作方法
  search: (query: string, filters?: Partial<SearchFilters>) => Promise<void>;
  clearSearch: () => void;
  setFilters: (filters: Partial<SearchFilters>) => void;
  addToHistory: (query: string) => void;
  clearHistory: () => void;
  updateTags: () => Promise<void>;
  getTagSuggestions: (input: string) => string[];
  searchByTag: (tag: string) => Promise<void>;
  
  // 数据加载
  loadSearchData: () => Promise<void>;
  saveSearchData: () => Promise<void>;
}

const defaultFilters: SearchFilters = {
  tags: [],
  priority: undefined,
  contentType: undefined,
  dateRange: undefined,
  hasRemark: undefined,
  domain: undefined
};

export const useSearchStore = create<SearchState>()(
  persist(
    (set, get) => ({
      query: '',
      filters: defaultFilters,
      results: [],
      isSearching: false,
      totalResults: 0,
      searchHistory: [],
      recentSearches: [],
      allTags: [],
      popularTags: [],
      tagUsageCount: {},

      search: async (query, filters = {}) => {
        set({ 
          isSearching: true, 
          query,
          filters: { ...get().filters, ...filters }
        });

        try {
          // 从存储中获取所有书签
          const bookmarks = await StorageManager.get('bookmarks') || [];
          const searchFilters = get().filters;
          
          // 执行搜索
          const results = await performSearch(bookmarks, query, searchFilters);
          
          set({
            results,
            totalResults: results.length,
            isSearching: false
          });

          // 添加到搜索历史
          if (query.trim()) {
            get().addToHistory(query.trim());
          }

        } catch (error) {
          console.error('Search failed:', error);
          set({
            results: [],
            totalResults: 0,
            isSearching: false
          });
        }
      },

      clearSearch: () => {
        set({
          query: '',
          filters: defaultFilters,
          results: [],
          totalResults: 0
        });
      },

      setFilters: (filters) => {
        const currentFilters = get().filters;
        const newFilters = { ...currentFilters, ...filters };
        set({ filters: newFilters });
        
        // 如果有查询，重新搜索
        const query = get().query;
        if (query) {
          get().search(query, newFilters);
        }
      },

      addToHistory: (query) => {
        const { searchHistory, recentSearches } = get();
        
        // 更新搜索历史
        const newHistory = [query, ...searchHistory.filter(h => h !== query)].slice(0, 100);
        
        // 更新最近搜索
        const newRecent = [query, ...recentSearches.filter(r => r !== query)].slice(0, 10);
        
        set({
          searchHistory: newHistory,
          recentSearches: newRecent
        });

        get().saveSearchData();
      },

      clearHistory: () => {
        set({
          searchHistory: [],
          recentSearches: []
        });
        get().saveSearchData();
      },

      updateTags: async () => {
        try {
          const bookmarks = await StorageManager.get('bookmarks') || [];
          const tagCount: Record<string, number> = {};
          const allTagsSet = new Set<string>();

          // 统计标签使用次数
          bookmarks.forEach((bookmark: BookmarkItem) => {
            bookmark.tags.forEach(tag => {
              allTagsSet.add(tag);
              tagCount[tag] = (tagCount[tag] || 0) + 1;
            });
          });

          const allTags = Array.from(allTagsSet);
          
          // 按使用次数排序，获取热门标签
          const popularTags = Object.entries(tagCount)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 20)
            .map(([tag]) => tag);

          set({
            allTags,
            popularTags,
            tagUsageCount: tagCount
          });

        } catch (error) {
          console.error('Failed to update tags:', error);
        }
      },

      getTagSuggestions: (input) => {
        const { allTags } = get();
        const lowerInput = input.toLowerCase();
        
        return allTags
          .filter(tag => tag.toLowerCase().includes(lowerInput))
          .sort((a, b) => {
            // 优先显示以输入开头的标签
            const aStarts = a.toLowerCase().startsWith(lowerInput);
            const bStarts = b.toLowerCase().startsWith(lowerInput);
            
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;
            
            // 然后按使用次数排序
            const aCount = get().tagUsageCount[a] || 0;
            const bCount = get().tagUsageCount[b] || 0;
            return bCount - aCount;
          })
          .slice(0, 10);
      },

      searchByTag: async (tag) => {
        await get().search('', { tags: [tag] });
      },

      loadSearchData: async () => {
        try {
          const [searchHistory, recentSearches] = await Promise.all([
            StorageManager.get('search_history'),
            StorageManager.get('recent_searches')
          ]);

          set({
            searchHistory: searchHistory || [],
            recentSearches: recentSearches || []
          });

          // 加载标签数据
          await get().updateTags();

        } catch (error) {
          console.error('Failed to load search data:', error);
        }
      },

      saveSearchData: async () => {
        try {
          const { searchHistory, recentSearches } = get();
          
          await Promise.all([
            StorageManager.set('search_history', searchHistory),
            StorageManager.set('recent_searches', recentSearches)
          ]);

        } catch (error) {
          console.error('Failed to save search data:', error);
        }
      }
    }),
    {
      name: 'feishu-bookmark-search',
      storage: {
        getItem: async (name) => {
          const value = await StorageManager.get(name);
          return value ? JSON.stringify(value) : null;
        },
        setItem: async (name, value) => {
          await StorageManager.set(name, JSON.parse(value));
        },
        removeItem: async (name) => {
          await StorageManager.remove(name);
        }
      },
      // 只持久化历史数据
      partialize: (state) => ({
        searchHistory: state.searchHistory,
        recentSearches: state.recentSearches
      })
    }
  )
);

// 搜索算法实现
async function performSearch(
  bookmarks: BookmarkItem[], 
  query: string, 
  filters: SearchFilters
): Promise<SearchResult[]> {
  const results: SearchResult[] = [];
  const queryWords = query.toLowerCase().split(/\s+/).filter(word => word.length > 0);

  for (const bookmark of bookmarks) {
    const score = calculateRelevanceScore(bookmark, queryWords, filters);
    
    if (score > 0) {
      results.push({
        bookmark,
        score,
        matches: findMatches(bookmark, queryWords)
      });
    }
  }

  // 按相关性得分排序
  return results.sort((a, b) => b.score - a.score);
}

function calculateRelevanceScore(
  bookmark: BookmarkItem, 
  queryWords: string[], 
  filters: SearchFilters
): number {
  let score = 0;

  // 如果没有查询词且没有过滤器，显示所有结果
  if (queryWords.length === 0 && !hasActiveFilters(filters)) {
    return 1;
  }

  // 应用过滤器
  if (!matchesFilters(bookmark, filters)) {
    return 0;
  }

  // 如果只有过滤器没有查询词，返回基础分数
  if (queryWords.length === 0) {
    return 1;
  }

  // 计算查询词匹配分数
  const titleLower = bookmark.title.toLowerCase();
  const remarkLower = (bookmark.remark || '').toLowerCase();
  const urlLower = bookmark.url.toLowerCase();
  const tagsLower = bookmark.tags.map(tag => tag.toLowerCase());

  queryWords.forEach(word => {
    // 标题匹配（权重最高）
    if (titleLower.includes(word)) {
      score += titleLower.startsWith(word) ? 100 : 50;
    }

    // 标签匹配
    tagsLower.forEach(tag => {
      if (tag.includes(word)) {
        score += tag === word ? 80 : 40;
      }
    });

    // 备注匹配
    if (remarkLower.includes(word)) {
      score += 30;
    }

    // URL匹配
    if (urlLower.includes(word)) {
      score += 20;
    }
  });

  return score;
}

function matchesFilters(bookmark: BookmarkItem, filters: SearchFilters): boolean {
  // 标签过滤
  if (filters.tags && filters.tags.length > 0) {
    const hasMatchingTag = filters.tags.some(filterTag => 
      bookmark.tags.some(bookmarkTag => 
        bookmarkTag.toLowerCase().includes(filterTag.toLowerCase())
      )
    );
    if (!hasMatchingTag) return false;
  }

  // 优先级过滤
  if (filters.priority && bookmark.priority !== filters.priority) {
    return false;
  }

  // 内容类型过滤
  if (filters.contentType && bookmark.contentType !== filters.contentType) {
    return false;
  }

  // 备注过滤
  if (filters.hasRemark !== undefined) {
    const hasRemark = Boolean(bookmark.remark?.trim());
    if (hasRemark !== filters.hasRemark) return false;
  }

  // 域名过滤
  if (filters.domain) {
    try {
      const bookmarkDomain = new URL(bookmark.url).hostname;
      if (!bookmarkDomain.includes(filters.domain)) return false;
    } catch {
      return false;
    }
  }

  // 日期范围过滤
  if (filters.dateRange) {
    const bookmarkDate = new Date(bookmark.createdAt);
    const now = new Date();
    
    switch (filters.dateRange) {
      case 'today':
        if (bookmarkDate.toDateString() !== now.toDateString()) return false;
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        if (bookmarkDate < weekAgo) return false;
        break;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        if (bookmarkDate < monthAgo) return false;
        break;
      case 'year':
        const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        if (bookmarkDate < yearAgo) return false;
        break;
    }
  }

  return true;
}

function hasActiveFilters(filters: SearchFilters): boolean {
  return !!(
    (filters.tags && filters.tags.length > 0) ||
    filters.priority ||
    filters.contentType ||
    filters.hasRemark !== undefined ||
    filters.domain ||
    filters.dateRange
  );
}

function findMatches(bookmark: BookmarkItem, queryWords: string[]): string[] {
  const matches: string[] = [];
  
  queryWords.forEach(word => {
    if (bookmark.title.toLowerCase().includes(word)) {
      matches.push('title');
    }
    if (bookmark.tags.some(tag => tag.toLowerCase().includes(word))) {
      matches.push('tags');
    }
    if (bookmark.remark?.toLowerCase().includes(word)) {
      matches.push('remark');
    }
    if (bookmark.url.toLowerCase().includes(word)) {
      matches.push('url');
    }
  });

  return [...new Set(matches)];
}

// 自动加载搜索数据
setTimeout(() => {
  useSearchStore.getState().loadSearchData();
}, 100);