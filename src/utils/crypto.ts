/**
 * 加密解密工具函数 - 企业级安全实现
 */

export class CryptoUtils {
  private static readonly ALGORITHM = 'AES-GCM';
  private static readonly KEY_LENGTH = 256;
  private static readonly IV_LENGTH = 16;
  private static readonly TAG_LENGTH = 128;
  
  // 增强的PBKDF2迭代次数，符合OWASP建议
  private static readonly PBKDF2_ITERATIONS = 600000; // 2024年OWASP建议值
  
  // 安全的盐值长度
  private static readonly SALT_LENGTH = 64;

  /**
   * 生成加密密钥
   */
  static async generateKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
      {
        name: this.ALGORITHM,
        length: this.KEY_LENGTH,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * 从密码派生密钥 - 使用增强的PBKDF2配置
   */
  static async deriveKeyFromPassword(password: string, salt?: Uint8Array): Promise<{ key: CryptoKey; salt: Uint8Array }> {
    // 输入验证
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long');
    }

    // 如果没有提供盐值，生成新的
    const actualSalt = salt || this.generateSalt(this.SALT_LENGTH);
    
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    );

    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: actualSalt,
        iterations: this.PBKDF2_ITERATIONS,
        hash: 'SHA-384', // 升级到SHA-384提供更好的安全性
      },
      keyMaterial,
      { name: this.ALGORITHM, length: this.KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );

    return { key, salt: actualSalt };
  }

  /**
   * 加密数据 - 增强版本支持AAD和完整性验证
   */
  static async encrypt(data: string, key: CryptoKey, additionalData?: string): Promise<string> {
    // 输入验证
    if (!data) {
      throw new Error('Data to encrypt cannot be empty');
    }

    const encoder = new TextEncoder();
    const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));
    const plaintext = encoder.encode(data);

    // 准备加密参数
    const encryptParams: AesGcmParams = {
      name: this.ALGORITHM,
      iv: iv,
      tagLength: this.TAG_LENGTH,
    };

    // 如果有附加认证数据，添加到参数中
    if (additionalData) {
      encryptParams.additionalData = encoder.encode(additionalData);
    }

    try {
      const encrypted = await crypto.subtle.encrypt(encryptParams, key, plaintext);

      // 将 IV 和加密数据合并
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);

      return this.arrayBufferToBase64(combined);
    } catch (error) {
      // 安全地处理加密错误，避免信息泄露
      throw new Error('Encryption failed');
    }
  }

  /**
   * 解密数据 - 增强版本支持AAD验证
   */
  static async decrypt(encryptedData: string, key: CryptoKey, additionalData?: string): Promise<string> {
    // 输入验证
    if (!encryptedData) {
      throw new Error('Encrypted data cannot be empty');
    }

    try {
      const combined = this.base64ToArrayBuffer(encryptedData);
      
      // 验证数据长度
      if (combined.length < this.IV_LENGTH) {
        throw new Error('Invalid encrypted data format');
      }

      const iv = combined.slice(0, this.IV_LENGTH);
      const data = combined.slice(this.IV_LENGTH);

      // 准备解密参数
      const decryptParams: AesGcmParams = {
        name: this.ALGORITHM,
        iv: iv,
        tagLength: this.TAG_LENGTH,
      };

      // 如果有附加认证数据，添加到参数中
      if (additionalData) {
        const encoder = new TextEncoder();
        decryptParams.additionalData = encoder.encode(additionalData);
      }

      const decrypted = await crypto.subtle.decrypt(decryptParams, key, data);

      const decoder = new TextDecoder();
      return decoder.decode(decrypted);
    } catch (error) {
      // 安全地处理解密错误，避免信息泄露
      throw new Error('Decryption failed');
    }
  }

  /**
   * 生成哈希值
   */
  static async hash(data: string, algorithm: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256'): Promise<string> {
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest(algorithm, encoder.encode(data));
    return this.arrayBufferToHex(hashBuffer);
  }

  /**
   * 生成随机盐值 - 使用安全随机数生成器
   */
  static generateSalt(length: number = 32): Uint8Array {
    if (length < 16) {
      throw new Error('Salt length must be at least 16 bytes');
    }
    return crypto.getRandomValues(new Uint8Array(length));
  }

  /**
   * 生成加密强度的随机字符串
   */
  static generateSecureRandomString(length: number = 32, charset: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'): string {
    const randomBytes = crypto.getRandomValues(new Uint8Array(length));
    let result = '';
    
    for (let i = 0; i < length; i++) {
      result += charset.charAt(randomBytes[i] % charset.length);
    }
    
    return result;
  }

  /**
   * 安全的密码强度验证
   */
  static validatePasswordStrength(password: string): { 
    isValid: boolean; 
    score: number; 
    feedback: string[] 
  } {
    const feedback: string[] = [];
    let score = 0;

    // 长度检查
    if (password.length >= 12) {
      score += 2;
    } else if (password.length >= 8) {
      score += 1;
    } else {
      feedback.push('密码长度至少应为8个字符');
    }

    // 字符类型检查
    if (/[a-z]/.test(password)) score += 1;
    else feedback.push('应包含小写字母');

    if (/[A-Z]/.test(password)) score += 1;
    else feedback.push('应包含大写字母');

    if (/\d/.test(password)) score += 1;
    else feedback.push('应包含数字');

    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score += 2;
    else feedback.push('应包含特殊字符');

    // 避免常见模式
    if (!/(.)\1{2,}/.test(password)) score += 1;
    else feedback.push('避免重复字符');

    const isValid = score >= 5 && password.length >= 8;
    return { isValid, score, feedback };
  }

  /**
   * 安全内存清理 - 尝试清理敏感数据
   */
  static secureMemoryClear(data: string | Uint8Array | ArrayBuffer): void {
    try {
      if (typeof data === 'string') {
        // 对于字符串，我们无法直接清理内存，但可以创建垃圾收集压力
        // 这是一个最佳努力的尝试
        for (let i = 0; i < 10; i++) {
          new Array(1000).fill(Math.random().toString(36));
        }
      } else if (data instanceof Uint8Array) {
        data.fill(0);
      } else if (data instanceof ArrayBuffer) {
        new Uint8Array(data).fill(0);
      }
    } catch (error) {
      // 忽略清理错误，继续执行
    }
  }

  /**
   * ArrayBuffer 转 Base64
   */
  private static arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Base64 转 ArrayBuffer
   */
  private static base64ToArrayBuffer(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * ArrayBuffer 转十六进制字符串
   */
  private static arrayBufferToHex(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 检查是否为敏感数据 - 增强版本
   */
  static isSensitiveData(key: string, value?: string): boolean {
    const sensitiveKeyPatterns = [
      /password/i,
      /token/i,
      /key/i,
      /secret/i,
      /credential/i,
      /auth/i,
      /session/i,
      /apikey/i,
      /api_key/i,
      /access_token/i,
      /refresh_token/i,
      /private_key/i,
      /cert/i,
      /certificate/i,
      /signature/i,
      /hash/i,
      /salt/i,
    ];

    const sensitiveValuePatterns = [
      /^[A-Za-z0-9+/]{20,}={0,2}$/, // Base64 token pattern
      /^[a-f0-9]{32,}$/i, // Hex string pattern
      /^sk-[a-zA-Z0-9]{20,}$/, // API key pattern
      /^Bearer\s+/i, // Bearer token
      /^Basic\s+/i, // Basic auth
    ];

    // 检查键名
    if (sensitiveKeyPatterns.some(pattern => pattern.test(key))) {
      return true;
    }

    // 如果提供了值，检查值的模式
    if (value && sensitiveValuePatterns.some(pattern => pattern.test(value))) {
      return true;
    }

    return false;
  }

  /**
   * 智能数据脱敏 - 支持多种脱敏策略
   */
  static maskSensitiveData(
    data: string, 
    strategy: 'partial' | 'full' | 'email' | 'phone' | 'id' = 'partial',
    maskChar: string = '*'
  ): string {
    if (!data) return data;

    switch (strategy) {
      case 'full':
        return maskChar.repeat(Math.min(data.length, 8));
      
      case 'email':
        const emailParts = data.split('@');
        if (emailParts.length === 2) {
          const local = emailParts[0];
          const domain = emailParts[1];
          const maskedLocal = local.length > 2 
            ? local.substring(0, 1) + maskChar.repeat(local.length - 2) + local.substring(local.length - 1)
            : maskChar.repeat(local.length);
          return maskedLocal + '@' + domain;
        }
        break;
      
      case 'phone':
        if (data.length >= 7) {
          return data.substring(0, 3) + maskChar.repeat(data.length - 6) + data.substring(data.length - 3);
        }
        break;
      
      case 'id':
        if (data.length > 6) {
          return data.substring(0, 2) + maskChar.repeat(data.length - 4) + data.substring(data.length - 2);
        }
        break;
      
      case 'partial':
      default:
        if (data.length <= 4) {
          return maskChar.repeat(data.length);
        }
        const visibleChars = Math.max(1, Math.min(4, Math.floor(data.length * 0.2)));
        const start = data.substring(0, visibleChars);
        const end = data.substring(data.length - visibleChars);
        const middle = maskChar.repeat(data.length - (visibleChars * 2));
        return start + middle + end;
    }

    // 回退到默认脱敏
    return this.maskSensitiveData(data, 'partial', maskChar);
  }

  /**
   * 安全对象脱敏 - 递归处理对象中的敏感数据
   */
  static sanitizeObject<T>(obj: T, options: {
    maskStrategy?: 'partial' | 'full' | 'email' | 'phone' | 'id';
    maskChar?: string;
    excludeKeys?: string[];
  } = {}): T {
    const { maskStrategy = 'partial', maskChar = '*', excludeKeys = [] } = options;

    if (!obj || typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeObject(item, options)) as T;
    }

    const result: any = {};
    
    for (const [key, value] of Object.entries(obj)) {
      if (excludeKeys.includes(key)) {
        result[key] = value;
        continue;
      }

      if (typeof value === 'string' && this.isSensitiveData(key, value)) {
        result[key] = this.maskSensitiveData(value, maskStrategy, maskChar);
      } else if (typeof value === 'object' && value !== null) {
        result[key] = this.sanitizeObject(value, options);
      } else {
        result[key] = value;
      }
    }

    return result as T;
  }
}