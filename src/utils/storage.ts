/**
 * Chrome 存储管理工具 - 包含安全存储功能
 */

import type { BookmarkItem, StorageQuota, StorageStats } from '@/types';
import { CryptoUtils } from './crypto';

/**
 * 安全存储管理器 - 专门用于处理敏感数据
 */
export class SecureStorageManager {
  private static readonly SECURE_KEY_PREFIX = 'secure_';
  private static readonly MASTER_KEY_NAME = 'master_encryption_key';
  private static readonly KEY_DERIVATION_INFO = 'feishu_extension_v1';
  
  private static masterKey: CryptoKey | null = null;
  private static keyDerivationSalt: Uint8Array | null = null;

  /**
   * 初始化安全存储系统
   */
  static async initialize(userPassword?: string): Promise<void> {
    try {
      // 尝试从存储中获取现有的密钥派生盐
      const saltResult = await chrome.storage.local.get('key_derivation_salt');
      
      if (saltResult.key_derivation_salt) {
        this.keyDerivationSalt = new Uint8Array(saltResult.key_derivation_salt);
      } else {
        // 生成新的盐值
        this.keyDerivationSalt = CryptoUtils.generateSalt(64);
        await chrome.storage.local.set({
          'key_derivation_salt': Array.from(this.keyDerivationSalt)
        });
      }

      // 如果提供了用户密码，使用密码派生密钥
      if (userPassword) {
        const { key } = await CryptoUtils.deriveKeyFromPassword(userPassword, this.keyDerivationSalt);
        this.masterKey = key;
      } else {
        // 尝试从存储中获取加密的主密钥
        const keyResult = await chrome.storage.local.get(this.MASTER_KEY_NAME);
        
        if (keyResult[this.MASTER_KEY_NAME]) {
          // 这里需要用户输入密码来解密主密钥
          throw new Error('Master key exists but user password required');
        } else {
          // 生成新的主密钥
          this.masterKey = await CryptoUtils.generateKey();
          await this.storeMasterKey();
        }
      }
    } catch (error) {
      console.error('Failed to initialize secure storage:', error);
      throw error;
    }
  }

  /**
   * 存储主密钥（加密存储）
   */
  private static async storeMasterKey(): Promise<void> {
    if (!this.masterKey) {
      throw new Error('Master key not initialized');
    }

    // 导出密钥进行存储
    const exportedKey = await crypto.subtle.exportKey('raw', this.masterKey);
    const keyData = new Uint8Array(exportedKey);
    
    // 使用设备特定信息生成存储密钥
    const deviceInfo = await this.getDeviceFingerprint();
    const storageKey = await CryptoUtils.hash(deviceInfo + this.KEY_DERIVATION_INFO);
    
    // 使用从设备指纹派生的密钥加密主密钥
    const { key: storageEncryptionKey } = await CryptoUtils.deriveKeyFromPassword(
      storageKey, 
      this.keyDerivationSalt!
    );
    
    const encryptedKey = await CryptoUtils.encrypt(
      Array.from(keyData).join(','),
      storageEncryptionKey,
      this.KEY_DERIVATION_INFO
    );

    await chrome.storage.local.set({
      [this.MASTER_KEY_NAME]: encryptedKey
    });
  }

  /**
   * 获取设备指纹用于密钥派生
   */
  private static async getDeviceFingerprint(): Promise<string> {
    const fingerprint: string[] = [];
    
    // 浏览器信息
    fingerprint.push(navigator.userAgent);
    fingerprint.push(navigator.language);
    fingerprint.push(String(screen.width) + 'x' + String(screen.height));
    fingerprint.push(String(new Date().getTimezoneOffset()));
    
    // 扩展ID（如果可获取）
    if (chrome.runtime && chrome.runtime.id) {
      fingerprint.push(chrome.runtime.id);
    }
    
    return fingerprint.join('|');
  }

