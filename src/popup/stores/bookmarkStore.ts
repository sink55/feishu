import { create } from 'zustand';
import type { BookmarkItem, BookmarkFilter } from '@/types';

interface BookmarkStore {
  // 状态
  bookmarks: BookmarkItem[];
  filteredBookmarks: BookmarkItem[];
  searchQuery: string;
  selectedTags: string[];
  isLoading: boolean;
  error: string | null;
  
  // 筛选和排序
  currentFilter: BookmarkFilter;
  sortBy: 'created_at' | 'updated_at' | 'title' | 'access_count';
  sortOrder: 'asc' | 'desc';
  
  // 分页
  currentPage: number;
  pageSize: number;
  totalPages: number;
  
  // 操作
  loadBookmarks: () => Promise<void>;
  saveBookmark: (bookmark: Omit<BookmarkItem, 'id' | 'created_at' | 'updated_at'>) => Promise<BookmarkItem>;
  updateBookmark: (id: string, updates: Partial<BookmarkItem>) => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;
  
  // 搜索和筛选
  setSearchQuery: (query: string) => void;
  setSelectedTags: (tags: string[]) => void;
  setFilter: (filter: Partial<BookmarkFilter>) => void;
  clearFilter: () => void;
  
  // 排序
  setSortBy: (field: typeof this.sortBy) => void;
  setSortOrder: (order: typeof this.sortOrder) => void;
  
  // 分页
  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;
  
  // 批量操作
  deleteMultiple: (ids: string[]) => Promise<void>;
  updateMultiple: (updates: Array<{ id: string; data: Partial<BookmarkItem> }>) => Promise<void>;
  
  // 工具方法
  getBookmarkById: (id: string) => BookmarkItem | undefined;
  getAllTags: () => string[];
  getBookmarksByTag: (tag: string) => BookmarkItem[];
}

