/**
 * URL 处理工具
 */

export class URLUtils {
  /**
   * 验证 URL 格式
   */
  static isValid(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 标准化 URL
   */
  static normalize(url: string): string {
    try {
      const urlObj = new URL(url);
      
      // 移除末尾的斜杠
      if (urlObj.pathname.endsWith('/') && urlObj.pathname.length > 1) {
        urlObj.pathname = urlObj.pathname.slice(0, -1);
      }
      
      // 移除默认端口
      if ((urlObj.protocol === 'http:' && urlObj.port === '80') ||
          (urlObj.protocol === 'https:' && urlObj.port === '443')) {
        urlObj.port = '';
      }
      
      // 统一协议为小写
      urlObj.protocol = urlObj.protocol.toLowerCase();
      urlObj.hostname = urlObj.hostname.toLowerCase();
      
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * 提取域名
   */
  static getDomain(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return '';
    }
  }

  /**
   * 提取根域名 (去除子域名)
   */
  static getRootDomain(url: string): string {
    try {
      const domain = this.getDomain(url);
      const parts = domain.split('.');
      
      // 处理常见的二级域名后缀
      const twoLevelTLDs = ['co.uk', 'com.cn', 'net.cn', 'org.cn', 'gov.cn'];
      const lastTwoParts = parts.slice(-2).join('.');
      
      if (twoLevelTLDs.includes(lastTwoParts)) {
        return parts.slice(-3).join('.');
      }
      
      return parts.slice(-2).join('.');
    } catch {
      return '';
    }
  }

  /**
   * 检查是否为安全链接 (HTTPS)
   */
  static isSecure(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * 检查是否为本地链接
   */
  static isLocal(url: string): boolean {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname.toLowerCase();
      
      return hostname === 'localhost' ||
             hostname === '127.0.0.1' ||
             hostname.startsWith('192.168.') ||
             hostname.startsWith('10.') ||
             hostname.startsWith('172.');
    } catch {
      return false;
    }
  }

  /**
   * 检查是否为敏感网站
   */
  static isSensitive(url: string): boolean {
    const sensitivePatterns = [
      /banking\./i,
      /bank\./i,
      /pay\./i,
      /payment\./i,
      /financial\./i,
      /secure\./i,
      /auth\./i,
      /login\./i,
      /account\./i,
      /admin\./i,
      /localhost/i,
      /127\.0\.0\.1/i,
      /192\.168\./i,
      /10\./i,
      /172\./i
    ];

    return sensitivePatterns.some(pattern => pattern.test(url));
  }

  /**
   * 提取文件扩展名
   */
  static getFileExtension(url: string): string {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const lastDot = pathname.lastIndexOf('.');
      
      if (lastDot === -1 || lastDot === pathname.length - 1) {
        return '';
      }
      
      return pathname.substring(lastDot + 1).toLowerCase();
    } catch {
      return '';
    }
  }

  /**
   * 检查是否为媒体文件
   */
  static isMediaFile(url: string): boolean {
    const mediaExtensions = [
      'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg',
      'mp4', 'webm', 'avi', 'mov', 'mkv',
      'mp3', 'wav', 'ogg', 'flac',
      'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'
    ];
    
    const extension = this.getFileExtension(url);
    return mediaExtensions.includes(extension);
  }

  /**
   * 构建查询参数字符串
   */
  static buildQueryString(params: Record<string, string | number | boolean>): string {
    const searchParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    
    return searchParams.toString();
  }

  /**
   * 解析查询参数
   */
  static parseQueryString(url: string): Record<string, string> {
    try {
      const urlObj = new URL(url);
      const params: Record<string, string> = {};
      
      urlObj.searchParams.forEach((value, key) => {
        params[key] = value;
      });
      
      return params;
    } catch {
      return {};
    }
  }

  /**
   * 移除查询参数
   */
  static removeQueryParams(url: string, paramsToRemove: string[] = []): string {
    try {
      const urlObj = new URL(url);
      
      if (paramsToRemove.length === 0) {
        urlObj.search = '';
      } else {
        paramsToRemove.forEach(param => {
          urlObj.searchParams.delete(param);
        });
      }
      
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * 添加查询参数
   */
  static addQueryParams(url: string, params: Record<string, string | number | boolean>): string {
    try {
      const urlObj = new URL(url);
      
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          urlObj.searchParams.set(key, String(value));
        }
      });
      
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * 获取 favicon URL
   */
  static getFaviconUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      return `${urlObj.protocol}//${urlObj.hostname}/favicon.ico`;
    } catch {
      return '';
    }
  }

  /**
   * 缩短 URL 显示
   */
  static shorten(url: string, maxLength: number = 50): string {
    if (url.length <= maxLength) {
      return url;
    }
    
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname;
      const path = urlObj.pathname + urlObj.search;
      
      if (domain.length >= maxLength) {
        return domain.substring(0, maxLength - 3) + '...';
      }
      
      const remainingLength = maxLength - domain.length - 3; // 3 for "..."
      
      if (path.length <= remainingLength) {
        return domain + path;
      }
      
      return domain + path.substring(0, remainingLength) + '...';
    } catch {
      return url.substring(0, maxLength - 3) + '...';
    }
  }

  /**
   * 检查两个 URL 是否相似
   */
  static areSimilar(url1: string, url2: string): boolean {
    try {
      const norm1 = this.normalize(url1);
      const norm2 = this.normalize(url2);
      
      // 完全相同
      if (norm1 === norm2) return true;
      
      // 只有查询参数不同
      const clean1 = this.removeQueryParams(norm1);
      const clean2 = this.removeQueryParams(norm2);
      
      return clean1 === clean2;
    } catch {
      return false;
    }
  }

  /**
   * 生成 URL 的唯一标识
   */
  static generateId(url: string): string {
    const normalized = this.normalize(url);
    const cleanUrl = this.removeQueryParams(normalized, ['utm_source', 'utm_medium', 'utm_campaign', 'ref', 'source']);
    
    // 简单哈希算法
    let hash = 0;
    for (let i = 0; i < cleanUrl.length; i++) {
      const char = cleanUrl.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    
    return Math.abs(hash).toString(36);
  }

  /**
   * 验证 URL 是否可访问
   */
  static async isAccessible(url: string, timeout: number = 5000): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
        mode: 'no-cors'
      });
      
      clearTimeout(timeoutId);
      return response.ok || response.type === 'opaque';
    } catch {
      return false;
    }
  }

  /**
   * 提取 URL 的显示文本
   */
  static getDisplayText(url: string): string {
    try {
      const urlObj = new URL(url);
      let path = urlObj.pathname;
      
      // 移除末尾的斜杠
      if (path.endsWith('/') && path.length > 1) {
        path = path.slice(0, -1);
      }
      
      // 如果路径为空，返回域名
      if (!path || path === '/') {
        return urlObj.hostname;
      }
      
      // 返回最后一个路径段
      const segments = path.split('/').filter(segment => segment);
      const lastSegment = segments[segments.length - 1];
      
      // 如果最后一个段落看起来像文件名，返回它
      if (lastSegment && lastSegment.includes('.')) {
        return lastSegment;
      }
      
      // 否则返回完整路径
      return urlObj.hostname + path;
    } catch {
      return url;
    }
  }
}