// ──────────────────────────────────────────────
// TikTok Darkroom — API client with retries
// ──────────────────────────────────────────────

import type { ApiResponse, ExtractionResult } from '../types';

const API_BASE = '/api';

/** A failure worth retrying later (network, rate limit, gateway). */
export class TransientError extends Error {}
/** A failure that won't change on retry (deleted / private post). */
export class PermanentError extends Error {}

const PERMANENT_HINTS = /parsing is failed|not found|private|unavailable|removed|deleted|invalid tiktok url/i;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

export function isAbort(err: unknown): boolean {
  return (err as { name?: string })?.name === 'AbortError';
}

async function extractOnce(url: string, signal: AbortSignal): Promise<ExtractionResult> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal,
    });
  } catch (err) {
    if (isAbort(err)) throw err;
    throw new TransientError('Network error — check your connection.');
  }

  let json: ApiResponse<ExtractionResult> | null = null;
  try {
    json = (await response.json()) as ApiResponse<ExtractionResult>;
  } catch {
    throw new TransientError(`Server returned HTTP ${response.status}.`);
  }

  if (!response.ok || !json.success || !json.data) {
    const msg = json?.error || `Server returned HTTP ${response.status}.`;
    if (response.status === 400) throw new PermanentError(msg);
    throw new TransientError(msg);
  }

  if (json.data.type === 'error') {
    const msg = json.data.error || 'Could not read this post.';
    throw PERMANENT_HINTS.test(msg) ? new PermanentError(msg) : new TransientError(msg);
  }
  return json.data;
}

const EXTRACT_BACKOFF_MS = [3_000, 8_000];

/** Look up a post. Retries transient failures with backoff. */
export async function extractPost(url: string, signal: AbortSignal): Promise<ExtractionResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await extractOnce(url, signal);
    } catch (err) {
      if (!(err instanceof TransientError) || attempt >= EXTRACT_BACKOFF_MS.length) throw err;
      await sleep(EXTRACT_BACKOFF_MS[attempt], signal);
    }
  }
}

/** Statuses that usually mean the signed CDN link expired. */
const EXPIRED_STATUSES = new Set([401, 403, 410, 451]);

export class ExpiredLinkError extends Error {}

/** Download one image through the proxy, retrying network blips. */
export async function fetchImage(imageUrl: string, signal: AbortSignal): Promise<Blob> {
  const proxyUrl = `${API_BASE}/proxy-image?url=${encodeURIComponent(imageUrl)}`;
  for (let attempt = 0; ; attempt++) {
    let response: Response | null = null;
    try {
      response = await fetch(proxyUrl, { signal });
    } catch (err) {
      if (isAbort(err)) throw err;
    }
    if (response?.ok) {
      const blob = await response.blob();
      if (blob.size > 0) return blob;
    } else if (response && EXPIRED_STATUSES.has(response.status)) {
      throw new ExpiredLinkError(`Image link expired (HTTP ${response.status}).`);
    } else if (response && response.status === 404) {
      throw new PermanentError('Image no longer exists (HTTP 404).');
    }
    if (attempt >= 2) {
      throw new TransientError(response ? `Image download failed (HTTP ${response.status}).` : 'Network error while downloading an image.');
    }
    await sleep(1_500 * (attempt + 1), signal);
  }
}
