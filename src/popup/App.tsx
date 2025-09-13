import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { QuickSave } from './components/QuickSave';
import { BookmarkList } from './components/BookmarkList';
import { SearchBar } from './components/SearchBar';
import { FilterPanel } from './components/FilterPanel';
import { SearchResults } from './components/SearchResults';
import { TagManager } from './components/TagManager';
import { Footer } from './components/Footer';
import { LoadingSpinner } from './components/LoadingSpinner';
import { useBookmarkStore } from './stores/bookmarkStore';
import { useSyncStore } from './stores/syncStore';
import { useConfigStore } from './stores/configStore';
import { useSearchStore } from '../stores/search';

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState<chrome.tabs.Tab | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showTagManager, setShowTagManager] = useState(false);

  const { 
    bookmarks, 
    loadBookmarks
  } = useBookmarkStore();

  const { 
    syncStatus, 
    loadSyncStatus 
  } = useSyncStore();

  const { 
    config, 
    loadConfig 
  } = useConfigStore();

  const {
    query,
    results,
    totalResults,
    loadSearchData,
    updateTags
  } = useSearchStore();

  useEffect(() => {
    const initializeApp = async () => {
      try {
        setIsLoading(true);

        // 获取当前标签页信息
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        setCurrentTab(tab);

        // 并行加载数据
        await Promise.all([
          loadBookmarks(),
          loadSyncStatus(),
          loadConfig(),
          loadSearchData()
        ]);

        // 更新标签数据
        updateTags();

      } catch (error) {
        console.error('Error initializing app:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeApp();
  }, [loadBookmarks, loadSyncStatus, loadConfig, loadSearchData, updateTags]);

  // 监听来自background的消息
  useEffect(() => {
    const handleMessage = (message: any) => {
      switch (message.type) {
        case 'BOOKMARK_SAVED':
        case 'BOOKMARK_UPDATED':
        case 'BOOKMARK_DELETED':
          loadBookmarks();
          updateTags(); // 更新标签数据
          break;
        case 'SYNC_STATUS_CHANGED':
          loadSyncStatus();
          break;
        case 'CONFIG_UPDATED':
          loadConfig();
          break;
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [loadBookmarks, loadSyncStatus, loadConfig]);

  if (isLoading) {
    return (
      <div className="w-popup h-popup flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="w-popup h-popup bg-white flex flex-col">
      {/* 头部 */}
      <Header 
        syncStatus={syncStatus}
        onOpenOptions={() => {
          chrome.tabs.create({
            url: chrome.runtime.getURL('src/options/index.html')
          });
        }}
      />

      {/* 主内容区域 */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* 快速保存区域 */}
        <div className="popup-padding border-b border-gray-200">
          <QuickSave 
            currentTab={currentTab}
            userPreferences={config.user_preferences}
          />
        </div>

        {/* 搜索区域 */}
        <div className="popup-padding border-b border-gray-200 space-y-3">
          <SearchBar 
            onFiltersToggle={() => setShowFilters(!showFilters)}
            showFilters={showFilters}
          />
          
          {showFilters && (
            <FilterPanel />
          )}
        </div>

        {/* 内容区域 */}
        <div className="flex-1 min-h-0">
          {query || totalResults > 0 ? (
            <SearchResults />
          ) : (
            <BookmarkList
              bookmarks={bookmarks}
              searchQuery=""
              selectedTags={[]}
              onSearchChange={() => {}}
              onTagsChange={() => {}}
            />
          )}
        </div>
      </div>

      {/* 底部 */}
      <Footer 
        syncStatus={syncStatus}
        bookmarkCount={bookmarks.length}
        onSync={() => {
          chrome.runtime.sendMessage({
            type: 'SYNC_BOOKMARKS',
            payload: { force: true }
          });
        }}
        onExport={() => {
          chrome.runtime.sendMessage({
            type: 'EXPORT_DATA'
          }).then((response) => {
            if (response.success) {
              const blob = new Blob([response.data], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `bookmarks-${new Date().toISOString().split('T')[0]}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }
          });
        }}
        onOpenTagManager={() => setShowTagManager(true)}
      />

      {/* 标签管理器 */}
      <TagManager 
        isOpen={showTagManager}
        onClose={() => setShowTagManager(false)}
      />
    </div>
  );
}

export default App;