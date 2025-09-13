/**
 * 右键菜单管理器
 */

import type { ContextMenuInfo } from '@/types';
import { StorageManager } from '@/utils/storage';

export class ContextMenuManager {
  private menuItems: chrome.contextMenus.CreateProperties[] = [];

  /**
   * 初始化右键菜单
   */
  async initialize(): Promise<void> {
    try {
      // 清除所有现有菜单项
      await this.clearMenus();

      // 创建菜单项
      await this.createMenuItems();

      // 设置点击监听器
      this.setupClickListener();

      console.log('Context menu initialized');
    } catch (error) {
      console.error('Failed to initialize context menu:', error);
    }
  }

  /**
   * 创建菜单项
   */
  private async createMenuItems(): Promise<void> {
    // 获取用户配置的快速标签
    const userPrefs = await StorageManager.getConfig('user_preferences', {});
    const quickTags = userPrefs.quick_tags || ['工作', '学习', '工具', '参考'];

    this.menuItems = [
      {
        id: 'save-bookmark',
        title: '保存到飞书书签',
        contexts: ['page', 'link']
      },
      {
        id: 'save-with-selection',
        title: '保存选中内容为备注',
        contexts: ['selection']
      },
      {
        id: 'separator-1',
        type: 'separator',
        contexts: ['page', 'link', 'selection']
      },
      {
        id: 'quick-tags-parent',
        title: '快速标签',
        contexts: ['page', 'link']
      }
    ];

    // 添加快速标签子菜单
    quickTags.forEach((tag, index) => {
      this.menuItems.push({
        id: `quick-tag-${index}`,
        parentId: 'quick-tags-parent',
        title: tag,
        contexts: ['page', 'link']
      });
    });

    // 添加更多选项
    this.menuItems.push(
      {
        id: 'separator-2',
        type: 'separator',
        contexts: ['page', 'link', 'selection']
      },
      {
        id: 'open-popup',
        title: '打开书签管理',
        contexts: ['page']
      },
      {
        id: 'sync-now',
        title: '立即同步',
        contexts: ['page']
      }
    );

    // 创建菜单项
    for (const item of this.menuItems) {
      try {
        await chrome.contextMenus.create(item);
      } catch (error) {
        console.error('Failed to create menu item:', item.id, error);
      }
    }
  }

  /**
   * 设置点击监听器
   */
  private setupClickListener(): void {
    chrome.contextMenus.onClicked.addListener(async (info, tab) => {
      try {
        await this.handleMenuClick(info, tab);
      } catch (error) {
        console.error('Error handling menu click:', error);
      }
    });
  }

  /**
   * 处理菜单点击
   */
  private async handleMenuClick(
    info: chrome.contextMenus.OnClickData,
    tab?: chrome.tabs.Tab
  ): Promise<void> {
    if (!tab) return;

    const menuId = info.menuItemId as string;
    console.log('Context menu clicked:', menuId, info);

    switch (menuId) {
      case 'save-bookmark':
        await this.handleSaveBookmark(info, tab);
        break;

      case 'save-with-selection':
        await this.handleSaveWithSelection(info, tab);
        break;

      case 'open-popup':
        await this.handleOpenPopup();
        break;

      case 'sync-now':
        await this.handleSyncNow();
        break;

      default:
        // 处理快速标签点击
        if (menuId.startsWith('quick-tag-')) {
          await this.handleQuickTag(info, tab, menuId);
        }
        break;
    }
  }

  /**
   * 处理保存书签
   */
  private async handleSaveBookmark(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    const url = info.linkUrl || tab.url;
    const title = info.linkUrl ? info.linkUrl : tab.title;

    if (!url || !title) {
      await this.showErrorNotification('无法获取页面信息');
      return;
    }

    try {
      // 提取页面信息
      const pageInfo = await this.extractPageInfo(tab.id!, url);

      // 创建书签对象
      const bookmark = {
        id: this.generateId(),
        title: title,
        url: url,
        favicon: tab.favIconUrl,
        remark: '',
        tags: [],
        priority: 'medium' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        accessed_at: new Date().toISOString(),
        access_count: 0,
        sync_status: 'pending' as const,
        device_info: await this.getDeviceInfo(),
        page_info: pageInfo
      };

      // 保存书签
      await StorageManager.setBookmark(bookmark);

      // 显示成功通知
      await this.showSuccessNotification('书签已保存', `已将"${title}"保存到飞书书签`);

      // 触发同步（如果启用）
      await this.triggerSyncIfEnabled();

    } catch (error) {
      console.error('Error saving bookmark:', error);
      await this.showErrorNotification('保存失败，请重试');
    }
  }

