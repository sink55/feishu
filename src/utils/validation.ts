/**
 * 数据验证工具
 */

import type { BookmarkItem, ValidationError } from '@/types';

export class ValidationUtils {
  /**
   * 验证书签数据
   */
  static validateBookmark(bookmark: Partial<BookmarkItem>): ValidationError[] {
    const errors: ValidationError[] = [];

    // 验证必填字段
    if (!bookmark.title || bookmark.title.trim() === '') {
      errors.push({
        field: 'title',
        message: '标题不能为空',
        code: 'REQUIRED'
      });
    }

    if (!bookmark.url || bookmark.url.trim() === '') {
      errors.push({
        field: 'url',
        message: 'URL不能为空',
        code: 'REQUIRED'
      });
    }

    // 验证 URL 格式
    if (bookmark.url) {
      try {
        new URL(bookmark.url);
      } catch {
        errors.push({
          field: 'url',
          message: 'URL格式不正确',
          code: 'INVALID_FORMAT'
        });
      }
    }

    // 验证标题长度
    if (bookmark.title && bookmark.title.length > 200) {
      errors.push({
        field: 'title',
        message: '标题长度不能超过200个字符',
        code: 'MAX_LENGTH'
      });
    }

    // 验证备注长度
    if (bookmark.remark && bookmark.remark.length > 1000) {
      errors.push({
        field: 'remark',
        message: '备注长度不能超过1000个字符',
        code: 'MAX_LENGTH'
      });
    }

    // 验证标签
    if (bookmark.tags) {
      if (bookmark.tags.length > 20) {
        errors.push({
          field: 'tags',
          message: '标签数量不能超过20个',
          code: 'MAX_COUNT'
        });
      }

      bookmark.tags.forEach((tag, index) => {
        if (tag.length > 50) {
          errors.push({
            field: `tags[${index}]`,
            message: '标签长度不能超过50个字符',
            code: 'MAX_LENGTH'
          });
        }

        if (!/^[\u4e00-\u9fa5a-zA-Z0-9_-]+$/.test(tag)) {
          errors.push({
            field: `tags[${index}]`,
            message: '标签只能包含中文、英文、数字、下划线和连字符',
            code: 'INVALID_FORMAT'
          });
        }
      });
    }

    // 验证优先级
    if (bookmark.priority && !['low', 'medium', 'high'].includes(bookmark.priority)) {
      errors.push({
        field: 'priority',
        message: '优先级必须是 low、medium 或 high',
        code: 'INVALID_VALUE'
      });
    }

    // 验证分类
    if (bookmark.category && bookmark.category.length > 50) {
      errors.push({
        field: 'category',
        message: '分类长度不能超过50个字符',
        code: 'MAX_LENGTH'
      });
    }

    return errors;
  }

  /**
   * 验证邮箱格式
   */
  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * 验证手机号格式 (中国大陆)
   */
  static validatePhone(phone: string): boolean {
    const phoneRegex = /^1[3-9]\d{9}$/;
    return phoneRegex.test(phone);
  }

  /**
   * 验证密码强度
   */
  static validatePassword(password: string): {
    isValid: boolean;
    score: number;
    issues: string[];
  } {
    const issues: string[] = [];
    let score = 0;

    // 最少8位
    if (password.length < 8) {
      issues.push('密码长度至少8位');
    } else {
      score += 1;
    }

    // 包含小写字母
    if (!/[a-z]/.test(password)) {
      issues.push('密码需包含小写字母');
    } else {
      score += 1;
    }

    // 包含大写字母
    if (!/[A-Z]/.test(password)) {
      issues.push('密码需包含大写字母');
    } else {
      score += 1;
    }

    // 包含数字
    if (!/\d/.test(password)) {
      issues.push('密码需包含数字');
    } else {
      score += 1;
    }

    // 包含特殊字符
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      issues.push('密码需包含特殊字符');
    } else {
      score += 1;
    }

    // 避免常见密码
    const commonPasswords = [
      'password', '123456', '123456789', 'qwerty', 'abc123',
      'password123', 'admin', 'letmein', 'welcome', 'monkey'
    ];
    
    if (commonPasswords.includes(password.toLowerCase())) {
      issues.push('密码过于简单，请使用更复杂的密码');
      score = 0;
    }

