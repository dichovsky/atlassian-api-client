/** The HTTP methods that the transport can send. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** The options for one request. */
export interface RequestOptions {
  readonly method: HttpMethod;
  readonly path: string;
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  readonly body?: unknown;
  /**
   * The FormData request body for multipart/form-data uploads. A request cannot have this property
   * and body at the same time.
   */
  readonly formData?: FormData;
  /**
   * The raw binary request body for endpoints that accept `*\/*` or `image\/*` content. If the
   * `Blob.type` is set, the transport uses it as the `Content-Type`. A request cannot have this
   * property and `body` or `formData` at the same time. B792 (`storeAvatar`) uses this property.
   * B792 needs raw image bytes and not a multipart upload.
   */
  readonly binaryBody?: Blob;
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * An external AbortSignal. The caller can use it to cancel the request. The transport combines it
   * with the internal timeout signal. If the caller aborts this signal, the transport throws an
   * abort error that has the reason of the signal. This error is not a TimeoutError.
   */
  readonly signal?: AbortSignal;
  /**
   * The shape of the response `data` field.
   * - `'json'`: The transport parses the response body as JSON. This is the default.
   * - `'arrayBuffer'`: The transport returns the response body as an `ArrayBuffer` (for binary
   *   downloads).
   * - `'stream'`: The transport returns the response body as a `ReadableStream<Uint8Array>`. The
   *   transport does not buffer the body. Each caller must consume or cancel its own stream. This
   *   applies also with the cache middleware or the batch middleware.
   *
   * For a 204 response, the transport always sets the data to `undefined`, for each value of
   * `responseType`.
   */
  readonly responseType?: 'json' | 'arrayBuffer' | 'stream';
  /**
   * A stable identifier for the configured authentication identity. The identifier is not secret.
   * {@link HttpTransport} adds it BEFORE the middleware chain runs. Then the cache middleware and
   * the batch middleware can make keys that are different for each tenant. They never see the raw
   * `Authorization` value (PR review of round 4).
   *
   * The value is a short hexadecimal prefix of the SHA-256 hash of the `Authorization` header of
   * the authentication provider. The length of the value is sufficient, so accidental collisions
   * are very unlikely. The value is short, so the cache keys and the batch keys stay compact. The
   * value is one-way.
   * Thus a logging or metrics middleware that the caller installs, and that stores
   * `RequestOptions`, never writes the credential to a log sink by accident.
   *
   * Callers MUST NOT set this property by hand. `HttpTransport` overwrites a value that a caller
   * gives, before the middleware runs.
   */
  readonly authIdentity?: string;
  /**
   * An `Authorization` header value that a middleware in the chain sets. The value overrides the
   * `config.auth` credential for this request.
   *
   * The authentication middleware of the SDK ({@link createOAuthRefreshMiddleware} and
   * {@link createConnectJwtMiddleware}) do not write their credential to this property. They write
   * a reference string. The reference resolves to the credential only while the request runs. Thus
   * a subsequent middleware that writes `RequestOptions` to a log cannot write the credential to
   * the log. A custom terminal handler of {@link createMiddlewareChain} calls
   * {@link resolveAuthorizationOverride} to get the value to send. A value that a custom
   * middleware writes here is used without a change, and all subsequent middleware can see it. If
   * more than one middleware writes a value, the last one wins. To make one request use
   * `config.auth` again, pass `{ ...opts, authorizationOverride: undefined }`. A transport from a
   * version of the package that does not have this reference (5.0.0 or older) sends the reference
   * and not the credential. The server rejects the request.
   *
   * This property is a SEPARATE channel that the transport trusts. It is DIFFERENT from the
   * `headers.Authorization` that the caller supplies. The transport always removes that header when
   * it assembles the headers (B029). Thus a caller cannot use that header to change the configured
   * authentication. The transport applies this property AFTER the header of the authentication
   * provider. Thus the transport sends the token that the middleware refreshes or signs (#243).
   *
   * A middleware in the chain sets this property. Resource methods never set it.
   * `HttpTransport.request()` removes a value that the caller supplies.
   */
  readonly authorizationOverride?: string;
}

