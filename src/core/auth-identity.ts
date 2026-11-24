import { createHash } from 'node:crypto';
import type { RequestOptions } from './types.js';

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
  const auth = opts.authorizationOverride ?? pickAuthorizationHeader(opts.headers);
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
