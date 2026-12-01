import type { Middleware, RequestOptions, ApiResponse, HttpMethod } from './types.js';
import { ValidationError } from './errors.js';
import { resolveAuthIdentity, appendQueryKey } from './auth-identity.js';
import { copyResponseBuffer } from './response.js';

/** The options for the response cache middleware. */
export interface CacheOptions {
  /**
   * The maximum number of entries that the cache keeps in memory.
   * If the cache is at this limit, it evicts the least-recently-used (LRU) entry.
   * A cache hit moves the entry to the most-recently-used position.
   * Before the cache evicts an LRU entry, it removes the expired entries.
   * @default 100
   */
  readonly maxSize?: number;
  /**
   * The time-to-live (TTL) of a cached response, in milliseconds.
   * When the next request for the same key finds an expired entry, the cache removes the entry.
   * @default 60000
   */
  readonly ttl?: number;
  /**
   * The HTTP methods for which the cache keeps responses.
   * @default ['GET']
   */
  readonly methods?: readonly HttpMethod[];
}

interface CacheEntry {
  readonly response: ApiResponse<unknown>;
  readonly expiresAt: number;
}

/**
 * Constructs a middleware that keeps API responses in a cache in memory.
 *
 * The middleware keeps only the responses for the HTTP methods that the options list.
 * The default is GET.
 *
 * The cache key has these parts (B022 + PR review of round 3, round 4 → round 5, B1065):
 * - The authentication identity. If `HttpTransport` runs the middleware chain, it puts a hash in
 *   `RequestOptions.authIdentity`. It computes this hash before the chain runs. Thus the cache key
 *   is different for each authentication identity, and the cache does not see the raw credential.
 *   If a caller builds `RequestOptions` by hand with an `Authorization` header (the legacy path),
 *   the cache hashes the header value. The cache key never contains the raw token.
 *   If there is no hash and no header, the identity is the sentinel `'no-auth'`.
 * - The request method.
 * - The request path.
 * - The query parameters. The cache sorts them and drops the `undefined` values.
 * - The `responseType` discriminator (B1065 — same class as B1039/batch.ts). The default is
 *   `'json'`. Thus a request with `responseType:'json'` and a request without `responseType`
 *   make the same key. A request for an array buffer uses a different key.
 *
 * A stream request does not use the cache, and it does not share a request in progress with other
 * requests.
 * Each caller has its own response body.
 * A request with an AbortSignal can use a cached response. On a cache miss, each such request
 * goes to the next middleware independently of the other requests.
 * Each caller has its own ArrayBuffer bytes. Each caller gets the same cached JSON response.
 * It is recommended that a caller does not change a cached JSON response.
 *
 * A request header other than `Authorization` is not part of the cache key. Thus a request that
 * has `Accept-Language: fr` can get the cached response of a caller that has `en`. If your
 * endpoint gives a different response for a different value of such a header, use a middleware
 * that you write. This middleware must put the header value in the path or the query before the
 * cache middleware runs.
 *
 * When the next request for the same key finds an expired entry, the middleware removes the entry.
 */
export function createCacheMiddleware(options?: CacheOptions): Middleware {
  const maxSize = options?.maxSize ?? 100;
  const ttl = options?.ttl ?? 60_000;

  if (!Number.isInteger(maxSize) || maxSize < 1) {
    throw new ValidationError('CacheOptions.maxSize must be a positive integer');
  }
  if (typeof ttl !== 'number' || !Number.isFinite(ttl) || ttl <= 0) {
    throw new ValidationError('CacheOptions.ttl must be a positive number');
  }

  const methods = new Set<HttpMethod>(options?.methods ?? ['GET']);
  const cache = new Map<string, CacheEntry>();
  // B1041(3): single-flight (request coalescing). Tracks the in-flight origin
  // request per cache key so N concurrent misses for the same key share ONE
  // call to `next` instead of stampeding the origin. A rejected in-flight is
  // removed in the leader's `finally` so a transient failure never poisons future requests.
  const inFlight = new Map<string, Promise<ApiResponse<unknown>>>();

  return async (opts, next) => {
    if (opts.responseType === 'stream' || !methods.has(opts.method)) {
      return next(opts);
    }

    opts.signal?.throwIfAborted();
    const key = buildCacheKey(opts);
    const now = Date.now();
    const cached = cache.get(key);

    if (cached !== undefined) {
      if (cached.expiresAt > now) {
        // Move to the most-recently-used position so future evictions target
        // truly cold entries. Map iteration order is insertion order, so
        // delete + re-insert is the canonical LRU bump.
        cache.delete(key);
        cache.set(key, cached);
        return copyResponseBuffer(cached.response);
      }
      cache.delete(key);
    }

    let response: ApiResponse<unknown>;
    if (opts.signal !== undefined) {
      response = await next(opts);
    } else {
      const pending = inFlight.get(key);
      if (pending !== undefined) {
        return copyResponseBuffer(await pending);
      }

      const requestPromise = next(opts);
      inFlight.set(key, requestPromise);
      try {
        response = await requestPromise;
      } finally {
        inFlight.delete(key);
      }
    }

    // An independent miss may have filled this key while the fetch was pending.
    cache.delete(key);
    if (cache.size >= maxSize) {
      sweepExpired(cache, Date.now());
    }
    if (cache.size >= maxSize) {
      // Map.keys().next().value is always defined here because cache.size >= maxSize >= 1
      const oldestKey = cache.keys().next().value as string;
      cache.delete(oldestKey);
    }

    // Keep a private copy before the leader can transfer or mutate its buffer.
    cache.set(key, { response: copyResponseBuffer(response), expiresAt: Date.now() + ttl });
    return response;
  };
}

/**
 * Deletes all the expired entries from the cache.
 * The middleware calls this function before it evicts an LRU entry. Thus an expired entry that is
 * older than an entry that has not expired does not push out that entry.
 */
function sweepExpired(cache: Map<string, CacheEntry>, now: number): void {
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) {
      cache.delete(key);
    }
  }
}

function buildCacheKey(opts: RequestOptions): string {
  // B022: scope the cache key to the caller's auth identity so a shared
  // transport never serves Tenant A's cached body to Tenant B. The identity
  // prefers the precomputed `authIdentity` hash that `HttpTransport` injects
  // from `config.auth` before the chain runs, falling back (for manually
  // constructed options) to the in-flight credential — a middleware-set
  // `authorizationOverride` (#243) or a caller `Authorization` header — and to
  // a shared-tenant marker when none is present (single-tenant deployments).
  // B1065: include responseType so GETs for the same URL but requesting
  // different buffered response shapes ('json' vs 'arrayBuffer') are never
  // served from the same cache entry. Mirrors the batch.ts fix (B1039).
  // Omitted responseType defaults to 'json' — the same effective shape — so
  // explicit and implicit 'json' callers share one cache slot.
  const responseType = opts.responseType ?? 'json';
  return `${resolveAuthIdentity(opts)}|${opts.method}:${appendQueryKey(opts.path, opts.query)}:${responseType}`;
}
