// ──────────────────────────────────────────────
// TikTok Darkroom — Rate Limiter
// ──────────────────────────────────────────────
// Spaces the *start* of upstream requests (TikWM's free tier allows about
// one request per second) while letting slow responses overlap. Waiting for
// each response before starting the next one capped throughput at roughly
// one post every 4 seconds; overlapping brings it close to one per second.

type Task = () => Promise<void>;

export class RateLimiter {
  private queue: Task[] = [];
  private running = 0;
  private lastStart = 0;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly minGapMs = 1100,
    private readonly maxConcurrent = 3,
    private readonly maxQueueSize = 100,
  ) {}

  get queueLength(): number {
    return this.queue.length;
  }

  enqueue<T>(fn: () => Promise<T>): Promise<T> {
    if (this.queue.length >= this.maxQueueSize) {
      return Promise.reject(new Error('Rate limiter queue is full'));
    }
    return new Promise<T>((resolve, reject) => {
      this.queue.push(async () => {
        try {
          resolve(await fn());
        } catch (err) {
          reject(err);
        }
      });
      this.pump();
    });
  }

  private pump(): void {
    if (this.timer || this.queue.length === 0 || this.running >= this.maxConcurrent) return;

    const wait = this.lastStart + this.minGapMs - Date.now();
    if (wait > 0) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.pump();
      }, wait);
      return;
    }

    const task = this.queue.shift()!;
    this.lastStart = Date.now();
    this.running += 1;
    void task().finally(() => {
      this.running -= 1;
      this.pump();
    });
    this.pump();
  }
}

// Shared across TikWM calls (extract + creator lookup).
export const tikwmLimiter = new RateLimiter(1100, 3, 100);
