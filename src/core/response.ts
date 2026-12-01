import { isArrayBuffer } from 'node:util/types';
import type { ApiResponse, RateLimitInfo, RequestOptions } from './types.js';
import { ResponseTooLargeError, ValidationError } from './errors.js';

/**
 * Gives a cache entry, or a caller that the batch middleware deduplicated, its own transferable
 * bytes.
 */
export function copyResponseBuffer(response: ApiResponse<unknown>): ApiResponse<unknown> {
  // HttpTransport validates the middleware result after the chain returns.
  const data = response?.data;
  if (!isArrayBuffer(data)) return response;

  // Custom middleware can expose ApiResponse fields through prototype getters.
  return {
    ...response,
    data: data.slice(0),
    status: response.status,
    headers: response.headers,
    ...('rateLimit' in response ? { rateLimit: response.rateLimit } : {}),
    ...('requestId' in response ? { requestId: response.requestId } : {}),
  };
}

/** The JSON-serializable version of {@link ApiResponse}. */
export interface SerializableApiResponse<T> {
  readonly data: T;
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly rateLimit?: RateLimitInfo;
  readonly requestId?: string;
}

/**
 * Converts an {@link ApiResponse} into a plain JSON-serializable object.
 *
 * `ApiResponse.headers` is a WHATWG `Headers` instance, and `JSON.stringify` serializes it to `{}`.
 * This function puts the header entries into a plain `Record<string, string>`. Thus you can write
 * the full response to a log or to storage.
 *
 * `Headers.prototype.entries()` returns ONE entry for each header name for ordinary headers. But it
 * returns a SEPARATE entry for each `Set-Cookie`. The WHATWG combining rule does not apply to that
 * header, because its values can contain commas. A plain `headers[key] = value` assignment kept
 * only the LAST cookie and discarded all the earlier cookies without an indication. Thus a
 * response that set a session cookie and a CSRF cookie serialized without the session cookie. The
 * function joins duplicate names with `', '`, so each value stays in the output.
 *
 * The joined string is for LOGGING and STORAGE, NOT for parsing it again. The `Expires` attribute
 * of a cookie contains a comma (`Expires=Mon, 09 Sep 2026 …`). Thus it is ambiguous to divide the
 * result at `', '`. To get the individual cookies, use `response.headers.getSetCookie()` on the
 * live `Headers` object, and not the result of this function.
 *
 * SENSITIVITY: `set-cookie` can carry session values or values that are close to authentication.
 * This function makes a response easy to write to a log or to storage. Before this change, only the
 * last cookie stayed. After this change, all the cookies stay. Thus a destination that kept one
 * value before can keep more than one. If you write this output to a log or to storage, redact or
 * remove the `set-cookie` entry. This agrees with {@link HttpError.toJSON}, which omits
 * `responseBody` because of the same risk.
 */
export function toJSON<T>(response: ApiResponse<T>): SerializableApiResponse<T> {
  // Null-prototype: header names are server-controlled, and a plain `{}` gets
  // both halves of this wrong. `headers['__proto__'] = v` is silently DISCARDED
  // (the setter ignores a string), losing the header outright — the very data
  // loss this function is fixing. And the duplicate check below reads
  // `headers[key]`, which for an INHERITED name returns the prototype member
  // rather than `undefined`: a response header named `constructor` (a legal,
  // already-lowercase name) would find `Object` and serialise as
  // "function Object() { [native code] }, <value>". A null-prototype object has
  // no inherited names to collide with and treats `__proto__` as ordinary.
  const headers: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const [key, value] of response.headers.entries()) {
    const existing = headers[key];
    headers[key] = existing === undefined ? value : `${existing}, ${value}`;
  }

  return {
    data: response.data,
    status: response.status,
    headers,
    ...(response.rateLimit !== undefined ? { rateLimit: response.rateLimit } : {}),
    ...(response.requestId !== undefined ? { requestId: response.requestId } : {}),
  };
}

/**
 * Parses a response body as JSON. The function catches parse failures and does not throw them.
 *
 * The function is for the error path, where the body can be empty, HTML, or other non-JSON data. It
 * returns `undefined` for a read failure or a parse failure. Thus callers can continue to show the
 * HTTP status, and an unrelated parse error does not hide it. The function throws an abort error
 * again.
 *
 * If `maxBytes` is supplied (B026), the function reads at most that number of bytes with
 * {@link readBodyWithCap}. If the body is larger than the limit, the function throws
 * {@link ResponseTooLargeError}. The try/catch does NOT catch this error, because the limit is
 * there to show a response that can cause a DoS. Without the error, the function continues and
 * gives no indication. Plain JSON parse failures still return `undefined`, as before.
 */