/** Parsed API response. */
export interface ApiResponse<T> {
  readonly data: T;
  readonly status: number;
  readonly headers: Headers;
  /**
   * The rate-limit metadata that the transport parses from the response headers, if the transport
   * gives it. `HttpTransport` sets this property from the `x-ratelimit-*` headers of each response
   * to a request that succeeds. It can be missing for a custom `Transport` object. Each field is
   * undefined if the header for that field is missing or has an incorrect format.
   */
  readonly rateLimit?: RateLimitInfo;
  /**
   * The request identifier that the server sends in a response header (B011). `HttpTransport` reads
   * the first header that the response has from the list in
   * {@link ClientConfig.requestId | `requestId.readResponseHeaders`}. The default list is
   * `['X-AREQUESTID', 'X-Request-Id']`. The transport does this for a success response and for an
   * error response. The identifier helps you to find the server-side trace that belongs to a
   * client-side log. The value is `undefined` if the server did not return a matching header.
   *
   * This value is the identifier that the **server returned**. It can be different from the
   * outbound identifier that the client sends with `requestId.generate`. The client keeps the two
   * identifiers as different values.
   */
  readonly requestId?: string;
}

/** The transport interface. This is the only interface that the resources use. */
export interface Transport {
  /** Sends a request and returns the parsed response. */
  request<T>(options: RequestOptions): Promise<ApiResponse<T>>;
}

/**
 * The configuration for basic authentication: an email address and an API token.
 *
 * @example
 * ```ts
 * const config: ClientConfig = {
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'x-api-token' }
 * };
 * ```
 */
export interface BasicAuthConfig {
  readonly type: 'basic';
  readonly email: string;
  readonly apiToken: string;
}

/**
 * The configuration for bearer authentication: an OAuth 2.0 access token or a PAT.
 *
 * @example
 * ```ts
 * const config: ClientConfig = {
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'bearer', token: 'at&txxxxx' }
 * };
 * ```
 */
export interface BearerAuthConfig {
  readonly type: 'bearer';
  readonly token: string;
}

/**
 * A discriminated union of the authentication types that the client can use.
 *
 * @example
 * ```ts
 * // Basic auth
 * const basicAuth: AuthConfig = { type: 'basic', email: 'user@example.com', apiToken: 'x-api-token' };
 *
 * // Bearer auth
 * const bearerAuth: AuthConfig = { type: 'bearer', token: 'at&txxxxx' };
 * ```
 */
export type AuthConfig = BasicAuthConfig | BearerAuthConfig;

/**
 * Client configuration.
 *
 * @example
 * ```ts
 * const config: ClientConfig = {
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'x-api-token' },
 *   timeout: 30000,
 *   retries: 3,
 *   retryDelay: 1000,
 *   maxRetryDelay: 30000,
 *   logger: console,
 * };
 * ```
 */
