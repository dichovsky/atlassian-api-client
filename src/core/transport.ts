import { randomUUID } from 'node:crypto';
import type { Transport, RequestOptions, ApiResponse, ResolvedConfig } from './types.js';
import { hashAuthValue, resolveAuthorizationOverride } from './auth-identity.js';
import type { AuthProvider } from './auth.js';
import { createAuthProvider } from './auth.js';
import {
  createHttpError,
  HttpError,
  TimeoutError,
  NetworkError,
  ValidationError,
} from './errors.js';
import {
  executeWithRetry,
  isHeadersTimeout,
  isNetworkError,
  isTransportFailure,
  notRetryable,
} from './retry.js';
import { createMiddlewareChain } from './middleware.js';
import { getRetryAfterMs, parseRateLimitHeaders } from './rate-limiter.js';
import {
  buildFetchBody,
  buildHeaders,
  buildUrl,
  resolveRedirectTarget,
  sanitizePathForLogging,
} from './request.js';
import {
  buildApiResponse,
  cancelBodyQuietly,
  parseResponseBody,
  safeParseBody,
} from './response.js';

const sendRequest = Symbol('HttpTransport.sendRequest');

/**
 * Removes an `authorizationOverride` that the caller supplied, at the request boundary.
 *
 * `authorizationOverride` is a trusted property that only a middleware sets. The OAuth refresh
 * middleware and the Connect JWT middleware set it IN the chain, so the transport sends a refreshed
 * or signed credential (#243). It is in the public `RequestOptions` type only because a middleware
 * passes options to `next()`. A caller that calls `transport.request()` directly must never set it.
 * If a caller sets it and the transport does not remove it, the B029 protection that removes the
 * caller `Authorization` header does not apply. Then caller code can override the configured
 * authentication. The function always returns a new plain object without the property. Thus the
 * function reads a getter or a `Proxy` on the object of the caller only one time. A subsequent read
 * cannot return a credential. A middleware adds its own override after this point. Thus the path of
 * the credential on the network does not change.
 */
function stripCallerAuthorizationOverride(options: RequestOptions): RequestOptions {
  const { authorizationOverride: _stripped, ...rest } = options;
  return rest;
}

/**
 * The HTTP transport. It uses native `fetch` with authentication, retry logic, rate limit
 * handling, and a timeout.
 *
 * The transport wraps the configured `fetch`. It adds the Authorization header automatically (with
 * {@link AuthProvider}). It retries failed attempts with exponential backoff. It parses the rate
 * limit headers. It composes the middleware.
 *
 * @example
 * ```ts
 * import { HttpTransport, resolveConfig } from 'atlassian-api-client';
 *
 * const config = resolveConfig({
 *   baseUrl: 'https://mycompany.atlassian.net/wiki/api/v2',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'x-api-token' },
 * });
 *
 * const transport = new HttpTransport(config);
 * const response = await transport.request({
 *   method: 'GET',
 *   path: '/space',
 *   query: { limit: 10 },
 * });
 * ```
 */
export class HttpTransport implements Transport {
  readonly #config: ResolvedConfig;
  private readonly authProvider: AuthProvider;
  /**
   * The constructor gets these authentication headers ONCE from `authProvider.getHeaders()`
   * (B1041(1)). The transport uses them for the {@link authIdentity} hash and for the headers of
   * each request. Thus the hashed identity can never be different from the `Authorization` value
   * that the transport sends on the network. Also, the transport does not call the `getHeaders()`
   * of a custom provider two times for each request. The built-in providers return a stable value,
   * so one capture gives the same result as a call for each request in the earlier code.
   */
  readonly #authHeaders: Record<string, string>;
  /**
   * The hashed identity for the configured authentication provider. The constructor computes it ONE
   * time. The transport puts it in `RequestOptions.authIdentity` before the middleware chain runs.
   * Thus the cache and batch middleware can make different keys for different authentication
   * identities, and they never see the raw credential. It is empty if the authentication provider
   * gives no `Authorization` header (a defensive protection, because the built-in providers always
   * give one).
   */
  private readonly authIdentity: string;
  private readonly requestHandler: (options: RequestOptions) => Promise<ApiResponse<unknown>>;

