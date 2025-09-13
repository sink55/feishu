/**
 * 页面解析器 - 提取页面信息
 */

export interface PageInfo {
  title: string;
  description: string;
  keywords: string[];
  author?: string;
  publishDate?: string;
  readingTime?: number;
  contentType: 'article' | 'video' | 'tool' | 'reference' | 'documentation';
  language?: string;
  mainImage?: string;
  canonicalUrl?: string;
  wordCount?: number;
  hasCode?: boolean;
  socialMeta?: {
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    twitterTitle?: string;
    twitterDescription?: string;
    twitterImage?: string;
  };
}

export class PageParser {
  private cache: Map<string, any> = new Map();
  private observers: MutationObserver[] = [];

  /**
   * 初始化页面解析器
   */
  async initialize(): Promise<void> {
    // 清除缓存
    this.cache.clear();
    
    // 设置DOM变化监听器（可选）
    this.setupMutationObserver();
  }

  /**
   * 提取页面信息
   */
  async extractPageInfo(): Promise<PageInfo> {
    const cacheKey = 'page_info';
    
    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const pageInfo: PageInfo = {
      title: this.extractTitle(),
      description: this.extractDescription(),
      keywords: this.extractKeywords(),
      author: this.extractAuthor(),
      publishDate: this.extractPublishDate(),
      readingTime: this.estimateReadingTime(),
      contentType: this.detectContentType(),
      language: this.extractLanguage(),
      mainImage: this.extractMainImage(),
      canonicalUrl: this.extractCanonicalUrl(),
      wordCount: this.getWordCount(),
      hasCode: this.hasCodeContent(),
      socialMeta: this.extractSocialMeta()
    };

    // 缓存结果
    this.cache.set(cacheKey, pageInfo);
    
    return pageInfo;
  }

  /**
   * 提取页面标题
   */
  private extractTitle(): string {
    // 优先级：og:title > twitter:title > h1 > title
    const ogTitle = this.getMetaContent('property', 'og:title');
    if (ogTitle) return ogTitle;

    const twitterTitle = this.getMetaContent('name', 'twitter:title');
    if (twitterTitle) return twitterTitle;

    const h1 = document.querySelector('h1');
    if (h1 && h1.textContent?.trim()) {
      return h1.textContent.trim();
    }

    return document.title || '';
  }

  /**
   * 提取页面描述
   */
  private extractDescription(): string {
    // 优先级：og:description > twitter:description > meta description > 第一段文字
    const ogDescription = this.getMetaContent('property', 'og:description');
    if (ogDescription) return ogDescription;

    const twitterDescription = this.getMetaContent('name', 'twitter:description');
    if (twitterDescription) return twitterDescription;

    const metaDescription = this.getMetaContent('name', 'description');
    if (metaDescription) return metaDescription;

    // 尝试从第一段提取
    const firstParagraph = document.querySelector('p');
    if (firstParagraph && firstParagraph.textContent?.trim()) {
      return firstParagraph.textContent.trim().substring(0, 300);
    }

    return '';
  }

  /**
   * 提取关键词
   */
  private extractKeywords(): string[] {
    const keywords: Set<string> = new Set();

    // Meta keywords
    const metaKeywords = this.getMetaContent('name', 'keywords');
    if (metaKeywords) {
      metaKeywords.split(',').forEach(keyword => {
        const cleaned = keyword.trim().toLowerCase();
        if (cleaned) keywords.add(cleaned);
      });
    }

    // 从标题提取
    const title = document.title.toLowerCase();
    this.extractWordsFromText(title).forEach(word => keywords.add(word));

    // 从H1-H3标签提取
    document.querySelectorAll('h1, h2, h3').forEach(heading => {
      if (heading.textContent) {
        this.extractWordsFromText(heading.textContent.toLowerCase())
          .forEach(word => keywords.add(word));
      }
    });

    // 从strong/b标签提取
    document.querySelectorAll('strong, b').forEach(element => {
      if (element.textContent) {
        this.extractWordsFromText(element.textContent.toLowerCase())
          .forEach(word => keywords.add(word));
      }
    });

    return Array.from(keywords).slice(0, 20); // 限制数量
  }

