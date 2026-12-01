/** The base class for all the error classes of the SDK. */
export class AtlassianError extends Error {
  /** The machine-readable error code (for example 'HTTP_ERROR' or 'TIMEOUT_ERROR'). */
  readonly code: string;

  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'AtlassianError';
    this.code = code;
  }
}

/** HTTP error for non-2xx responses. */
export class HttpError extends AtlassianError {
  /** The HTTP status code (for example 400 or 500). */
  readonly status: number;
  /** The parsed response body, if there is one. */
  readonly responseBody?: unknown;
  /**
   * The request identifier that the server sends in a header of the error response (B011). It is
   * the same as the value that `ApiResponse.requestId` has when the request succeeds. The value is
   * `undefined` if the server did not return a matching header.
   */
  readonly requestId?: string;

  constructor(
    message: string,
    status: number,
    responseBody?: unknown,
    options?: ErrorOptions,
    code = 'HTTP_ERROR',
    requestId?: string,
  ) {
    super(message, code, options);
    this.name = 'HttpError';
    this.status = status;
    this.responseBody = responseBody;
    this.requestId = requestId;
  }

  /**
   * Serializes the error for safety: the result does not include `responseBody`. This prevents raw
   * response bodies from going to log aggregators when a caller uses `JSON.stringify(error)`. Such
   * a body can include internal tenant identifiers or authentication details. The result includes
   * `requestId`, because it is not secret and it helps to find the logs of one request.
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      status: this.status,
      message: this.message,
      ...(this.requestId !== undefined ? { requestId: this.requestId } : {}),
    };
  }
}

/**
 * The 401 Unauthorized error.
 *
 * The SDK throws this error when the API returns a 401 status code. This status code shows that the
 * authentication credentials are incorrect or missing.
 *
 * @example
 * ```ts
 * try {
 *   await client.pages.getPage(pageId);
 * } catch (error) {
 *   if (error instanceof AuthenticationError) {
 *     console.error('Auth failed:', error.message);
 *   }
 * }
 * ```
 */
export class AuthenticationError extends HttpError {
  constructor(
    message?: string,
    responseBody?: unknown,
    options?: ErrorOptions,
    requestId?: string,
  ) {
    super(
      message ?? 'Authentication failed',
      401,
      responseBody,
      options,
      'AUTHENTICATION_ERROR',
      requestId,
    );
    this.name = 'AuthenticationError';
  }
}

/**
 * The 403 Forbidden error.
 *
 * The SDK throws this error when the API returns a 403 status code. This status code shows that the
 * authenticated user does not have permission for the requested item.
 */
export class ForbiddenError extends HttpError {
  constructor(
    message?: string,
    responseBody?: unknown,
    options?: ErrorOptions,
    requestId?: string,
  ) {
    super(message ?? 'Access forbidden', 403, responseBody, options, 'FORBIDDEN_ERROR', requestId);
    this.name = 'ForbiddenError';
  }
}

/**
 * The 404 Not Found error.
 *
 * The SDK throws this error when the API returns a 404 status code. This status code shows that the
 * server cannot find the requested item.
 */
export class NotFoundError extends HttpError {
  constructor(
    message?: string,
    responseBody?: unknown,
    options?: ErrorOptions,
    requestId?: string,
  ) {
    super(
      message ?? 'Resource not found',
      404,
      responseBody,
      options,
      'NOT_FOUND_ERROR',
      requestId,
    );
    this.name = 'NotFoundError';
  }
}

/**
 * The 429 Too Many Requests error.
 *
 * The SDK throws this error when the API returns a 429 status code. The {@link retryAfter} field
 * has the recommended wait time in seconds, from the Retry-After header.
 */
export class RateLimitError extends HttpError {
  /**
   * The number of seconds to wait before you send the request again, from the Retry-After header.
   */
  readonly retryAfter?: number;

