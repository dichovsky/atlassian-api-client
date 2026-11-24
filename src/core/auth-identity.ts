import { createHash, randomUUID } from 'node:crypto';
import { ValidationError } from './errors.js';
import type { ApiResponse, RequestOptions } from './types.js';

/**
 * Makes a one-way hash of an `Authorization` value. The result is the authentication identity: a
 * short, stable identifier that makes the cache keys and batch keys different for different
 * credentials. It is also the value of {@link RequestOptions.authIdentity}.
 *
 * The result has the first 16 hexadecimal characters (64 bits) of the SHA-256 hash of the value.
 * This length is sufficient, so accidental collisions are very unlikely. The length is also short,
 * so the keys stay compact. The hash is one-way, so a logging or metrics middleware that stores
 * `RequestOptions` never writes the raw credential.
 */
export function hashAuthValue(authValue: string): string {
  return `auth:${createHash('sha256').update(authValue).digest('hex').slice(0, 16)}`;
}

/**
 * Returns the `Authorization` header value that applies, from a plain-object map of request
 * headers. Returns `undefined` if the map has no Authorization header.
 *
 * The function compares the key names in lowercase. If the map has more than one Authorization key,
 * the LAST one in the iteration sequence wins. This is the same as the last-write-wins rule of
 * `fetch` for headers that have duplicate keys.
 */
export function pickAuthorizationHeader(headers: RequestOptions['headers']): string | undefined {
  if (headers === undefined) return undefined;
  let last: string | undefined;
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === 'authorization') {
      last = value;
    }
  }
  return last;
}

/**
 * Prefix of the reference that the OAuth refresh and Connect JWT middleware
 * write to `RequestOptions.authorizationOverride` instead of the credential.
 * A reference is a short-lived in-process handle, not the credential: code in
 * the same process can resolve it while its request runs, so do not send it
 * to other processes. After the request it resolves to nothing.
 */
const REFERENCE_PREFIX = 'atlassian-api-client:authorization-override:';

/**
 * Key of the process-wide credential registry. `Symbol.for` gives every
 * installed copy of this package the same key, so a reference that one copy
 * writes resolves in another copy. Each entry is a function that returns the
 * credential, so `util.inspect(globalThis)` shows `[Function]`, not the value.
 */
const REGISTRY_KEY: unique symbol = Symbol.for('atlassian-api-client.authorizationOverrides');

type CredentialRegistry = Map<string, () => string>;

function credentialRegistry(): CredentialRegistry {
  const registryHolder = globalThis as { [REGISTRY_KEY]?: CredentialRegistry };
  const existing = registryHolder[REGISTRY_KEY];
  if (existing !== undefined) return existing;
  const created: CredentialRegistry = new Map();
  // Not enumerable, not writable, not configurable.
  Object.defineProperty(globalThis, REGISTRY_KEY, { value: created });
  return created;
}

/**
 * Call `next` with a copy of `options` whose `authorizationOverride` is a new
 * reference to `value`. The registry entry exists only until `next` settles.
 *
 * The reference is a plain string, so it stays in the options through spread,
 * `Object.assign`, `structuredClone` and a JSON round trip, and a later
 * middleware that logs the options prints the reference, not the credential.
 */
export async function nextWithAuthorizationOverride(
  options: RequestOptions,
  value: string,
  next: (options: RequestOptions) => Promise<ApiResponse<unknown>>,
): Promise<ApiResponse<unknown>> {
  const reference = `${REFERENCE_PREFIX}${randomUUID()}`;
  const registry = credentialRegistry();
  registry.set(reference, () => value);
  try {
    return await next({ ...options, authorizationOverride: reference });
  } finally {
    registry.delete(reference);
  }
}

/**
 * Return the `Authorization` value that the middleware chain selected for a
 * request, or `undefined` when the configured `config.auth` applies.
 *
 * {@link createOAuthRefreshMiddleware} and {@link createConnectJwtMiddleware}
 * do not write their credential to `RequestOptions.authorizationOverride`.
 * They write a reference, so a middleware that logs the options does not print
 * the token. Call this function in a custom terminal handler of
 * {@link createMiddlewareChain} to get the value to send. A value that a custom
 * middleware wrote to the field is returned unchanged.
 *
 * A reference is valid only while its request runs.
 *
 * @param options - The options that the terminal handler received.
 * @returns The `Authorization` header value, or `undefined`.
 * @throws {ValidationError} if the field holds a reference whose request has
 *   finished. The request must not be sent with a different credential.
 *
 * @example
 * ```ts
 * import { createMiddlewareChain, resolveAuthorizationOverride } from 'atlassian-api-client';
 *
 * const chain = createMiddlewareChain([oauthMiddleware], async (opts) => {
 *   const authorization = resolveAuthorizationOverride(opts) ?? defaultAuthorization;
 *   return sendRequest(opts, { Authorization: authorization });
 * });
 * ```
 */
export function resolveAuthorizationOverride(options: RequestOptions): string | undefined {
  const value = options.authorizationOverride;
  if (typeof value !== 'string' || !value.startsWith(REFERENCE_PREFIX)) return value;
  const credential = credentialRegistry().get(value);
  if (credential === undefined) {
    throw new ValidationError(
      'authorizationOverride refers to a credential whose request has finished',
    );
  }
  return credential();
}

/**
 * Returns the authentication identity of a request. The cache keys and batch keys use it. Thus a
 * transport that different tenants use never gives the authenticated response of one tenant to a
 * different tenant. This applies to the cache and to a batch.
 *
 * The function first uses the `RequestOptions.authIdentity` hash. `HttpTransport` computes this
 * hash and adds it before the middleware chain runs. Thus subsequent code never sees the raw
 * `Authorization` value.
 *
 * If the hash is not there, the function hashes the credential that is in the request. This applies
 * to a `RequestOptions` that the caller constructs by hand. If a middleware sets
 * `authorizationOverride` (#243), the function uses this value. It does not use an `Authorization`
 * header from the caller.
 *
 * If the request has no credential, the function returns the sentinel `'no-auth'`.
 */
export function resolveAuthIdentity(opts: RequestOptions): string {
  if (typeof opts.authIdentity === 'string' && opts.authIdentity !== '') {
    return opts.authIdentity;
  }
  const auth = resolveAuthorizationOverride(opts) ?? pickAuthorizationHeader(opts.headers);
  if (auth === undefined || auth === '') return 'no-auth';
  return hashAuthValue(auth);
}

/**
 * Serializes a query into the canonical query string for the cache keys and batch keys. The
 * function removes `undefined` values, sorts the keys, and encodes each key and each value for a
 * URI.
 *
 * If there is no query, the function returns an empty string. If there is a query, the string
 * starts with a leading `?`.
 */
export function serializeQueryKey(query: RequestOptions['query']): string {
  if (!query) return '';
  return (
    '?' +
    Object.entries(query)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&')
  );
}

/**
 * Adds the canonical query key string to a path. The path can have a query string. For example, a
 * resource can put repeated query parameters such as `?accountId=a&accountId=b` directly into the
 * path. A resource does this because the transport `query` map keeps only one value for each key.
 *
 * The result has only one `?` separator. The path or the query object can hold the parameters.
 */
export function appendQueryKey(path: string, query: RequestOptions['query']): string {
  const qs = serializeQueryKey(query);
  if (qs === '') return path;
  return path.includes('?') ? `${path}&${qs.slice(1)}` : `${path}${qs}`;
}