  /**
   * 从文本提取有意义的词汇
   */
  private extractWordsFromText(text: string): string[] {
    // 简单的词汇提取，排除常见停用词
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这'
    ]);

    return text
      .replace(/[^\w\s\u4e00-\u9fa5]/g, ' ') // 移除特殊字符，保留中文
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word))
      .slice(0, 10);
  }

  /**
   * 提取作者信息
   */
  private extractAuthor(): string | undefined {
    // 尝试多种方式提取作者
    const authorSelectors = [
      'meta[name="author"]',
      'meta[property="article:author"]',
      '[rel="author"]',
      '.author',
      '.byline',
      '.writer',
      '.post-author'
    ];

    for (const selector of authorSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const content = element.getAttribute('content') || element.textContent;
        if (content?.trim()) {
          return content.trim();
        }
      }
    }

    return undefined;
  }

  /**
   * 提取发布日期
   */
  private extractPublishDate(): string | undefined {
    // 尝试多种方式提取发布日期
    const dateSelectors = [
      'meta[property="article:published_time"]',
      'meta[name="publish-date"]',
      'meta[name="date"]',
      'time[datetime]',
      '.publish-date',
      '.post-date',
      '.date'
    ];

    for (const selector of dateSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const dateValue = element.getAttribute('content') || 
                         element.getAttribute('datetime') || 
                         element.textContent;
        
        if (dateValue) {
          const date = new Date(dateValue);
          if (!isNaN(date.getTime())) {
            return date.toISOString();
          }
        }
      }
    }

    return undefined;
  }

  /**
   * 估算阅读时间
   */
  private estimateReadingTime(): number {
    const wordCount = this.getWordCount();
    const wordsPerMinute = 200; // 平均阅读速度
    return Math.ceil(wordCount / wordsPerMinute);
  }

  /**
   * 获取字数
   */
  private getWordCount(): number {
    const content = this.extractMainContent();
    if (!content) return 0;

    // 处理中英文混合文本
    const chineseChars = (content.match(/[\u4e00-\u9fa5]/g) || []).length;
    const englishWords = content
      .replace(/[\u4e00-\u9fa5]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 0).length;

    return chineseChars + englishWords;
  }

  /**
   * 提取主要内容
   */
  private extractMainContent(): string {
    // 尝试查找主要内容区域
    const contentSelectors = [
      'article',
      'main',
      '.content',
      '.post-content',
      '.entry-content',
      '.article-content',
      '#content',
      '.main-content'
    ];

    for (const selector of contentSelectors) {
      const element = document.querySelector(selector);
      if (element && element.textContent) {
        return element.textContent;
      }
    }

    // 如果没找到，返回body内容
    return document.body.textContent || '';
  }

  /**
   * 检测内容类型
   */
  private detectContentType(): PageInfo['contentType'] {
    const url = window.location.href.toLowerCase();
    const title = document.title.toLowerCase();
    const content = this.extractMainContent().toLowerCase();

    // 视频网站
    if (url.includes('youtube.com') || url.includes('bilibili.com') || 
        url.includes('vimeo.com') || document.querySelector('video')) {
      return 'video';
    }

    // 工具网站
    if (url.includes('tool') || title.includes('tool') || title.includes('工具') ||
        document.querySelector('input[type="text"], textarea, select')) {
      return 'tool';
    }

    // 文档网站
    if (url.includes('docs') || url.includes('documentation') || 
        title.includes('documentation') || title.includes('文档') ||
        content.includes('api') || content.includes('reference')) {
      return 'documentation';
    }

    // 文章（默认）
    return 'article';
  }

  /**
   * 提取语言
   */
  private extractLanguage(): string | undefined {
    return document.documentElement.lang || 
           this.getMetaContent('http-equiv', 'content-language') ||
           undefined;
  }

  /**
   * 提取主图片
   */
  private extractMainImage(): string | undefined {
    // 优先级：og:image > twitter:image > 第一张图片
    const ogImage = this.getMetaContent('property', 'og:image');
    if (ogImage) return this.resolveUrl(ogImage);

    const twitterImage = this.getMetaContent('name', 'twitter:image');
    if (twitterImage) return this.resolveUrl(twitterImage);

    // 查找主要图片
    const mainSelectors = [
      'article img',
      '.content img',
      '.post-content img',
      'main img'
    ];

    for (const selector of mainSelectors) {
      const img = document.querySelector(selector) as HTMLImageElement;
      if (img && img.src && img.width > 200 && img.height > 200) {
        return this.resolveUrl(img.src);
      }
    }

    return undefined;
  }

  /**
   * 提取规范URL
   */
  private extractCanonicalUrl(): string | undefined {
    const canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    return canonical?.href;
  }

  /**
   * 检查是否包含代码
   */
  private hasCodeContent(): boolean {
    return !!(document.querySelector('code, pre, .highlight, .code-block') ||
              this.extractMainContent().includes('function') ||
              this.extractMainContent().includes('class') ||
              this.extractMainContent().includes('import'));
  }

  /**
   * 提取社交媒体元数据
   */
  private extractSocialMeta(): PageInfo['socialMeta'] {
    return {
      ogTitle: this.getMetaContent('property', 'og:title'),
      ogDescription: this.getMetaContent('property', 'og:description'),
      ogImage: this.getMetaContent('property', 'og:image'),
      twitterTitle: this.getMetaContent('name', 'twitter:title'),
      twitterDescription: this.getMetaContent('name', 'twitter:description'),
      twitterImage: this.getMetaContent('name', 'twitter:image')
    };
  }

  /**
   * 获取网站图标URL
   */
  getFaviconUrl(): string | undefined {
    // 尝试多种方式获取favicon
    const iconSelectors = [
      'link[rel*="icon"]',
      'link[rel="shortcut icon"]',
      'link[rel="apple-touch-icon"]'
    ];

    for (const selector of iconSelectors) {
      const link = document.querySelector(selector) as HTMLLinkElement;
      if (link && link.href) {
        return this.resolveUrl(link.href);
      }
    }

    // 默认favicon路径
    return this.resolveUrl('/favicon.ico');
  }

  /**
   * 获取Meta标签内容
   */
  private getMetaContent(attribute: string, value: string): string | undefined {
    const meta = document.querySelector(`meta[${attribute}="${value}"]`) as HTMLMetaElement;
    return meta?.content;
  }

  /**
   * 解析相对URL为绝对URL
   */
  private resolveUrl(url: string): string {
    if (url.startsWith('http')) {
      return url;
    }
    
    const base = new URL(window.location.href);
    return new URL(url, base.origin).href;
  }

  /**
   * 设置DOM变化监听器
   */
  private setupMutationObserver(): void {
    // 监听标题变化（用于SPA应用）
    const titleObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' && mutation.target === document.querySelector('title')) {
          this.cache.clear(); // 清除缓存
        }
      });
    });

    const titleElement = document.querySelector('title');
    if (titleElement) {
      titleObserver.observe(titleElement, { childList: true });
      this.observers.push(titleObserver);
    }

    // 监听主要内容变化
    const contentObserver = new MutationObserver(() => {
      // 延迟清除缓存，避免频繁重新解析
      setTimeout(() => {
        this.cache.clear();
      }, 1000);
    });

    const mainContent = document.querySelector('main, article, .content, #content');
    if (mainContent) {
      contentObserver.observe(mainContent, {
        childList: true,
        subtree: true
      });
      this.observers.push(contentObserver);
    }
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.observers.forEach(observer => observer.disconnect());
    this.observers = [];
    this.cache.clear();
  }
}