  /**
   * 安全存储敏感数据
   */
  static async setSecureData<T>(key: string, data: T): Promise<void> {
    if (!this.masterKey) {
      throw new Error('Secure storage not initialized');
    }

    const jsonData = JSON.stringify(data);
    
    // 检查数据是否包含敏感信息
    if (typeof data === 'object' && data !== null) {
      const sanitized = CryptoUtils.sanitizeObject(data, {
        maskStrategy: 'full'
      });
      
      // 记录安全审计日志
      await this.logSecurityEvent('secure_data_store', {
        key: CryptoUtils.maskSensitiveData(key, 'partial'),
        dataSize: jsonData.length,
        sanitizedData: sanitized
      });
    }

    const encryptedData = await CryptoUtils.encrypt(
      jsonData,
      this.masterKey,
      key // 使用键名作为附加认证数据
    );

    const secureKey = this.SECURE_KEY_PREFIX + key;
    await chrome.storage.local.set({
      [secureKey]: {
        encrypted: true,
        data: encryptedData,
        timestamp: Date.now(),
        version: 1
      }
    });
  }

  /**
   * 获取安全存储的数据
   */
  static async getSecureData<T>(key: string): Promise<T | null> {
    if (!this.masterKey) {
      throw new Error('Secure storage not initialized');
    }

    const secureKey = this.SECURE_KEY_PREFIX + key;
    const result = await chrome.storage.local.get(secureKey);

    if (!result[secureKey]) {
      return null;
    }

    const storedData = result[secureKey];
    
    if (!storedData.encrypted) {
      // 升级旧的未加密数据
      await this.setSecureData(key, storedData.data);
      return storedData.data;
    }

    try {
      const decryptedData = await CryptoUtils.decrypt(
        storedData.data,
        this.masterKey,
        key // 使用键名作为附加认证数据验证
      );

      // 记录访问日志
      await this.logSecurityEvent('secure_data_access', {
        key: CryptoUtils.maskSensitiveData(key, 'partial'),
        timestamp: storedData.timestamp
      });

      return JSON.parse(decryptedData);
    } catch (error) {
      // 记录解密失败事件
      await this.logSecurityEvent('decryption_failed', {
        key: CryptoUtils.maskSensitiveData(key, 'partial'),
        error: 'Decryption failed'
      });
      
      console.error('Failed to decrypt secure data:', error);
      return null;
    }
  }

  /**
   * 删除安全存储的数据
   */
  static async removeSecureData(key: string): Promise<void> {
    const secureKey = this.SECURE_KEY_PREFIX + key;
    await chrome.storage.local.remove(secureKey);
    
    // 记录删除事件
    await this.logSecurityEvent('secure_data_delete', {
      key: CryptoUtils.maskSensitiveData(key, 'partial')
    });
  }

  /**
   * 列出所有安全存储的键
   */
  static async listSecureKeys(): Promise<string[]> {
    const all = await chrome.storage.local.get(null);
    return Object.keys(all)
      .filter(key => key.startsWith(this.SECURE_KEY_PREFIX))
      .map(key => key.substring(this.SECURE_KEY_PREFIX.length));
  }

  /**
   * 清空所有安全数据
   */
  static async clearSecureData(): Promise<void> {
    const keys = await this.listSecureKeys();
    const secureKeys = keys.map(key => this.SECURE_KEY_PREFIX + key);
    
    await chrome.storage.local.remove(secureKeys);
    
    // 记录清空事件
    await this.logSecurityEvent('secure_data_clear', {
      keysCount: keys.length
    });
  }

  /**
   * 更改主密钥
   */
  static async changeMasterKey(oldPassword: string, newPassword: string): Promise<void> {
    // 验证旧密码
    if (!await this.verifyPassword(oldPassword)) {
      throw new Error('Invalid old password');
    }

    // 获取所有安全数据
    const keys = await this.listSecureKeys();
    const dataBackup: Record<string, any> = {};
    
    for (const key of keys) {
      dataBackup[key] = await this.getSecureData(key);
    }

    // 生成新的密钥
    const { key: newKey } = await CryptoUtils.deriveKeyFromPassword(
      newPassword, 
      this.keyDerivationSalt!
    );
    
    this.masterKey = newKey;

    // 重新加密所有数据
    for (const [key, data] of Object.entries(dataBackup)) {
      if (data !== null) {
        await this.setSecureData(key, data);
      }
    }

    // 存储新的主密钥
    await this.storeMasterKey();
    
    // 记录密钥更改事件
    await this.logSecurityEvent('master_key_changed', {
      timestamp: Date.now()
    });
  }