export const useBookmarkStore = create<BookmarkStore>((set, get) => ({
  // 初始状态
  bookmarks: [],
  filteredBookmarks: [],
  searchQuery: '',
  selectedTags: [],
  isLoading: false,
  error: null,
  
  currentFilter: {},
  sortBy: 'created_at',
  sortOrder: 'desc',
  
  currentPage: 0,
  pageSize: 20,
  totalPages: 0,

  // 加载书签
  loadBookmarks: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_BOOKMARKS',
        payload: {
          page: get().currentPage,
          pageSize: get().pageSize,
          filter: get().currentFilter
        }
      });

      if (response.success) {
        const bookmarks = response.data.items;
        const totalPages = Math.ceil(response.data.total / get().pageSize);
        
        set({ 
          bookmarks,
          totalPages,
          isLoading: false 
        });
        
        // 应用当前筛选
        get().applyFilters();
      } else {
        set({ 
          error: response.error || 'Failed to load bookmarks',
          isLoading: false 
        });
      }
    } catch (error) {
      console.error('Error loading bookmarks:', error);
      set({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        isLoading: false 
      });
    }
  },

  // 保存书签
  saveBookmark: async (bookmarkData) => {
    const bookmark: BookmarkItem = {
      ...bookmarkData,
      id: `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      accessed_at: new Date().toISOString(),
      access_count: 0,
      sync_status: 'pending',
      device_info: {
        name: 'chrome-extension',
        browser: 'chrome',
        os: 'unknown'
      }
    };

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SAVE_BOOKMARK',
        payload: bookmark
      });

      if (response.success) {
        // 刷新书签列表
        await get().loadBookmarks();
        return bookmark;
      } else {
        throw new Error(response.error || 'Failed to save bookmark');
      }
    } catch (error) {
      console.error('Error saving bookmark:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to save bookmark' });
      throw error;
    }
  },

  // 更新书签
  updateBookmark: async (id, updates) => {
    try {
      const existingBookmark = get().getBookmarkById(id);
      if (!existingBookmark) {
        throw new Error('Bookmark not found');
      }

      const updatedBookmark = {
        ...existingBookmark,
        ...updates,
        updated_at: new Date().toISOString(),
        sync_status: 'pending' as const
      };

      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_BOOKMARK',
        payload: updatedBookmark
      });

      if (response.success) {
        await get().loadBookmarks();
      } else {
        throw new Error(response.error || 'Failed to update bookmark');
      }
    } catch (error) {
      console.error('Error updating bookmark:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to update bookmark' });
      throw error;
    }
  },

  // 删除书签
  deleteBookmark: async (id) => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'DELETE_BOOKMARK',
        payload: { id }
      });

      if (response.success) {
        await get().loadBookmarks();
      } else {
        throw new Error(response.error || 'Failed to delete bookmark');
      }
    } catch (error) {
      console.error('Error deleting bookmark:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to delete bookmark' });
      throw error;
    }
  },

  // 设置搜索查询
  setSearchQuery: (query) => {
    set({ searchQuery: query, currentPage: 0 });
    get().applyFilters();
  },

  // 设置选中的标签
  setSelectedTags: (tags) => {
    set({ selectedTags: tags, currentPage: 0 });
    get().applyFilters();
  },

  // 设置筛选条件
  setFilter: (filter) => {
    set({ 
      currentFilter: { ...get().currentFilter, ...filter },
      currentPage: 0 
    });
    get().applyFilters();
  },

  // 清除筛选
  clearFilter: () => {
    set({ 
      currentFilter: {},
      searchQuery: '',
      selectedTags: [],
      currentPage: 0 
    });
    get().applyFilters();
  },

  // 设置排序字段
  setSortBy: (field) => {
    set({ sortBy: field });
    get().applyFilters();
  },

  // 设置排序顺序
  setSortOrder: (order) => {
    set({ sortOrder: order });
    get().applyFilters();
  },

  // 设置当前页
  setCurrentPage: (page) => {
    set({ currentPage: page });
    get().loadBookmarks();
  },

  // 设置页面大小
  setPageSize: (size) => {
    set({ pageSize: size, currentPage: 0 });
    get().loadBookmarks();
  },

  // 批量删除
  deleteMultiple: async (ids) => {
    try {
      const deletePromises = ids.map(id => 
        chrome.runtime.sendMessage({
          type: 'DELETE_BOOKMARK',
          payload: { id }
        })
      );

      await Promise.all(deletePromises);
      await get().loadBookmarks();
    } catch (error) {
      console.error('Error deleting multiple bookmarks:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to delete bookmarks' });
      throw error;
    }
  },

  // 批量更新
  updateMultiple: async (updates) => {
    try {
      const updatePromises = updates.map(({ id, data }) => {
        const existingBookmark = get().getBookmarkById(id);
        if (!existingBookmark) return Promise.resolve();

        const updatedBookmark = {
          ...existingBookmark,
          ...data,
          updated_at: new Date().toISOString(),
          sync_status: 'pending' as const
        };

        return chrome.runtime.sendMessage({
          type: 'UPDATE_BOOKMARK',
          payload: updatedBookmark
        });
      });

      await Promise.all(updatePromises);
      await get().loadBookmarks();
    } catch (error) {
      console.error('Error updating multiple bookmarks:', error);
      set({ error: error instanceof Error ? error.message : 'Failed to update bookmarks' });
      throw error;
    }
  },

  // 根据ID获取书签
  getBookmarkById: (id) => {
    return get().bookmarks.find(bookmark => bookmark.id === id);
  },

  // 获取所有标签
  getAllTags: () => {
    const allTags = get().bookmarks.flatMap(bookmark => bookmark.tags);
    return Array.from(new Set(allTags)).sort();
  },

  // 根据标签获取书签
  getBookmarksByTag: (tag) => {
    return get().bookmarks.filter(bookmark => bookmark.tags.includes(tag));
  },

  // 应用筛选和排序（内部方法）
  applyFilters: () => {
    const { 
      bookmarks, 
      searchQuery, 
      selectedTags, 
      currentFilter, 
      sortBy, 
      sortOrder 
    } = get();

    let filtered = [...bookmarks];

    // 应用搜索查询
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

    // 应用其他筛选条件
    if (currentFilter.priority) {
      filtered = filtered.filter(bookmark => bookmark.priority === currentFilter.priority);
    }

    if (currentFilter.sync_status) {
      filtered = filtered.filter(bookmark => 
        currentFilter.sync_status!.includes(bookmark.sync_status)
      );
    }

    if (currentFilter.date_range) {
      const startDate = new Date(currentFilter.date_range.start);
      const endDate = new Date(currentFilter.date_range.end);
      
      filtered = filtered.filter(bookmark => {
        const bookmarkDate = new Date(bookmark.created_at);
        return bookmarkDate >= startDate && bookmarkDate <= endDate;
      });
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

    // 计算分页
    const totalPages = Math.ceil(filtered.length / get().pageSize);
    const startIndex = get().currentPage * get().pageSize;
    const endIndex = startIndex + get().pageSize;
    const paginatedBookmarks = filtered.slice(startIndex, endIndex);

    set({ 
      filteredBookmarks: paginatedBookmarks,
      totalPages 
    });
  }
}));