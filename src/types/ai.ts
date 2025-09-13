export interface AIAnalysis {
  suggested_tags: string[];
  category: string;
  summary: string;
  reading_time: number;
  difficulty_level: 'beginner' | 'intermediate' | 'advanced';
  content_type: 'article' | 'video' | 'tool' | 'reference';
  confidence_score: number;
  language: string;
}

export interface AITaggingRequest {
  url: string;
  title: string;
  description?: string;
  content?: string;
  existing_tags?: string[];
}

export interface AITaggingResponse {
  tags: string[];
  category: string;
  confidence: number;
  reasoning: string;
}

export interface AISummaryRequest {
  url: string;
  title: string;
  content: string;
  max_length?: number;
  language?: string;
}

export interface AISummaryResponse {
  summary: string;
  key_points: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  topics: string[];
  confidence: number;
}

export interface AIRecommendation {
  bookmark_id: string;
  score: number;
  reason: string;
  factors: string[];
  similar_items: string[];
}

export interface AIRecommendationRequest {
  user_profile: import('./user').UserProfile;
  recent_bookmarks: import('./bookmark').BookmarkItem[];
  preferences: import('./user').UserPreferences;
  context?: {
    current_url?: string;
    current_tags?: string[];
    time_of_day?: string;
  };
}

export interface AIContentAnalysis {
  content_type: 'article' | 'video' | 'tool' | 'reference' | 'documentation' | 'tutorial';
  reading_time: number;
  difficulty_level: 'beginner' | 'intermediate' | 'advanced';
  topics: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  quality_score: number;
  language: string;
  has_code: boolean;
  has_images: boolean;
  has_videos: boolean;
  external_links_count: number;
}

export interface AITrend {
  topic: string;
  growth_rate: number;
  related_tags: string[];
  sample_bookmarks: string[];
  time_period: string;
  confidence: number;
}

export interface AITrendAnalysis {
  trends: AITrend[];
  emerging_topics: string[];
  declining_topics: string[];
  analysis_date: string;
  data_points: number;
}

export interface AIPersonalization {
  user_interests: string[];
  preferred_content_types: string[];
  optimal_reading_times: string[];
  tag_preferences: Record<string, number>;
  category_preferences: Record<string, number>;
  behavioral_patterns: {
    active_hours: string[];
    bookmark_frequency: number;
    tag_usage_patterns: Record<string, number>;
  };
}

export interface AIError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  request_id?: string;
}