export async function safeParseBody(response: Response, maxBytes?: number): Promise<unknown> {
  let text: string;
  try {
    text = await readBodyAsText(response, maxBytes);
  } catch (error) {
    if (error instanceof ResponseTooLargeError) throw error;
    if (isAbortError(error)) throw error;
    return undefined;
  }
  if (text === '') return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * Parses the body of a response that has a 2xx status, according to the `responseType` that the
 * caller supplies.
 *
 * A 204 response always gives `undefined` for each mode, because it has no body to parse. For
 * `'stream'`, the function gives the raw `ReadableStream` to the caller without a read. Thus a
 * large download does not go into a buffer in memory. The caller must read the stream to the end
 * or cancel it. The function does NOT apply the limit to streams. B026 made this decision.
 *
 * If `maxBytes` is supplied, the buffered modes (`'json'`, `'arrayBuffer'`, undefined) read through
 * {@link readBodyWithCap}. This function enforces the limit with a `content-length` fast-fail and
 * with a tally that it updates as it reads the stream. If the body is larger than the limit, it
 * throws {@link ResponseTooLargeError}.
 */
export async function parseResponseBody(
  response: Response,
  responseType: RequestOptions['responseType'],
  maxBytes?: number,
): Promise<unknown> {
  if (response.status === 204) return undefined;

  switch (responseType) {
    case 'arrayBuffer': {
      const bytes = await readBodyWithCap(response, maxBytes);
      // `readBodyWithCap` always returns a `Uint8Array` whose backing buffer
      // is exactly the right size (capped fresh allocation, or the result of
      // `response.arrayBuffer()` wrapped without offset). When the view spans
      // the whole buffer, return the buffer directly — slicing would force a
      // full-size copy and undermine the memory-safety goal (PR #21 review).
      /* c8 ignore next 3 — the else branch + slice is a defensive fallback
         for any future change that yields a narrowed view; no current code
         path reaches it, but we keep it for forward-compatibility with the
         `response.arrayBuffer()` contract. */
      if (bytes.byteOffset !== 0 || bytes.byteLength !== bytes.buffer.byteLength) {
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      }
      return bytes.buffer;
    }
    case 'stream':
      return response.body;
    case 'json':
    case undefined: {
      const text = await readBodyAsText(response, maxBytes);
      // Treat zero-length or whitespace-only 2xx bodies as `undefined` rather
      // than letting `JSON.parse('')` throw a `SyntaxError`. Several Atlassian
      // endpoints (e.g. `POST /user/access/invite-by-email`) document a 200
      // response with `"content": {}` — no media type at all — and return a
      // truly empty body in practice. Malformed JSON still throws below so
      // genuine server contract violations stay visible.
      if (text === '' || text.trim() === '') return undefined;
      return parseJsonOrThrow(text);
    }
  }
}

/**
 * Parses a 2xx body as JSON. The function wraps a malformed-JSON failure in a
 * {@link ValidationError} from the error taxonomy (B1041(2)).
 *
 * On the success path, a malformed body is a server contract violation. The native `JSON.parse`
 * throws a raw `SyntaxError`. This error is OUTSIDE the `AtlassianError` hierarchy. Thus it escapes
 * any `catch (e) { if (e instanceof AtlassianError) … }` block in the caller code. The function
 * catches this error and throws a `ValidationError` that has the `SyntaxError` as its
 * `cause`. Thus callers get a typed error that they can catch, and the root cause stays available
 * for debugging.
 */
function parseJsonOrThrow(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new ValidationError('Failed to parse response body as JSON', { cause: error });
  }
}

/**
 * Makes an {@link ApiResponse} from a `fetch` Response that has a 2xx status and from the parsed
 * body.
 *
 * The function always puts the `rateLimit` parameter in the returned response. Give the full
 * {@link RateLimitInfo} that `parseRateLimitHeaders` returns. Each field in it is undefined if the
 * response header for that field is not there. {@link ApiResponse.rateLimit} is optional at the
 * type level, so a custom `Transport` does not have to set it at all.
 *
 * The `requestId` parameter has the request ID that the server assigned, from the response headers
 * (B011). Give `undefined` if the header is not there.
 */
export function buildApiResponse(
  response: Response,
  data: unknown,
  rateLimit: RateLimitInfo,
  requestId?: string,
): ApiResponse<unknown> {
  return {
    data,
    status: response.status,
    headers: response.headers,
    rateLimit,
    ...(requestId !== undefined ? { requestId } : {}),
  };
}

