import type { RequestOptions } from './types.js';
import { ValidationError } from './errors.js';
import { hostMatchesExact } from './atlassian-hosts.js';

/**
 * Resolves a request path against the base URL and applies the query parameters.
 *
 * An absolute path (a path that starts with `https://`) does not go through the concatenation with
 * `baseUrl`. The resources pass full URLs for the `agile/1.0` cross-API call. If `allowedHosts` is
 * provided, the host of the absolute URL MUST be on the allowlist. If the host is not on the
 * allowlist, the function throws a `ValidationError` BEFORE the transport sends the request. If an
 * attacker controls `path`, this check prevents a send of the configured `Authorization` header to
 * a host that is not allowed (B021).
 *
 * If `allowedHosts` is supplied, the function always rejects an `http://` absolute path. This
 * applies also if the host is allowed, because a downgrade to plaintext HTTP exposes the header
 * that has the credential on the network. This agrees with the HTTPS-only constraint that
 * {@link resolveConfig} enforces for `baseUrl` itself.
 *
 * The function adds a relative path to `baseUrl` without a change. Thus the caller must supply the
 * leading slash. The function drops query values of `undefined`. Thus an optional flag does not
 * make an empty `?foo=` pair.
 *
 * The function compares only the host name and ignores uppercase and lowercase differences. It
 * compares the `hostname` of the absolute URL (no port and no userinfo) with each entry in
 * `allowedHosts`. The configuration step REJECTS an entry that has a port (PR review of [[B034]]).
 * Thus an entry such as `host:443` cannot authorize `host:8443` without an indication. Atlassian
 * Cloud always uses the implicit 443 port. Because the policy has no ports, a port-scoped
 * allowlist cannot become a host-wide allowlist.
 *
 * @param allowedHosts - If provided, an absolute path must resolve to one of these hosts
 *   (case-insensitive, hostname-only). If omitted, the function does not check the host. Legacy
 *   callers continue to operate. The transport always passes the resolved list.
 */
