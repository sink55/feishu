/**
 * 标签页管理器
 */

import { StorageManager } from '@/utils/storage';

export class TabManager {
  private activeTabId: number | null = null;
  private tabUpdateTimeout: NodeJS.Timeout | null = null;
  private pageViewStartTime: number | null = null;

  /**
   * 初始化标签页管理器
   */
  async initialize(): Promise<void> {
    try {
      // 获取当前活动标签页
      await this.updateActiveTab();
      
      console.log('Tab manager initialized');
    } catch (error) {
      console.error('Failed to initialize tab manager:', error);
    }
  }

  /**
   * 处理标签页更新
   */
  async handleTabUpdated(
    tabId: number, 
    changeInfo: chrome.tabs.TabChangeInfo, 
    tab: chrome.tabs.Tab
  ): Promise<void> {
    try {
      // 只处理完整加载的页面
      if (changeInfo.status === 'complete' && tab.url && tab.title) {
        await this.onPageLoaded(tab);
      }

      // 处理URL变化
      if (changeInfo.url) {
        await this.onUrlChanged(tab, changeInfo.url);
      }

      // 处理标题变化
      if (changeInfo.title) {
        await this.onTitleChanged(tab, changeInfo.title);
      }

    } catch (error) {
      console.error('Error handling tab update:', error);
    }
  }