  constructor(
    message?: string,
    retryAfter?: number,
    responseBody?: unknown,
    options?: ErrorOptions,
    requestId?: string,
  ) {
    super(
      message ?? 'Rate limit exceeded',
      429,
      responseBody,
      options,
      'RATE_LIMIT_ERROR',
      requestId,
    );
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

/**
 * The timeout error (AbortController).
 *
 * The SDK throws this error when a request takes more time than the configured
 * {@link ClientConfig.timeout}.
 */
export class TimeoutError extends AtlassianError {
  /** The configured timeout in milliseconds. The request took more time than this. */
  readonly timeoutMs: number;

  constructor(timeoutMs: number, options?: ErrorOptions) {
    super(`Request timed out after ${timeoutMs}ms`, 'TIMEOUT_ERROR', options);
    this.name = 'TimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

/**
 * The network error (for example a DNS lookup that fails, or a connection that the server refuses).
 *
 * The SDK throws this error when the underlying `fetch` call fails because of a network problem,
 * and not because of an HTTP response.
 */
export class NetworkError extends AtlassianError {
  /**
   * This property tells {@link executeWithRetry} if it can send the request again. The value is
   * `false` if a retry cannot help or can duplicate a write request. A retry cannot help in these
   * examples: an expired TLS certificate and a closed dispatcher. A retry can duplicate a write
   * request in these examples:
   * - The socket failed after the server answered a non-GET request with a success status.
   * - The transport sent a non-GET request in full, and the transport did not receive the response
   *   headers before the timeout.
   * - The GET request after a redirect of a non-GET request failed.
   *
   * The default is `true`.
   */
  readonly retryable: boolean;

  constructor(message: string, options?: ErrorOptions & { readonly retryable?: boolean }) {
    super(message, 'NETWORK_ERROR', options);
    this.name = 'NetworkError';
    this.retryable = options?.retryable ?? true;
  }
}

/**
 * The validation error for an incorrect config or incorrect parameters.
 *
 * The SDK throws this error when the config validation finds incorrect input, or when a resource
 * method gets incorrect input.
 */
export class ValidationError extends AtlassianError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'VALIDATION_ERROR', options);
    this.name = 'ValidationError';
  }
}

/**
 * The pagination safety error.
 *
 * {@link paginateCursor} throws this error when the server returns the same `cursor` value in
 * responses that follow each other. Without this error, the requests go in an infinite loop.
 */
export class PaginationError extends AtlassianError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'PAGINATION_ERROR', options);
    this.name = 'PaginationError';
  }
}

/**
 * The response-too-large error (B026).
 *
 * The SDK throws this error when a buffered response body is larger than the configured
 * {@link ClientConfig.maxResponseBytes}. The transport finds this in 2 places, before the full body
 * is in memory:
 * - A fast-fail on `content-length`. If the header is there and is larger than the limit, the
 *   transport does not read the body.
 * - A count of the bytes while the transport reads the stream. The transport stops the read when
 *   the total is larger than the limit. This works for chunked transfers, for missing headers, and
 *   for servers that give an incorrect `content-length`.
 *
 * The limit applies to the buffered response modes (`'json'`, `'arrayBuffer'`) for a success
 * response AND to the error response (`safeParseBody`). Thus a hostile or misconfigured upstream
 * server that returns a 5xx body of many gigabytes cannot fill the Node heap. The limit does not
 * apply to `responseType: 'stream'`. The caller owns the drain or the abort, and a limit is against
 * the purpose of streaming.
 *
 * The {@link status} field has the HTTP status of the response. The body of this response is larger
 * than the limit. The transport always sets it, for a success response and for an error response.
 * Thus callers can find the response that caused the error. This is most useful for an error
 * response. Without the limit, the transport throws an `HttpError` with that status for such a
 * response. The type of the field is optional, because a caller that constructs this error directly
 * does not have to give the status.
 */
export class ResponseTooLargeError extends AtlassianError {
  /** The configured limit in bytes. The response body was larger than this value. */
  readonly limitBytes: number;
  /**
   * The HTTP status of the response. The body of this response is larger than the limit. The
   * transport always sets it, for a success response and for an error response. It gets
   * `response.status` before it reads the body. The type is optional only so that a caller that
   * constructs this error directly (rare) does not have to give it.
   */
  readonly status?: number;

