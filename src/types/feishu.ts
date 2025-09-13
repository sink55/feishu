export interface FeishuConfig {
  app_id: string;
  app_secret: string;
  table_id: string;              // 多维表格ID
  view_id?: string;              // 视图ID (可选)
  webhook_url?: string;          // Webhook通知
  base_url: string;              // API基础URL
  timeout: number;               // 请求超时时间
}

export interface FeishuTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
  tenant_access_token?: string;
}

export interface FeishuTableField {
  field_id: string;
  field_name: string;
  field_type: 'text' | 'number' | 'single_select' | 'multi_select' | 'datetime' | 'url' | 'attachment';
  property?: any;
}

export interface FeishuTableSchema {
  title: { field_name: '标题', field_type: 'text' };
  url: { field_name: 'URL', field_type: 'url' };
  tags: { field_name: '标签', field_type: 'multi_select' };
  remark: { field_name: '备注', field_type: 'text' };
  created_at: { field_name: '创建时间', field_type: 'datetime' };
  priority: { field_name: '优先级', field_type: 'single_select' };
  device: { field_name: '设备', field_type: 'text' };
  sync_status: { field_name: '同步状态', field_type: 'single_select' };
  category: { field_name: '分类', field_type: 'single_select' };
  access_count: { field_name: '访问次数', field_type: 'number' };
}

export interface FeishuRecord {
  record_id?: string;
  fields: Record<string, any>;
  created_time?: string;
  last_modified_time?: string;
  created_by?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface FeishuRecordResponse {
  code: number;
  msg: string;
  data: {
    record: FeishuRecord;
  };
}

export interface FeishuRecordsResponse {
  code: number;
  msg: string;
  data: {
    has_more: boolean;
    page_token?: string;
    total: number;
    items: FeishuRecord[];
  };
}

export interface FeishuBatchRequest {
  records: {
    fields: Record<string, any>;
  }[];
}

export interface FeishuBatchResponse {
  code: number;
  msg: string;
  data: {
    records: FeishuRecord[];
  };
}

export interface FeishuErrorResponse {
  code: number;
  msg: string;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface FeishuRateLimit {
  requests_per_minute: number;
  requests_per_hour: number;
  requests_per_day: number;
  current_minute_count: number;
  current_hour_count: number;
  current_day_count: number;
  reset_time: string;
}

export interface FeishuWebhookEvent {
  timestamp: string;
  token: string;
  type: string;
  event: {
    app_id: string;
    tenant_key: string;
    type: string;
    object_type: string;
    object_id: string;
    data: any;
  };
}