  /**
   * 验证密码
   */
  private static async verifyPassword(password: string): Promise<boolean> {
    // 这是一个简化的实现，实际应用中可能需要更复杂的验证
    try {
      const { key } = await CryptoUtils.deriveKeyFromPassword(
        password, 
        this.keyDerivationSalt!
      );
      
      // 尝试解密一个测试数据来验证密码
      const testResult = await chrome.storage.local.get(this.MASTER_KEY_NAME);
      if (testResult[this.MASTER_KEY_NAME]) {
        const storageKey = await CryptoUtils.hash(
          await this.getDeviceFingerprint() + this.KEY_DERIVATION_INFO
        );
        const { key: storageEncryptionKey } = await CryptoUtils.deriveKeyFromPassword(
          storageKey, 
          this.keyDerivationSalt!
        );
        
        await CryptoUtils.decrypt(
          testResult[this.MASTER_KEY_NAME],
          storageEncryptionKey,
          this.KEY_DERIVATION_INFO
        );
        
        return true;
      }
      
      return false;
    } catch {
      return false;
    }
  }

  /**
   * 记录安全事件日志
   */
  private static async logSecurityEvent(
    eventType: string, 
    details: Record<string, any>
  ): Promise<void> {
    const event = {
      type: eventType,
      timestamp: Date.now(),
      details,
      session_id: await this.getSessionId()
    };

    // 获取现有日志
    const logResult = await chrome.storage.local.get('security_audit_log');
    const logs = logResult.security_audit_log || [];
    
    // 添加新事件
    logs.push(event);
    
    // 保持最多1000条日志记录
    if (logs.length > 1000) {
      logs.splice(0, logs.length - 1000);
    }

    await chrome.storage.local.set({
      security_audit_log: logs
    });
  }

  /**
   * 获取会话ID
   */
  private static async getSessionId(): Promise<string> {
    // 直接使用chrome storage API避免循环引用
    let sessionId: string | undefined;
    
    if (chrome.storage.session) {
      const result = await chrome.storage.session.get('security_session_id');
      sessionId = result['security_session_id'];
    } else {
      // fallback
      const result = await chrome.storage.local.get('session_security_session_id');
      sessionId = result['session_security_session_id'];
    }
    
    if (!sessionId) {
      sessionId = CryptoUtils.generateSecureRandomString(32);
      
      if (chrome.storage.session) {
        await chrome.storage.session.set({ 'security_session_id': sessionId });
      } else {
        await chrome.storage.local.set({ 'session_security_session_id': sessionId });
      }
    }
    
    return sessionId;
  }

  /**
   * 获取安全审计日志
   */
  static async getSecurityAuditLog(): Promise<any[]> {
    const result = await chrome.storage.local.get('security_audit_log');
    return result.security_audit_log || [];
  }

  /**
   * 清理审计日志
   */
  static async clearSecurityAuditLog(): Promise<void> {
    await chrome.storage.local.remove('security_audit_log');
  }
}

export class StorageManager {
  private static readonly COMPRESSION_THRESHOLD = 1024; // 1KB 以上进行压缩
  private static readonly MAX_ITEMS_PER_KEY = 1000; // 单个键最大存储项目数
  private static readonly INDEX_KEY_PREFIX = 'index_';
  private static readonly DATA_KEY_PREFIX = 'data_';

  /**
   * 存储单个书签
   */
  static async setBookmark(bookmark: BookmarkItem): Promise<void> {
    const key = `bookmark_${bookmark.id}`;
    const data = JSON.stringify(bookmark);
    
    // 如果数据较大，进行压缩
    if (data.length > this.COMPRESSION_THRESHOLD) {
      const compressed = await this.compress(data);
      await chrome.storage.local.set({
        [key]: {
          compressed: true,
          data: compressed
        }
      });
    } else {
      await chrome.storage.local.set({
        [key]: {
          compressed: false,
          data: bookmark
        }
      });
    }

    // 更新索引
    await this.updateIndex(bookmark.id, 'add');
  }