  constructor(limitBytes: number, status?: number, options?: ErrorOptions) {
    const statusFragment = status !== undefined ? ` for HTTP ${status} response` : '';
    super(
      `Response body exceeded maxResponseBytes (${limitBytes} bytes)${statusFragment}`,
      'RESPONSE_TOO_LARGE_ERROR',
      options,
    );
    this.name = 'ResponseTooLargeError';
    this.limitBytes = limitBytes;
    this.status = status;
  }
}

/**
 * The circuit breaker open error.
 *
 * {@link createCircuitBreakerMiddleware} throws this error when it rejects a request for one of
 * these causes:
 * - (a) The circuit breaker is in the OPEN state, and the reset timeout is not complete.
 * - (b) A concurrent request arrives while a half-open trial is in progress.
 *
 * In case (a), the `msUntilHalfOpen` field gives an approximate wait time. After that time, the
 * circuit breaker changes to the HALF_OPEN state and accepts one half-open trial. In case (b),
 * `msUntilHalfOpen` is `0`, and the circuit breaker accepts no new request until the trial
 * completes.
 *
 * {@link executeWithRetry} intentionally does NOT retry this error, for 2 reasons:
 * - (a) If it retries, it uses the retry attempts and wastes quota before the caller sees the open
 *   state.
 * - (b) If the reset timer ends during the retry loop, the first retry attempt after the timeout
 *   uses the one half-open trial.
 *
 * @example
 * ```ts
 * try {
 *   await transport.request({ method: 'GET', path: '/issue/AC-1' });
 * } catch (error) {
 *   if (error instanceof CircuitBreakerOpenError) {
 *     // msUntilHalfOpen is 0 while a half-open trial is in progress.
 *     const wait = error.msUntilHalfOpen > 0 ? `~${error.msUntilHalfOpen}ms` : 'the trial completes';
 *     console.warn(`Circuit breaker rejected the request; retry after ${wait}`);
 *   }
 * }
 * ```
 */
export class CircuitBreakerOpenError extends AtlassianError {
  /**
   * The approximate time in milliseconds until the circuit breaker can change to the HALF_OPEN
   * state and accept a half-open trial. The value is `0` while a half-open trial is in progress.
   * Until that trial completes, the circuit breaker rejects new requests.
   */
  readonly msUntilHalfOpen: number;

  constructor(msUntilHalfOpen: number, options?: ErrorOptions) {
    super(
      msUntilHalfOpen > 0
        ? `Circuit breaker is OPEN — request rejected without calling the transport. Circuit may half-open in ~${msUntilHalfOpen}ms.`
        : 'Circuit breaker is HALF_OPEN — request rejected without calling the transport. A trial request is in flight; new requests are rejected until it settles.',
      'CIRCUIT_BREAKER_OPEN',
      options,
    );
    this.name = 'CircuitBreakerOpenError';
    this.msUntilHalfOpen = msUntilHalfOpen;
  }
}

/**
 * The error for an exhausted client-side token-bucket rate limiter (B017).
 *
 * {@link createRateLimiterMiddleware} throws this error if `maxWaitMs` is configured and the wait
 * to get the next available token is longer than that limit. `maxWaitMs` limits the wait for one
 * token. It does not limit the total wait for many requests. This is a **client-side** protection.
 * It is different from the server-side {@link RateLimitError} (HTTP 429). That error means that the
 * remote Atlassian API rejected a request after the client sent it.
 *
 * @example
 * ```ts
 * try {
 *   await client.issues.get('AC-1');
 * } catch (error) {
 *   if (error instanceof RateLimiterExhaustedError) {
 *     console.error('Local rate limiter: too many requests in flight');
 *   }
 * }
 * ```
 */
export class RateLimiterExhaustedError extends AtlassianError {
  constructor(message?: string, options?: ErrorOptions) {
    super(
      message ?? 'Rate limiter exhausted: required wait exceeds maxWaitMs',
      'RATE_LIMITER_EXHAUSTED',
      options,
    );
    this.name = 'RateLimiterExhaustedError';
  }
}

