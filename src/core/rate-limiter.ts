import type { Middleware } from './types.js';
import type { RateLimitInfo } from './types.js';
import { ValidationError } from './errors.js';
import { RateLimiterExhaustedError } from './errors.js';
import { sleepWithAbort } from './retry.js';

/**
 * Parses the Retry-After response header value into milliseconds.
 * Returns undefined if the header is missing or the value is invalid.
 */
export function getRetryAfterMs(headers: Headers): number | undefined {
  const raw = headers.get('retry-after');
  if (raw === null) return undefined;

  const seconds = Number(raw);
  // Reject non-finite (NaN, ±Infinity) and negative values. `Number('1e999')`
  // and `Number('Infinity')` coerce to Infinity, which is invalid and would
  // otherwise propagate to the consumer-facing `RateLimitError.retryAfter` (B023).
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;

  // Guard the conversion too: a finite-but-huge value (e.g. `1e308`) overflows
  // to Infinity once scaled to milliseconds, which would re-leak a non-finite delay.
  const ms = seconds * 1000;
  if (!Number.isFinite(ms)) return undefined;

  return ms;
}

/** Reads the rate limit data from the response headers. */
export function parseRateLimitHeaders(headers: Headers): RateLimitInfo {
  return {
    limit: parseIntHeader(headers, 'x-ratelimit-limit'),
    remaining: parseIntHeader(headers, 'x-ratelimit-remaining'),
    reset: headers.get('x-ratelimit-reset') ?? undefined,
    nearLimit: headers.get('x-ratelimit-nearlimit') === 'true' ? true : undefined,
  };
}

function parseIntHeader(headers: Headers, name: string): number | undefined {
  const raw = headers.get(name);
  if (raw === null) return undefined;

  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) return undefined;

  return value;
}

/**
 * The options for the proactive token-bucket rate limiter middleware (B017).
 *
 * The bucket refills continuously at `tokensPerInterval` tokens for each `intervalMs` milliseconds.
 * The bucket starts full (capacity = `tokensPerInterval`). Each request uses one token. When the
 * bucket is empty, the middleware **waits** until the next full token is available. Then the
 * request continues. This smooths the outbound traffic. It does not reject the requests that are
 * more than the limit. But if `maxWaitMs` is set and the necessary wait is longer than `maxWaitMs`,
 * the middleware throws {@link RateLimiterExhaustedError} and does not wait.
 *
 * @example
 * ```ts
 * // Allow 10 requests per second, wait up to 5 s before giving up.
 * const rl = createRateLimiterMiddleware({
 *   tokensPerInterval: 10,
 *   intervalMs: 1000,
 *   maxWaitMs: 5000,
 * });
 * const client = new JiraClient({ baseUrl: '...', auth: { ... }, middleware: [rl] });
 * ```
 */
export interface RateLimiterOptions {
  /**
   * The maximum number of tokens (= requests) that the rate limiter allows in each `intervalMs`.
   * The value must be a positive integer. It also sets the bucket capacity.
   */
  readonly tokensPerInterval: number;
  /**
   * The time of the refill window, in milliseconds.
   * The value must be a finite positive number.
   */
  readonly intervalMs: number;
  /**
   * The maximum time, in milliseconds, that the middleware waits for a token before it throws
   * {@link RateLimiterExhaustedError}. If omitted, the middleware waits with no limit. Only
   * `RequestOptions.signal` limits the wait.
   * If supplied, the value must be a finite positive number.
   */
  readonly maxWaitMs?: number;
}