/**
 * Reads the response body as bytes, with an optional size limit (B026).
 *
 * The function enforces the limit in two stages:
 * 1. If `Content-Length` is in the response and larger than `maxBytes`, the function throws
 *    immediately and does not touch the body. This protects against responses of many GB. A read
 *    of the body only to count the bytes wastes socket time and memory.
 * 2. If not, the function reads the body to the end with `response.body.getReader()`. It adds the
 *    size of each chunk, and it cancels (`reader.cancel()`) when the total is larger than
 *    `maxBytes`. This handles chunked transfers, missing headers, and servers that give a
 *    `content-length` that is not correct.
 *
 * If `maxBytes` is `undefined`, the function uses `response.arrayBuffer()`. This is the same
 * behavior as before for callers that never set the limit.
 */
async function readBodyWithCap(response: Response, maxBytes?: number): Promise<Uint8Array> {
  if (maxBytes === undefined) {
    return new Uint8Array(await response.arrayBuffer());
  }

  // Status is captured eagerly so a hostile error-path body that overflows
  // still tells the caller it came from (say) a 502 — see the
  // ResponseTooLargeError JSDoc.
  const status = response.status;

  // Stage 1: cheap header pre-check.
  const declared = parseContentLength(response.headers.get('content-length'));
  if (declared !== undefined && declared > maxBytes) {
    // Best-effort cancel of the still-undrained body so the underlying socket
    // can be released for connection reuse instead of being held open until
    // the runtime garbage-collects the dangling stream (PR #21 review).
    // Swallow rejections: a buggy stream that fails to cancel must not mask
    // the ResponseTooLargeError contract.
    await cancelBodyQuietly(response.body);
    throw new ResponseTooLargeError(maxBytes, status);
  }

  const body = response.body;
  /* c8 ignore start — fetch always populates `body` for non-204 responses;
     defensive fallback in case a custom transport substitutes a degenerate
     Response shape. */
  if (body === null) {
    const buf = new Uint8Array(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new ResponseTooLargeError(maxBytes, status);
    }
    return buf;
  }
  /* c8 ignore stop */

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      /* c8 ignore next — fetch never yields `{ done: false, value: undefined }`
         in practice; defensive against a custom ReadableStream implementation
         that violates the spec. */
      if (value === undefined) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        // Release the socket promptly instead of keeping it open while the
        // server pushes bytes we will never read. `cancel()` rejections from
        // buggy custom streams must not mask the ResponseTooLargeError
        // contract — swallow them quietly (PR #21 review).
        try {
          await reader.cancel();
        } catch {
          /* best-effort: surfacing this rejection would replace the
             documented overflow signal with an unrelated stream error. */
        }
        throw new ResponseTooLargeError(maxBytes, status);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  // Concatenate once at the end — cheaper than growing a single buffer per
  // chunk, and bounded by `maxBytes` in the worst case.
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Reads the response body as a UTF-8 string, with an optional size limit.
 *
 * The function decodes with {@link TextDecoder} after the byte read with the limit. Thus multi-byte
 * sequences that are divided across chunks are put together correctly.
 */
async function readBodyAsText(response: Response, maxBytes?: number): Promise<string> {
  if (maxBytes === undefined) {
    return await response.text();
  }
  const bytes = await readBodyWithCap(response, maxBytes);
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * A best-effort `ReadableStream.cancel()` that never throws. The code uses it to release the
 * socket of a body that nobody reads. The two uses are the content-length fast-fail path before the
 * function throws `ResponseTooLargeError`, and the transport when it follows a redirect itself. A
 * custom stream that has a defect can reject when the function cancels it. This must not hide the
 * documented overflow contract (PR #21 review).
 */
export async function cancelBodyQuietly(body: ReadableStream<Uint8Array> | null): Promise<void> {
  if (body === null) return;
  try {
    await body.cancel();
  } catch {
    /* swallow: best-effort socket release. */
  }
}

/**
 * Parses a `Content-Length` response header value into a non-negative finite integer.
 *
 * The function returns `undefined` for a header that is missing, malformed, or not finite. The
 * header is advisory. Thus a value that the function cannot interpret correctly goes to the
 * stream-tally enforcement path.
 */
function parseContentLength(value: string | null): number | undefined {
  if (value === null) return undefined;
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  // Reject anything that isn't a bare unsigned decimal integer — RFC 9110
  // §8.6 forbids the leading sign / whitespace / multiple values.
  if (!/^\d+$/.test(trimmed)) return undefined;
  const n = Number(trimmed);
  /* c8 ignore next — the bare-decimal regex above guarantees a non-negative
     integer; this branch is defence-in-depth against JS Number coercion
     edge cases (e.g. precision loss on values past Number.MAX_SAFE_INTEGER
     still keeps `isFinite`+`isInteger` true, but a future regex tweak that
     widens the input could re-open this gap). */
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return undefined;
  return n;
}
