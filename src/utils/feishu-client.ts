/**
 * 飞书 API 客户端
 */

import type { 
  FeishuConfig, 
  FeishuTokenResponse, 
  FeishuRecord, 
  FeishuRecordResponse,
  FeishuRecordsResponse,
  FeishuBatchRequest,
  FeishuBatchResponse,
  FeishuErrorResponse,
  BookmarkItem 
} from '@/types';
import { StorageManager } from './storage';
import { CryptoUtils } from './crypto';

export class FeishuClient {
  private config: FeishuConfig;
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  constructor(config: FeishuConfig) {
    this.config = {
      base_url: 'https://open.feishu.cn',
      timeout: 30000,
      ...config
    };
  }

  /**
   * 获取访问令牌
   */
  async getAccessToken(): Promise<string> {
    // 检查是否有有效的缓存令牌
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    // 尝试从存储中恢复令牌
    const storedToken = await StorageManager.getSession('feishu_access_token');
    const storedExpiry = await StorageManager.getSession('feishu_token_expiry');

    if (storedToken && storedExpiry && Date.now() < storedExpiry) {
      this.accessToken = storedToken;
      this.tokenExpiry = storedExpiry;
      return this.accessToken;
    }

    // 获取新的访问令牌
    return await this.refreshAccessToken();
  }

  /**
   * 刷新访问令牌
   */
  private async refreshAccessToken(): Promise<string> {
    const response = await this.makeRequest<FeishuTokenResponse>({
      method: 'POST',
      endpoint: '/open-apis/auth/v3/tenant_access_token/internal',
      data: {
        app_id: this.config.app_id,
        app_secret: this.config.app_secret
      },
      skipAuth: true
    });

    if (response.tenant_access_token) {
      this.accessToken = response.tenant_access_token;
      this.tokenExpiry = Date.now() + (response.expires_in * 1000) - 60000; // 提前1分钟过期

      // 缓存令牌
      await StorageManager.setSession('feishu_access_token', this.accessToken);
      await StorageManager.setSession('feishu_token_expiry', this.tokenExpiry);

      return this.accessToken;
    }

    throw new Error('Failed to get access token');
  }

  /**
   * 创建记录
   */
  async createRecord(data: Partial<BookmarkItem>): Promise<FeishuRecord> {
    const fields = this.transformBookmarkToFields(data);
    
    const response = await this.makeRequest<FeishuRecordResponse>({
      method: 'POST',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables/tblxxxxxxx/records`,
      data: { fields }
    });

    return response.data.record;
  }

  /**
   * 批量创建记录
   */
  async createRecords(bookmarks: Partial<BookmarkItem>[]): Promise<FeishuRecord[]> {
    const records = bookmarks.map(bookmark => ({
      fields: this.transformBookmarkToFields(bookmark)
    }));

    const response = await this.makeRequest<FeishuBatchResponse>({
      method: 'POST',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables/tblxxxxxxx/records/batch_create`,
      data: { records }
    });

    return response.data.records;
  }

  /**
   * 更新记录
   */
  async updateRecord(recordId: string, data: Partial<BookmarkItem>): Promise<FeishuRecord> {
    const fields = this.transformBookmarkToFields(data);
    
    const response = await this.makeRequest<FeishuRecordResponse>({
      method: 'PUT',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables/tblxxxxxxx/records/${recordId}`,
      data: { fields }
    });

    return response.data.record;
  }

  /**
   * 删除记录
   */
  async deleteRecord(recordId: string): Promise<void> {
    await this.makeRequest({
      method: 'DELETE',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables/tblxxxxxxx/records/${recordId}`
    });
  }

