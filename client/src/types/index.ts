// ──────────────────────────────────────────────
// TikTok Darkroom — Shared Types (Client)
// ──────────────────────────────────────────────

/** A parsed link from the TikTok data export */
export interface ParsedLink {
  id: string;            // TikTok video ID (numeric string)
  url: string;           // Original URL from export
  date: string;          // "2023-08-09 16:46:04"
  source: 'favorites';   // Only bookmarked/saved videos are extracted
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

/** A persisted record of a saved image — no transient blob URL. */
export interface PersistedDownload {
  postId: string;
  index: number;
  filename: string;
  date: string;
}

/** Display-time view of a saved image (lazy blob URL created on demand). */
export interface DownloadedImage extends PersistedDownload {
  blobUrl?: string;
}

/** A failed extraction or download */
export interface FailedItem {
  url: string;
  postId?: string;
  error: string;
  phase: 'identify' | 'download';
}

/** Extraction pipeline phases */
export type ExtractionPhase =
  | 'idle'
  | 'preflight'
  | 'selecting-storage'
  | 'extracting'
  | 'paused'
  | 'complete'
  | 'error';

/** Application view modes */
export type ViewMode =
  | 'landing'
  | 'resume'
  | 'ingest'
  | 'contact-sheet'
  | 'polaroid'
  | 'queue'
  | 'failed';

/** Extract API response */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Snapshot of an in-flight extraction session, persisted to IndexedDB. */
export interface PersistedSession {
  schemaVersion: 1;
  fileName: string | null;
  sessionStartedAt: number;
  lastActivityAt: number;
  parsedLinks: ParsedLink[];
  phase: ExtractionPhase;
  storageMethod: 'native' | 'zip' | null;
  outputDir: string | null;
  cursorIndex: number;
  totalLinks: number;
  savedPhotos: number;
  slideshows: SlideshowItem[];
  skippedVideos: string[];
  failed: FailedItem[];
  manifest: PersistedDownload[];
}