export interface ClientConfig {
  /** The base URL of the Atlassian site (for example https://mycompany.atlassian.net). */
  readonly baseUrl: string;
  /** The authentication configuration. */
  readonly auth: AuthConfig;
  /** The request timeout in milliseconds. The default is 30000. */
  readonly timeout?: number;
  /**
   * The maximum number of retry attempts if an attempt fails with a retryable error. The default is
   * 3.
   */
  readonly retries?: number;
  /** The base delay of the retry backoff, in milliseconds. The default is 1000. */
  readonly retryDelay?: number;
  /** The maximum delay between retry attempts, in milliseconds. The default is 30000. */
  readonly maxRetryDelay?: number;
  /**
   * The maximum number of bytes in a buffered response body (B026). If you set this option, the
   * transport throws {@link ResponseTooLargeError} for a response body that is larger than this
   * value. The transport does not buffer such a body.
   *
   * The limit applies to the buffered modes (`responseType: 'json'` and `'arrayBuffer'`) for a
   * success response. It also applies to the error response body that the transport parses to get
   * the error message. Thus a hostile upstream server that returns a 5xx body of many gigabytes
   * cannot fill the Node heap with one request. The limit does not apply to
   * `responseType: 'stream'`. This is the intended behavior. The caller owns the drain or the abort
   * of the `ReadableStream`, and a limit is against the purpose of streaming.
   *
   * The transport has 2 checks for a body that is too large:
   * - If the `content-length` header is larger than the limit, the transport fails the request. It
   *   does not read the body.
   * - The transport counts the bytes while it reads the body from the stream. It stops the read
   *   when the total is larger than the limit. This check works for chunked transfers, for missing
   *   headers, and for servers that give an incorrect `content-length`.
   *
   * If you do not set this option, the transport does not apply a limit. This default keeps the
   * behavior from before this option for callers that download large attachments with
   * `arrayBuffer`. We recommend this option for each client that gets responses from a third-party
   * proxy or from a proxy that you do not trust.
   *
   * If you set this option, the value must be a finite positive integer.
   */
  readonly maxResponseBytes?: number;
  /**
   * The allowlist: the hosts to which the transport can send the configured `Authorization` header.
   * If you do not set this option, the transport sends the header only to the `baseUrl` host. Then
   * the `baseUrl` must end with a known Atlassian suffix (`.atlassian.net`, `.atlassian.com`,
   * `.jira-dev.com`, `.jira.com`).
   *
   * For a self-hosted site, a proxy, or a test, give a list. Each entry is a **bare hostname**. It
   * has no URL scheme, no URL path, and **no port**. The transport compares each entry with the
   * `hostname` of the URL (not with `host`). Uppercase and lowercase letters are the same in an
   * entry. The client rejects an entry that has a port when it resolves the configuration. Thus an
   * entry such as `'host:443'` cannot let the transport send the header to `host:8443` by mistake.
   * See `validateAllowedHosts` and PR review of [[B034]].
   *
   * If you set this option, the `baseUrl` host MUST also be in the list. If it is not, the client
   * cannot send requests to its own base URL.
   */
  readonly allowedHosts?: readonly string[];
  /** A transport that the caller gives, for tests or for a custom HTTP layer. */
  readonly transport?: Transport;
  /**
   * A `fetch` function that the caller gives. The default is the global `fetch`. You can set
   * `undici.fetch` with a custom `Dispatcher` for a proxy, for keep-alive tuning, or for mTLS. The
   * client ignores this option if the caller gives a custom `transport`.
   *
   * The function must obey `RequestInit.redirect`. The transport sends each non-GET request with
   * `redirect: 'manual'`. It follows a redirect only if the redirect target is on
   * {@link allowedHosts}. For a GET request, the function controls the redirect. The function must
   * remove `Authorization` when a redirect goes to a different origin, as the built-in `fetch`
   * does.
   */
  readonly fetch?: typeof fetch;
  /** An optional logger for information about requests and responses. */
  readonly logger?: Logger;
  /** An optional middleware chain. The middleware can examine and change requests and responses. */
  readonly middleware?: Middleware[];
  /**
   * The options for the X-Request-Id header (B011).
   *
   * The transport always reads the request ID that the server sends. It reads the response headers
   * that {@link RequestIdOptions.readResponseHeaders} gives. The transport puts the ID in
   * {@link ApiResponse.requestId} and {@link HttpError.requestId}.
   *
   * The transport generates an outbound ID only if you set `generate: true`. Then it adds a unique
   * ID to each request that the client sends. All the attempts of a request use the same ID.
   */
  readonly requestId?: RequestIdOptions;
}

/**
 * The internal configuration with the defaults applied.
 *
 * {@link resolveConfig} makes it from a {@link ClientConfig}. It contains validated values. The
 * function resolves each optional field to its default.
 */
