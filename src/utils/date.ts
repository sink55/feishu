/**
 * 日期时间处理工具
 */

export class DateUtils {
  /**
   * 格式化日期为 ISO 8601 字符串
   */
  static toISOString(date: Date = new Date()): string {
    return date.toISOString();
  }

  /**
   * 从 ISO 8601 字符串解析日期
   */
  static fromISOString(isoString: string): Date {
    return new Date(isoString);
  }

  /**
   * 格式化日期为可读字符串
   */
  static formatReadable(date: Date, locale: string = 'zh-CN'): string {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  /**
   * 格式化相对时间 (例如: "2小时前", "3天前")
   */
  static formatRelative(date: Date, locale: string = 'zh-CN'): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return '刚刚';
    if (diffMinutes < 60) return `${diffMinutes}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}周前`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)}个月前`;
    
    return `${Math.floor(diffDays / 365)}年前`;
  }

  /**
   * 检查日期是否在指定范围内
   */
  static isInRange(date: Date, startDate: Date, endDate: Date): boolean {
    return date >= startDate && date <= endDate;
  }

  /**
   * 获取今天的开始时间 (00:00:00)
   */
  static getTodayStart(): Date {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  /**
   * 获取今天的结束时间 (23:59:59)
   */
  static getTodayEnd(): Date {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return today;
  }

  /**
   * 获取本周的开始时间 (周一 00:00:00)
   */
  static getWeekStart(): Date {
    const today = new Date();
    const dayOfWeek = today.getDay() || 7; // 0 (Sunday) becomes 7
    const monday = new Date(today);
    monday.setDate(today.getDate() - dayOfWeek + 1);
    monday.setHours(0, 0, 0, 0);
    return monday;
  }

  /**
   * 获取本周的结束时间 (周日 23:59:59)
   */
  static getWeekEnd(): Date {
    const weekStart = this.getWeekStart();
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return weekEnd;
  }

  /**
   * 获取本月的开始时间
   */
  static getMonthStart(): Date {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1, 0, 0, 0, 0);
  }

  /**
   * 获取本月的结束时间
   */
  static getMonthEnd(): Date {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
  }

  /**
   * 添加天数
   */
  static addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  /**
   * 添加小时
   */
  static addHours(date: Date, hours: number): Date {
    const result = new Date(date);
    result.setHours(result.getHours() + hours);
    return result;
  }

  /**
   * 添加分钟
   */
  static addMinutes(date: Date, minutes: number): Date {
    const result = new Date(date);
    result.setMinutes(result.getMinutes() + minutes);
    return result;
  }

  /**
   * 计算两个日期之间的天数差
   */
  static daysBetween(date1: Date, date2: Date): number {
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  /**
   * 计算两个日期之间的小时差
   */
  static hoursBetween(date1: Date, date2: Date): number {
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60));
  }

  /**
   * 检查是否为今天
   */
  static isToday(date: Date): boolean {
    const today = new Date();
    return date.getDate() === today.getDate() &&
           date.getMonth() === today.getMonth() &&
           date.getFullYear() === today.getFullYear();
  }

  /**
   * 检查是否为本周
   */
  static isThisWeek(date: Date): boolean {
    const weekStart = this.getWeekStart();
    const weekEnd = this.getWeekEnd();
    return this.isInRange(date, weekStart, weekEnd);
  }

  /**
   * 检查是否为本月
   */
  static isThisMonth(date: Date): boolean {
    const today = new Date();
    return date.getMonth() === today.getMonth() &&
           date.getFullYear() === today.getFullYear();
  }

  /**
   * 获取时区偏移
   */
  static getTimezoneOffset(): number {
    return new Date().getTimezoneOffset();
  }

  /**
   * 转换为本地时间
   */
  static toLocalTime(utcDate: Date): Date {
    const offset = this.getTimezoneOffset() * 60 * 1000;
    return new Date(utcDate.getTime() - offset);
  }

  /**
   * 转换为 UTC 时间
   */
  static toUTCTime(localDate: Date): Date {
    const offset = this.getTimezoneOffset() * 60 * 1000;
    return new Date(localDate.getTime() + offset);
  }

  /**
   * 格式化时间戳
   */
  static formatTimestamp(timestamp: number, format: 'short' | 'long' = 'short'): string {
    const date = new Date(timestamp);
    
    if (format === 'short') {
      return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  /**
   * 解析日期字符串
   */
  static parseDate(dateString: string): Date | null {
    try {
      const date = new Date(dateString);
      return isNaN(date.getTime()) ? null : date;
    } catch {
      return null;
    }
  }

  /**
   * 获取日期范围的预设选项
   */
  static getDateRangePresets(): Array<{label: string, range: [Date, Date]}> {
    const now = new Date();
    
    return [
      {
        label: '今天',
        range: [this.getTodayStart(), this.getTodayEnd()]
      },
      {
        label: '昨天',
        range: [
          this.addDays(this.getTodayStart(), -1),
          this.addDays(this.getTodayEnd(), -1)
        ]
      },
      {
        label: '本周',
        range: [this.getWeekStart(), this.getWeekEnd()]
      },
      {
        label: '上周',
        range: [
          this.addDays(this.getWeekStart(), -7),
          this.addDays(this.getWeekEnd(), -7)
        ]
      },
      {
        label: '本月',
        range: [this.getMonthStart(), this.getMonthEnd()]
      },
      {
        label: '最近7天',
        range: [this.addDays(now, -7), now]
      },
      {
        label: '最近30天',
        range: [this.addDays(now, -30), now]
      }
    ];
  }
}