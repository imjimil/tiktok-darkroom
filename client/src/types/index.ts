// ──────────────────────────────────────────────
// TikTok Darkroom — Shared Types (Client)
// ──────────────────────────────────────────────

/** Where a post link came from. */
export type LinkSource = 'favorites' | 'likes' | 'creator';

/** One post link from a TikTok data export or a creator's feed. */
export interface ParsedLink {
  id: string;          // TikTok post ID (numeric string)
  url: string;
  date: string;        // "2023-08-09 16:46:04" (UTC)
  timestamp: number;   // Unix ms
  source: LinkSource;
  authorHandle?: string;
}

/** Result from POST /api/extract. */
export interface ExtractionResult {
  type: 'slideshow' | 'video' | 'error';
  postId?: string;
  title?: string;
  author?: string;
  createTime?: number;
  images?: string[];
  error?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * The single source of truth for "what's already handled". One record per
 * post ID, kept on this device (IndexedDB) and mirrored into manifest.json in
 * the output folder.
 *
 *  - done:   every image of the slideshow is saved
 *  - video:  it's a video, not a slideshow — never downloaded
 *  - failed: tried and failed; retried on the next run
 */
export type PostStatus = 'done' | 'video' | 'failed';

export interface PostRecord {
  postId: string;
  status: PostStatus;
  updatedAt: number;
  date?: string;
  title?: string;
  author?: string;
  files?: string[];
  error?: string;
  attempts?: number;
}

export type Ledger = Record<string, PostRecord>;

/**
 * An older export used as the baseline: every post in it counts as already
 * downloaded. Favorites and likes are kept apart so the comparison follows
 * the same include toggles as the new export.
 */
export interface Baseline {
  fileName: string;
  handle: string | null;
  latestAt: number;
  favoriteIds: string[];
  likeIds: string[];
}

/** What the user loaded: an export file or a creator's feed. */
export type LoadedSource =
  | {
      kind: 'export';
      fileName: string;
      handle: string | null;
      latestAt?: number;
      favorites: ParsedLink[];
      likes: ParsedLink[];
      baseline?: Baseline | null;
    }
  | {
      kind: 'creator';
      handle: string;
      links: ParsedLink[];
    };

export type TimeRangePreset = 'all' | '30d' | '90d' | '365d';

export interface Filters {
  includeFavorites: boolean;
  includeLikes: boolean;
  range: TimeRangePreset;
}

export type Destination = 'folder' | 'zip';

/** A download job that survives reloads. The queue itself is always derived. */
export interface JobState {
  destination: Destination;
  folderName: string | null;
  startedAt: number;
  /** Size of the queue when the job started — drives the progress bar. */
  total: number;
  zipPart: number;
}

export interface CreatorFeedItem {
  postId: string;
  url: string;
  createTime: number;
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
