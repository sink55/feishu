/**
 * Service Worker 入口文件
 */

import { MessageHandler } from './message-handler';
import { ContextMenuManager } from './context-menu';
import { AlarmManager } from './alarm-manager';
import { TabManager } from './tab-manager';

class BackgroundService {
  private messageHandler: MessageHandler;
  private contextMenuManager: ContextMenuManager;
  private alarmManager: AlarmManager;
  private tabManager: TabManager;

  constructor() {
    console.log('Creating background service instances...');
    this.messageHandler = new MessageHandler();
    this.contextMenuManager = new ContextMenuManager();
    this.alarmManager = new AlarmManager();
    this.tabManager = new TabManager();
    console.log('Background service instances created');
  }

  /**
   * 初始化后台服务
   */
  async initialize(): Promise<void> {
    console.log('Feishu Bookmark Sync background service initializing...');

    try {
      // 初始化各个管理器
      await this.setupEventListeners();
      await this.contextMenuManager.initialize();
      await this.alarmManager.initialize();
      await this.tabManager.initialize();

      console.log('Background service initialized successfully');
    } catch (error) {
      console.error('Failed to initialize background service:', error);
      // 显示错误通知给用户
      try {
        await chrome.notifications.create({
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
          title: '插件初始化失败',
          message: '背景脚本启动时遇到错误，请重新加载插件'
        });
      } catch (notifError) {
        console.error('Failed to show error notification:', notifError);
      }
    }
  }