  /**
   * @param config - The resolved client configuration. `config.baseUrl` must be the API URL (for
   *   example `https://host/wiki/api/v2`), and not the base URL of the site. `ConfluenceClient`
   *   and `JiraClient` set this correctly when they construct the transport.
   */
  constructor(config: ResolvedConfig);
  /**
   * @deprecated Since 0.6.0. Pass the API URL in `config.baseUrl` and do not give the second
   *   argument. If you give it, `baseUrl` replaces `config.baseUrl` for the URL that the transport
   *   makes (this keeps the behavior of v0.x).
   */
  // oxlint-disable-next-line typescript/unified-signatures -- only this overload is deprecated.
  constructor(config: ResolvedConfig, baseUrl: string);
  constructor(config: ResolvedConfig, baseUrl?: string) {
    if (baseUrl !== undefined) {
      // PR review (round 3): the deprecated overload lets a caller swap
      // out the validated `config.baseUrl` with an unchecked host. Every
      // relative-path request would then attach `Authorization` to that
      // host — `buildUrl`'s allowedHosts assertion does fire on the
      // resolved URL (since round-3 hardening), but for a clean error
      // message we validate the override up front against the SAME
      // allowedHosts that `resolveConfig` already resolved.
      assertOverrideBaseUrl(baseUrl, config.allowedHosts);
      this.#config = { ...config, baseUrl };
    } else {
      this.#config = config;
    }
    this.authProvider = createAuthProvider(this.#config.auth);
    // B1041(1): capture the auth headers exactly once. Both the identity hash
    // below and the per-request `executeFetch` header merge read from this
    // snapshot, so they cannot diverge and `getHeaders()` is never called twice.
    this.#authHeaders = this.authProvider.getHeaders();
    this.authIdentity = computeAuthIdentity(this.#authHeaders);
    this.requestHandler = createMiddlewareChain(this.#config.middleware ?? [], (opts) =>
      this.executeFetch(opts),
    );
    if (baseUrl !== undefined) {
      this.#config.logger?.warn(
        'HttpTransport(config, baseUrl) is deprecated; ' +
          'pass the API-specific URL via config.baseUrl instead.',
      );
    }
  }

  /**
   * Sends a request through the middleware chain. The transport retries failed attempts, adds the
   * authentication header, and applies the timeout.
   *
   * The transport puts `authIdentity` in the options before the chain runs. Thus the cache and
   * batch middleware can make different keys for different authentication identities, and they do
   * not see the raw credential. The transport generates an outbound request ID if
   * `config.requestId.generate` is true (B011).
   *
   * @param options - The request options, with method, path, query, body, and an optional signal.
   * @returns The parsed API response with the data, the status, the headers, and the optional rate
   *   limit data.
   * @throws {ValidationError} If the transport or a middleware returns a response with a malformed
   *   shape.
   * @throws {TimeoutError} If the request is longer than the configured timeout.
   * @throws {NetworkError} If a temporary network failure occurs.
   * @throws {HttpError} (or a subclass) for non-2xx HTTP responses.
   */
  request<T>(options: RequestOptions): Promise<ApiResponse<T>> {
    return this[sendRequest]<T>(options);
  }

  // A forwarding Proxy can call the public method. This closure reads private
  // fields on the transport instance that owns them.
  private readonly [sendRequest] = async <T>(options: RequestOptions): Promise<ApiResponse<T>> => {
    // PR review (round 4 → round 5): expose only a non-secret hashed
    // identity to the middleware chain, NOT the raw `Authorization`
    // header. Cache and batch middleware need a stable identity to
    // partition by tenant (so two transports sharing a single cache
    // middleware never serve Tenant A's body to Tenant B), but they do
    // not need — and must never accidentally persist — the credential
    // itself. A user-installed logging/metrics middleware can serialise
    // the whole `RequestOptions` object without ever leaking the token.
    //
    // `executeFetch` still merges the auth provider's headers via
    // `buildHeaders`, so the credential path on the wire is unchanged.
    //
    // Strip any caller-supplied `authorizationOverride` at the request
    // boundary. It is a trusted, middleware-only channel — the OAuth-refresh
    // and Connect-JWT middleware set it IN the chain (after this point) so a
    // rotated token reaches the wire. A direct `transport.request()` caller
    // must NOT be able to set it: otherwise it becomes a new bypass of the
    // B029 guard (which strips caller `Authorization`) and could override the
    // configured auth. Mirrors the `authIdentity` boundary strip below.
    let augmentedOptions = stripCallerAuthorizationOverride(options);
    augmentedOptions = this.injectAuthIdentity(augmentedOptions);

    // B011: outbound request-id injection (opt-in). The id is generated ONCE
    // here — before executeWithRetry — so all retry attempts carry the SAME
    // id, enabling server-side correlation of a logical request across retries.
    if (this.#config.requestId?.generate === true) {
      const header = this.#config.requestId.header ?? 'X-Request-Id';
      const generator = this.#config.requestId.generator ?? randomUUID;
      const id = generator();
      // Skip the header entirely when the generator returns an empty string
      // (defensive: an empty id is worse than no id — it misleads servers into
      // thinking they received a correlation id when they received nothing useful).
      if (id !== '') {
        const headerLower = header.toLowerCase();
        // Strip any existing caller-supplied header whose name collides
        // case-insensitively with the canonical configured header. Without this,
        // `fetch` merges the two differently-cased keys into one comma-joined
        // value (e.g. `x-request-id: caller-id, X-Request-Id: generated-id`),
        // corrupting the id. Mirrors the content-type/accept case-dedupe already
        // applied by buildHeaders (PR #163 hardened this class of collision).
        const existingHeaders = augmentedOptions.headers ?? {};
        const dedupedHeaders: Record<string, string> = {};
        for (const [k, v] of Object.entries(existingHeaders)) {
          if (k.toLowerCase() !== headerLower) {
            dedupedHeaders[k] = v;
          }
        }
        dedupedHeaders[header] = id;
        augmentedOptions = { ...augmentedOptions, headers: dedupedHeaders };
      }
    }

    const response = await executeWithRetry(
      () => this.requestHandler(augmentedOptions),
      this.#config,
      augmentedOptions.signal,
    );

    // Validate middleware/transport output shape before exposing it as ApiResponse<T>.
    // Guard non-null/object first so the subsequent field checks cannot throw on
    // primitives (e.g. null/undefined/string returned by a misbehaving middleware).
    if (
      response === null ||
      typeof response !== 'object' ||
      !('data' in response) ||
      !('status' in response) ||
      !('headers' in response) ||
      typeof response.status !== 'number' ||
      !isHeadersLike(response.headers)
    ) {
      throw new ValidationError('Invalid ApiResponse structure received from transport');
    }

    return response as ApiResponse<T>;
  };

  /**
   * Puts the precomputed `authIdentity` hash in `options`. Thus the middleware in the chain (for
   * example, the cache and batch middleware) can make a stable scope for each authentication
   * identity. They NEVER see the raw `Authorization` value (PR review of round 4 → round 5). The
   * function always overwrites a value that the caller supplied. This enforces the "callers MUST
   * NOT set this manually" contract that {@link RequestOptions.authIdentity} documents.
   *
   * If the authentication provider gave no `Authorization` header to the constructor, the function
   * does not add a hash. It removes a value that the caller supplied, or it returns `options`
   * without a change if there is no such value. This cannot occur for the built-in providers, but
   * it protects against future provider shapes.
   */
  private injectAuthIdentity(options: RequestOptions): RequestOptions {
    /* c8 ignore start — defensive guard against a future auth provider
       that does not produce an Authorization header. The built-in
       providers (basic, bearer) always do, so this branch is unreachable
       through any documented configuration. */
    if (this.authIdentity === '') {
      // Strip any caller-supplied authIdentity so user code cannot forge
      // a partition identity. We still return a new object so middleware
      // never observes a mutated reference.
      if (options.authIdentity === undefined) return options;
      const { authIdentity: _stripped, ...rest } = options;
      return rest;
    }
    /* c8 ignore stop */
    return {
      ...options,
      authIdentity: this.authIdentity,
    };
  }

  private async executeFetch(options: RequestOptions): Promise<ApiResponse<unknown>> {
    const url = buildUrl(
      this.#config.baseUrl,
      options.path,
      options.query,
      this.#config.allowedHosts,
    );
    const sanitizedPath = sanitizePathForLogging(options.path);
    // Log only method + path to avoid query parameters (which may contain cursors or
    // filter values) landing in persistent log aggregators.
    this.#config.logger?.debug('HTTP request', { method: options.method, path: sanitizedPath });

    const { body, withJsonBody, binaryContentType } = buildFetchBody(options);
    const headers = buildHeaders(
      options.headers,
      // B1041(1): reuse the construction-time auth-header snapshot rather than
      // re-invoking `authProvider.getHeaders()` here, so the wire credential
      // matches the hashed `authIdentity` exactly.
      this.#authHeaders,
      withJsonBody,
      binaryContentType,
      resolveAuthorizationOverride(options),
    );

    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), this.#config.timeout);
    const signals: AbortSignal[] = [timeoutController.signal];
    if (options.signal !== undefined) {
      signals.push(options.signal);
    }
    const fetchSignal = signals.length === 1 ? signals[0] : AbortSignal.any(signals);

    let response: Response;
    let redirectedWrite: boolean;
    const doFetch = this.#config.fetch ?? fetch;
    // Once a status line has arrived, only a GET may be sent again: a write the
    // server answered with a success has committed, and resending it duplicates
    // it (an issue, a comment, a page). PUT/DELETE are idempotent on paper, but
    // a replay meets a version conflict or a 404 for work that already succeeded.
    const replayable = options.method === 'GET';
    // B011: the server-assigned request id is read from these response headers.
    // Always-on with no config required. Prefer X-AREQUESTID (Atlassian's
    // actual header), then fall back to X-Request-Id. The list is configurable
    // via config.requestId.readResponseHeaders.
    const readHeaders = this.#config.requestId?.readResponseHeaders ?? DEFAULT_INBOUND_HEADERS;

    try {
      try {
        ({ response, redirectedWrite } = await fetchWithCheckedRedirects(
          doFetch,
          url,
          { method: options.method, headers, body, signal: fetchSignal },
          this.#config.allowedHosts,
          readHeaders,
        ));
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          if (timeoutController.signal.aborted) {
            throw new TimeoutError(this.#config.timeout);
          }
          throw error;
        }
        // Passed through as is: fetchWithCheckedRedirects made it for the GET after
        // a write, or a custom `config.fetch` threw it, and its `retryable` decides.
        if (error instanceof NetworkError) throw error;
        if (isTransportFailure(error)) {
          // A headers timeout fires after the whole request was sent, so the
          // server may be applying a write: only a GET is sent again.
          throw toNetworkError(
            error,
            isNetworkError(error) && (replayable || !isHeadersTimeout(error)),
          );
        }
        throw error;
      }

      const serverRequestId = captureRequestId(response.headers, readHeaders);

      if (!response.ok) {
        // B026: cap the error-path body too. A hostile / misconfigured upstream
        // returning a multi-GB 5xx body would otherwise OOM us before we could
        // even classify the failure. `safeParseBody` lets `ResponseTooLargeError`
        // propagate (replacing the would-be `HttpError`); the error carries the
        // original status so the caller can still see the upstream classification.
        //
        // Note the deliberate asymmetry with the success path below: if the
        // socket dies while reading an ERROR body, `safeParseBody` swallows it
        // and yields `undefined`, so this still throws the HttpError for the
        // status the server already sent. That status is authoritative — the
        // response headers arrived — and reclassifying to `NetworkError` would
        // discard the server's verdict (e.g. a 403) and invite a pointless
        // retry of a request that was definitively rejected. On the success
        // path there is no such verdict to preserve, so a dead socket there
        // IS a network failure.
        const errBody = await parseBodyWithTimeoutHandling(
          () => safeParseBody(response, this.#config.maxResponseBytes),
          timeoutController.signal,
          this.#config.timeout,
          replayable,
        );
        const retryAfterMs = getRetryAfterMs(response.headers);
        const retryAfterSeconds = retryAfterMs !== undefined ? retryAfterMs / 1000 : undefined;
        const error = createHttpError(response.status, errBody, retryAfterSeconds, serverRequestId);
        // This status answers the GET a write was redirected to, not the write:
        // the server may have applied it, so a retry must not send it again.
        throw redirectedWrite ? notRetryable(error) : error;
      }

      const data: unknown = await parseBodyWithTimeoutHandling(
        () => parseResponseBody(response, options.responseType, this.#config.maxResponseBytes),
        timeoutController.signal,
        this.#config.timeout,
        replayable,
      );

      this.#config.logger?.debug('HTTP response', {
        method: options.method,
        path: sanitizedPath,
        status: response.status,
      });

      const rateLimit = parseRateLimitHeaders(response.headers);
      if (rateLimit.nearLimit === true) {
        this.#config.logger?.warn('Rate limit near threshold', {
          method: options.method,
          path: sanitizedPath,
          limit: rateLimit.limit,
          remaining: rateLimit.remaining,
          reset: rateLimit.reset,
        });
      }