  /**
   * 处理保存选中内容
   */
  private async handleSaveWithSelection(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    if (!tab.url || !tab.title || !info.selectionText) {
      await this.showErrorNotification('无法获取选中内容');
      return;
    }

    try {
      const bookmark = {
        id: this.generateId(),
        title: tab.title,
        url: tab.url,
        favicon: tab.favIconUrl,
        remark: info.selectionText.trim(),
        tags: ['摘录'],
        priority: 'medium' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        accessed_at: new Date().toISOString(),
        access_count: 0,
        sync_status: 'pending' as const,
        device_info: await this.getDeviceInfo()
      };

      await StorageManager.setBookmark(bookmark);
      
      await this.showSuccessNotification(
        '摘录已保存', 
        `已将选中内容保存为书签备注`
      );

      await this.triggerSyncIfEnabled();

    } catch (error) {
      console.error('Error saving selection:', error);
      await this.showErrorNotification('保存失败，请重试');
    }
  }

  /**
   * 处理快速标签
   */
  private async handleQuickTag(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab,
    menuId: string
  ): Promise<void> {
    const url = info.linkUrl || tab.url;
    const title = info.linkUrl ? info.linkUrl : tab.title;

    if (!url || !title) {
      await this.showErrorNotification('无法获取页面信息');
      return;
    }

    try {
      // 提取标签名
      const tagIndex = parseInt(menuId.replace('quick-tag-', ''));
      const userPrefs = await StorageManager.getConfig('user_preferences', {});
      const quickTags = userPrefs.quick_tags || [];
      const selectedTag = quickTags[tagIndex];

      if (!selectedTag) {
        await this.showErrorNotification('标签不存在');
        return;
      }

      const bookmark = {
        id: this.generateId(),
        title: title,
        url: url,
        favicon: tab.favIconUrl,
        remark: '',
        tags: [selectedTag],
        priority: 'medium' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        accessed_at: new Date().toISOString(),
        access_count: 0,
        sync_status: 'pending' as const,
        device_info: await this.getDeviceInfo()
      };

      await StorageManager.setBookmark(bookmark);
      
      await this.showSuccessNotification(
        '书签已保存', 
        `已将"${title}"标记为"${selectedTag}"`
      );

      await this.triggerSyncIfEnabled();

    } catch (error) {
      console.error('Error saving with quick tag:', error);
      await this.showErrorNotification('保存失败，请重试');
    }
  }

  /**
   * 处理打开弹窗
   */
  private async handleOpenPopup(): Promise<void> {
    try {
      // 打开侧边栏或新标签页
      await chrome.tabs.create({
        url: chrome.runtime.getURL('src/popup/index.html')
      });
    } catch (error) {
      console.error('Error opening popup:', error);
    }
  }

  /**
   * 处理立即同步
   */
  private async handleSyncNow(): Promise<void> {
    try {
      // 发送同步消息
      await chrome.runtime.sendMessage({
        type: 'SYNC_BOOKMARKS',
        payload: { force: true }
      });

      await this.showSuccessNotification('同步已开始', '正在将书签同步到飞书');

    } catch (error) {
      console.error('Error triggering sync:', error);
      await this.showErrorNotification('同步失败，请检查网络连接');
    }
  }

  /**
   * 提取页面信息
   */
  private async extractPageInfo(tabId: number, url: string): Promise<any> {
    try {
      // 尝试从content script获取页面信息
      const pageInfo = await chrome.tabs.sendMessage(tabId, {
        type: 'EXTRACT_PAGE_INFO'
      });

      return pageInfo;
    } catch (error) {
      // 如果无法获取详细信息，返回基本信息
      return {
        description: '',
        keywords: [],
        content_type: 'reference' as const
      };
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
   * 触发同步（如果启用）
   */
  private async triggerSyncIfEnabled(): Promise<void> {
    try {
      const syncConfig = await StorageManager.getConfig('sync_config', {});
      
      if (syncConfig.auto_sync) {
        setTimeout(() => {
          chrome.runtime.sendMessage({
            type: 'SYNC_BOOKMARKS',
            payload: { incremental: true }
          }).catch(() => {
            // 忽略错误
          });
        }, 1000); // 延迟1秒触发同步
      }
    } catch (error) {
      console.error('Error triggering sync:', error);
    }
  }

  /**
   * 显示成功通知
   */
  private async showSuccessNotification(title: string, message: string): Promise<void> {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title,
      message
    });
  }

  /**
   * 显示错误通知
   */
  private async showErrorNotification(message: string): Promise<void> {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: '操作失败',
      message
    });
  }

  /**
   * 清除所有菜单
   */
  private async clearMenus(): Promise<void> {
    return new Promise((resolve) => {
      chrome.contextMenus.removeAll(() => {
        if (chrome.runtime.lastError) {
          console.error('Error clearing menus:', chrome.runtime.lastError);
        }
        resolve();
      });
    });
  }

  /**
   * 更新菜单
   */
  async updateMenus(): Promise<void> {
    await this.initialize();
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    await this.clearMenus();
  }
}