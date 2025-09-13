export interface SearchQuery {
  text: string;
  filters?: SearchFilter;
  sort?: SearchSort;
  limit?: number;
  offset?: number;
}

export interface SearchFilter {
  tags?: string[];
  categories?: string[];
  priorities?: ('low' | 'medium' | 'high')[];
  content_types?: ('article' | 'video' | 'tool' | 'reference')[];
  date_range?: {
    start: string;
    end: string;
  };
  domains?: string[];
  sync_status?: ('synced' | 'pending' | 'failed' | 'conflict')[];
  has_ai_summary?: boolean;
  reading_time_range?: {
    min: number;
    max: number;
  };
}

export interface SearchSort {
  field: 'relevance' | 'created_at' | 'updated_at' | 'accessed_at' | 'title' | 'priority' | 'access_count';
  direction: 'asc' | 'desc';
}

export interface SearchResult {
  item: import('./bookmark').BookmarkItem;
  score: number;
  highlights: SearchHighlight[];
  relevance_factors: string[];
}

export interface SearchHighlight {
  field: string;
  fragments: string[];
  start_offset: number;
  end_offset: number;
}

export interface SearchSuggestion {
  type: 'tag' | 'category' | 'domain' | 'query';
  text: string;
  frequency: number;
  recent: boolean;
}

export interface SearchHistory {
  query: string;
  timestamp: string;
  results_count: number;
  selected_result?: string; // bookmark ID
}

export interface SearchIndex {
  bookmark_id: string;
  title_tokens: string[];
  url_tokens: string[];
  tag_tokens: string[];
  remark_tokens: string[];
  content_tokens: string[];
  last_updated: string;
}

export interface FuseSearchConfig {
  keys: {
    name: string;
    weight: number;
  }[];
  threshold: number;
  distance: number;
  includeScore: boolean;
  includeMatches: boolean;
  minMatchCharLength: number;
  shouldSort: boolean;
  findAllMatches: boolean;
  location: number;
}