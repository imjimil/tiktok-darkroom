// ──────────────────────────────────────────────
// TikTok Darkroom — Shared Types (Server)
// ──────────────────────────────────────────────

export interface ExtractionResult {
  type: 'slideshow' | 'video' | 'error';
  postId?: string;
  title?: string;
  author?: string;
  createTime?: number;
  images?: string[];
  error?: string;
}

export interface ExtractRequest {
  url: string;
}

export interface ExtractBatchRequest {
  urls: string[];
}

export interface ExtractResponse {
  success: boolean;
  data?: ExtractionResult;
  error?: string;
}

export interface ExtractBatchResponse {
  success: boolean;
  results: ExtractResponse[];
}

export interface CreatorProfile {
  handle: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number | null;
  totalPosts: number | null;
}

export interface CreatorFeedItem {
  postId: string;
  url: string;
  createTime: number;
  /** Best-effort hint that this is a photo carousel; the per-URL extract step confirms. */
  likelySlideshow: boolean;
  imageCount: number;
  title: string;
}

export interface CreatorFeedPage {
  handle: string;
  items: CreatorFeedItem[];
  cursor: string | null;
  hasMore: boolean;
}