  /**
   * 处理标签页激活
   */
  async handleTabActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
    try {
      const previousTabId = this.activeTabId;
      this.activeTabId = activeInfo.tabId;

      // 记录页面浏览结束时间
      if (previousTabId && this.pageViewStartTime) {
        await this.recordPageViewDuration(previousTabId);
      }

      // 开始记录新页面浏览时间
      this.pageViewStartTime = Date.now();

      // 获取新激活的标签页信息
      const tab = await chrome.tabs.get(activeInfo.tabId);
      await this.onTabActivated(tab);

    } catch (error) {
      console.error('Error handling tab activation:', error);
    }
  }

  /**
   * 处理窗口焦点变化
   */
  async handleWindowFocusChanged(windowId: number): Promise<void> {
    try {
      if (windowId === chrome.windows.WINDOW_ID_NONE) {
        // 窗口失去焦点
        if (this.activeTabId && this.pageViewStartTime) {
          await this.recordPageViewDuration(this.activeTabId);
          this.pageViewStartTime = null;
        }
      } else {
        // 窗口获得焦点
        const tabs = await chrome.tabs.query({ active: true, windowId });
        if (tabs.length > 0) {
          this.activeTabId = tabs[0].id!;
          this.pageViewStartTime = Date.now();
        }
      }
    } catch (error) {
      console.error('Error handling window focus change:', error);
    }
  }

  /**
   * 页面加载完成处理
   */
  private async onPageLoaded(tab: chrome.tabs.Tab): Promise<void> {
    if (!tab.url || !tab.title) return;

    // 忽略特殊页面
    if (this.shouldIgnorePage(tab.url)) {
      return;
    }

    try {
      // 检查是否需要自动保存
      const shouldAutoSave = await this.shouldAutoSaveBookmark(tab);
      
      if (shouldAutoSave) {
        await this.autoSaveBookmark(tab);
      }

      // 更新访问记录
      await this.updateAccessRecord(tab);

      // 检查是否有相关书签需要更新访问计数
      await this.updateBookmarkAccessCount(tab.url);

    } catch (error) {
      console.error('Error processing page load:', error);
    }
  }

  /**
   * URL变化处理
   */
  private async onUrlChanged(tab: chrome.tabs.Tab, newUrl: string): Promise<void> {
    // 记录页面导航
    await this.recordPageNavigation(tab, newUrl);
  }

  /**
   * 标题变化处理
   */
  private async onTitleChanged(tab: chrome.tabs.Tab, newTitle: string): Promise<void> {
    // 如果有相关书签，可能需要更新标题
    if (tab.url) {
      await this.updateRelatedBookmarkTitle(tab.url, newTitle);
    }
  }

  /**
   * 标签页激活处理
   */
  private async onTabActivated(tab: chrome.tabs.Tab): Promise<void> {
    if (!tab.url) return;

    // 发送标签页激活事件
    await chrome.runtime.sendMessage({
      type: 'TAB_ACTIVATED',
      payload: {
        tabId: tab.id,
        url: tab.url,
        title: tab.title
      }
    }).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 检查是否应该忽略页面
   */
  private shouldIgnorePage(url: string): boolean {
    const ignoredPatterns = [
      /^chrome:/,
      /^chrome-extension:/,
      /^moz-extension:/,
      /^about:/,
      /^data:/,
      /^blob:/,
      /^file:/
    ];

    return ignoredPatterns.some(pattern => pattern.test(url));
  }

  /**
   * 检查是否应该自动保存书签
   */
  private async shouldAutoSaveBookmark(tab: chrome.tabs.Tab): Promise<boolean> {
    try {
      const userPrefs = await StorageManager.getConfig('user_preferences', {});
      
      // 如果未启用自动保存，返回false
      if (!userPrefs.feature_flags?.auto_save) {
        return false;
      }

      // 检查是否在排除域名列表中
      if (userPrefs.excluded_domains) {
        const domain = new URL(tab.url!).hostname;
        if (userPrefs.excluded_domains.includes(domain)) {
          return false;
        }
      }

      // 检查是否为隐身模式
      if (tab.incognito) {
        const privacySettings = await StorageManager.getConfig('privacy_settings', {});
        if (privacySettings.exclude_incognito) {
          return false;
        }
      }

      // 检查页面停留时间（如果启用）
      const minViewTime = userPrefs.auto_save_min_time || 30; // 默认30秒
      if (this.pageViewStartTime) {
        const viewTime = Date.now() - this.pageViewStartTime;
        if (viewTime < minViewTime * 1000) {
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Error checking auto save conditions:', error);
      return false;
    }
  }

  /**
   * 自动保存书签
   */
  private async autoSaveBookmark(tab: chrome.tabs.Tab): Promise<void> {
    try {
      // 检查是否已存在相同URL的书签
      const existingBookmarks = await StorageManager.getAllBookmarks();
      const isDuplicate = existingBookmarks.some(bookmark => 
        bookmark.url === tab.url
      );

      if (isDuplicate) {
        return; // 避免重复保存
      }

      // 获取默认标签
      const userPrefs = await StorageManager.getConfig('user_preferences', {});
      const defaultTags = userPrefs.default_tags || ['自动保存'];

      const bookmark = {
        id: this.generateId(),
        title: tab.title!,
        url: tab.url!,
        favicon: tab.favIconUrl,
        remark: '',
        tags: defaultTags,
        priority: 'low' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        accessed_at: new Date().toISOString(),
        access_count: 1,
        sync_status: 'pending' as const,
        device_info: await this.getDeviceInfo()
      };

      await StorageManager.setBookmark(bookmark);

      // 发送自动保存通知
      await chrome.runtime.sendMessage({
        type: 'BOOKMARK_AUTO_SAVED',
        payload: bookmark
      }).catch(() => {
        // 忽略没有监听器的错误
      });

    } catch (error) {
      console.error('Error auto saving bookmark:', error);
    }
  }

  /**
   * 更新访问记录
   */
  private async updateAccessRecord(tab: chrome.tabs.Tab): Promise<void> {
    try {
      const accessRecord = {
        url: tab.url!,
        title: tab.title!,
        timestamp: new Date().toISOString(),
        tab_id: tab.id!
      };

      // 获取最近的访问记录
      const recentAccess = await StorageManager.getConfig('recent_access', []);
      recentAccess.unshift(accessRecord);

      // 只保留最近100条记录
      const limitedAccess = recentAccess.slice(0, 100);
      await StorageManager.setConfig('recent_access', limitedAccess);

    } catch (error) {
      console.error('Error updating access record:', error);
    }
  }

  /**
   * 更新书签访问计数
   */
  private async updateBookmarkAccessCount(url: string): Promise<void> {
    try {
      const allBookmarks = await StorageManager.getAllBookmarks();
      const matchingBookmark = allBookmarks.find(bookmark => bookmark.url === url);

      if (matchingBookmark) {
        matchingBookmark.access_count = (matchingBookmark.access_count || 0) + 1;
        matchingBookmark.accessed_at = new Date().toISOString();
        matchingBookmark.updated_at = new Date().toISOString();

        await StorageManager.setBookmark(matchingBookmark);
      }
    } catch (error) {
      console.error('Error updating bookmark access count:', error);
    }
  }

  /**
   * 记录页面浏览时长
   */
  private async recordPageViewDuration(tabId: number): Promise<void> {
    if (!this.pageViewStartTime) return;

    try {
      const duration = Date.now() - this.pageViewStartTime;
      
      // 只记录超过5秒的浏览
      if (duration < 5000) return;

      const tab = await chrome.tabs.get(tabId);
      if (!tab.url) return;

      const viewRecord = {
        url: tab.url,
        title: tab.title || '',
        duration,
        timestamp: new Date().toISOString()
      };

      // 获取浏览时长记录
      const viewHistory = await StorageManager.getConfig('view_history', []);
      viewHistory.unshift(viewRecord);

      // 只保留最近50条记录
      const limitedHistory = viewHistory.slice(0, 50);
      await StorageManager.setConfig('view_history', limitedHistory);

    } catch (error) {
      console.error('Error recording page view duration:', error);
    }
  }

  /**
   * 记录页面导航
   */
  private async recordPageNavigation(tab: chrome.tabs.Tab, newUrl: string): Promise<void> {
    try {
      const navigationRecord = {
        from_url: tab.url,
        to_url: newUrl,
        tab_id: tab.id!,
        timestamp: new Date().toISOString()
      };

      const navigationHistory = await StorageManager.getConfig('navigation_history', []);
      navigationHistory.unshift(navigationRecord);

      // 只保留最近30条导航记录
      const limitedHistory = navigationHistory.slice(0, 30);
      await StorageManager.setConfig('navigation_history', limitedHistory);

    } catch (error) {
      console.error('Error recording page navigation:', error);
    }
  }

  /**
   * 更新相关书签标题
   */
  private async updateRelatedBookmarkTitle(url: string, newTitle: string): Promise<void> {
    try {
      const allBookmarks = await StorageManager.getAllBookmarks();
      const matchingBookmark = allBookmarks.find(bookmark => bookmark.url === url);

      if (matchingBookmark && matchingBookmark.title !== newTitle) {
        matchingBookmark.title = newTitle;
        matchingBookmark.updated_at = new Date().toISOString();

        await StorageManager.setBookmark(matchingBookmark);

        // 发送书签更新通知
        await chrome.runtime.sendMessage({
          type: 'BOOKMARK_TITLE_UPDATED',
          payload: {
            id: matchingBookmark.id,
            oldTitle: matchingBookmark.title,
            newTitle
          }
        }).catch(() => {
          // 忽略没有监听器的错误
        });
      }
    } catch (error) {
      console.error('Error updating related bookmark title:', error);
    }
  }

  /**
   * 更新当前活动标签页
   */
  private async updateActiveTab(): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length > 0) {
        this.activeTabId = tabs[0].id!;
        this.pageViewStartTime = Date.now();
      }
    } catch (error) {
      console.error('Error updating active tab:', error);
    }
  }

  /**
   * 获取设备信息
   */
  private async getDeviceInfo(): Promise<any> {
    const userAgent = navigator.userAgent.toLowerCase();
    
    let browser = 'unknown';
    if (userAgent.includes('chrome')) browser = 'chrome';
    else if (userAgent.includes('firefox')) browser = 'firefox';
    else if (userAgent.includes('safari')) browser = 'safari';
    else if (userAgent.includes('edge')) browser = 'edge';

    let os = 'unknown';
    if (userAgent.includes('windows')) os = 'windows';
    else if (userAgent.includes('mac')) os = 'macos';
    else if (userAgent.includes('linux')) os = 'linux';

    return {
      name: `${browser}-${os}`,
      browser,
      os
    };
  }

  /**
   * 生成ID
   */
  private generateId(): string {
    return `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取当前活动标签页信息
   */
  async getCurrentTab(): Promise<chrome.tabs.Tab | null> {
    try {
      if (this.activeTabId) {
        return await chrome.tabs.get(this.activeTabId);
      }
      
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs.length > 0 ? tabs[0] : null;
    } catch (error) {
      console.error('Error getting current tab:', error);
      return null;
    }
  }

  /**
   * 获取浏览统计
   */
  async getBrowsingStats(): Promise<any> {
    try {
      const recentAccess = await StorageManager.getConfig('recent_access', []);
      const viewHistory = await StorageManager.getConfig('view_history', []);
      const navigationHistory = await StorageManager.getConfig('navigation_history', []);

      // 统计今天的浏览数据
      const today = new Date().toDateString();
      const todayAccess = recentAccess.filter((record: any) => 
        new Date(record.timestamp).toDateString() === today
      );

      const todayViewTime = viewHistory
        .filter((record: any) => new Date(record.timestamp).toDateString() === today)
        .reduce((total: number, record: any) => total + record.duration, 0);

      return {
        today_page_views: todayAccess.length,
        today_view_time: todayViewTime,
        total_pages: recentAccess.length,
        total_navigations: navigationHistory.length,
        average_view_time: viewHistory.length > 0 
          ? viewHistory.reduce((total: number, record: any) => total + record.duration, 0) / viewHistory.length
          : 0
      };
    } catch (error) {
      console.error('Error getting browsing stats:', error);
      return {};
    }
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    if (this.tabUpdateTimeout) {
      clearTimeout(this.tabUpdateTimeout);
      this.tabUpdateTimeout = null;
    }

    // 记录最后的页面浏览时间
    if (this.activeTabId && this.pageViewStartTime) {
      await this.recordPageViewDuration(this.activeTabId);
    }

    this.activeTabId = null;
    this.pageViewStartTime = null;
  }
}