  /**
   * 设置事件监听器
   */
  private async setupEventListeners(): Promise<void> {
    // 插件安装/更新事件
    chrome.runtime.onInstalled.addListener(async (details) => {
      console.log('Extension installed/updated:', details);
      
      if (details.reason === 'install') {
        await this.handleFirstInstall();
      } else if (details.reason === 'update') {
        await this.handleUpdate(details.previousVersion);
      }
    });

    // 插件启动事件
    chrome.runtime.onStartup.addListener(async () => {
      console.log('Extension startup');
      await this.handleStartup();
    });

    // 消息监听
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.messageHandler.handleMessage(message, sender, sendResponse);
      return true; // 保持消息通道开放用于异步响应
    });

    // 外部消息监听
    chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
      this.messageHandler.handleExternalMessage(message, sender, sendResponse);
      return true;
    });

    // 连接监听
    chrome.runtime.onConnect.addListener((port) => {
      this.messageHandler.handleConnection(port);
    });

    // 快捷键命令监听
    chrome.commands.onCommand.addListener((command) => {
      this.handleCommand(command);
    });

    // 标签页更新监听
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      this.tabManager.handleTabUpdated(tabId, changeInfo, tab);
    });

    // 标签页激活监听
    chrome.tabs.onActivated.addListener((activeInfo) => {
      this.tabManager.handleTabActivated(activeInfo);
    });

    // 窗口焦点变化监听
    chrome.windows.onFocusChanged.addListener((windowId) => {
      this.tabManager.handleWindowFocusChanged(windowId);
    });

    // 存储变化监听
    chrome.storage.onChanged.addListener((changes, areaName) => {
      this.handleStorageChanged(changes, areaName);
    });

    // 闹钟监听
    chrome.alarms.onAlarm.addListener((alarm) => {
      this.alarmManager.handleAlarm(alarm);
    });
  }

  /**
   * 处理首次安装
   */
  private async handleFirstInstall(): Promise<void> {
    console.log('First time installation');
    
    try {
      // 设置默认配置
      console.log('Setting default configuration...');
      await this.setDefaultConfiguration();
      console.log('Default configuration set successfully');
      
      // 延迟执行其他操作，避免资源竞争
      setTimeout(async () => {
        try {
          // 创建欢迎通知
          console.log('Creating welcome notification...');
          await this.showWelcomeNotification();
          
          // 延迟打开选项页面
          setTimeout(async () => {
            try {
              console.log('Opening options page...');
              await chrome.tabs.create({
                url: chrome.runtime.getURL('src/options/index.html')
              });
            } catch (tabError) {
              console.error('Error opening options page:', tabError);
            }
          }, 1000);
          
        } catch (notificationError) {
          console.error('Error creating welcome notification:', notificationError);
        }
      }, 500);
      
    } catch (error) {
      console.error('Error handling first install:', error);
    }
  }

  /**
   * 处理插件更新
   */
  private async handleUpdate(previousVersion?: string): Promise<void> {
    console.log('Extension updated from version:', previousVersion);
    
    try {
      // 执行数据迁移（如果需要）
      await this.performDataMigration(previousVersion);
      
      // 显示更新通知
      await this.showUpdateNotification(previousVersion);
    } catch (error) {
      console.error('Error handling update:', error);
    }
  }

  /**
   * 处理插件启动
   */
  private async handleStartup(): Promise<void> {
    console.log('Extension startup');
    
    try {
      // 恢复定时任务
      await this.alarmManager.restoreAlarms();
      
      // 检查同步状态
      await this.checkSyncStatus();
    } catch (error) {
      console.error('Error handling startup:', error);
    }
  }

  /**
   * 处理快捷键命令
   */
  private async handleCommand(command: string): Promise<void> {
    console.log('Command triggered:', command);
    
    try {
      switch (command) {
        case 'save-bookmark':
          await this.saveCurrentPageBookmark();
          break;
        case 'quick-save':
          await this.quickSaveBookmark();
          break;
        default:
          console.log('Unknown command:', command);
      }
    } catch (error) {
      console.error('Error handling command:', error);
    }
  }

  /**
   * 处理存储变化
   */
  private handleStorageChanged(
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ): void {
    if (areaName === 'local') {
      // 通知相关组件存储发生变化
      for (const [key, change] of Object.entries(changes)) {
        if (key.startsWith('bookmark_')) {
          this.notifyBookmarkChanged(key, change);
        } else if (key.startsWith('config_')) {
          this.notifyConfigChanged(key, change);
        }
      }
    }
  }

  /**
   * 保存当前页面为书签
   */
  private async saveCurrentPageBookmark(): Promise<void> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab || !tab.url || !tab.title) {
        throw new Error('Unable to get current tab information');
      }

      // 发送消息给popup或content script
      await chrome.tabs.sendMessage(tab.id!, {
        type: 'SAVE_BOOKMARK',
        payload: {
          url: tab.url,
          title: tab.title,
          favicon: tab.favIconUrl
        }
      });
    } catch (error) {
      console.error('Error saving current page bookmark:', error);
      
      // 显示错误通知
      await chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
        title: '保存失败',
        message: '无法保存当前页面，请重试'
      });
    }
  }

  /**
   * 快速保存书签（使用默认标签）
   */
  private async quickSaveBookmark(): Promise<void> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab || !tab.url || !tab.title) {
        throw new Error('Unable to get current tab information');
      }

      // 发送消息给background处理
      await chrome.runtime.sendMessage({
        type: 'QUICK_SAVE_BOOKMARK',
        payload: {
          url: tab.url,
          title: tab.title,
          favicon: tab.favIconUrl
        }
      });
    } catch (error) {
      console.error('Error quick saving bookmark:', error);
    }
  }

  /**
   * 设置默认配置
   */
  private async setDefaultConfiguration(): Promise<void> {
    const defaultConfig = {
      sync_config: {
        auto_sync: true,
        sync_interval: 30, // 30分钟
        batch_size: 50,
        conflict_resolution: 'manual'
      },
      user_preferences: {
        default_tags: [],
        quick_tags: ['工作', '学习', '工具', '参考'],
        excluded_domains: ['localhost', '127.0.0.1'],
        theme: 'auto',
        language: 'zh-CN'
      },
      privacy_settings: {
        data_retention_days: 365,
        auto_delete_failed: false,
        exclude_incognito: true,
        anonymize_analytics: true,
        local_only_mode: false
      }
    };

    for (const [key, value] of Object.entries(defaultConfig)) {
      await chrome.storage.local.set({ [`config_${key}`]: value });
    }
  }

  /**
   * 显示欢迎通知
   */
  private async showWelcomeNotification(): Promise<void> {
    const notificationOptions = {
      type: 'basic' as chrome.notifications.TemplateType,
      title: '欢迎使用飞书书签同步',
      message: '点击此处配置您的飞书账户，开始同步书签',
      iconUrl: '' // 先设置为空字符串
    };

    // 简化图标处理：直接使用默认图标或跳过图标
    try {
      // 不使用自定义图标，让Chrome使用默认图标
      delete notificationOptions.iconUrl;
      
      const notificationId = await chrome.notifications.create(notificationOptions);
      console.log('Welcome notification created:', notificationId);
    } catch (error) {
      console.error('Failed to create welcome notification:', error);
    }
  }

  /**
   * 显示更新通知
   */
  private async showUpdateNotification(previousVersion?: string): Promise<void> {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: '插件已更新',
      message: `飞书书签同步已更新到最新版本`
    });
  }

  /**
   * 执行数据迁移
   */
  private async performDataMigration(previousVersion?: string): Promise<void> {
    if (!previousVersion) return;

    // 根据版本号执行相应的数据迁移逻辑
    console.log('Performing data migration from version:', previousVersion);
    
    // 这里可以添加具体的迁移逻辑
  }

  /**
   * 检查同步状态
   */
  private async checkSyncStatus(): Promise<void> {
    try {
      const syncConfig = await chrome.storage.local.get('config_sync_config');
      
      if (syncConfig.config_sync_config?.auto_sync) {
        // 触发同步检查
        await chrome.runtime.sendMessage({
          type: 'CHECK_SYNC_STATUS'
        });
      }
    } catch (error) {
      console.error('Error checking sync status:', error);
    }
  }

  /**
   * 通知书签变化
   */
  private notifyBookmarkChanged(
    key: string,
    change: chrome.storage.StorageChange
  ): void {
    // 发送消息给所有监听的组件
    chrome.runtime.sendMessage({
      type: 'BOOKMARK_CHANGED',
      payload: {
        key,
        oldValue: change.oldValue,
        newValue: change.newValue
      }
    }).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 通知配置变化
   */
  private notifyConfigChanged(
    key: string,
    change: chrome.storage.StorageChange
  ): void {
    chrome.runtime.sendMessage({
      type: 'CONFIG_CHANGED',
      payload: {
        key,
        oldValue: change.oldValue,
        newValue: change.newValue
      }
    }).catch(() => {
      // 忽略没有监听器的错误
    });
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    console.log('Cleaning up background service');
    
    try {
      await this.alarmManager.cleanup();
      await this.tabManager.cleanup();
    } catch (error) {
      console.error('Error during cleanup:', error);
    }
  }
}

// 创建并初始化后台服务
const backgroundService = new BackgroundService();

// 当 Service Worker 启动时初始化
(async () => {
  try {
    console.log('Starting background service initialization...');
    await backgroundService.initialize();
  } catch (error) {
    console.error('Critical error during background service initialization:', error);
    console.error('Error stack:', error.stack);
  }
})();

// 导出供其他模块使用
export { backgroundService };