  /**
   * 获取单个书签
   */
  static async getBookmark(id: string): Promise<BookmarkItem | null> {
    const key = `bookmark_${id}`;
    const result = await chrome.storage.local.get(key);
    
    if (!result[key]) {
      return null;
    }

    const storedData = result[key];
    
    if (storedData.compressed) {
      const decompressed = await this.decompress(storedData.data);
      return JSON.parse(decompressed);
    } else {
      return storedData.data;
    }
  }

  /**
   * 批量存储书签
   */
  static async setBookmarks(bookmarks: BookmarkItem[]): Promise<void> {
    const chunks = this.chunkArray(bookmarks, this.MAX_ITEMS_PER_KEY);
    const operations: Promise<void>[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const chunkKey = `${this.DATA_KEY_PREFIX}${i}`;
      const data = JSON.stringify(chunk);
      
      operations.push(
        (async () => {
          if (data.length > this.COMPRESSION_THRESHOLD) {
            const compressed = await this.compress(data);
            await chrome.storage.local.set({
              [chunkKey]: {
                compressed: true,
                data: compressed,
                count: chunk.length
              }
            });
          } else {
            await chrome.storage.local.set({
              [chunkKey]: {
                compressed: false,
                data: chunk,
                count: chunk.length
              }
            });
          }
        })()
      );
    }

    await Promise.all(operations);
    
    // 更新主索引
    await this.updateMainIndex(bookmarks.map(b => b.id));
  }

  /**
   * 获取所有书签
   */
  static async getAllBookmarks(): Promise<BookmarkItem[]> {
    try {
      const indexResult = await chrome.storage.local.get('main_index');
      const mainIndex = indexResult.main_index || { chunks: 0, total: 0 };
      
      if (mainIndex.chunks === 0) {
        return [];
      }

      const chunks: BookmarkItem[][] = [];
      const operations: Promise<void>[] = [];

      for (let i = 0; i < mainIndex.chunks; i++) {
        const chunkKey = `${this.DATA_KEY_PREFIX}${i}`;
        operations.push(
          (async () => {
            const result = await chrome.storage.local.get(chunkKey);
            if (result[chunkKey]) {
              const storedData = result[chunkKey];
              
              if (storedData.compressed) {
                const decompressed = await this.decompress(storedData.data);
                chunks[i] = JSON.parse(decompressed);
              } else {
                chunks[i] = storedData.data;
              }
            } else {
              chunks[i] = [];
            }
          })()
        );
      }

      await Promise.all(operations);
      return chunks.flat();
    } catch (error) {
      console.error('Error getting all bookmarks:', error);
      return [];
    }
  }

  /**
   * 删除书签
   */
  static async removeBookmark(id: string): Promise<void> {
    const key = `bookmark_${id}`;
    await chrome.storage.local.remove(key);
    await this.updateIndex(id, 'remove');
  }

  /**
   * 批量删除书签
   */
  static async removeBookmarks(ids: string[]): Promise<void> {
    const keys = ids.map(id => `bookmark_${id}`);
    await chrome.storage.local.remove(keys);
    
    for (const id of ids) {
      await this.updateIndex(id, 'remove');
    }
  }

  /**
   * 清空所有书签
   */
  static async clearAllBookmarks(): Promise<void> {
    const keys = await this.getAllBookmarkKeys();
    await chrome.storage.local.remove(keys);
    await chrome.storage.local.remove(['main_index', 'bookmark_index']);
  }

  /**
   * 搜索书签
   */
  static async searchBookmarks(query: string): Promise<BookmarkItem[]> {
    const allBookmarks = await this.getAllBookmarks();
    const lowerQuery = query.toLowerCase();
    
    return allBookmarks.filter(bookmark => 
      bookmark.title.toLowerCase().includes(lowerQuery) ||
      bookmark.url.toLowerCase().includes(lowerQuery) ||
      bookmark.remark.toLowerCase().includes(lowerQuery) ||
      bookmark.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
    );
  }

