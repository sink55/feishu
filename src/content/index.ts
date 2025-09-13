/**
 * 内容脚本入口文件
 */

import { PageParser } from './page-parser';
import { SelectionHandler } from './selection-handler';

class ContentScript {
  private pageParser: PageParser;
  private selectionHandler: SelectionHandler;
  private isInitialized = false;

  constructor() {
    this.pageParser = new PageParser();
    this.selectionHandler = new SelectionHandler();
  }

  /**
   * 初始化内容脚本
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // 等待DOM加载完成
      if (document.readyState === 'loading') {
        await new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve);
        });
      }

      // 初始化各个组件
      await this.pageParser.initialize();
      await this.selectionHandler.initialize();

      // 设置消息监听器
      this.setupMessageListener();

      // 设置快捷键监听器
      this.setupKeyboardListeners();

      this.isInitialized = true;
      console.log('Content script initialized for:', window.location.href);

    } catch (error) {
      console.error('Failed to initialize content script:', error);
    }
  }

  /**
   * 设置消息监听器
   */
  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // 保持消息通道开放
    });
  }

  /**
   * 处理来自背景脚本的消息
   */
  private async handleMessage(
    message: any,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: any) => void
  ): Promise<void> {
    try {
      switch (message.type) {
        case 'EXTRACT_PAGE_INFO':
          const pageInfo = await this.pageParser.extractPageInfo();
          sendResponse({
            success: true,
            data: pageInfo
          });
          break;

        case 'GET_SELECTION':
          const selection = this.selectionHandler.getSelection();
          sendResponse({
            success: true,
            data: selection
          });
          break;

        case 'SAVE_BOOKMARK':
          await this.handleSaveBookmark(message.payload);
          sendResponse({ success: true });
          break;

        case 'HIGHLIGHT_TEXT':
          this.selectionHandler.highlightText(message.payload.text);
          sendResponse({ success: true });
          break;

        case 'CLEAR_HIGHLIGHTS':
          this.selectionHandler.clearHighlights();
          sendResponse({ success: true });
          break;

        default:
          sendResponse({
            success: false,
            error: `Unknown message type: ${message.type}`
          });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * 设置键盘快捷键监听器
   */
  private setupKeyboardListeners(): void {
    document.addEventListener('keydown', (event) => {
      // Ctrl+Shift+S 或 Cmd+Shift+S
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'S') {
        event.preventDefault();
        this.handleQuickSave();
      }

      // Ctrl+Shift+Q 或 Cmd+Shift+Q
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'Q') {
        event.preventDefault();
        this.handleQuickSaveWithSelection();
      }
    });
  }

  /**
   * 处理快速保存
   */
  private async handleQuickSave(): Promise<void> {
    try {
      const pageInfo = await this.pageParser.extractPageInfo();
      
      // 发送消息给background script
      await chrome.runtime.sendMessage({
        type: 'QUICK_SAVE_BOOKMARK',
        payload: {
          title: document.title,
          url: window.location.href,
          favicon: this.pageParser.getFaviconUrl(),
          ...pageInfo
        }
      });

      this.showNotification('书签已保存', 'success');

    } catch (error) {
      console.error('Quick save failed:', error);
      this.showNotification('保存失败', 'error');
    }
  }

  /**
   * 处理带选中内容的快速保存
   */
  private async handleQuickSaveWithSelection(): Promise<void> {
    try {
      const pageInfo = await this.pageParser.extractPageInfo();
      const selection = this.selectionHandler.getSelection();
      
      await chrome.runtime.sendMessage({
        type: 'SAVE_BOOKMARK',
        payload: {
          title: document.title,
          url: window.location.href,
          favicon: this.pageParser.getFaviconUrl(),
          remark: selection.text || '',
          tags: selection.text ? ['摘录'] : [],
          ...pageInfo
        }
      });

      this.showNotification('书签已保存', 'success');

    } catch (error) {
      console.error('Save with selection failed:', error);
      this.showNotification('保存失败', 'error');
    }
  }

  /**
   * 处理保存书签请求
   */
  private async handleSaveBookmark(payload: any): Promise<void> {
    // 这里可以添加更多的页面信息提取逻辑
    const pageInfo = await this.pageParser.extractPageInfo();
    
    const bookmarkData = {
      ...payload,
      ...pageInfo,
      favicon: this.pageParser.getFaviconUrl()
    };

    // 发送到background script处理
    await chrome.runtime.sendMessage({
      type: 'SAVE_BOOKMARK',
      payload: bookmarkData
    });

    this.showNotification('书签已保存', 'success');
  }

  /**
   * 显示页面通知
   */
  private showNotification(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10000;
      padding: 12px 16px;
      border-radius: 8px;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transition: all 0.3s ease;
      transform: translateX(100%);
      opacity: 0;
    `;

    // 设置颜色
    switch (type) {
      case 'success':
        notification.style.backgroundColor = '#10b981';
        break;
      case 'error':
        notification.style.backgroundColor = '#ef4444';
        break;
      default:
        notification.style.backgroundColor = '#3b82f6';
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    // 动画显示
    requestAnimationFrame(() => {
      notification.style.transform = 'translateX(0)';
      notification.style.opacity = '1';
    });

    // 3秒后自动消失
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      notification.style.opacity = '0';
      
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  /**
   * 检查是否应该在当前页面运行
   */
  private shouldRunOnCurrentPage(): boolean {
    const url = window.location.href;
    
    // 排除特殊页面
    if (url.startsWith('chrome://') || 
        url.startsWith('chrome-extension://') ||
        url.startsWith('moz-extension://') ||
        url.startsWith('about:') ||
        url.startsWith('data:') ||
        url.startsWith('blob:')) {
      return false;
    }

    return true;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.selectionHandler.cleanup();
    this.isInitialized = false;
  }
}

// 创建并初始化内容脚本实例
const contentScript = new ContentScript();

// 检查是否应该在当前页面运行
if (contentScript['shouldRunOnCurrentPage']()) {
  contentScript.initialize().catch(console.error);
}

// 页面卸载时清理资源
window.addEventListener('beforeunload', () => {
  contentScript.cleanup();
});

// 导出供其他模块使用
export { contentScript };