/**
 * 选择文本处理器
 */

export interface SelectionInfo {
  text: string;
  html: string;
  range?: Range;
  context?: string;
  position?: {
    x: number;
    y: number;
  };
}

export class SelectionHandler {
  private highlights: HTMLElement[] = [];
  private selectionMenu: HTMLElement | null = null;
  private isInitialized = false;

  /**
   * 初始化选择处理器
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    this.setupSelectionListener();
    this.createSelectionMenu();
    
    this.isInitialized = true;
  }

  /**
   * 获取当前选择的文本信息
   */
  getSelection(): SelectionInfo {
    const selection = window.getSelection();
    
    if (!selection || selection.rangeCount === 0) {
      return {
        text: '',
        html: ''
      };
    }

    const range = selection.getRangeAt(0);
    const text = selection.toString().trim();
    
    if (!text) {
      return {
        text: '',
        html: ''
      };
    }

    // 获取HTML内容
    const div = document.createElement('div');
    div.appendChild(range.cloneContents());
    const html = div.innerHTML;

    // 获取上下文
    const context = this.getSelectionContext(range);

    // 获取位置
    const rect = range.getBoundingClientRect();
    const position = {
      x: rect.left + rect.width / 2,
      y: rect.top
    };

    return {
      text,
      html,
      range: range.cloneRange(),
      context,
      position
    };
  }

  /**
   * 获取选择文本的上下文
   */
  private getSelectionContext(range: Range): string {
    const container = range.commonAncestorContainer;
    const element = container.nodeType === Node.TEXT_NODE ? 
                   container.parentElement : 
                   container as Element;

    if (!element) return '';

    const fullText = element.textContent || '';
    const selectedText = range.toString();
    const selectedIndex = fullText.indexOf(selectedText);

    if (selectedIndex === -1) return '';

    // 获取前后各50个字符作为上下文
    const contextLength = 50;
    const start = Math.max(0, selectedIndex - contextLength);
    const end = Math.min(fullText.length, selectedIndex + selectedText.length + contextLength);

    let context = fullText.substring(start, end);

    // 添加省略号
    if (start > 0) context = '...' + context;
    if (end < fullText.length) context = context + '...';

    return context;
  }

  /**
   * 高亮显示文本
   */
  highlightText(text: string, className: string = 'feishu-bookmark-highlight'): void {
    this.clearHighlights();

    if (!text.trim()) return;

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null
    );

    const textNodes: Text[] = [];
    let node;

    while (node = walker.nextNode()) {
      if (node.textContent && node.textContent.includes(text)) {
        textNodes.push(node as Text);
      }
    }

