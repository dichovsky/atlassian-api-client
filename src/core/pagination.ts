import type { Transport, RequestOptions, Logger } from './types.js';
import { PaginationError, ValidationError } from './errors.js';

/**
 * Validates a pagination size value (maxResults / pageSize / limit).
 * The function throws {@link ValidationError} for a value that is 0, negative, non-integer, or
 * non-finite.
 */
export function validatePageSize(value: number, name = 'pageSize'): void {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${name} must be a positive integer, got: ${value}`);
  }
}

/** The paginated response of Confluence v2 (cursor pagination). */
export interface CursorPaginatedResponse<T> {
  readonly results: T[];
  readonly _links: {
    readonly next?: string;
    readonly base?: string;
  };
}

/** The paginated response of Jira v3 (offset pagination). */
export interface OffsetPaginatedResponse<T> {
  readonly values: T[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total?: number;
  readonly isLast?: boolean;
  /** The cursor URL of the next page. Some `PageBean*` responses have this property. */
  readonly nextPage?: string;
  /** The self URL of this page. Some `PageBean*` responses have this property. */
  readonly self?: string;
}

/** Jira search uses 'issues' and not 'values'. */
export interface SearchPaginatedResponse<T> {
  readonly issues: T[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total?: number;
}

/**
 * The options for the `paginate*` async generators.
 *
 * `maxPages` sets the maximum number of pages that the generator requests before it stops
 * without an error. The default is {@link DEFAULT_MAX_PAGES}. The generator emits one warning with
 * `logger.warn` when the page count gets to 80% of the limit. Thus you can see a runaway iteration
 * before it ends.
 */
export interface PaginateOptions {
  /**
   * The maximum number of pages that the generator gets before the iteration stops without an
   * error.
   * @default 10000
   */
  readonly maxPages?: number;
  /**
   * The logger that the generator uses for warnings (for example, the page count is near maxPages,
   * or a cursor cannot be parsed).
   */
  readonly logger?: Logger;
}

const DEFAULT_MAX_PAGES = 10_000;

interface ResolvedPaginateOptions {
  readonly maxPages: number;
  readonly logger?: Logger;
}

/**
 * Normalizes the 4th argument of `paginateCursor`. This argument accepted a bare `Logger` in
 * earlier versions, and it continues to accept it. New callers can pass `PaginateOptions` for this
 * argument. The function detects the legacy call with duck-typing. It treats a value as a `Logger`
 * if its `warn` is a function and it has no `maxPages` key and no `logger` key.
 *
 * The function throws {@link ValidationError} if the argument is not `undefined` and is not an
 * object (for example `null`, a number, or a string). Thus JS callers that pass an incorrect shape
 * get a descriptive failure and do not get a `TypeError` from the `in` operator.
 */
function resolvePaginateOptions(
  arg: Logger | PaginateOptions | undefined,
): ResolvedPaginateOptions {
  if (arg === undefined) {
    return { maxPages: DEFAULT_MAX_PAGES };
  }
  if (typeof arg !== 'object' || arg === null) {
    throw new ValidationError(
      `paginateCursor: 4th argument must be a Logger, PaginateOptions, or undefined; got ${arg === null ? 'null' : typeof arg}`,
    );
  }

  const maybeOptions = arg as Partial<PaginateOptions>;
  const hasOptionsKey = 'maxPages' in arg || 'logger' in arg;

  if (!hasOptionsKey && typeof (arg as Logger).warn === 'function') {
    return { maxPages: DEFAULT_MAX_PAGES, logger: arg as Logger };
  }

  return {
    maxPages: maybeOptions.maxPages ?? DEFAULT_MAX_PAGES,
    logger: maybeOptions.logger,
  };
}

function normalizeMaxPages(value: number | undefined): number {
  if (value === undefined) return DEFAULT_MAX_PAGES;
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`maxPages must be a positive integer, got: ${value}`);
  }
  return value;
}

/** Returns the cursor value from a Confluence _links.next URL. */
export function extractCursor(nextUrl: string | undefined): string | undefined {
  if (!nextUrl) return undefined;

  try {
    // The next URL may be a relative path; use a dummy base to parse it
    const url = new URL(nextUrl, 'https://dummy.atlassian.net');
    return url.searchParams.get('cursor') ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Emits one "nearing maxPages" warning the first time that the page count gets to 80% of the
 * limit. The next pages do not give the warning again.
 */
function maybeWarnNearLimit(
  pageCount: number,
  threshold: number,
  maxPages: number,
  basePath: string,
  warned: boolean,
  logger: Logger | undefined,
  generator: string,
): boolean {
  if (warned || pageCount < threshold) return warned;
  logger?.warn(`${generator}: nearing maxPages limit`, {
    pageCount,
    maxPages,
    path: basePath,
  });
  return true;
}

/**
 * An async generator for Confluence cursor pagination.
 * It yields each item from all the pages.
 *
 * If the server returns a non-empty `_links.next` URL but the generator cannot get a `cursor` query
 * parameter from it, the iteration stops. The generator then calls `logger?.warn`. Thus, if the
 * caller gives a logger, the stop is not silent. Confluence v2 always includes `cursor`. Thus a
 * next URL that cannot be parsed usually shows that the schema of the server changed.
 *
 * Safety protections:
 * - The generator throws {@link PaginationError} if the server returns the same `cursor` value in
 *   responses one after the other. Without this, the generator loops forever.
 * - The generator stops without an error when it gets {@link PaginateOptions.maxPages} pages. The
 *   default is 10000. It emits one `warn` at the 80% threshold.
 *
 * The 4th argument accepts a bare {@link Logger} (the legacy positional argument) or
 * {@link PaginateOptions}. In new code, pass `PaginateOptions`.
 */
export async function* paginateCursor<T>(
  transport: Transport,
  basePath: string,
  query?: Readonly<Record<string, string | number | boolean | undefined>>,
  loggerOrOptions?: Logger | PaginateOptions,
): AsyncGenerator<T> {
  const resolved = resolvePaginateOptions(loggerOrOptions);
  const maxPages = normalizeMaxPages(resolved.maxPages);
  // ceil so the warning fires at or after 80% of the cap (never below it).
  // For maxPages=10000 the threshold is 8000; for very small caps it lands
  // at the cap itself, which is still a useful "you've hit the limit" signal.
  const warnThreshold = Math.ceil(maxPages * 0.8);
  const logger = resolved.logger;

  let cursor: string | undefined;
  let prevCursor: string | undefined;
  let pageCount = 0;
  let warned = false;

  do {
    const requestQuery: Record<string, string | number | boolean | undefined> = {
      ...query,
    };
    if (cursor) {
      requestQuery['cursor'] = cursor;
    }

    const options: RequestOptions = {
      method: 'GET',
      path: basePath,
      query: requestQuery,
    };

    const response = await transport.request<CursorPaginatedResponse<T>>(options);

    for (const item of response.data.results) {
      yield item;
    }

    pageCount += 1;
    warned = maybeWarnNearLimit(
      pageCount,
      warnThreshold,
      maxPages,
      basePath,
      warned,
      logger,
      'paginateCursor',
    );
    if (pageCount >= maxPages) return;

    const nextUrl = response.data._links.next;
    prevCursor = cursor;
    cursor = extractCursor(nextUrl);
    if (nextUrl !== undefined && nextUrl !== '' && cursor === undefined) {
      logger?.warn(
        'paginateCursor: _links.next was returned without a parseable cursor; stopping',
        {
          nextUrl,
          path: basePath,
        },
      );
    }
    if (cursor !== undefined && cursor === prevCursor) {
      throw new PaginationError(
        `paginateCursor: cursor not advancing (stuck at "${cursor}"); aborting to prevent infinite loop`,
      );
    }
  } while (cursor);
}

/**
 * An async generator for Jira offset pagination.
 * It yields each item from all the pages.
 *
 * The generator stops without an error when it gets {@link PaginateOptions.maxPages} pages. The
 * default is 10000. It emits one `warn` at the 80% threshold.
 *
 * **Server-value hardening:** The generator moves forward by `values.length` (the rows that the
 * server delivered), and never by the `maxResults` that the server returns. Jira can limit
 * `maxResults` to a value below the requested `pageSize`, or it can return a different value. If
 * the generator uses this value to move forward, it skips or duplicates rows.
 *
 * **Stop conditions:** After a page that has rows, the generator stops if `isLast` is true, or if
 * the number of rows that it received is equal to or more than `total`. If neither condition
 * stops it, the generator uses the `maxResults` of the server only to find a short page. A short
 * page ends the iteration only if the response does not set `isLast` to false and has no `total`.
 * In all other cases, the generator requests the next page.
 *
 * **Forward-progress guard:** The generator throws {@link PaginationError} if the server returns an
 * empty page and the response also signals more data (`isLast === false` or `total > startAt`).
 * Without this, callers receive truncated datasets without a warning when the server does not
 * operate correctly.
 */
export async function* paginateOffset<T>(
  transport: Transport,
  basePath: string,
  query?: Readonly<Record<string, string | number | boolean | undefined>>,
  pageSize = 50,
  options?: PaginateOptions,
): AsyncGenerator<T> {
  validatePageSize(pageSize);
  const maxPages = normalizeMaxPages(options?.maxPages);
  // ceil so the warning fires at or after 80% of the cap (never below it).
  // For maxPages=10000 the threshold is 8000; for very small caps it lands
  // at the cap itself, which is still a useful "you've hit the limit" signal.
  const warnThreshold = Math.ceil(maxPages * 0.8);
  const logger = options?.logger;

  let startAt = 0;
  let done = false;
  let pageCount = 0;
  let warned = false;

  while (!done) {
    const requestQuery: Record<string, string | number | boolean | undefined> = {
      ...query,
      startAt,
      maxResults: pageSize,
    };

    const requestOptions: RequestOptions = {
      method: 'GET',
      path: basePath,
      query: requestQuery,
    };

    const response = await transport.request<OffsetPaginatedResponse<T>>(requestOptions);
    const { values, isLast, total, maxResults: serverMaxResults } = response.data;

    for (const item of values) {
      yield item;
    }

    pageCount += 1;
    warned = maybeWarnNearLimit(
      pageCount,
      warnThreshold,
      maxPages,
      basePath,
      warned,
      logger,
      'paginateOffset',
    );
    if (pageCount >= maxPages) return;

    if (values.length === 0) {
      // Empty page mid-iteration. If the server explicitly says more data
      // exists, that's a forward-progress failure — abort to surface the
      // truncated dataset rather than silently returning partial results.
      const moreExpected = isLast === false || (total !== undefined && startAt < total);
      if (moreExpected) {
        throw new PaginationError(
          `paginateOffset: server returned empty page mid-iteration (startAt=${startAt}, total=${total}); aborting to prevent silent data loss`,
        );
      }
      done = true;
    } else if (isLast === true) {
      done = true;
    } else if (total !== undefined && startAt + values.length >= total) {
      done = true;
    } else if (
      isLast !== false &&
      total === undefined &&
      values.length < Math.min(pageSize, serverMaxResults ?? pageSize)
    ) {
      // Short page — the page is shorter than both the caller's intent and
      // the server's own capacity, so there is no further data. Using
      // `min(pageSize, serverMaxResults)` avoids two failure modes: (1)
      // terminating early when the server clamps `maxResults` below `pageSize`
      // and returns a full clamped page, and (2) trusting a misleadingly large
      // server-echoed `maxResults` when the caller-requested size was met.
      // This heuristic only fires when the server gave NO authoritative
      // continuation signal: an explicit `isLast: false` (e.g. a page trimmed
      // by server-side permission filtering) OR a `total` not yet reached
      // (the `>= total` branch above didn't fire, so `total` says more rows
      // remain) both mean more data exists — fall through and advance rather
      // than silently dropping the rest (#240).
      done = true;
    } else {
      // Advance by the row count actually delivered. Never trust the
      // server-echoed `maxResults` here — Jira may clamp it, causing skips
      // or duplicates if used as the stride.
      startAt += values.length;
    }
  }
}

/**
 * An async generator for Jira search pagination (uses the 'issues' key).
 * It yields each item from all the pages.
 *
 * The generator stops without an error when it gets {@link PaginateOptions.maxPages} pages. The
 * default is 10000. It emits one `warn` at the 80% threshold.
 *
 * **Server-value hardening:** The generator moves forward by `issues.length` (the rows that the
 * server delivered), and never by the `maxResults` that the server returns. See
 * {@link paginateOffset} for details. The same logic applies to search responses.
 *
 * **Forward-progress guard:** The generator throws {@link PaginationError} if the server returns an
 * empty page while `total` shows that there are more issues.
 */
export async function* paginateSearch<T>(
  transport: Transport,
  basePath: string,
  body: Record<string, unknown>,
  pageSize = 50,
  options?: PaginateOptions,
): AsyncGenerator<T> {
  validatePageSize(pageSize);
  const maxPages = normalizeMaxPages(options?.maxPages);
  // ceil so the warning fires at or after 80% of the cap (never below it).
  // For maxPages=10000 the threshold is 8000; for very small caps it lands
  // at the cap itself, which is still a useful "you've hit the limit" signal.
  const warnThreshold = Math.ceil(maxPages * 0.8);
  const logger = options?.logger;

  let startAt = 0;
  let done = false;
  let pageCount = 0;
  let warned = false;

  while (!done) {
    const requestOptions: RequestOptions = {
      method: 'POST',
      path: basePath,
      body: {
        ...body,
        startAt,
        maxResults: pageSize,
      },
    };

    const response = await transport.request<SearchPaginatedResponse<T>>(requestOptions);
    const { issues, total, maxResults: serverMaxResults } = response.data;

    for (const item of issues) {
      yield item;
    }

    pageCount += 1;
    warned = maybeWarnNearLimit(
      pageCount,
      warnThreshold,
      maxPages,
      basePath,
      warned,
      logger,
      'paginateSearch',
    );
    if (pageCount >= maxPages) return;

    if (issues.length === 0) {
      // Empty page mid-iteration. If `total` says more remain, abort to
      // prevent silently returning a truncated result set.
      const moreExpected = total !== undefined && startAt < total;
      if (moreExpected) {
        throw new PaginationError(
          `paginateSearch: server returned empty page mid-iteration (startAt=${startAt}, total=${total}); aborting to prevent silent data loss`,
        );
      }
      done = true;
    } else if (total !== undefined && startAt + issues.length >= total) {
      done = true;
    } else if (
      total === undefined &&
      issues.length < Math.min(pageSize, serverMaxResults ?? pageSize)
    ) {
      // Short page — see paginateOffset for the rationale behind the
      // min(pageSize, serverMaxResults) guard. Only fires when `total` is
      // absent: a present `total` not yet reached (the branch above) means more
      // issues remain, so advance instead of silently truncating (#240).
      done = true;
    } else {
      // Advance by the row count actually delivered (never trust the
      // server-echoed `maxResults`).
      startAt += issues.length;
    }
  }
}