      return buildApiResponse(response, data, rateLimit, serverRequestId);
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * A duck-type check for a value that has the shape of a WHATWG `Headers`.
 *
 * `instanceof Headers` is realm-bound. The npm `undici` package builds responses with ITS OWN
 * `Headers` class. The README proxy recipe and {@link ClientConfig.fetch} recommend that you inject
 * this package for the use of `ProxyAgent`. Thus an `instanceof` gate rejected each response that
 * has a 2xx status from a documented configuration with `Invalid ApiResponse structure`. Error
 * responses were not affected (they throw before this gate). Thus the failure looked like a bug in
 * the client and not a mismatch in shape.
 *
 * The SDK itself reads headers only with `get()` (request-id capture, rate-limit parsing) and
 * `entries()` ({@link toJSON}). But `ApiResponse.headers` is DECLARED as `Headers`, and callers can
 * use the remaining parts of that interface. The check examines a representative selection of the
 * WHATWG surface. Thus the gate stays close to the declared contract. A replacement object from a
 * custom middleware can have only some of these methods. Then the failure occurs here, fast, and
 * not as a `TypeError` with an unclear cause deep in caller code. Each library that makes the
 * Headers class (`undici`, `node-fetch`) provides all of these. Thus the gate does not reject a
 * `Headers` object from a different realm that is correct.
 *
 * The check covers the full `Headers` method surface and not only the two methods that this SDK
 * calls. `ApiResponse.headers` is DECLARED as `Headers`. Thus a caller can use any of its methods:
 * iterate the instance, or call `append`, `set`, or `delete`. If this gate accepts a replacement
 * object that has only some of the methods, the failure moves to caller code. It is then a
 * `TypeError` with an unclear cause, far from the source of the error. Each library that makes the
 * Headers class (`undici`, `node-fetch`) is fully WHATWG-compliant, so the gate rejects none of
 * them.
 *
 * It examines the SURFACE, NOT the behavior. It cannot check that `get()` is case-insensitive, as
 * the WHATWG specification requires. A case-SENSITIVE replacement object passes the gate. Then it
 * does not find `X-AREQUESTID` or the rate-limit headers, and there is no warning. This failure
 * gives degraded metadata and not an incorrect response. Thus the check stops at the surface level
 * and does not test the behavior on each request.
 */
function isHeadersLike(value: unknown): value is Headers {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Headers;
  return (
    typeof candidate.get === 'function' &&
    typeof candidate.has === 'function' &&
    typeof candidate.set === 'function' &&
    typeof candidate.append === 'function' &&
    typeof candidate.delete === 'function' &&
    typeof candidate.keys === 'function' &&
    typeof candidate.values === 'function' &&
    typeof candidate.entries === 'function' &&
    typeof candidate.forEach === 'function' &&
    typeof (candidate as unknown as Iterable<unknown>)[Symbol.iterator] === 'function'
  );
}

/**
 * The default inbound response headers that the transport examines for a request ID that the
 * server assigned (B011). `X-AREQUESTID` is the header that Atlassian uses. `X-Request-Id` is the
 * header from an RFC draft, and it is a de-facto standard. The transport uses it if the first
 * header is not there.
 */
const DEFAULT_INBOUND_HEADERS: readonly string[] = ['X-AREQUESTID', 'X-Request-Id'];

/**
 * Reads the first matching request ID header from the response. Returns the header value, or
 * `undefined` if none of the candidate headers is there. `Headers.get()` is case-insensitive, as
 * the WHATWG Fetch specification requires.
 */
function captureRequestId(headers: Headers, candidates: readonly string[]): string | undefined {
  for (const name of candidates) {
    const value = headers.get(name);
    if (value !== null) return value;
  }
  return undefined;
}

async function parseBodyWithTimeoutHandling<T>(
  parse: () => Promise<T>,
  timeoutSignal: AbortSignal,
  timeoutMs: number,
  replayable: boolean,
): Promise<T> {
  try {
    return await parse();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError' && timeoutSignal.aborted) {
      throw new TimeoutError(timeoutMs);
    }
    // A connection can die AFTER the response headers arrive, while the body is
    // still streaming — `fetch` resolves, then the body read rejects. Without
    // this branch such a failure escaped as a raw `TypeError: terminated`
    // (cause `UND_ERR_SOCKET`): outside the `AtlassianError` taxonomy and
    // invisible to the circuit breaker. It is a NetworkError like a reset
    // before the headers, but unlike that one the server's outcome is known, so
    // it is retried only when the request is safe to repeat.
    if (isTransportFailure(error)) {
      throw toNetworkError(error, replayable && isNetworkError(error));
    }
    throw error;
  }
}