    textNodes.forEach(textNode => {
      const parent = textNode.parentNode;
      if (!parent) return;

      const content = textNode.textContent!;
      const index = content.indexOf(text);
      
      if (index !== -1) {
        // 分割文本节点
        const beforeText = content.substring(0, index);
        const highlightText = content.substring(index, index + text.length);
        const afterText = content.substring(index + text.length);

        // 创建高亮元素
        const highlight = document.createElement('mark');
        highlight.className = className;
        highlight.style.cssText = `
          background-color: #fef3c7;
          color: #92400e;
          padding: 1px 2px;
          border-radius: 2px;
        `;
        highlight.textContent = highlightText;

        // 替换原文本节点
        const fragment = document.createDocumentFragment();
        
        if (beforeText) {
          fragment.appendChild(document.createTextNode(beforeText));
        }
        
        fragment.appendChild(highlight);
        
        if (afterText) {
          fragment.appendChild(document.createTextNode(afterText));
        }

        parent.replaceChild(fragment, textNode);
        this.highlights.push(highlight);
      }
    });
  }

  /**
   * 清除所有高亮
   */
  clearHighlights(): void {
    this.highlights.forEach(highlight => {
      const parent = highlight.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(highlight.textContent || ''), highlight);
        parent.normalize(); // 合并相邻的文本节点
      }
    });
    this.highlights = [];
  }

  /**
   * 设置选择监听器
   */
  private setupSelectionListener(): void {
    let selectionTimeout: NodeJS.Timeout;

    document.addEventListener('mouseup', () => {
      clearTimeout(selectionTimeout);
      selectionTimeout = setTimeout(() => {
        this.handleSelection();
      }, 100);
    });

    document.addEventListener('keyup', (event) => {
      // 只在方向键或选择相关键时处理
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        clearTimeout(selectionTimeout);
        selectionTimeout = setTimeout(() => {
          this.handleSelection();
        }, 100);
      }
    });

    // 点击其他地方时隐藏菜单
    document.addEventListener('click', (event) => {
      if (this.selectionMenu && !this.selectionMenu.contains(event.target as Node)) {
        this.hideSelectionMenu();
      }
    });
  }

  /**
   * 处理文本选择
   */
  private handleSelection(): void {
    const selectionInfo = this.getSelection();
    
    if (selectionInfo.text.length > 0) {
      this.showSelectionMenu(selectionInfo);
    } else {
      this.hideSelectionMenu();
    }
  }

  /**
   * 创建选择菜单
   */
  private createSelectionMenu(): void {
    this.selectionMenu = document.createElement('div');
    this.selectionMenu.className = 'feishu-bookmark-selection-menu';
    this.selectionMenu.style.cssText = `
      position: absolute;
      z-index: 10000;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      padding: 8px;
      display: none;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
    `;

    // 添加按钮
    const saveButton = this.createMenuButton('保存摘录', () => {
      this.saveSelectionAsBookmark();
    });

    const copyButton = this.createMenuButton('复制', () => {
      this.copySelection();
    });

    const highlightButton = this.createMenuButton('高亮', () => {
      this.highlightSelection();
    });

    this.selectionMenu.appendChild(saveButton);
    this.selectionMenu.appendChild(copyButton);
    this.selectionMenu.appendChild(highlightButton);

    document.body.appendChild(this.selectionMenu);
  }

  /**
   * 创建菜单按钮
   */
  private createMenuButton(text: string, onClick: () => void): HTMLElement {
    const button = document.createElement('button');
    button.textContent = text;
    button.style.cssText = `
      background: #f9fafb;
      border: none;
      border-radius: 4px;
      padding: 6px 12px;
      margin: 0 2px;
      cursor: pointer;
      font-size: 12px;
      color: #374151;
      transition: background-color 0.2s;
    `;

    button.addEventListener('mouseenter', () => {
      button.style.backgroundColor = '#e5e7eb';
    });

    button.addEventListener('mouseleave', () => {
      button.style.backgroundColor = '#f9fafb';
    });

    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
      this.hideSelectionMenu();
    });

    return button;
  }

  /**
   * 显示选择菜单
   */
  private showSelectionMenu(selectionInfo: SelectionInfo): void {
    if (!this.selectionMenu || !selectionInfo.position) return;

    const { x, y } = selectionInfo.position;
    
    // 调整位置以确保菜单在视窗内
    const menuRect = this.selectionMenu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = x - menuRect.width / 2;
    let top = y - menuRect.height - 10;

    // 水平边界检查
    if (left < 10) left = 10;
    if (left + menuRect.width > viewportWidth - 10) {
      left = viewportWidth - menuRect.width - 10;
    }

    // 垂直边界检查
    if (top < 10) {
      top = y + 20; // 显示在选择文本下方
    }

    this.selectionMenu.style.left = `${left + window.scrollX}px`;
    this.selectionMenu.style.top = `${top + window.scrollY}px`;
    this.selectionMenu.style.display = 'flex';
  }

  /**
   * 隐藏选择菜单
   */
  private hideSelectionMenu(): void {
    if (this.selectionMenu) {
      this.selectionMenu.style.display = 'none';
    }
  }

  /**
   * 保存选择文本为书签
   */
  private async saveSelectionAsBookmark(): Promise<void> {
    const selectionInfo = this.getSelection();
    
    if (!selectionInfo.text) return;

    try {
      await chrome.runtime.sendMessage({
        type: 'SAVE_BOOKMARK',
        payload: {
          title: document.title,
          url: window.location.href,
          remark: selectionInfo.text,
          tags: ['摘录'],
          priority: 'medium'
        }
      });

      this.showToast('摘录已保存为书签', 'success');
    } catch (error) {
      console.error('Failed to save selection as bookmark:', error);
      this.showToast('保存失败', 'error');
    }
  }

  /**
   * 复制选择文本
   */
  private async copySelection(): Promise<void> {
    const selectionInfo = this.getSelection();
    
    if (!selectionInfo.text) return;

    try {
      await navigator.clipboard.writeText(selectionInfo.text);
      this.showToast('已复制到剪贴板', 'success');
    } catch (error) {
      console.error('Failed to copy selection:', error);
      this.showToast('复制失败', 'error');
    }
  }

  /**
   * 高亮选择文本
   */
  private highlightSelection(): void {
    const selectionInfo = this.getSelection();
    
    if (!selectionInfo.text) return;

    this.highlightText(selectionInfo.text);
    this.showToast('文本已高亮', 'info');
  }

  /**
   * 显示提示消息
   */
  private showToast(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10001;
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
        toast.style.backgroundColor = '#10b981';
        break;
      case 'error':
        toast.style.backgroundColor = '#ef4444';
        break;
      default:
        toast.style.backgroundColor = '#3b82f6';
    }

    toast.textContent = message;
    document.body.appendChild(toast);

    // 动画显示
    requestAnimationFrame(() => {
      toast.style.transform = 'translateX(0)';
      toast.style.opacity = '1';
    });

    // 3秒后自动消失
    setTimeout(() => {
      toast.style.transform = 'translateX(100%)';
      toast.style.opacity = '0';
      
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 3000);
  }

  /**
   * 获取选择文本的父元素
   */
  private getSelectionContainer(): Element | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;

    const range = selection.getRangeAt(0);
    const container = range.commonAncestorContainer;
    
    return container.nodeType === Node.TEXT_NODE ? 
           container.parentElement : 
           container as Element;
  }

  /**
   * 检查选择是否在可编辑元素内
   */
  private isSelectionInEditableElement(): boolean {
    const container = this.getSelectionContainer();
    if (!container) return false;

    return container.closest('input, textarea, [contenteditable="true"]') !== null;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.clearHighlights();
    
    if (this.selectionMenu && this.selectionMenu.parentNode) {
      this.selectionMenu.parentNode.removeChild(this.selectionMenu);
      this.selectionMenu = null;
    }
    
    this.isInitialized = false;
  }
}