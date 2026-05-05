// ──────────────────────────────────────────────
// TikTok Darkroom — Rate Limiter Middleware
// ──────────────────────────────────────────────
// Queue-based rate limiter that serializes requests
// to external APIs with a configurable delay.

type QueuedTask = {
  execute: () => Promise<void>;
  reject: (reason: unknown) => void;
};

export class RateLimiter {
  private queue: QueuedTask[] = [];
  private processing = false;
  private delayMs: number;
  private maxQueueSize: number;

  constructor(delayMs = 1500, maxQueueSize = 100) {
    this.delayMs = delayMs;
    this.maxQueueSize = maxQueueSize;
  }

  get queueLength(): number {
    return this.queue.length;
  }

  async enqueue<T>(fn: () => Promise<T>): Promise<T> {
    if (this.queue.length >= this.maxQueueSize) {
      throw new Error('Rate limiter queue is full');
    }

    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        execute: async () => {
          try {
            const result = await fn();
            resolve(result);
          } catch (err) {
            reject(err);
          }
        },
        reject,
      });

      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift()!;
      await task.execute();

      // Wait between requests
      if (this.queue.length > 0) {
        await this.delay(this.delayMs);
      }
    }

    this.processing = false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Singleton instance for TikWM requests
export const tikwmLimiter = new RateLimiter(1500, 100);
