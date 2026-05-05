// ──────────────────────────────────────────────
// TikTok Darkroom — Shared Types (Client)
// ──────────────────────────────────────────────

/** A parsed link from the TikTok data export */
export interface ParsedLink {
  id: string;            // TikTok video ID (numeric string)
  url: string;           // Original URL from export
  date: string;          // "2023-08-09 16:46:04"
  source: 'favorites' | 'history' | 'likes';
}

/** Result from the extraction API */
export interface ExtractionResult {
  type: 'slideshow' | 'video' | 'error';
  postId?: string;
  title?: string;
  author?: string;
  createTime?: number;
  images?: string[];
  error?: string;
}

/** A confirmed slideshow with its image URLs */
export interface SlideshowItem {
  link: ParsedLink;
  images: string[];
  title: string;
  author: string;
  createTime: number;
}

/** A downloaded image ready for display */
export interface DownloadedImage {
  postId: string;
  index: number;
  filename: string;
  blobUrl: string;      // Object URL for display
  date: string;
}

/** A failed extraction or download */
export interface FailedItem {
  url: string;
  postId?: string;
  error: string;
  phase: 'identify' | 'download';
}

/** Application view modes */
export type ViewMode = 'landing' | 'ingest' | 'contact-sheet' | 'polaroid' | 'queue' | 'failed';

/** Extract API response */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