/**
 * Wraps a transport failure in an error from the taxonomy. {@link isTransportFailure} also matches
 * values that are not an Error (a thrown `{ code }` object). The `.message` of such a value is
 * `undefined`. Thus the function uses the default message of the class. It keeps the same value as
 * `cause`. It does not claim that the value is an Error.
 */
function toNetworkError(error: unknown, retryable: boolean): NetworkError {
  const message = error instanceof Error ? error.message : 'Network request failed';
  return new NetworkError(message, { cause: error, retryable });
}

/** The statuses that `fetch` treats as redirects (WHATWG Fetch "redirect status"). */
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);

/** The hop limit that `fetch` applies when it follows redirects itself. */
const MAX_REDIRECTS = 20;

interface OutgoingRequest {
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: FormData | Blob | string | undefined;
  readonly signal: AbortSignal | undefined;
}

/**
 * Sends a request. The function follows a redirect only if the transport can send the request
 * directly to the target.
 *
 * `fetch` follows redirects without consulting `allowedHosts`. A 307/308 (or a 301/302 on a write
 * request other than POST) sends the method AND the request body again to the host that `Location`
 * names. This applies to any port, and also to plain http. Node's `fetch` drops `Authorization`
 * on a cross-origin hop, but the request body goes to the target, and a custom `config.fetch` can
 * also forward the credential.
 *
 * A GET has no body, so `fetch` continues to follow it. Atlassian returns a 303 to its media host
 * for an attachment download, and this host is not on `allowedHosts`. The function sends any other
 * method with `redirect: 'manual'`. It follows each hop here only after
 * {@link resolveRedirectTarget} accepts it. It applies the Fetch rule that a 303, or a 301/302 on
 * POST, continues as a GET with no body. Then `fetch` handles that GET. If a redirect chain is
 * longer than the hop limit, or if a redirect has no `Location`, the function returns it as the
 * response. Thus the caller sees it as an `HttpError`.
 *
 * If the function rejects a redirect that sends the request body again (a 307/308, or a 301/302 on
 * a method other than POST), it throws the {@link ValidationError} from
 * {@link resolveRedirectTarget}. The server asks the client to send the request again, so the
 * server does not apply the first request. If the function rejects a redirect that drops the
 * request body, it throws an `HttpError` with the 3xx status and its request ID. The server
 * possibly applied the write request, and a new send can apply it two times. The function sends
 * nothing to the rejected target in each of these cases.
 *
 * The same risk applies to the GET that follows an accepted redirect that drops the request body.
 * A transport failure (or any `NetworkError`) on this GET is a {@link NetworkError} that is not
 * retried. The transport also does not retry any other error that this GET throws.
 * `redirectedWrite` tells the caller that the response is for this GET, so the transport also does
 * not retry its error status.
 */
