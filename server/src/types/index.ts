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