  /**
   * 分页获取书签
   */
  static async getBookmarksByPage(
    page: number, 
    pageSize: number = 50
  ): Promise<{ items: BookmarkItem[], total: number, hasNext: boolean }> {
    const allBookmarks = await this.getAllBookmarks();
    const start = page * pageSize;
    const end = start + pageSize;
    
    return {
      items: allBookmarks.slice(start, end),
      total: allBookmarks.length,
      hasNext: end < allBookmarks.length
    };
  }

  /**
   * 获取存储统计信息
   */
  static async getStorageStats(): Promise<StorageStats> {
    const all = await chrome.storage.local.get(null);
    const bookmarkKeys = Object.keys(all).filter(key => key.startsWith('bookmark_'));
    
    let totalSize = 0;
    let largestItem = 0;
    
    for (const key of Object.keys(all)) {
      const size = JSON.stringify(all[key]).length;
      totalSize += size;
      if (size > largestItem) {
        largestItem = size;
      }
    }

    const quota = await this.getStorageQuota();
    
    return {
      bookmarks_count: bookmarkKeys.length,
      total_size: totalSize,
      average_size: bookmarkKeys.length > 0 ? Math.round(totalSize / bookmarkKeys.length) : 0,
      largest_item: largestItem,
      storage_quota: quota
    };
  }

  /**
   * 获取存储配额信息
   */
  static async getStorageQuota(): Promise<StorageQuota> {
    try {
      const quota = await chrome.storage.local.getBytesInUse();
      const maxQuota = chrome.storage.local.QUOTA_BYTES || 5242880; // 5MB 默认值
      
      return {
        used: quota,
        available: maxQuota - quota,
        total: maxQuota,
        percentage: Math.round((quota / maxQuota) * 100)
      };
    } catch {
      return {
        used: 0,
        available: 5242880,
        total: 5242880,
        percentage: 0
      };
    }
  }

  /**
   * 清理过期数据
   */
  static async cleanupExpiredData(retentionDays: number = 365): Promise<number> {
    const allBookmarks = await this.getAllBookmarks();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    
    const expiredBookmarks = allBookmarks.filter(bookmark => 
      new Date(bookmark.created_at) < cutoffDate
    );
    
    if (expiredBookmarks.length > 0) {
      const expiredIds = expiredBookmarks.map(b => b.id);
      await this.removeBookmarks(expiredIds);
    }
    
    return expiredBookmarks.length;
  }

  /**
   * 导出数据
   */
  static async exportData(): Promise<string> {
    const allBookmarks = await this.getAllBookmarks();
    const exportData = {
      version: '1.0',
      exported_at: new Date().toISOString(),
      bookmarks: allBookmarks
    };
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * 导入数据
   */
  static async importData(jsonData: string): Promise<{ success: number, errors: number }> {
    try {
      const data = JSON.parse(jsonData);
      
      if (!data.bookmarks || !Array.isArray(data.bookmarks)) {
        throw new Error('Invalid data format');
      }
      
      let success = 0;
      let errors = 0;
      
      for (const bookmark of data.bookmarks) {
        try {
          await this.setBookmark(bookmark);
          success++;
        } catch {
          errors++;
        }
      }
      
      return { success, errors };
    } catch {
      return { success: 0, errors: 1 };
    }
  }

  /**
   * 数据压缩
   */
  private static async compress(data: string): Promise<string> {
    // 简单的压缩实现 - 实际项目中可以使用更好的压缩算法
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const bytes = encoder.encode(data);
    
    // 使用 deflate 压缩 (如果浏览器支持)
    if ('CompressionStream' in window) {
      const compressionStream = new CompressionStream('deflate');
      const writer = compressionStream.writable.getWriter();
      const reader = compressionStream.readable.getReader();
      
      writer.write(bytes);
      writer.close();
      
      const chunks: Uint8Array[] = [];
      let done = false;
      
      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) chunks.push(value);
      }
      
      const compressed = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
      let offset = 0;
      
      for (const chunk of chunks) {
        compressed.set(chunk, offset);
        offset += chunk.length;
      }
      
      return btoa(decoder.decode(compressed));
    }
    