async function fetchWithCheckedRedirects(
  doFetch: typeof fetch,
  url: string,
  request: OutgoingRequest,
  allowedHosts: readonly string[],
  requestIdHeaders: readonly string[],
): Promise<{ readonly response: Response; readonly redirectedWrite: boolean }> {
  let target = url;
  let current = request;
  for (let hops = 0; ; hops++) {
    if (current.method === 'GET') {
      if (current === request) {
        return {
          response: await doFetch(target, { ...current, redirect: 'follow' }),
          redirectedWrite: false,
        };
      }
      try {
        return {
          response: await doFetch(target, { ...current, redirect: 'follow' }),
          redirectedWrite: true,
        };
      } catch (error) {
        // This GET follows a write the server may already have applied, so no
        // failure here may send the write again, including whatever a custom
        // `config.fetch` throws.
        if (error instanceof NetworkError || isTransportFailure(error)) {
          throw toNetworkError(error, false);
        }
        throw error instanceof Error ? notRetryable(error) : error;
      }
    }
    const response = await doFetch(target, { ...current, redirect: 'manual' });
    const location = response.headers.get('location');
    if (!REDIRECT_STATUSES.has(response.status) || location === null || hops === MAX_REDIRECTS) {
      return { response, redirectedWrite: false };
    }
    // Release the connection before the target check, which may throw.
    await cancelBodyQuietly(response.body);
    const becomesGet =
      response.status === 303 ||
      ((response.status === 301 || response.status === 302) && current.method === 'POST');
    try {
      target = resolveRedirectTarget(location, target, allowedHosts);
    } catch (error) {
      if (!becomesGet) throw error;
      throw new HttpError(
        `The server answered the ${current.method} request with a ${response.status} redirect ` +
          `this client will not follow. It may already have applied it, so do not send it ` +
          `again: ${(error as Error).message}`,
        response.status,
        undefined,
        { cause: error },
        undefined,
        captureRequestId(response.headers, requestIdHeaders),
      );
    }
    if (becomesGet) {
      const headers = Object.fromEntries(
        Object.entries(current.headers).filter(([name]) => name.toLowerCase() !== 'content-type'),
      );
      current = { ...current, method: 'GET', body: undefined, headers };
    }
  }
}