    return {
      isValid: issues.length === 0,
      score,
      issues
    };
  }

  /**
   * 验证用户名
   */
  static validateUsername(username: string): ValidationError[] {
    const errors: ValidationError[] = [];

    if (!username || username.trim() === '') {
      errors.push({
        field: 'username',
        message: '用户名不能为空',
        code: 'REQUIRED'
      });
    }

    if (username.length < 3) {
      errors.push({
        field: 'username',
        message: '用户名长度至少3个字符',
        code: 'MIN_LENGTH'
      });
    }

    if (username.length > 20) {
      errors.push({
        field: 'username',
        message: '用户名长度不能超过20个字符',
        code: 'MAX_LENGTH'
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      errors.push({
        field: 'username',
        message: '用户名只能包含字母、数字、下划线和连字符',
        code: 'INVALID_FORMAT'
      });
    }

    return errors;
  }

  /**
   * 验证标签名
   */
  static validateTag(tag: string): ValidationError[] {
    const errors: ValidationError[] = [];

    if (!tag || tag.trim() === '') {
      errors.push({
        field: 'tag',
        message: '标签不能为空',
        code: 'REQUIRED'
      });
    }

    if (tag.length > 50) {
      errors.push({
        field: 'tag',
        message: '标签长度不能超过50个字符',
        code: 'MAX_LENGTH'
      });
    }

    if (!/^[\u4e00-\u9fa5a-zA-Z0-9_-]+$/.test(tag)) {
      errors.push({
        field: 'tag',
        message: '标签只能包含中文、英文、数字、下划线和连字符',
        code: 'INVALID_FORMAT'
      });
    }

    return errors;
  }

  /**
   * 验证文件大小
   */
  static validateFileSize(size: number, maxSize: number): boolean {
    return size <= maxSize;
  }

  /**
   * 验证文件类型
   */
  static validateFileType(filename: string, allowedTypes: string[]): boolean {
    const extension = filename.split('.').pop()?.toLowerCase();
    return extension ? allowedTypes.includes(extension) : false;
  }

  /**
   * 验证日期范围
   */
  static validateDateRange(startDate: string, endDate: string): ValidationError[] {
    const errors: ValidationError[] = [];

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime())) {
      errors.push({
        field: 'startDate',
        message: '开始日期格式不正确',
        code: 'INVALID_FORMAT'
      });
    }

    if (isNaN(end.getTime())) {
      errors.push({
        field: 'endDate',
        message: '结束日期格式不正确',
        code: 'INVALID_FORMAT'
      });
    }

    if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start > end) {
      errors.push({
        field: 'dateRange',
        message: '开始日期不能晚于结束日期',
        code: 'INVALID_RANGE'
      });
    }

    return errors;
  }

  /**
   * 验证数字范围
   */
  static validateNumberRange(value: number, min: number, max: number): boolean {
    return value >= min && value <= max;
  }

  /**
   * 验证必填字段
   */
  static validateRequired(value: any, fieldName: string): ValidationError | null {
    if (value === null || value === undefined || 
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0)) {
      return {
        field: fieldName,
        message: `${fieldName}不能为空`,
        code: 'REQUIRED'
      };
    }
    return null;
  }

  /**
   * 批量验证
   */
  static validateBatch<T>(
    items: T[], 
    validator: (item: T) => ValidationError[]
  ): Record<number, ValidationError[]> {
    const results: Record<number, ValidationError[]> = {};
    
    items.forEach((item, index) => {
      const errors = validator(item);
      if (errors.length > 0) {
        results[index] = errors;
      }
    });
    
    return results;
  }

  /**
   * 清理和标准化数据
   */
  static sanitizeBookmark(bookmark: Partial<BookmarkItem>): Partial<BookmarkItem> {
    const sanitized: Partial<BookmarkItem> = {};

    // 清理标题
    if (bookmark.title) {
      sanitized.title = bookmark.title.trim().substring(0, 200);
    }

    // 清理 URL
    if (bookmark.url) {
      sanitized.url = bookmark.url.trim();
    }

    // 清理备注
    if (bookmark.remark) {
      sanitized.remark = bookmark.remark.trim().substring(0, 1000);
    }

    // 清理标签
    if (bookmark.tags) {
      sanitized.tags = bookmark.tags
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0)
        .slice(0, 20)
        .map(tag => tag.substring(0, 50));
    }

    // 清理分类
    if (bookmark.category) {
      sanitized.category = bookmark.category.trim().substring(0, 50);
    }

    // 复制其他字段
    if (bookmark.priority) sanitized.priority = bookmark.priority;
    if (bookmark.id) sanitized.id = bookmark.id;
    if (bookmark.favicon) sanitized.favicon = bookmark.favicon;

    return sanitized;
  }

  /**
   * 检查是否有验证错误
   */
  static hasErrors(errors: ValidationError[]): boolean {
    return errors.length > 0;
  }

  /**
   * 格式化错误消息
   */
  static formatErrors(errors: ValidationError[]): string {
    return errors.map(error => error.message).join('; ');
  }

  /**
   * 按字段分组错误
   */
  static groupErrorsByField(errors: ValidationError[]): Record<string, ValidationError[]> {
    return errors.reduce((groups, error) => {
      if (!groups[error.field]) {
        groups[error.field] = [];
      }
      groups[error.field].push(error);
      return groups;
    }, {} as Record<string, ValidationError[]>);
  }
}