/**
 * Constructs a proactive token-bucket rate limiter middleware (B017).
 *
 * The middleware handles each request before it goes to the transport. It keeps one bucket for all
 * the requests. The bucket refills continuously at `tokensPerInterval` tokens for each
 * `intervalMs` milliseconds (capacity = `tokensPerInterval`).
 *
 * Behavior:
 * - If the bucket has ≥ 1 token, the request continues immediately.
 * - If the bucket is empty, the middleware **waits** with `sleepWithAbort` until the next full
 *   token is available. Then the request continues. The wait obeys `RequestOptions.signal`. Thus an
 *   abort from the caller can cancel a wait that is in progress. The timeout of the transport
 *   does not cancel the wait, because the transport starts its timeout only after the request goes
 *   through the middleware chain.
 * - If `maxWaitMs` is set and the necessary wait is longer than this limit, the middleware throws
 *   {@link RateLimiterExhaustedError} and does not wait.
 *
 * Serialization: Concurrent callers wait in a queue on one promise chain. Thus the last token
 * never goes to more than one request.
 *
 * Retry interaction: Put this middleware **in** the retry loop. This means that you put it in
 * `ClientConfig.middleware`. Do not put it around `HttpTransport` itself. Each retry attempt goes
 * to the middleware again and uses a token. This behavior is correct, because retry attempts send
 * traffic on the network. Thus the rate limiter also limits them.
 *
 * Recommended sequence: Put this middleware AFTER the circuit breaker (B010). Then an open circuit
 * can stop requests without the use of tokens. Also put it AFTER (inside) the cache and batch
 * middleware. Then cache hits and deduplicated hits do not use a token.
 *
 * @param options - The token-bucket configuration.
 * @returns A {@link Middleware} function that you can pass to `ClientConfig.middleware`.
 * @throws {ValidationError} If any option value is invalid.
 *
 * @example
 * ```ts
 * import { JiraClient, createRateLimiterMiddleware } from 'atlassian-api-client';
 *
 * const client = new JiraClient({
 *   baseUrl: 'https://yourcompany.atlassian.net',
 *   auth: { type: 'bearer', token: accessToken },
 *   middleware: [
 *     createRateLimiterMiddleware({ tokensPerInterval: 10, intervalMs: 1000 }),
 *   ],
 * });
 * ```
 */
export function createRateLimiterMiddleware(options: RateLimiterOptions): Middleware {
  const { tokensPerInterval, intervalMs, maxWaitMs } = options;

  if (!Number.isInteger(tokensPerInterval) || tokensPerInterval < 1) {
    throw new ValidationError('RateLimiterOptions.tokensPerInterval must be a positive integer');
  }
  if (typeof intervalMs !== 'number' || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new ValidationError('RateLimiterOptions.intervalMs must be a finite positive number');
  }
  if (
    maxWaitMs !== undefined &&
    (typeof maxWaitMs !== 'number' || !Number.isFinite(maxWaitMs) || maxWaitMs <= 0)
  ) {
    throw new ValidationError('RateLimiterOptions.maxWaitMs must be a finite positive number');
  }

  const capacity = tokensPerInterval;
  let tokens = capacity;
  let lastRefill = Date.now();
  // Serialisation gate: each caller appends to this chain so concurrent callers
  // queue fairly and cannot both consume the last token simultaneously.
  // IMPORTANT: the gate covers ONLY token acquisition (refill + wait + decrement).
  // Once a token is claimed the gate advances immediately so the next queued
  // caller can start its own acquisition while this request is in-flight.
  let gate: Promise<void> = Promise.resolve();

  /** Refills the bucket for the time that passed, and uses one token. */
  async function acquireToken(signal: AbortSignal | undefined): Promise<void> {
    // Initial refill on entry.
    const now = Date.now();
    const elapsed = now - lastRefill;
    tokens = Math.min(capacity, tokens + (elapsed / intervalMs) * tokensPerInterval);
    lastRefill = now;

    // Loop until a whole token is available (handles fractional accumulation
    // across multiple short sleeps without over-consuming).
    while (tokens < 1) {
      // Compute wait until the next whole token is available.
      const waitMs = ((1 - tokens) / tokensPerInterval) * intervalMs;

      if (maxWaitMs !== undefined && waitMs > maxWaitMs) {
        throw new RateLimiterExhaustedError(
          `Rate limiter exhausted: need to wait ${waitMs.toFixed(0)}ms but maxWaitMs is ${maxWaitMs}ms`,
        );
      }

      await sleepWithAbort(waitMs, signal);

      // Refill again after sleeping so the token accounting stays accurate.
      const now2 = Date.now();
      const elapsed2 = now2 - lastRefill;
      tokens = Math.min(capacity, tokens + (elapsed2 / intervalMs) * tokensPerInterval);
      lastRefill = now2;
    }

    tokens -= 1;
  }

  return (opts, next) => {
    // Each caller appends its token-acquisition step to the gate chain.
    // Using a local `acquired` promise lets us advance the shared gate
    // (and unblock the next queued caller) as soon as this caller has
    // claimed its token — BEFORE awaiting next(opts).  This means admitted
    // requests execute next() concurrently rather than fully sequentially,
    // preserving the documented "burst up to capacity without delay" behaviour.
    const acquired = gate.then(() => acquireToken(opts.signal));

    // The gate must always advance, even when this acquisition fails
    // (abort / exhaustion / error), so subsequent callers are not jammed.
    gate = acquired.then(
      () => undefined,
      () => undefined,
    );

    // Run the actual request OUTSIDE the gated section so in-flight requests
    // don't block the next caller's token acquisition.
    return acquired.then(() => next(opts));
  };
}
