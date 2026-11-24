import {
  CircuitBreakerOpenError,
  HttpError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from './errors.js';

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

/** Returns true if the HTTP status code is retryable. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS_CODES.has(status);
}

/** Calculates the retry delay with exponential backoff and jitter. */
export function calculateDelay(attempt: number, baseDelay: number, maxDelay: number): number {
  const ceiling = effectiveMaxDelay(maxDelay);
  const delay = effectiveBaseDelay(baseDelay, ceiling);
  const exponential = delay * Math.pow(2, attempt);
  const jitter = Math.random() * delay;
  return Math.min(exponential + jitter, ceiling);
}

/**
 * The system error codes of the temporary network failures that the transport can retry. The set
 * has the libuv causes (`ECONN*`, `EHOST*`, `ENET*`, `ENOTFOUND`, `EAI_AGAIN`) and the undici
 * causes (`UND_ERR_*`). The set does not include these codes: the TLS rejections (`CERT_*`,
 * `ERR_TLS_*`), and `UND_ERR_CLOSED` and `UND_ERR_DESTROYED` ("trying to use a closed client").
 * These codes give the same failure on each attempt.
 */
const RETRYABLE_CAUSE_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'EHOSTUNREACH',
  'EHOSTDOWN',
  'ENETUNREACH',
  'ENETDOWN',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
]);

/**
 * The undici codes for a request that undici rejects when it makes the request. The causes are a
 * header that undici does not accept (`Expect`) and a header that undici reserves (`Upgrade`,
 * `Transfer-Encoding`, `Keep-Alive`). A third cause is a body with a length that is different from
 * `Content-Length`. These codes are in a coded `cause`, as for a network failure, but the request
 * did not get to the network.
 */
const ARGUMENT_CAUSE_CODES: ReadonlySet<string> = new Set([
  'UND_ERR_INVALID_ARG',
  'UND_ERR_NOT_SUPPORTED',
  'UND_ERR_REQ_CONTENT_LENGTH_MISMATCH',
]);

/** Returns true if a caught error is a network failure that the transport can retry. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') {
    // Abort errors are NOT retryable (user-initiated cancellation or timeout),
    // even when the abort reason carries a retryable code.
    return false;
  }

  // Runtime-level failures (Node SystemError, undici-wrapped errors) may surface
  // with a retryable code either directly on the error or in its `cause` chain.
  return hasCode(error, (code) => RETRYABLE_CAUSE_CODES.has(code));
}

/**
 * Returns true if a value that `fetch` rejected with is a failure of the network or of the
 * transport. The transport reports this failure as a {@link NetworkError}.
 *
 * This function is broader than {@link isNetworkError}. That function decides only if a retry can
 * help. A TypeError does NOT show a network failure, because `fetch` also throws a TypeError for
 * client-side ARGUMENT errors. The system code that `fetch` puts in `cause` shows a network
 * failure. Verified on Node 24:
 *
 *   connection refused  TypeError: fetch failed  cause.code ECONNREFUSED
 *   no route to host    TypeError: fetch failed  cause.code EHOSTUNREACH
 *   mid-body reset      TypeError: terminated    cause.code UND_ERR_SOCKET
 *   TLS expired cert    TypeError: fetch failed  cause.code CERT_HAS_EXPIRED
 *   invalid header      TypeError                cause     undefined
 *   blocked port        TypeError: fetch failed  cause 'bad port', no code
 *   Expect header       TypeError: fetch failed  cause.code UND_ERR_NOT_SUPPORTED
 *   Upgrade header      TypeError: fetch failed  cause.code UND_ERR_INVALID_ARG
 *   bad Content-Length  TypeError: fetch failed  cause.code UND_ERR_REQ_CONTENT_LENGTH_MISMATCH
 *
 * Thus a coded cause is a transport failure. This includes an expired certificate, but a retry
 * cannot help. An argument error never gets to the network. It stays a raw TypeError. This
 * includes the three undici codes in {@link ARGUMENT_CAUSE_CODES}. If the transport reports an
 * argument error as a NetworkError, a caller's bad header opens the circuit breaker for each
 * healthy request after it.
 */
export function isTransportFailure(error: unknown): boolean {
  if (isNetworkError(error)) return true;
  if (!(error instanceof TypeError) || error.name === 'AbortError') return false;
  return hasCode(error.cause, (code) => !ARGUMENT_CAUSE_CODES.has(code));
}