/**
 * Constructs an error of the correct {@link HttpError} subclass for an HTTP status code.
 *
 * The function maps status codes to error classes:
 * - 401 → {@link AuthenticationError}
 * - 403 → {@link ForbiddenError}
 * - 404 → {@link NotFoundError}
 * - 429 → {@link RateLimitError}
 * - all other status codes → {@link HttpError}
 *
 * @param status - The HTTP status code.
 * @param body - The parsed response body (the function gets the error message from it).
 * @param retryAfterSeconds - The value of the Retry-After header in seconds (for 429 responses).
 * @param requestId - The request identifier that the server sent in the headers of the error
 *   response (B011).
 * @returns An {@link HttpError} object of the correct subclass for the status code.
 */
export function createHttpError(
  status: number,
  body?: unknown,
  retryAfterSeconds?: number,
  requestId?: string,
): HttpError {
  const message = extractErrorMessage(body);

  switch (status) {
    case 401:
      return new AuthenticationError(message, body, undefined, requestId);
    case 403:
      return new ForbiddenError(message, body, undefined, requestId);
    case 404:
      return new NotFoundError(message, body, undefined, requestId);
    case 429:
      return new RateLimitError(message, retryAfterSeconds, body, undefined, requestId);
    default:
      return new HttpError(
        message ?? `HTTP error ${status}`,
        status,
        body,
        undefined,
        'HTTP_ERROR',
        requestId,
      );
  }
}

/**
 * The hard limit on the length of the assembled error message. It limits the effect on the heap of
 * a hostile error response that returns thousands of `errorMessages` (B032). It also makes sure
 * that the message is usable in one terminal scroll.
 */
const MAX_ERROR_MESSAGE_LENGTH = 1024;
const SEPARATOR = '; ';

interface CappedString {
  readonly value: string;
  readonly truncated: boolean;
}

function extractErrorMessage(body: unknown): string | undefined {
  const raw = extractErrorMessageRaw(body);
  if (raw === undefined) return undefined;
  // Test blankness on the RAW value, BEFORE truncation. The ellipsis appended
  // below is itself a non-whitespace character, so a whitespace-only message
  // longer than the cap would trim to '…' rather than '' and slip past this
  // guard — reinstating the blank-message bug for exactly the oversized bodies
  // the cap exists to handle.
  //
  // A present-but-blank server message must not defeat the status-derived
  // default: each subclass applies its fallback with `message ?? 'Authentication
  // failed'`, and `??` only fires on null/undefined, so a body of
  // `{ "message": "" }` produced an error whose `.message` was the EMPTY STRING.
  // That renders as a blank line in logs and an empty alert in a UI, hiding even
  // the HTTP status. Returning `undefined` hands the decision back to the fallback.
  if (raw.value.trim() === '') return undefined;
  return raw.truncated ? raw.value.slice(0, MAX_ERROR_MESSAGE_LENGTH - 1) + '…' : raw.value;
}

function extractErrorMessageRaw(body: unknown): CappedString | undefined {
  if (body === null || body === undefined) return undefined;
  if (typeof body === 'string') return capLength(body);
  if (!isPlainObject(body)) return undefined;

  // Jira `ErrorCollection`: { errorMessages: string[], errors: Record<string, string> }.
  // The two fields are independent and BOTH may be populated, so both are
  // surfaced. `errors` carries the field-level diagnostics and is the dominant
  // shape for 400s from issue create/update/transition, where `errorMessages`
  // comes back EMPTY — ignoring it degraded the most common Jira validation
  // failure to a bare `HTTP error 400` naming no field at all.
  const jiraErrors = joinWithCap(jiraErrorParts(body));
  if (jiraErrors !== undefined) return jiraErrors;

  // Generic: { message: string }
  if (typeof body.message === 'string') {
    return capLength(body.message);
  }

  return undefined;
}