/**
 * Hashes the `Authorization` header value of the authentication provider into the short stable
 * identifier that {@link RequestOptions.authIdentity} exposes. The function uses the first 16 hex
 * characters (64 bits) of SHA-256. This length makes an accidental collision very unlikely, and it
 * keeps the cache keys and batch keys compact. The hash is one-way, so a logging or metrics
 * middleware that persists `RequestOptions` never writes the credential to a log by mistake.
 *
 * B1041(1): The function takes the snapshot of the authentication headers that the constructor
 * made (NOT the provider). Thus the hashed identity comes from the same `Authorization` value that
 * {@link HttpTransport.executeFetch} sends on the network. The two can never be different, and the
 * code calls `getHeaders()` only one time.
 *
 * The function returns the empty string if the snapshot has no `Authorization` header. The code
 * that calls this function checks for this value, and then it does not inject an identity.
 */
function computeAuthIdentity(authHeaders: Record<string, string>): string {
  const providerAuth = authHeaders['Authorization'];
  /* c8 ignore start — defensive guard against a future auth provider
     that does not produce an Authorization header. The built-in
     providers (basic, bearer) always do. */
  if (typeof providerAuth !== 'string' || providerAuth === '') {
    return '';
  }
  /* c8 ignore stop */
  return hashAuthValue(providerAuth);
}