/**
 * Returns true if `error` is the headers timeout of undici. This timeout occurs when the client
 * sent the full request and the server has not started its response. The server possibly
 * continues to apply the request, so the transport retries it only for a GET.
 */
export function isHeadersTimeout(error: unknown): boolean {
  return hasCode(error, (code) => code === 'UND_ERR_HEADERS_TIMEOUT');
}

/**
 * The errors for which the request must not be sent again. The error type and the status do not
 * change this.
 */
const NOT_RETRYABLE = new WeakSet<object>();

/**
 * Puts a mark on `error`. Then {@link executeWithRetry} throws the error and does not run the
 * operation again. The transport uses this for an error status on the GET that follows the
 * redirect of a write request. A retry sends the write request again.
 *
 * The mark stays on the object as long as the object is in memory. The errors of the transport are
 * new objects for each throw. But a `config.fetch` that the caller supplies can reject that GET
 * with one shared instance (for example, a cached `HttpError`). Then the transport does not retry
 * any subsequent request that rejects with that instance. The code uses a mark on the object, and
 * not a flag for each attempt, because such a flag is possible only with async-context tracking.
 * With such a flag, a middleware that calls `next()` from the context of a different request does
 * not have the flag. Then the transport sends the write request again. A mark that is no longer
 * correct only prevents a retry or a token refresh.
 */
export function notRetryable<T extends object>(error: T): T {
  NOT_RETRYABLE.add(error);
  return error;
}

/**
 * Returns true if {@link notRetryable} put a mark on `error`. Code that sends a request again
 * after an error (the retry loop, the OAuth refresh middleware) must call this function first.
 */
export function isNotRetryable(error: unknown): boolean {
  return typeof error === 'object' && error !== null && NOT_RETRYABLE.has(error);
}

/**
 * Returns true if the error, or an error in its `cause` chain, has a string system `code` that
 * `accept` matches.
 */
function hasCode(error: unknown, accept: (code: string) => boolean): boolean {
  let curr = error;
  for (let i = 0; i <= 5; i++) {
    if (curr === null || typeof curr !== 'object') break;

    const code = (curr as { code?: unknown }).code;
    if (typeof code === 'string' && accept(code)) {
      return true;
    }

    curr = (curr as { cause?: unknown }).cause;
    if (curr === undefined) break;
  }
  return false;
}

/** Returns a promise that resolves after the given number of milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * The configuration that {@link executeWithRetry} uses.
 * A {@link ResolvedConfig} has all the properties of this type, so the transport can pass its own
 * config object directly.
 */
export interface RetryConfig {
  readonly retries: number;
  readonly retryDelay: number;
  readonly maxRetryDelay: number;
}

/**
 * Runs an async operation. The function retries the operation with exponential backoff if the
 * operation throws a retryable error. An abort signal can stop the delay between attempts.
 *
 * The retry policy:
 * - The function always retries a {@link RateLimitError} (429), but not more than `retries`
 *   times. The delay uses the `retry-after` value that the server sends, with a jitter that has a
 *   maximum.
 * - The function retries a {@link NetworkError} if its `retryable` flag is set. This is true for
 *   temporary socket and DNS failures. This is not true for these errors:
 *   - A TLS error.
 *   - A write request that got a success status from the server before the failure.
 *   - A write request with a response timeout after the transport sent the full request.
 * - The function retries an {@link HttpError} only if {@link isRetryableStatus} returns true.
 * - The function does not retry a {@link TimeoutError}. It does not retry any other error.
 * - A write request can get a redirect (a 303, or a 301/302 on POST). If the transport follows it
 *   and the GET to the new URL fails, the function does not retry any of these errors. The server
 *   possibly applied the write request, and a retry sends it again.
 *
 * In {@link HttpTransport}, the retry loop is OUTSIDE the middleware chain. Thus the same logic
 * retries the retryable errors that a middleware throws (for example, an OAuth refresh failure
 * with a 5xx status) and the errors that the transport throws.
 *
 * @param operation - The async work to run. The function calls it one time for each attempt.
 * @param config - The retry configuration (the maximum number of retry attempts, the base delay,
 *   and the ceiling).
 * @param signal - An optional abort signal from the caller. If the signal aborts during the delay
 *   between attempts, the function rejects with the reason of the signal.
 */