    // fallback - 返回原始数据
    return data;
  }

  /**
   * 数据解压
   */
  private static async decompress(compressedData: string): Promise<string> {
    // 如果数据没有被压缩，直接返回
    if (typeof compressedData === 'string' && !compressedData.startsWith('compressed:')) {
      return compressedData;
    }
    
    try {
      const bytes = new Uint8Array(atob(compressedData).split('').map(char => char.charCodeAt(0)));
      
      if ('DecompressionStream' in window) {
        const decompressionStream = new DecompressionStream('deflate');
        const writer = decompressionStream.writable.getWriter();
        const reader = decompressionStream.readable.getReader();
        
        writer.write(bytes);
        writer.close();
        
        const chunks: Uint8Array[] = [];
        let done = false;
        
        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) chunks.push(value);
        }
        
        const decompressed = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
        let offset = 0;
        
        for (const chunk of chunks) {
          decompressed.set(chunk, offset);
          offset += chunk.length;
        }
        
        const decoder = new TextDecoder();
        return decoder.decode(decompressed);
      }
      
      // fallback
      return compressedData;
    } catch {
      return compressedData;
    }
  }

  /**
   * 更新书签索引
   */
  private static async updateIndex(bookmarkId: string, operation: 'add' | 'remove'): Promise<void> {
    const result = await chrome.storage.local.get('bookmark_index');
    const index = result.bookmark_index || [];
    
    if (operation === 'add') {
      if (!index.includes(bookmarkId)) {
        index.push(bookmarkId);
      }
    } else if (operation === 'remove') {
      const indexToRemove = index.indexOf(bookmarkId);
      if (indexToRemove > -1) {
        index.splice(indexToRemove, 1);
      }
    }
    
    await chrome.storage.local.set({ bookmark_index: index });
  }

  /**
   * 更新主索引
   */
  private static async updateMainIndex(bookmarkIds: string[]): Promise<void> {
    const chunks = Math.ceil(bookmarkIds.length / this.MAX_ITEMS_PER_KEY);
    await chrome.storage.local.set({
      main_index: {
        chunks,
        total: bookmarkIds.length,
        updated_at: new Date().toISOString()
      }
    });
  }

  /**
   * 获取所有书签键
   */
  private static async getAllBookmarkKeys(): Promise<string[]> {
    const all = await chrome.storage.local.get(null);
    return Object.keys(all).filter(key => 
      key.startsWith('bookmark_') || 
      key.startsWith(this.DATA_KEY_PREFIX) ||
      key.startsWith(this.INDEX_KEY_PREFIX)
    );
  }

  /**
   * 数组分块
   */
  private static chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * 存储配置信息
   */
  static async setConfig<T>(key: string, value: T): Promise<void> {
    await chrome.storage.local.set({ [`config_${key}`]: value });
  }

  /**
   * 获取配置信息
   */
  static async getConfig<T>(key: string, defaultValue?: T): Promise<T | undefined> {
    const result = await chrome.storage.local.get(`config_${key}`);
    return result[`config_${key}`] ?? defaultValue;
  }

  /**
   * 存储临时数据 (会话级别)
   */
  static async setSession<T>(key: string, value: T): Promise<void> {
    if (chrome.storage.session) {
      await chrome.storage.session.set({ [key]: value });
    } else {
      // fallback 到 local storage
      await chrome.storage.local.set({ [`session_${key}`]: value });
    }
  }

  /**
   * 获取临时数据
   */
  static async getSession<T>(key: string): Promise<T | undefined> {
    if (chrome.storage.session) {
      const result = await chrome.storage.session.get(key);
      return result[key];
    } else {
      // fallback
      const result = await chrome.storage.local.get(`session_${key}`);
      return result[`session_${key}`];
    }
  }

  /**
   * 监听存储变化
   */
  static onChanged(callback: (changes: Record<string, chrome.storage.StorageChange>) => void): void {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local') {
        callback(changes);
      }
    });
  }
}