/**
 * Validates a baseUrl override (the deprecated constructor overload) against the same
 * `allowedHosts` policy that `resolveConfig` applied to `config.baseUrl`. Without this check, an
 * override can move each request with a relative path to a host that is not allowed. This happens
 * without an indication, and the request has the configured `Authorization` header. PR review of
 * round 3.
 */
function assertOverrideBaseUrl(baseUrl: string, allowedHosts: readonly string[]): void {
  // PR review (round 4): never echo the raw `baseUrl` into a thrown
  // ValidationError — a pasted override may carry userinfo / query /
  // bearer-token segments, and these errors are commonly logged. Render
  // only `scheme://host` (or a `<unparseable>` placeholder when the
  // input doesn't parse) so log aggregators never index the secret.
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new ValidationError(`HttpTransport baseUrl override is not a valid URL: <unparseable>`);
  }
  const safeOrigin = `${parsed.protocol}//${parsed.hostname}`;
  if (parsed.username !== '' || parsed.password !== '') {
    throw new ValidationError(
      `HttpTransport baseUrl override must not embed userinfo credentials: ${safeOrigin}`,
    );
  }
  if (parsed.protocol !== 'https:') {
    throw new ValidationError(`HttpTransport baseUrl override must use HTTPS: ${safeOrigin}`);
  }
  const target = parsed.hostname.toLowerCase();
  for (const allowed of allowedHosts) {
    if (allowed.toLowerCase() === target) return;
  }
  throw new ValidationError(
    `HttpTransport baseUrl override host "${parsed.hostname}" is not on the ` +
      `resolved allowedHosts list [${allowedHosts.join(', ')}]. ` +
      `Sending Authorization to an unlisted host would leak credentials.`,
  );
}
