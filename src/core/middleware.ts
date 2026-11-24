import type { ApiResponse, Middleware, RequestOptions } from './types.js';

/**
 * Constructs a middleware chain around a terminal request handler.
 *
 * The middleware run in sequence, outermost first. The middleware at index 0 receives the initial
 * request. It can send the request to the middleware at index 1. That middleware can send the
 * request to the middleware at index 2. This continues until the terminal handler runs. Each
 * middleware controls if and how the request continues. It can return without a call to `next`. It
 * can change the {@link RequestOptions} that go through the chain. It can change the response when
 * the response goes back through the chain.
 *
 * If the middleware array is empty, the function returns `terminal` and does not change it.
 *
 * The retry loop in {@link HttpTransport} is OUTSIDE this chain. Thus the same retry logic applies
 * to a retryable error that a middleware throws and to an error that the transport throws. An
 * example is an `OAuthError` that has a 5xx `refreshStatus`.
 *
 * The OAuth refresh middleware and the Connect JWT middleware write a reference, and not the
 * credential, to `RequestOptions.authorizationOverride`. A terminal handler that sends the request
 * calls {@link resolveAuthorizationOverride} to get the `Authorization` value.
 *
 * @param middlewares - The list of middleware in sequence. Index 0 is the outermost middleware.
 * @param terminal - The handler that runs when each middleware calls `next`.
 * @returns The handler that this function constructs. It has the same shape as `terminal`.
 *
 * @example
 * ```ts
 * const chain = createMiddlewareChain(
 *   [authMiddleware, cacheMiddleware],
 *   (opts) => fetchExecutor(opts, resolveAuthorizationOverride(opts)),
 * );
 * const response = await chain({ method: 'GET', path: '/issue/AC-1' });
 * ```
 */
export function createMiddlewareChain(
  middlewares: readonly Middleware[],
  terminal: (options: RequestOptions) => Promise<ApiResponse<unknown>>,
): (options: RequestOptions) => Promise<ApiResponse<unknown>> {
  return middlewares.reduceRight<(opts: RequestOptions) => Promise<ApiResponse<unknown>>>(
    (next, mw) => (opts) => mw(opts, next),
    terminal,
  );
}