  /**
   * 获取记录列表
   */
  async getRecords(options: {
    pageToken?: string;
    pageSize?: number;
    filter?: string;
    sort?: string[];
  } = {}): Promise<{
    records: FeishuRecord[];
    hasMore: boolean;
    pageToken?: string;
    total: number;
  }> {
    const params = new URLSearchParams();
    
    if (options.pageToken) params.set('page_token', options.pageToken);
    if (options.pageSize) params.set('page_size', options.pageSize.toString());
    if (options.filter) params.set('filter', options.filter);
    if (options.sort) params.set('sort', JSON.stringify(options.sort));

    const response = await this.makeRequest<FeishuRecordsResponse>({
      method: 'GET',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables/tblxxxxxxx/records?${params.toString()}`
    });

    return {
      records: response.data.items,
      hasMore: response.data.has_more,
      pageToken: response.data.page_token,
      total: response.data.total
    };
  }

  /**
   * 搜索记录
   */
  async searchRecords(query: string, options: {
    pageSize?: number;
    pageToken?: string;
  } = {}): Promise<{
    records: FeishuRecord[];
    hasMore: boolean;
    pageToken?: string;
  }> {
    // 构建搜索过滤器
    const filter = `OR(
      SEARCH("${query}", {标题}),
      SEARCH("${query}", {URL}),
      SEARCH("${query}", {备注}),
      SEARCH("${query}", {标签})
    )`;

    const result = await this.getRecords({
      ...options,
      filter
    });

    return {
      records: result.records,
      hasMore: result.hasMore,
      pageToken: result.pageToken
    };
  }

  /**
   * 将书签数据转换为飞书字段格式
   */
  private transformBookmarkToFields(bookmark: Partial<BookmarkItem>): Record<string, any> {
    const fields: Record<string, any> = {};

    if (bookmark.title) {
      fields['标题'] = bookmark.title;
    }

    if (bookmark.url) {
      fields['URL'] = {
        link: bookmark.url,
        text: bookmark.title || bookmark.url
      };
    }

    if (bookmark.tags && bookmark.tags.length > 0) {
      fields['标签'] = bookmark.tags;
    }

    if (bookmark.remark) {
      fields['备注'] = bookmark.remark;
    }

    if (bookmark.priority) {
      fields['优先级'] = bookmark.priority === 'high' ? '高' : 
                       bookmark.priority === 'medium' ? '中' : '低';
    }

    if (bookmark.created_at) {
      fields['创建时间'] = new Date(bookmark.created_at).getTime();
    }

    if (bookmark.sync_status) {
      fields['同步状态'] = bookmark.sync_status === 'synced' ? '已同步' :
                        bookmark.sync_status === 'pending' ? '待同步' :
                        bookmark.sync_status === 'failed' ? '失败' : '冲突';
    }

    if (bookmark.device_info) {
      fields['设备'] = bookmark.device_info.name;
    }

    if (bookmark.access_count !== undefined) {
      fields['访问次数'] = bookmark.access_count;
    }

    return fields;
  }

  /**
   * 将飞书记录转换为书签数据
   */
  transformRecordToBookmark(record: FeishuRecord): Partial<BookmarkItem> {
    const fields = record.fields;
    
    return {
      title: fields['标题'] || '',
      url: typeof fields['URL'] === 'object' ? fields['URL'].link : fields['URL'] || '',
      tags: Array.isArray(fields['标签']) ? fields['标签'] : [],
      remark: fields['备注'] || '',
      priority: fields['优先级'] === '高' ? 'high' :
                fields['优先级'] === '中' ? 'medium' : 'low',
      created_at: fields['创建时间'] ? new Date(fields['创建时间']).toISOString() : new Date().toISOString(),
      sync_status: fields['同步状态'] === '已同步' ? 'synced' :
                   fields['同步状态'] === '待同步' ? 'pending' :
                   fields['同步状态'] === '失败' ? 'failed' : 'conflict',
      access_count: fields['访问次数'] || 0
    };
  }

  /**
   * 发起HTTP请求
   */
  private async makeRequest<T = any>(options: {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    endpoint: string;
    data?: any;
    headers?: Record<string, string>;
    skipAuth?: boolean;
  }): Promise<T> {
    const { method, endpoint, data, headers = {}, skipAuth = false } = options;

    // 设置请求头
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers
    };

    // 添加认证头
    if (!skipAuth) {
      const token = await this.getAccessToken();
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }

    // 构建请求URL
    const url = `${this.config.base_url}${endpoint}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const result = await response.json();

      // 检查业务错误
      if (result.code !== 0 && result.code !== undefined) {
        throw new Error(result.msg || `API Error: ${result.code}`);
      }

      return result;

    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error('Request timeout');
        }
        throw error;
      }
      throw new Error('Unknown error occurred');
    }
  }

  /**
   * 处理错误响应
   */
  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

    try {
      const errorData: FeishuErrorResponse = await response.json();
      if (errorData.msg) {
        errorMessage = errorData.msg;
      } else if (errorData.error?.message) {
        errorMessage = errorData.error.message;
      }
    } catch {
      // 如果无法解析错误响应，使用默认错误消息
    }

    // 处理特定的错误状态码
    switch (response.status) {
      case 401:
        // 清除过期的令牌
        this.accessToken = null;
        this.tokenExpiry = 0;
        await StorageManager.setSession('feishu_access_token', null);
        await StorageManager.setSession('feishu_token_expiry', null);
        throw new Error('Authentication failed. Please re-authenticate.');
      
      case 403:
        throw new Error('Permission denied. Please check your app permissions.');
      
      case 429:
        throw new Error('Rate limit exceeded. Please try again later.');
      
      case 500:
      case 502:
      case 503:
      case 504:
        throw new Error('Feishu server error. Please try again later.');
      
      default:
        throw new Error(errorMessage);
    }
  }

  /**
   * 测试连接
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.getAccessToken();
      
      // 尝试获取一条记录来测试表格访问权限
      await this.getRecords({ pageSize: 1 });
      
      return {
        success: true,
        message: 'Connection successful'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Connection failed'
      };
    }
  }

  /**
   * 获取表格信息
   */
  async getTableInfo(): Promise<any> {
    const response = await this.makeRequest({
      method: 'GET',
      endpoint: `/open-apis/bitable/v1/apps/${this.config.table_id}/tables`
    });

    return response.data;
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<FeishuConfig>): void {
    this.config = { ...this.config, ...config };
    
    // 如果 app_id 或 app_secret 发生变化，清除缓存的令牌
    if (config.app_id || config.app_secret) {
      this.accessToken = null;
      this.tokenExpiry = 0;
    }
  }

  /**
   * 清除缓存的认证信息
   */
  async clearAuth(): Promise<void> {
    this.accessToken = null;
    this.tokenExpiry = 0;
    await StorageManager.setSession('feishu_access_token', null);
    await StorageManager.setSession('feishu_token_expiry', null);
  }
}