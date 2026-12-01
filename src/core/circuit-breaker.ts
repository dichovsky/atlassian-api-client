import type { Middleware } from './types.js';
import {
  ValidationError,
  CircuitBreakerOpenError,
  HttpError,
  NetworkError,
  ResponseTooLargeError,
  TimeoutError,
} from './errors.js';

/** The options for the circuit breaker middleware. */
export interface CircuitBreakerOptions {
  /**
   * The number of qualifying failures, one after the other, that opens the circuit.
   * These errors are qualifying failures: {@link NetworkError}, {@link TimeoutError},
   * {@link HttpError} with a 5xx status, and {@link ResponseTooLargeError}.
   * Non-qualifying errors (4xx, abort, {@link ValidationError}, and others) go through and never
   * increase the counter. If a non-qualifying error is the result of the half-open trial, the
   * middleware closes the circuit and sets the counter to 0.
   * @default 5
   */
  readonly failureThreshold?: number;
  /**
   * The time, in milliseconds, that the circuit stays OPEN.
   * After this time, the circuit changes to HALF_OPEN, and the circuit breaker lets one request
   * through as the half-open trial.
   * @default 30000
   */
  readonly resetTimeoutMs?: number;
}

type State = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

/**
 * Constructs an opt-in circuit breaker middleware.
 *
 * ## State machine
 *
 * ```
 * CLOSED ──(failureThreshold consecutive failures)──► OPEN
 *   ▲                                                    │
 *   │ trial success or non-qualifying error  resetTimeoutMs elapses
 *   │                                                    │
 *   └──────────────── HALF_OPEN ◄──────────────────────-┘
 *                         │
 *                    trial failure
 *                         │
 *                         └──────────────────────────────► OPEN (reset timer)
 * ```
 *
 * **CLOSED**: The middleware passes all requests to `next`. A response without an error sets the
 * failure counter to 0. A qualifying failure (see below) increases the counter. When the counter
 * gets to `failureThreshold`, the circuit opens. The middleware throws a non-qualifying error
 * (4xx, abort, and others) again and does not change the counter. A request that the middleware
 * let through before the circuit last opened does not change the counter or the state when it
 * completes.
 *
 * **OPEN**: The middleware rejects requests immediately with {@link CircuitBreakerOpenError}. It
 * does not call `next`. After `resetTimeoutMs` passes, the circuit changes to HALF_OPEN, and the
 * next request that the middleware receives becomes the half-open trial.
 *
 * **HALF_OPEN**: The middleware lets only one request through as the half-open trial. Each other
 * request that the middleware receives while the trial is in progress gets
 * {@link CircuitBreakerOpenError} with `msUntilHalfOpen: 0`. If the trial passes, the circuit
 * changes back to CLOSED (the counter is set to 0). If the trial fails with a qualifying failure,
 * the circuit changes back to OPEN (the timer starts again). If the trial fails with a
 * non-qualifying error (4xx, abort, and others), the circuit also changes back to CLOSED (the
 * counter is set to 0). Then the middleware throws the error again.
 *
 * ## Failure classification
 *
 * Only these errors increase the failure counter:
 * - {@link NetworkError} — socket and DNS failures.
 * - {@link TimeoutError} — the request timeout occurs.
 * - {@link HttpError} with `status >= 500 && status <= 599` — 5xx responses.
 * - {@link ResponseTooLargeError} — the server returned a body that is larger than the configured
 *   body limit. For any HTTP status, this shows that the server does not operate correctly. Thus
 *   this failure can open the circuit.
 *
 * The middleware throws these errors again without a change: 4xx errors (429 too),
 * {@link ValidationError}, abort errors, and all other thrown values. These errors never increase
 * the counter. In the CLOSED state, they cause **no state change**. If one of these errors is the
 * result of the half-open trial, the circuit closes (see HALF_OPEN above).
 *
 * ## Per-baseUrl semantics
 *
 * A middleware sees only `RequestOptions`, which has a relative `path`. The transport owns the
 * `baseUrl`. Each `ConfluenceClient` or `JiraClient` instance has only one `baseUrl`. Thus one
 * `createCircuitBreakerMiddleware()` instance **for each client** gives you per-baseUrl isolation
 * automatically. The closure holds the state of the circuit breaker. No other client uses this
 * state.
 *
 * ## Retry-loop coupling
 *
 * This middleware runs **in** `executeWithRetry`. Thus each retry attempt counts as its own
 * qualifying failure. With the default `retries: 3`, one logical request from a caller can add up
 * to 4 qualifying failures (the first attempt and 3 retry attempts). Select `failureThreshold` in
 * relation to your `retries` option. For example, `failureThreshold: 5` with `retries: 3` means
 * that the circuit breaker can open after only 2 logical requests that each fail on each
 * attempt.
 *
 * ## Recommended compose order
 *
 * Put the circuit breaker **outside** the other middleware (before them). Then an open circuit
 * breaker stops a request before the OAuth refresh or cache logic runs:
 *
 * ```ts
 * const transport = new HttpTransport({
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'bearer', token: process.env.ATLASSIAN_TOKEN! },
 *   middleware: [
 *     createCircuitBreakerMiddleware({ failureThreshold: 5, resetTimeoutMs: 30_000 }),
 *     createOAuthRefreshMiddleware(...),
 *     createCacheMiddleware(),
 *   ],
 * });
 * ```
 *
 * @param options - The optional configuration. The defaults are `failureThreshold: 5` and
 *   `resetTimeoutMs: 30_000`.
 * @returns A {@link Middleware} function that puts circuit breaker logic around the calls to the
 *   next middleware.
 * @throws {@link ValidationError} If `failureThreshold` is not a positive integer, or if
 *   `resetTimeoutMs` is not a finite positive number.
 */
