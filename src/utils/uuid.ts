/**
 * UUID 生成工具
 */

export class UUIDUtils {
  /**
   * 生成 UUID v4
   */
  static generate(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /**
   * 生成短 UUID (8位)
   */
  static generateShort(): string {
    return Math.random().toString(36).substring(2, 10);
  }

  /**
   * 生成时间戳 UUID (包含时间信息)
   */
  static generateWithTimestamp(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 10);
    return `${timestamp}-${randomPart}`;
  }

  /**
   * 验证 UUID 格式
   */
  static isValid(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  /**
   * 验证短 UUID 格式
   */
  static isValidShort(uuid: string): boolean {
    const shortUuidRegex = /^[0-9a-z]{8}$/i;
    return shortUuidRegex.test(uuid);
  }

  /**
   * 从时间戳 UUID 中提取时间
   */
  static extractTimestamp(timestampUuid: string): Date | null {
    try {
      const parts = timestampUuid.split('-');
      if (parts.length < 1) return null;
      
      const timestamp = parseInt(parts[0], 36);
      return new Date(timestamp);
    } catch {
      return null;
    }
  }

  /**
   * 生成用于文件名的 UUID（移除特殊字符）
   */
  static generateForFilename(): string {
    return this.generate().replace(/-/g, '');
  }

  /**
   * 生成会话 ID
   */
  static generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `sess_${timestamp}_${random}`;
  }

  /**
   * 生成设备 ID
   */
  static generateDeviceId(): string {
    const browser = this.getBrowserInfo();
    const platform = navigator.platform.toLowerCase();
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    
    return `device_${browser}_${platform}_${timestamp}_${random}`.replace(/[^a-z0-9_]/g, '');
  }

  /**
   * 获取浏览器信息
   */
  private static getBrowserInfo(): string {
    const userAgent = navigator.userAgent.toLowerCase();
    
    if (userAgent.includes('chrome')) return 'chrome';
    if (userAgent.includes('firefox')) return 'firefox';
    if (userAgent.includes('safari')) return 'safari';
    if (userAgent.includes('edge')) return 'edge';
    if (userAgent.includes('opera')) return 'opera';
    
    return 'unknown';
  }

  /**
   * 批量生成 UUID
   */
  static generateBatch(count: number): string[] {
    const uuids: string[] = [];
    for (let i = 0; i < count; i++) {
      uuids.push(this.generate());
    }
    return uuids;
  }

  /**
   * 生成命名空间 UUID (基于内容)
   */
  static generateNamespaced(namespace: string, content: string): string {
    // 简单的基于内容的 UUID 生成
    const combined = namespace + content;
    let hash = 0;
    
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    
    const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
    const randomSuffix = Math.random().toString(16).substring(2, 10);
    
    return `${hexHash.substring(0, 8)}-${hexHash.substring(4, 8)}-4${randomSuffix.substring(0, 3)}-a${randomSuffix.substring(3, 6)}-${randomSuffix}${Math.random().toString(16).substring(2, 8)}`;
  }
}