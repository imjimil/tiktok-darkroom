// ──────────────────────────────────────────────
// TikTok Darkroom — Shared Types (Client)
// ──────────────────────────────────────────────

/** Where a queued link originated. */
export type LinkSource = 'favorites' | 'likes' | 'creator';

/** A parsed link from a TikTok data export or creator feed. */
export interface ParsedLink {
  id: string;                // TikTok video ID (numeric string)
  url: string;               // Original URL
  date: string;              // "2023-08-09 16:46:04" (export) or ISO-ish (creator)
  timestamp: number;         // Unix ms — normalized at parse time for sorting/filtering
  source: LinkSource;
  authorHandle?: string;     // Filled for creator-source items; optional for export items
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
  source?: LinkSource;       // Optional for backwards compatibility with v1 sessions
  authorHandle?: string;
  downloadedAt?: number;
  /** TikTok handle of the archive that produced this download. Used to scope
   * manifest skip-state when multiple archives share an output folder. */
  archiveHandle?: string | null;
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

/** Identity of the archive — who this collection belongs to. */
export interface ArchiveIdentity {
  handle: string | null;          // From TikTok export Profile.userName when present
  displayName: string | null;     // User-editable alias
  avatarDataUrl?: string | null;  // Optional avatar (data URL kept local)
  bio?: string | null;
  exportImportedAt: number | null;
  exportFileName: string | null;
}

/** Which sections of the export to ingest, plus filters applied. */
export interface IngestConfig {
  includeFavorites: boolean;
  includeLikes: boolean;
  timeRange: TimeRange;
}

/** Time window for filtering parsed links. */
export interface TimeRange {
  preset: 'all' | '30d' | '90d' | '365d' | 'custom';
  customStart?: number | null;    // Unix ms inclusive
  customEnd?: number | null;      // Unix ms inclusive
}

/** A snapshot of a previously processed export — used for diff comparisons. */
export interface ExportSnapshot {
  fingerprint: string;            // Hash of sorted postIds
  importedAt: number;
  fileName: string;
  handle: string | null;
  postIds: Record<string, { date: string; source: LinkSource }>;
}

/** Result of diffing a fresh parse against the previous snapshot. */
export interface DiffResult {
  added: ParsedLink[];
  removed: string[];              // postIds present before, absent now (informational)
  unchanged: number;
  previousImportAt: number | null;
  previousFileName: string | null;
  /** Where the baseline came from. Null when this is a first import. */
  baselineKind: 'idb' | 'files' | null;
  baselineFileNames: string[];
}

/** One TikTok JSON currently loaded in the ingest tray. */
export interface LoadedExport {
  id: string;
  fileName: string;
  lastModified: number;
  identity: ArchiveIdentity;
  favorites: ParsedLink[];
  likes: ParsedLink[];
  lastActivityAt: number;
  fingerprint: string;
}

/** Counts surfaced in the ingest UI for live preview. */
export interface IngestCounts {
  favorites: number;
  likes: number;
  creator: number;
  filteredTotal: number;          // After category + time filters
  rawTotal: number;               // Before any filter
}

/** Snapshot of an in-flight extraction session, persisted to IndexedDB. */
export interface PersistedSession {
  schemaVersion: 2;
  fileName: string | null;
  sessionStartedAt: number;
  lastActivityAt: number;
  identity: ArchiveIdentity;
  ingestConfig: IngestConfig;
  parsedLinks: ParsedLink[];
  rawLinks: ParsedLink[];         // All parsed before filters — needed to re-filter on resume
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

/** Earlier v1 session shape — kept for migration. */
export interface PersistedSessionV1 {
  schemaVersion: 1;
  fileName: string | null;
  sessionStartedAt: number;
  lastActivityAt: number;
  parsedLinks: Array<{ id: string; url: string; date: string; source: 'favorites' }>;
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

/** Public profile preview returned from the creator lookup endpoint. */
export interface CreatorProfile {
  handle: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number | null;
  totalPosts: number | null;
}

/** A single post in a creator's feed, mapped client-side into ParsedLink. */
export interface CreatorFeedItem {
  postId: string;
  url: string;
  createTime: number;             // Unix seconds from TikWM
  /** Best-effort signal — the per-URL identify step is authoritative. */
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