/**
 * Lazily yields each message that an `ErrorCollection` body has. The messages are in the sequence
 * that the Jira documentation gives: first the top-level `errorMessages`, then the field-level
 * `errors` map written as `field: message`.
 *
 * The function skips entries that are not strings, and entries that have only whitespace
 * characters. Thus a mixed array such as `['', 'Real error']` does not give "; Real error", which
 * has a separator for the empty entry.
 *
 * This is a GENERATOR and not an array, so that `joinWithCap` can stop when it reaches its limit.
 * If the function built `Object.entries(...).map(...)` first, it repeats the memory allocation
 * pattern that the limit must prevent (B032). A hostile body with thousands of field errors is then
 * fully expanded into `field: message` strings before the limit applies.
 */
function* jiraErrorParts(body: Record<string, unknown>): Generator<string> {
  if (Array.isArray(body.errorMessages)) {
    for (const message of body.errorMessages) {
      if (typeof message === 'string' && message.trim() !== '') yield message;
    }
  }
  if (isPlainObject(body.errors)) {
    // `Object.keys`, not `Object.entries`: entries reads EVERY value and builds a
    // pair array up front, so the generator would already have touched the whole
    // hostile map before yielding its first item — defeating the laziness the
    // cap depends on. Keys are enumerated (unavoidable), but each value is read
    // and formatted only when the consumer actually pulls it.
    const errors = body.errors;
    for (const field of Object.keys(errors)) {
      const value = errors[field];
      if (typeof value === 'string' && value.trim() !== '') yield `${field}: ${value}`;
    }
  }
}

/**
 * Joins string entries with `'; '` and limits the length of the result while it joins. Thus a
 * hostile response with thousands of `errorMessages` cannot use many megabytes of memory for a
 * string before the function truncates it (PR-review hardening of B032). The `truncated` flag that
 * the function returns controls the ellipsis in the outer `extractErrorMessage`. Thus callers can
 * see that content was removed.
 *
 * The function accepts an iterable, so a generator can give the entries lazily. The loop stops when
 * the limit is reached. Thus the iterable never produces the entries after the limit.
 *
 * {@link jiraErrorParts} narrows the entries to strings before this function gets them, and it
 * drops the values that are not strings from a hostile body. The function returns `undefined` if
 * the iterable yields nothing.
 */
function joinWithCap(messages: Iterable<string>): CappedString | undefined {
  // Pull with an explicit iterator so the cap can PREEMPT the next `next()`
  // call. A `for..of` with the cap check at the top of the body reacts one
  // iteration late: the value beyond the cap has already been produced (and,
  // for `jiraErrorParts`, its `field: message` string already built) before the
  // break fires. Bounded and small, but it contradicts this function's own
  // promise that entries past the cap are never produced.
  const iterator = messages[Symbol.iterator]();
  const head = iterator.next();
  if (head.done === true) return undefined;

  let truncated = false;
  let out: string;
  if (head.value.length > MAX_ERROR_MESSAGE_LENGTH) {
    out = head.value.slice(0, MAX_ERROR_MESSAGE_LENGTH);
    truncated = true;
  } else {
    out = head.value;
  }

  while (out.length < MAX_ERROR_MESSAGE_LENGTH) {
    const next = iterator.next();
    if (next.done === true) break;

    const remaining = MAX_ERROR_MESSAGE_LENGTH - out.length;
    const chunk = SEPARATOR + next.value;
    if (chunk.length > remaining) {
      out += chunk.slice(0, remaining);
      truncated = true;
    } else {
      out += chunk;
    }
  }

  // `truncated` is true only when content characters were removed from the
  // assembled value; stopping early leaves the value itself complete and must
  // not trigger the ellipsis slice in extractErrorMessage (#205).
  return { value: out, truncated };
}

function capLength(value: string): CappedString {
  if (value.length > MAX_ERROR_MESSAGE_LENGTH) {
    return { value: value.slice(0, MAX_ERROR_MESSAGE_LENGTH), truncated: true };
  }
  return { value, truncated: false };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
