export interface BookmarkItem {
  // 基础信息
  id: string;                    // 唯一标识 (uuid)
  title: string;                 // 页面标题
  url: string;                   // 网址
  favicon?: string;              // 站点图标
  
  // 用户标注
  remark: string;                // 用户备注
  tags: string[];                // 标签数组
  category?: string;             // 主分类
  priority: 'low' | 'medium' | 'high'; // 优先级
  
  // 元数据
  created_at: string;            // 创建时间 (ISO 8601)
  updated_at: string;            // 更新时间
  accessed_at?: string;          // 最后访问时间
  access_count: number;          // 访问次数
  
  // 同步控制
  sync_status: 'synced' | 'pending' | 'failed' | 'conflict';
  device_info: {
    name: string;                // 设备名称
    browser: string;             // 浏览器类型
    os: string;                  // 操作系统
  };
  
  // 扩展字段
  page_info?: {
    description?: string;        // 页面描述
    keywords?: string[];         // 关键词
    reading_time?: number;       // 预估阅读时间
    content_type: 'article' | 'video' | 'tool' | 'reference';
  };
  
  // AI增强
  ai_summary?: string;           // AI生成摘要
  ai_tags?: string[];            // AI推荐标签
  related_items?: string[];      // 相关收藏ID
}

export interface BookmarkConflict {
  local_item: BookmarkItem;
  remote_item: BookmarkItem;
  conflict_fields: string[];
  resolution?: 'local' | 'remote' | 'merge';
}

export interface BookmarkCard {
  bookmark: BookmarkItem;
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  onEdit?: (bookmark: BookmarkItem) => void;
  onDelete?: (id: string) => void;
  onVisit?: (bookmark: BookmarkItem) => void;
}

export interface BookmarkFilter {
  search?: string;
  tags?: string[];
  category?: string;
  priority?: 'low' | 'medium' | 'high';
  date_range?: {
    start: string;
    end: string;
  };
  sync_status?: 'synced' | 'pending' | 'failed' | 'conflict';
  content_type?: 'article' | 'video' | 'tool' | 'reference';
}

export interface BookmarkSort {
  field: 'created_at' | 'updated_at' | 'accessed_at' | 'title' | 'priority' | 'access_count';
  direction: 'asc' | 'desc';
}

export interface PaginatedBookmarks {
  items: BookmarkItem[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
  has_prev: boolean;
}