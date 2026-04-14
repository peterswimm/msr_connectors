/**
 * Throttle-resilient Graph API utilities.
 *
 * Implements exponential backoff on HTTP 429 (throttle) responses,
 * a semaphore for controlled concurrent requests, and payload-size
 * validation against the 4 MB Graph API limit.
 *
 * Reference: https://learn.microsoft.com/graph/connecting-external-content-api-limits
 */

/** Default maximum payload size (4 MB Graph API limit). */
const DEFAULT_MAX_BYTES = 4_000_000;

/**
 * Retries an async function with exponential backoff when it throws
 * an error with `statusCode === 429`. Non-429 errors are rethrown
 * immediately.
 *
 * @param fn          - The async operation to execute.
 * @param maxRetries  - Maximum number of retry attempts (default 5).
 * @param baseDelayMs - Base delay in ms before exponential increase (default 1000).
 */
export async function throttledRequest<T>(
  fn: () => Promise<T>,
  maxRetries = 5,
  baseDelayMs = 1000,
): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      const error = err as {
        statusCode?: number;
        responseHeaders?: { "retry-after"?: string };
      };
      if (error.statusCode !== 429 || attempt === maxRetries) throw err;

      const retryAfterSec = error.responseHeaders?.["retry-after"];
      const delayMs = retryAfterSec
        ? parseInt(retryAfterSec, 10) * 1000
        : Math.pow(2, attempt) * baseDelayMs;

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error("throttledRequest: exhausted all retries");
}

/**
 * Creates a concurrency limiter (semaphore).
 *
 * @param concurrency - Maximum number of concurrent operations.
 * @returns An object with `acquire()` that resolves with a `release` callback.
 */
export function createSemaphore(concurrency: number): {
  acquire(): Promise<() => void>;
} {
  let running = 0;
  const queue: Array<(release: () => void) => void> = [];

  function release(): void {
    running--;
    const next = queue.shift();
    if (next) {
      running++;
      next(release);
    }
  }

  return {
    acquire(): Promise<() => void> {
      if (running < concurrency) {
        running++;
        return Promise.resolve(release);
      }
      return new Promise<() => void>((resolve) => {
        queue.push(resolve);
      });
    },
  };
}

/**
 * Validates that a JSON-serializable payload does not exceed the
 * maximum byte size allowed by the Graph API.
 *
 * @param payload  - The object to serialize and measure.
 * @param maxBytes - Maximum allowed byte size (default 4 MB).
 * @throws Error if the serialized payload exceeds `maxBytes`.
 */
export function checkPayloadSize(
  payload: unknown,
  maxBytes = DEFAULT_MAX_BYTES,
): void {
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (bytes > maxBytes) {
    throw new Error(
      `Payload size ${bytes} bytes exceeds the ${maxBytes} byte limit`,
    );
  }
}
