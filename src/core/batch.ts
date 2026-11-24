import type { Middleware, RequestOptions, ApiResponse } from './types.js';
import { resolveAuthIdentity, appendQueryKey } from './auth-identity.js';
import { copyResponseBuffer } from './response.js';

/**
 * The safe and idempotent HTTP methods. The middleware can deduplicate requests that use these
 * methods (B1039).
 *
 * Only GET and HEAD have no side effects that you can see when a caller sends the request again.
 * All other methods (POST, PUT, PATCH, DELETE) are write requests. The middleware MUST NOT put
 * write requests together into one HTTP request. HEAD is safe because RFC 9110 §9.3.2 defines it
 * as the same as GET, but the response has no body.
 */
const IDEMPOTENT_METHODS = new Set<string>(['GET', 'HEAD']);

/**
 * Constructs a middleware that deduplicates requests that are the same and are in progress at the
 * same time.
 *
 * If many callers send the same idempotent request (GET/HEAD) at the same time, only one HTTP
 * request goes to the server. Each caller has its own ArrayBuffer bytes. Each caller gets the same
 * JSON response. It is recommended that a caller does not change a JSON response. After the shared
 * promise settles, the same requests that follow start a new HTTP request.
 *
 * The middleware never deduplicates a request that has a non-idempotent method
 * (POST/PUT/PATCH/DELETE). Each such request goes to the transport independently. Thus the
 * middleware never drops a write request without an indication to the caller.
 *
 * Stream requests run independently. Thus each caller can read or cancel its own response body.
 * Requests that have an AbortSignal also run independently. Thus each caller controls its own
 * request. The middleware never deduplicates a request that has `formData` or `binaryBody`, because
 * it cannot serialize these values safely into a stable string key.
 *
 * The key has these parts (B024 + PR review of round 3, round 4 → round 5, B1039):
 * - The authentication identity. The middleware uses the `RequestOptions.authIdentity` hash that
 *   `HttpTransport` puts in the options. Thus the key does not contain the raw credential.
 *   If a caller builds `RequestOptions` by hand, the middleware hashes `headers.Authorization`.
 *   If there is no hash and no header, the middleware uses the sentinel `'no-auth'`.
 *   Requests that carry different tokens never share one HTTP request. Thus a request never
 *   gets the authenticated response of a request that has a different token.
 * - The request method.
 * - The request path.
 * - The query parameters. The middleware sorts them and drops the `undefined` values.
 * - The request body, serialized as JSON.
 * - The `responseType` discriminator. Thus requests for the same URL with `'json'` and with
 *   `'arrayBuffer'` never share one HTTP request. The response shape is different.
 * - All the request headers other than `Authorization`. The middleware changes the names to
 *   lowercase and sorts them. Thus a request that adds a header (for example `X-Atlassian-Token`
 *   or `Accept-Language`) has a different key from a request that does not.
 *
 * The key does NOT include the raw `Authorization` value in the part for the other headers, and
 * this is not an error. The hashed authentication identity above captures the value, and the key
 * does not contain the credential.
 */
export function createBatchMiddleware(): Middleware {
  const inflight = new Map<string, Promise<ApiResponse<unknown>>>();

  return (opts: RequestOptions, next): Promise<ApiResponse<unknown>> => {
    if (
      opts.responseType === 'stream' ||
      opts.signal !== undefined ||
      !IDEMPOTENT_METHODS.has(opts.method) ||
      opts.formData !== undefined ||
      opts.binaryBody !== undefined
    ) {
      return next(opts);
    }

    const key = buildRequestKey(opts);

    const existing = inflight.get(key);
    if (existing !== undefined) {
      return existing.then(copyResponseBuffer);
    }

    const promise = next(opts);
    inflight.set(key, promise);
    // Followers copy from the origin promise before a caller awaiting this
    // cleanup promise can transfer the leader's original buffer.
    return promise.finally(() => {
      inflight.delete(key);
    });
  };
}

function buildRequestKey(opts: RequestOptions): string {
  const pathWithQuery = appendQueryKey(opts.path, opts.query);
  const bodyStr = opts.body !== undefined ? JSON.stringify(opts.body) : '';
  const headersStr = serializeHeaders(opts.headers);
  // B1039: include responseType so GETs for the same URL but requesting
  // different buffered response shapes ('json' vs 'arrayBuffer') are
  // never collapsed — the transport returns fundamentally different data.
  const responseType = opts.responseType ?? 'json';
  // B024: prefix with an auth-identity hash (the `config.auth`-derived
  // `authIdentity` that `HttpTransport` injects, or the in-flight credential
  // for manual options — see `resolveAuthIdentity`) so two concurrent requests
  // that share method+path+query+body but belong to different tenants are NOT
  // coalesced — the loser would otherwise receive the winner's authenticated
  // response.
  return `${resolveAuthIdentity(opts)}|${opts.method}:${pathWithQuery}:${bodyStr}:${headersStr}:${responseType}`;
}

/**
 * Makes a string from the request headers, for use in the key. The same headers always give the
 * same string. The string does not include `Authorization`, because the key has the authentication
 * identity ({@link authIdentity}) as a prefix. A raw value in this string can leak the credential
 * to each log or dump that contains the key. Each other custom header (for example
 * `X-Atlassian-Token` or `Accept-Language`) MUST make the key different for requests that have
 * different values.
 */
function serializeHeaders(headers: RequestOptions['headers']): string {
  if (headers === undefined) return '';
  return Object.entries(headers)
    .filter(([k]) => k.toLowerCase() !== 'authorization')
    .map(([k, v]) => [k.toLowerCase(), v] as const)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}