export async function executeWithRetry<T>(
  operation: () => Promise<T>,
  config: RetryConfig,
  signal?: AbortSignal,
): Promise<T> {
  let attempt = 0;

  for (;;) {
    try {
      return await operation();
    } catch (error) {
      if (!shouldRetry(error, attempt, config.retries)) {
        throw error;
      }

      const delayMs = getRetryDelay(error, attempt, config.retryDelay, config.maxRetryDelay);
      await sleepWithAbort(delayMs, signal);
      attempt++;
    }
  }
}

function shouldRetry(error: unknown, attempt: number, retries: number): boolean {
  if (attempt >= retries) return false;

  if (isNotRetryable(error)) return false;

  // An open circuit breaker should never be retried — the downstream is
  // presumed unhealthy. Spinning through retry attempts would only delay the
  // caller and potentially re-open the breaker as soon as it half-opens.
  if (error instanceof CircuitBreakerOpenError) return false;

  if (error instanceof RateLimitError) return true;

  if (error instanceof TimeoutError) return false;

  if (error instanceof NetworkError) return error.retryable;

  if (error instanceof HttpError) {
    return isRetryableStatus(error.status);
  }

  return false;
}

/**
 * The hard ceiling that the code uses if a retry delay cannot be scheduled. `resolveConfig`
 * rejects invalid values at the start. This constant is a second protection for callers that do
 * not go through `resolveConfig` (for example, a transport that you write and that builds a
 * structural `RetryConfig`). Without this constant, Node changes `NaN`, `Infinity`, and values
 * above its timer ceiling into timers that run almost immediately.
 */
const RETRY_DELAY_HARD_CEILING = 60_000;
const MAX_TIMER_DELAY = 2_147_483_647;

function effectiveMaxDelay(maxRetryDelay: number): number {
  return Number.isFinite(maxRetryDelay) && maxRetryDelay > 0 && maxRetryDelay <= MAX_TIMER_DELAY
    ? maxRetryDelay
    : RETRY_DELAY_HARD_CEILING;
}

function effectiveBaseDelay(retryDelay: number, ceiling: number): number {
  return Number.isFinite(retryDelay) && retryDelay > 0 && retryDelay <= MAX_TIMER_DELAY
    ? Math.min(retryDelay, ceiling)
    : Math.min(RETRY_DELAY_HARD_CEILING, ceiling);
}

function getRetryDelay(
  error: unknown,
  attempt: number,
  retryDelay: number,
  maxRetryDelay: number,
): number {
  const ceiling = effectiveMaxDelay(maxRetryDelay);
  const baseDelay = effectiveBaseDelay(retryDelay, ceiling);
  if (error instanceof RateLimitError && error.retryAfter !== undefined) {
    // B023: cap the server-advertised wait against `ceiling` so a hostile
    // or misconfigured endpoint returning `Retry-After: 9999999999` cannot
    // park the calling process for years. The full server-advertised value
    // remains available on the thrown `RateLimitError.retryAfter` so callers
    // that want to honour a longer wait can opt in explicitly.
    const requested = error.retryAfter * 1000;
    const base = Math.min(requested, ceiling);
    const jitter = Math.random() * baseDelay;
    const maxAdditionalDelay = Math.max(0, ceiling - base);
    return base + Math.min(jitter, maxAdditionalDelay);
  }

  return calculateDelay(attempt, baseDelay, ceiling);
}

/**
 * Returns a promise that resolves after `delayMs` milliseconds. If `signal` aborts before the
 * timer ends, the promise rejects with the normalized abort reason of the signal. Other
 * middleware (for example, OAuth refresh jitter) can use this exported function. It gives one
 * shared delay that an abort signal can stop. Thus the middleware do not copy the timer and the
 * listener cleanup code. The function registers the listener with `{ once: true }` AND removes
 * the listener when the timer ends, so the listener never stays longer than the delay.
 */
export async function sleepWithAbort(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (signal === undefined) {
    await sleep(delayMs);
    return;
  }

  if (signal.aborted) {
    throw getAbortReason(signal);
  }

  await new Promise<void>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);

    const onAbort = (): void => {
      clearTimeout(timeoutId);
      reject(getAbortReason(signal));
    };

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function getAbortReason(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) {
    return signal.reason;
  }

  const abortError = new Error('The operation was aborted');
  abortError.name = 'AbortError';
  return abortError;
}