export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, string | number | boolean | undefined>>,
  allowedHosts?: readonly string[],
): string {
  const isHttps = path.startsWith('https://');
  const isHttp = path.startsWith('http://');
  const isAbsolute = isHttps || isHttp;

  if (isHttp && allowedHosts !== undefined) {
    // PR review: render only scheme + host so a userinfo / query string /
    // bearer token smuggled into `path` does not leak into logs aggregators
    // when the validation error is caught and logged.
    throw new ValidationError(
      `Refusing to send request to ${renderOriginForError(path)}: absolute http:// URLs would downgrade ` +
        `the auth header to plaintext transport. Use https:// or a relative path.`,
    );
  }

  const url = isAbsolute ? new URL(path) : new URL(`${baseUrl}${path}`);

  // PR review (round 3): allowedHosts MUST be enforced on the FINAL
  // constructed URL — NOT just for absolute paths. A relative `path`
  // like `@evil.example/steal` concatenates to
  // `https://allowed.atlassian.net@evil.example/steal`, and `new URL`
  // parses the prefix as USERINFO and the actual host as `evil.example`.
  // The old `isAbsolute && allowedHosts !== undefined` gate skipped the
  // allowlist for that case, sending the `Authorization` header to the
  // attacker-controlled host. Always assert on the final hostname.
  //
  // The hostname check below also catches the absolute-https case, so
  // the explicit `isAbsolute` branch above is no longer needed.
  if (allowedHosts !== undefined) {
    assertHostAllowed(url.hostname, allowedHosts);
    // PR review (round 4): even with a hostname match, refuse non-default
    // ports. `allowedHosts` entries are forbidden from carrying ports
    // (config.ts validation), so callers have no way to authorise a
    // specific non-default port. Without this guard,
    // `https://allowed.example:8443/...` is treated identically to
    // `https://allowed.example/...` — and the `:8443` endpoint may be a
    // completely different service (admin console, debug listener, etc.)
    // running on the same host. `URL.port` is empty for default-scheme
    // ports (443 for https, 80 for http), so the comparison is simply
    // "is `url.port` empty?".
    assertDefaultPort(url);
  }

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

/**
 * Resolves a redirect `Location` against the URL that received it. The function applies to the
 * target the same policy that {@link buildUrl} applies to the request that got the redirect:
 * HTTPS, a host on `allowedHosts`, and the default port. The function also rejects a target that
 * has a username or a password. `fetch` cannot request such a URL. The userinfo is a credential
 * that the server chose, so the function does not follow the URL and does not show the credential.
 *
 * @returns The absolute target URL.
 * @throws {ValidationError} If `location` does not parse or the target fails one of those checks.
 *   The error never contains the raw `location`.
 */
export function resolveRedirectTarget(
  location: string,
  from: string,
  allowedHosts: readonly string[],
): string {
  let url: URL;
  try {
    url = new URL(location, from);
  } catch {
    throw new ValidationError('Refusing to follow a redirect: Location is not a valid URL');
  }
  if (url.protocol !== 'https:') {
    throw new ValidationError(
      `Refusing to follow a redirect to ${url.protocol}//${url.hostname}: only https:// targets are accepted.`,
    );
  }
  if (url.username !== '' || url.password !== '') {
    throw new ValidationError(
      `Refusing to follow a redirect to https://${url.hostname}: the Location carries a username or password.`,
    );
  }
  assertHostAllowed(url.hostname, allowedHosts);
  assertDefaultPort(url);
  return url.href;
}

function assertHostAllowed(hostname: string, allowedHosts: readonly string[]): void {
  if (hostMatchesExact(hostname, allowedHosts)) return;
  throw new ValidationError(
    `Refusing to send request to ${hostname}: host is not on the allowedHosts list. ` +
      `Attaching the configured Authorization header to a foreign host would leak credentials.`,
  );
}

/**
 * Rejects a port that is not the default port on the resolved URL. `URL.port` is the empty string
 * for the default port of the URL scheme (443 for https, 80 for http). For other ports, it has a
 * value that is not empty. An entry of `allowedHosts` cannot have a port (PR review of round 3).
 * Thus you can authorize a port that is not the default port only if you weaken the allowlist to
 * "any port on this host". This check prevents that weakening (PR review of round 4).
 */
function assertDefaultPort(url: URL): void {
  if (url.port === '') return;
  throw new ValidationError(
    `Refusing to send request to ${url.hostname}:${url.port}: only default ports ` +
      `(443 for https) are accepted when allowedHosts is enforced. A non-default ` +
      `port may route to a different service running on the same host; ` +
      `re-host the endpoint or proxy via a default-port name.`,
  );
}

/**
 * Returns a `scheme://host` string of an absolute URL string. This string is safe for a log. The
 * validation error for an http downgrade uses this function. Thus a log does not receive a
 * userinfo segment (`http://user:pw@…`) or a query string (`?token=…`) that is in `path`. This
 * applies when the code catches the thrown error and serializes it.
 *
 * The code calls this function only with an `http://` path. The https branch above does
 * not get to this code. Thus the fallback for input that is not correct uses the literal `http://`
 * prefix.
 */
function renderOriginForError(path: string): string {
  try {
    const parsed = new URL(path);
    return `${parsed.protocol}//${parsed.hostname}`;
  } catch {
    return 'http://<unparseable>';
  }
}

/**
 * B035: The names that show that the *next* path segment has a credential (for example,
 * `/auth/AAAA-real-token-BBBB/refresh`). The code compares a name with the full segment and
 * ignores uppercase and lowercase differences. Thus `/code/SPACE-1` (a Jira issue key) stays the
 * same, because `code` is not in the set.
 */
const SENSITIVE_SEGMENT_NAMES: ReadonlySet<string> = new Set([
  'token',
  'key',
  'secret',
  'auth',
  'password',
  'pwd',
  'apikey',
  'api_key',
  'access_token',
  'refresh_token',
  'bearer',
  'jwt',
  'assertion',
  'client_secret',
  'signature',
  'sig',
  'jsessionid',
  'sid',
  'session',
]);

/**
 * B035: The marker names that the code redacts in the `name=VALUE` pattern in any part of a path
 * segment. This includes the query-style markers in the path AND the matrix parameters
 * (`;jsessionid=ABC`), because the regex does not examine the separator before `name=`.
 */
const SENSITIVE_MARKER_REGEX =
  /(token|key|secret|auth|password|pwd|apikey|api_key|access_token|refresh_token|bearer|jwt|assertion|client_secret|signature|sig|jsessionid|sid|session)=([^/&;?#]+)/gi;

/**
 * B035: The shape of the JWT compact serialization. It is three base64url segments with dots
 * between them. The first segment starts with `eyJ` (the base64 of `{"`, the canonical start of a
 * JWT header). This catches bearer JWTs that someone put in the path by mistake, also if the path
 * has no `name=` marker. The risk of a false positive is very small, because Atlassian opaque IDs
 * are not base64-shaped and never start with `eyJ`.
 *
 * The regex matches the longest runs of segments that have dots between them. Then
 * {@link redactJwtShapes} searches in each run. If you use `/eyJ[A-Za-z0-9_-]+\.…/g` directly, it
 * scans the remaining part of a run again from each `eyJ` in the run. This is quadratic on a long
 * run of `eyJ`.
 */
const DOT_CHAIN_REGEX = /[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*/g;

/**
 * B035: The `user:pass@host` userinfo in an absolute URL. When the URL parses, the code resolves it
 * with `new URL(...).pathname`, which drops the userinfo. This regex protects the fallback
 * branch that the code uses if URL parsing throws on malformed input. Thus the code also redacts
 * the credentials in a broken URL that it writes to a log.
 */
const USERINFO_REGEX = /\/\/[^/@\s]+@/g;

function redactSensitiveMarkers(value: string): string {
  return value.replace(SENSITIVE_MARKER_REGEX, '$1=***');
}

/**
 * Replaces each `eyJ<run>.<run>.<run>` with `***.jwt.***`. The output is the same as the output of
 * `value.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, …)`, but the function runs
 * in linear time. A match starts at the first `eyJ` of a run that has a character after it. The
 * match takes that run and the next two runs in full, and the scan continues after them.
 */
function redactJwtShapes(value: string): string {
  return value.replace(DOT_CHAIN_REGEX, (chain) => {
    const runs = chain.split('.');
    const out: string[] = [];
    for (let i = 0; i < runs.length; i++) {
      const run = runs[i] as string;
      const at = run.indexOf('eyJ');
      if (i + 2 < runs.length && at !== -1 && at + 3 < run.length) {
        out.push(`${run.slice(0, at)}***.jwt.***`);
        i += 2;
      } else {
        out.push(run);
      }
    }
    return out.join('.');
  });
}

function redactSensitiveSegments(pathname: string): string {
  return pathname
    .split('/')
    .map((segment, index, segments) => {
      const previousSegment = segments[index - 1]?.toLowerCase();
      if (previousSegment !== undefined && SENSITIVE_SEGMENT_NAMES.has(previousSegment)) {
        return '***';
      }
      return redactJwtShapes(redactSensitiveMarkers(segment));
    })
    .join('/');
}

/**
 * Returns a version of `path` that is safe for a log.
 *
 * The function does these actions:
 * - It removes the query string (a query string can have filter values or cursors).
 * - It replaces the segment after a sensitive name (for example `token`, `password`,
 *   `jsessionid`) with `***`.
 * - It rewrites `name=…`-style markers anywhere in the path or in the matrix parameters
 *   (`;jsessionid=…`).
 * - It redacts JWT compact-serialization values (`eyJ…`).
 * - It removes the `user:pass@host` userinfo from the fallback branch.
 *
 * If the input does not parse as a URL, the function uses a best-effort pathname. Thus the
 * function never throws when you log a path.
 *
 * @see [[B035]] for the full marker list and the explanation.
 */
export function sanitizePathForLogging(path: string): string {
  try {
    const parsedUrl = new URL(path, 'http://localhost');
    return redactSensitiveSegments(parsedUrl.pathname);
  } catch {
    const noUserinfo = path.replace(USERINFO_REGEX, '//');
    return redactSensitiveSegments(stripQueryAndFragment(noUserinfo));
  }
}

/**
 * Cuts `value` at its query or fragment, with the same result as
 * `value.replace(/[?#].*$/, '')`, but in linear time. That regex backtracks quadratically on a
 * long run of `?` that ends in a line break. `.` stops at a line terminator and `$` matches only
 * at the end. Thus the cut is at the first `?` or `#` after the last line terminator. If none
 * follows the last line terminator, the function cuts nothing.
 */
function stripQueryAndFragment(value: string): string {
  let cut = -1;
  for (let i = value.length - 1; i >= 0; i--) {
    const char = value[i];
    if (char === '\n' || char === '\r' || char === '\u2028' || char === '\u2029') break;
    if (char === '?' || char === '#') cut = i;
  }
  return cut === -1 ? value : value.slice(0, cut);
}

/**
 * The request header names (lowercase) that callers MUST NOT supply in `RequestOptions.headers`.
 * The transport authenticates only with `config.auth`. Each header in this list can override that
 * identity or can put a different identity in the request (B029):
 *
 * - `authorization` — the primary header for the credential. It is reserved for the
 *   authentication provider.
 * - `proxy-authorization` — HTTP proxies forward it without a change, and it can authenticate to
 *   upstream servers.
 * - `cookie` — Atlassian endpoints for a browser context accept session cookies. Thus this header
 *   can add an identity that the caller chose.
 * - `set-cookie` — it has no meaning in a request, but the transport blocks it as a protection.
 * - `x-atlassian-websudo` — the Atlassian admin sudo mode. It is reserved for an explicit opt-in.
 */
const FORBIDDEN_CALLER_HEADERS: ReadonlySet<string> = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-atlassian-websudo',
]);

/**
 * Merges the request headers of the caller with the headers of the authentication provider.
 *
 * The function removes the caller headers that carry authentication
 * ({@link FORBIDDEN_CALLER_HEADERS}, all case-insensitive). Thus a caller with a configuration that
 * is not correct cannot override the configured authentication or add a different credential. The
 * function keeps other custom headers (for example `X-Atlassian-Token`). The headers of the
 * authentication provider replace the headers of the caller, so they always have priority.
 *
 * If an authentication middleware in the chain sets `authorizationOverride` (with
 * {@link RequestOptions.authorizationOverride}), the function applies the value AFTER the header of
 * the authentication provider. Thus the transport sends the refreshed or signed credential (#243).
 * Before the transport calls this function, it resolves the value with
 * {@link resolveAuthorizationOverride}. The value comes from a middleware in the chain, so the
 * transport trusts it. It is different from the caller `Authorization` header, which the function
 * removes. Thus the protection of B029 stays, and the middleware of the SDK continues to operate.
 *
 * The function sets `Accept: application/json` as a default. A caller `Accept` header (matched
 * case-insensitively) can replace it. The function applies `Content-Type:
 * application/json` (when `withJsonBody` is `true`) after the merge, and a caller cannot replace
 * it. If `binaryContentType` is set (raw `Blob` upload), the function applies it as
 * `Content-Type`, and not the JSON type. HTTP header names are case-insensitive. Thus the function
 * drops the caller variants that collide with these headers that the SDK controls. Then `fetch`
 * does not merge two keys that have different uppercase or lowercase letters into one value that
 * has commas.
 *
 * @param callerHeaders - The headers from the {@link RequestOptions.headers} property.
 * @param authHeaders - The headers that the configured `AuthProvider` returns.
 * @param withJsonBody - If `true`, the function sets `Content-Type: application/json`.
 *   If the request body is FormData, use false, so that the runtime sets the multipart boundary.
 * @param binaryContentType - If set, the function applies it as the `Content-Type` for a
 *   raw binary (`Blob`) upload body.
 */
export function buildHeaders(
  callerHeaders: Readonly<Record<string, string>> | undefined,
  authHeaders: Readonly<Record<string, string>>,
  withJsonBody: boolean,
  binaryContentType?: string,
  authorizationOverride?: string,
): Record<string, string> {
  const forcesContentType = withJsonBody || binaryContentType !== undefined;
  const safeHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(callerHeaders ?? {})) {
    const lower = key.toLowerCase();
    if (FORBIDDEN_CALLER_HEADERS.has(lower)) {
      continue;
    }
    // HTTP header names are case-insensitive, but a plain object keyed by
    // differing cases keeps both entries; `fetch` then merges them into one
    // comma-joined value. Drop any caller variant that collides with a header
    // the library forces below so the canonical value is the only one.
    if (forcesContentType && lower === 'content-type') {
      continue;
    }
    safeHeaders[key] = value;
  }
  // Only default `Accept` when the caller did not supply one in any casing,
  // so a caller `accept` overrides the default instead of merging with it.
  const callerSetsAccept = Object.keys(safeHeaders).some((key) => key.toLowerCase() === 'accept');
  const headers: Record<string, string> = {
    ...(callerSetsAccept ? {} : { Accept: 'application/json' }),
    ...safeHeaders,
    ...authHeaders,
  };
  // A credential set by the library's own auth middleware overrides the
  // configured auth provider (#243). Caller `Authorization` was already
  // stripped above, so only an in-chain middleware can reach this.
  if (authorizationOverride !== undefined) {
    headers['Authorization'] = authorizationOverride;
  }
  if (withJsonBody) {
    headers['Content-Type'] = 'application/json';
  } else if (binaryContentType !== undefined) {
    headers['Content-Type'] = binaryContentType;
  }
  return headers;
}

/**
 * The result of {@link buildFetchBody}.
 *
 * `body` is the value that the function passes to `fetch`. `withJsonBody` shows if the caller is
 * to set `Content-Type: application/json` with {@link buildHeaders}. The function sets
 * `binaryContentType` if the body is a raw `Blob`, so that {@link buildHeaders} can apply the
 * correct `Content-Type`.
 */
export interface FetchBody {
  readonly body: FormData | Blob | string | undefined;
  readonly withJsonBody: boolean;
  readonly binaryContentType?: string;
}

/**
 * Resolves `RequestOptions.body`, `formData`, and `binaryBody` into a body for `fetch`.
 *
 * `body`, `formData`, and `binaryBody` are mutually exclusive. If a caller gives more than one of
 * them, the function throws {@link ValidationError}. The function does not change FormData, so the
 * runtime sets the multipart boundary. The function serializes objects with `JSON.stringify`. The
 * function does not change `binaryBody` (`Blob`), so the runtime sends the raw bytes with the
 * declared `Content-Type` of the Blob.
 */
export function buildFetchBody(options: RequestOptions): FetchBody {
  const setCount =
    (options.formData !== undefined ? 1 : 0) +
    (options.body !== undefined ? 1 : 0) +
    (options.binaryBody !== undefined ? 1 : 0);
  if (setCount > 1) {
    throw new ValidationError(
      'RequestOptions.formData, body, and binaryBody are mutually exclusive',
    );
  }

  if (options.formData !== undefined) {
    return { body: options.formData, withJsonBody: false };
  }
  if (options.binaryBody !== undefined) {
    const ct = options.binaryBody.type !== '' ? options.binaryBody.type : undefined;
    return { body: options.binaryBody, withJsonBody: false, binaryContentType: ct };
  }
  if (options.body !== undefined) {
    return { body: JSON.stringify(options.body), withJsonBody: true };
  }
  return { body: undefined, withJsonBody: false };
}