export function createCircuitBreakerMiddleware(options?: CircuitBreakerOptions): Middleware {
  const failureThreshold = options?.failureThreshold ?? 5;
  const resetTimeoutMs = options?.resetTimeoutMs ?? 30_000;

  if (!Number.isInteger(failureThreshold) || failureThreshold < 1) {
    throw new ValidationError('CircuitBreakerOptions.failureThreshold must be a positive integer');
  }
  if (
    typeof resetTimeoutMs !== 'number' ||
    !Number.isFinite(resetTimeoutMs) ||
    resetTimeoutMs <= 0
  ) {
    throw new ValidationError(
      'CircuitBreakerOptions.resetTimeoutMs must be a finite positive number',
    );
  }

  let state: State = 'CLOSED';
  let failureCount = 0;
  let openedAt = 0;
  let trialInFlight = false;
  // Incremented at each CLOSED → OPEN transition. A request admitted in an earlier
  // CLOSED period does not change the counter or the state when it settles.
  let closedPeriod = 0;

  return async (opts, next) => {
    if (state === 'OPEN') {
      const elapsed = Date.now() - openedAt;
      if (elapsed >= resetTimeoutMs) {
        state = 'HALF_OPEN';
        trialInFlight = false;
        // fall through to HALF_OPEN handling below
      } else {
        throw new CircuitBreakerOpenError(resetTimeoutMs - elapsed);
      }
    }

    if (state === 'HALF_OPEN') {
      if (trialInFlight) {
        // A trial is already in progress; reject concurrent requests.
        throw new CircuitBreakerOpenError(0);
      }
      trialInFlight = true;

      try {
        const response = await next(opts);
        // Trial succeeded → reset to CLOSED
        state = 'CLOSED';
        failureCount = 0;
        trialInFlight = false;
        return response;
      } catch (error) {
        if (isQualifyingFailure(error)) {
          // Trial failed → back to OPEN
          state = 'OPEN';
          openedAt = Date.now();
          trialInFlight = false;
        } else {
          // Non-qualifying error in HALF_OPEN: reset to CLOSED.
          // Any downstream response (even a 4xx) proves infra is healthy enough
          // to reply — close the breaker and let callers handle the error normally.
          state = 'CLOSED';
          failureCount = 0;
          trialInFlight = false;
        }
        throw error;
      }
    }

    // state === 'CLOSED'
    const admittedIn = closedPeriod;
    try {
      const response = await next(opts);
      // Success: reset failure counter
      if (admittedIn === closedPeriod) failureCount = 0;
      return response;
    } catch (error) {
      if (admittedIn === closedPeriod && isQualifyingFailure(error)) {
        failureCount++;
        if (failureCount >= failureThreshold) {
          state = 'OPEN';
          openedAt = Date.now();
          closedPeriod++;
        }
      }
      throw error;
    }
  };
}

/**
 * Returns `true` if the caught error counts as a circuit breaker failure. The errors are
 * {@link NetworkError}, {@link TimeoutError}, {@link HttpError} with a 5xx status, and
 * {@link ResponseTooLargeError}. A {@link ResponseTooLargeError} shows that the server sends bodies
 * that are too large. For any HTTP status on the response that caused the error, this is a server
 * problem that can open the circuit. All other errors (4xx, abort, {@link ValidationError}, and
 * others) go through and never increase the failure counter. If one of these errors is the result
 * of the half-open trial, the middleware closes the circuit and sets the counter to 0.
 */
function isQualifyingFailure(error: unknown): boolean {
  if (error instanceof NetworkError) return true;
  if (error instanceof TimeoutError) return true;
  if (error instanceof HttpError && error.status >= 500 && error.status <= 599) return true;
  if (error instanceof ResponseTooLargeError) return true;
  return false;
}