export interface ResolvedConfig {
  /** The validated base URL. It has no trailing slash. */
  readonly baseUrl: string;
  /** The authentication configuration. */
  readonly auth: AuthConfig;
  /** The request timeout in milliseconds. */
  readonly timeout: number;
  /** The maximum number of retry attempts if an attempt fails with a retryable error. */
  readonly retries: number;
  /** The base delay of the retry backoff, in milliseconds. */
  readonly retryDelay: number;
  /** The maximum delay between retry attempts, in milliseconds. */
  readonly maxRetryDelay: number;
  /**
   * The maximum number of bytes in a buffered response body. `undefined` means no limit. See
   * {@link ClientConfig.maxResponseBytes} for the rules.
   */
  readonly maxResponseBytes?: number;
  /**
   * The allowlist after the client resolves it: the hosts to which the transport can send the
   * configured `Authorization` header. This property always has a value. If the caller did not give
   * `ClientConfig.allowedHosts`, the value is only `[baseUrl.hostname]`. The entries are bare
   * hostnames (no port). The validation rejects an entry that has a port. See
   * `ClientConfig.allowedHosts` for the cause of this.
   */
  readonly allowedHosts: readonly string[];
  /** A fetch function that the caller gives. The default is the global `fetch`. */
  readonly fetch?: typeof fetch;
  /** An optional logger for information about requests and responses. */
  readonly logger?: Logger;
  /** An optional middleware chain. */
  readonly middleware?: Middleware[];
  /**
   * The resolved options for the X-Request-Id header. This property has a value only if the caller
   * gave `ClientConfig.requestId`. `undefined` means that the caller did not configure the
   * X-Request-Id options. The transport always reads the inbound ID from the response, with its
   * default settings.
   */
  readonly requestId?: RequestIdOptions;
}

/**
 * The options for the X-Request-Id header (B011).
 *
 * @example
 * ```ts
 * const config: ClientConfig = {
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'token' },
 *   requestId: { generate: true },
 * };
 * ```
 */
export interface RequestIdOptions {
  /**
   * If `true`, the transport generates a unique ID for each top-level `request()` call and sends it
   * in {@link header}. All the retry attempts of the call use the same ID, so the server can find
   * that they belong together. The default is `false`.
   */
  readonly generate?: boolean;
  /**
   * The name of the outbound request header that carries the generated ID. The default is
   * `'X-Request-Id'`.
   */
  readonly header?: string;
  /**
   * The function that makes the outbound request ID. It must return a non-empty string. The default
   * is `crypto.randomUUID` (from `node:crypto`).
   */
  readonly generator?: () => string;
  /**
   * The list of response header names that the transport examines to find the request ID that the
   * server sends. The transport looks up each name with `Headers.get`, so uppercase and lowercase
   * letters are the same in a header name. The first name in the list that the response has wins.
   * The default is `['X-AREQUESTID', 'X-Request-Id']`.
   */
  readonly readResponseHeaders?: readonly string[];
}

/**
 * The rate limit information that the transport parses from the response headers.
 *
 * The transport sets it from the `x-ratelimit-*` headers of each response to a request that
 * succeeds.
 */
export interface RateLimitInfo {
  readonly limit?: number;
  readonly remaining?: number;
  readonly reset?: string;
  readonly nearLimit?: boolean;
}

/**
 * The logger interface for information about requests and responses. It works with console, pino,
 * winston, and all structured loggers.
 */
export interface Logger {
  /** Writes a debug message to the log. */
  debug(message: string, context?: Record<string, unknown>): void;
  /** Writes an info message to the log. */
  info(message: string, context?: Record<string, unknown>): void;
  /** Writes a warning message to the log. */
  warn(message: string, context?: Record<string, unknown>): void;
  /** Writes an error message to the log. */
  error(message: string, context?: Record<string, unknown>): void;
}

/**
 * The type of a middleware function. A middleware operates on a request before the transport sends
 * it. It can examine and change the request. To give control to the next middleware or to the
 * transport, call next(options).
 */
export type Middleware = (
  options: RequestOptions,
  next: (options: RequestOptions) => Promise<ApiResponse<unknown>>,
) => Promise<ApiResponse<unknown>>;
