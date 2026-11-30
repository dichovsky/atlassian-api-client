import type { ApiResponse, Middleware, RequestOptions } from './types.js';
import { AuthenticationError, HttpError, ValidationError } from './errors.js';
import {
  DEFAULT_ATLASSIAN_OAUTH_TOKEN_HOSTS,
  hostMatchesExact,
  isInvalidBareHostChar,
} from './atlassian-hosts.js';
import { nextWithAuthorizationOverride } from './auth-identity.js';
import { isNotRetryable, sleepWithAbort } from './retry.js';

/** The default OAuth 2.0 3LO token endpoint URL for Atlassian Cloud. */
const DEFAULT_OAUTH_TOKEN_ENDPOINT = 'https://auth.atlassian.com/oauth/token';

/** The tokens that the OAuth 2.0 token endpoint returns. */
export interface OAuthTokens {
  /** The new access token. */
  readonly accessToken: string;
  /** The new refresh token, or the same refresh token as before. */
  readonly refreshToken: string;
  /** The number of seconds before the access token expires, if the server gives it. */
  readonly expiresIn?: number;
  /** The token type. The value is usually `"Bearer"`. */
  readonly tokenType?: string;
}

/** The configuration of the OAuth 2.0 token refresh middleware. */
export interface OAuthRefreshConfig {
  /** The initial access token. The middleware sets it as `Authorization: Bearer <token>`. */
  readonly accessToken: string;
  /** The refresh token. The middleware uses it to get a new access token after a 401 response. */
  readonly refreshToken: string;
  /** The OAuth 2.0 client ID. */
  readonly clientId: string;
  /** The OAuth 2.0 client secret. */
  readonly clientSecret: string;
  /**
   * The token endpoint URL.
   *
   * SECURITY (B036): The host of this URL receives the OAuth credential set (`refresh_token` +
   * `client_id` + `client_secret`) on each refresh. By default, the middleware accepts only
   * `auth.atlassian.com`. To accept a different host, you must give it in
   * {@link OAuthRefreshConfig.allowedTokenEndpointHosts}. That list replaces the default list. The
   * middleware rejects a misconfigured token endpoint, for example from a spelling error, a
   * poisoned environment variable, or a social-engineered configuration pull request. It throws
   * `ValidationError` when the caller constructs the middleware. The error occurs before the
   * middleware sends a request, so the first 401 response cannot leak credentials to an attacker.
   * This is the defense-in-depth pair of `ClientConfig.allowedHosts` (B034). The auth host has a
   * separate allowlist because the threat models are different. This is a decision of the
   * architecture.
   *
   * The URL must also use the default port of the scheme. It must have no userinfo. For example,
   * `https://auth.atlassian.com:8443/…` and `https://user:pw@auth.atlassian.com/…`
   * each pass the hostname check, but they send credentials to a place that the allowlist never
   * approved. The middleware rejects each of these URLs.
   *
   * @default 'https://auth.atlassian.com/oauth/token'
   */
  readonly tokenEndpoint?: string;
  /**
   * The allowlist of hosts for {@link OAuthRefreshConfig.tokenEndpoint}. Give this property for
   * self-hosted IdPs, proxied auth endpoints, or staging environments. If you give it, this list
   * REPLACES (does not add to) the default `['auth.atlassian.com']`. `ClientConfig.allowedHosts`
   * replaces its default in the same way, so the result is easy to know.
   *
   * Each entry must be a bare host (lowercase, no port, no path, no whitespace or control
   * characters). An entry that has a port, a path, whitespace, or a control character causes an
   * error when the caller constructs the middleware. The host comparison ignores the difference
   * between uppercase and lowercase letters.
   */
  readonly allowedTokenEndpointHosts?: readonly string[];
  /**
   * The `fetch` function that sends requests to the token endpoint. The default is the global
   * `fetch`. Supply this property to send token-endpoint requests through a proxy or a custom
   * dispatcher. The function must obey `redirect: 'manual'`, because the refresh never follows a
   * redirect.
   */
  readonly fetch?: typeof fetch;
  /**
   * A function that the middleware calls after a successful token refresh, so that the caller can
   * keep the new tokens.
   */
  readonly onTokenRefreshed?: (tokens: OAuthTokens) => void | Promise<void>;
  /**
   * The upper limit, in milliseconds, of a random jitter. The middleware applies the jitter to the
   * retry of each request that waits for the refresh. The default is `100`. The value `0` disables
   * the jitter. Then the middleware operates as in earlier versions: it sends the retries of all
   * the waiting requests in the same tick.
   *
   * STABILITY (B016): If N concurrent requests share one refresh that is in progress, the refresh
   * deduplication sends one token request, not N. But it still gives N retried API requests that
   * all start at the same time when the refresh completes. This burst of retries after the refresh
   * can trigger upstream rate limits again. It can also push a backend that just recovered over
   * its capacity again. The middleware spreads the retries across `[0, retryJitterMs)`. This
   * flattens the burst, and the delay is too small to notice.
   *
   * The value must be a non-negative finite number. If it is not, the middleware throws
   * `ValidationError` when the caller constructs it.
   */
  readonly retryJitterMs?: number;
  /**
   * The time, in milliseconds, in which the middleware keeps a refresh **failure** after the
   * refresh settles. In this time, the middleware throws the kept failure again and does not send a
   * new token request. The default is `1000`. The value `0` disables the cooldown. Then the
   * middleware operates as in earlier versions: it starts a new refresh on each 401 response.
   *
   * STABILITY (B016): Without a cooldown, an outage of the auth server causes a loop without a
   * limit. Each incoming request gets a 401 response and starts a new refresh. The refresh fails,
   * the next request gets a 401 response, and the loop repeats. The cooldown limits the
   * refreshes, so there is about one refresh attempt for each `failureCooldownMs`. All the
   * requests that wait at the time of the failure share the rejection of the same refresh that is
   * in progress (there is no fanout, for any value of this property). The cooldown protects
   * against the *next* wave of 401 responses after the failure has settled.
   *
   * The error that the middleware throws again is the original refresh failure (for example the
   * underlying `OAuthError`). This keeps the root cause, so that a person can find the cause of
   * the problem.
   *
   * The value must be a non-negative finite number. If it is not, the middleware throws
   * `ValidationError` when the caller constructs it.
   */
  readonly failureCooldownMs?: number;
}

/**
 * The SDK throws this error if the token refresh request itself fails.
 *
 * This class extends {@link HttpError}. Because of this, the retry logic of the transport can treat
 * a retryable status of the token endpoint (429, 500, 502, 503, or 504) in the same way as that
 * status in any other response. If the constructor gets no refresh status, `status` is 0 and
 * `refreshStatus` is undefined. `isRetryableStatus` classifies this as not retryable. The SDK
 * always gives the status of the token endpoint response to the constructor. For example, if a 2xx
 * response has no access token, the error has the status of that 2xx response.
 */
export class OAuthError extends HttpError {
  /** The HTTP status that the token endpoint returns, if there is one. */
  readonly refreshStatus?: number;

  constructor(message: string, refreshStatus?: number, options?: ErrorOptions) {
    super(message, refreshStatus ?? 0, undefined, options, 'OAUTH_ERROR');
    this.name = 'OAuthError';
    this.refreshStatus = refreshStatus;
  }
}

/**
 * Constructs a middleware that refreshes an OAuth 2.0 access token after a 401 response.
 *
 * The middleware does these steps:
 * 1. It sets `Authorization: Bearer <token>` on each outgoing request.
 * 2. If it gets a 401 {@link AuthenticationError}, it calls the token endpoint with the refresh
 *    token.
 * 3. It retries the original request once with the new access token. There is one exception. If
 *    the 401 is for the GET that follows a 303 response to a write request (or a 301/302 response
 *    to a POST request), the middleware throws the error again. It does not refresh the token and
 *    does not send the request again. This is because it is possible that the server already
 *    applied the write request.
 * 4. It calls {@link OAuthRefreshConfig.onTokenRefreshed}, so that the caller can keep the new
 *    tokens.
 *
 * SECURITY (B036): The middleware validates `tokenEndpoint` against the host allowlist when the
 * caller constructs it. A token endpoint that is not correct fails early, BEFORE the first 401
 * can leak credentials to an attacker-controlled host.
 */
export function createOAuthRefreshMiddleware(config: OAuthRefreshConfig): Middleware {
  // Fail fast: assert the token endpoint host is on the allowlist before any
  // HTTP traffic. Direct callers of `fetchRefreshedTokens` get the same check
  // lazily inside that function (defence-in-depth).
  validateTokenEndpoint(config.tokenEndpoint, config.allowedTokenEndpointHosts);

  const retryJitterMs = resolveNonNegFiniteNumber(config.retryJitterMs, 100, 'retryJitterMs');
  const failureCooldownMs = resolveNonNegFiniteNumber(
    config.failureCooldownMs,
    1000,
    'failureCooldownMs',
  );

  let currentTokens: OAuthTokens = {
    accessToken: config.accessToken,
    refreshToken: config.refreshToken,
  };
  let refreshPromise: Promise<OAuthTokens> | null = null;
  // Tracks the most recent settled-failure of the token refresh. Cleared on
  // any successful refresh OR after the cooldown elapses. Read on each 401
  // BEFORE deciding whether to spawn a new refresh.
  let lastFailure: { readonly error: unknown; readonly at: number } | null = null;

  return async (options: RequestOptions, next) => {
    try {
      return await sendWithBearerToken(options, currentTokens.accessToken, next);
    } catch (error) {
      if (!(error instanceof AuthenticationError)) throw error;
      // A 401 on the GET a write was redirected to: the server may have applied
      // the write, so sending it again with a fresh token could apply it twice.
      if (isNotRetryable(error)) throw error;

      // Cooldown gate: replay the cached refresh error without firing a new
      // token exchange. Suppresses the post-failure storm when an outage
      // would otherwise drive one refresh attempt per incoming request.
      if (failureCooldownMs > 0 && lastFailure !== null) {
        if (Date.now() - lastFailure.at < failureCooldownMs) {
          throw lastFailure.error;
        }
        lastFailure = null;
      }

      // Deduplicate concurrent refresh calls — only one token exchange runs
      // at a time. Concurrent waiters share both the success token AND any
      // rejection (the .catch records lastFailure once before re-throwing to
      // every awaiter). When the cooldown is disabled (failureCooldownMs ===
      // 0) the .catch skips the assignment so we don't retain an error that
      // will never be consulted.
      if (refreshPromise === null) {
        refreshPromise = fetchRefreshedTokens(config, currentTokens.refreshToken)
          .then(async (tokens) => {
            currentTokens = tokens;
            // B1041(5): the token exchange has SUCCEEDED — `currentTokens` is
            // now valid. `onTokenRefreshed` is a best-effort persistence side
            // effect, so a throw from a user callback must NOT convert this
            // successful refresh into a rejection. Doing so would (a) fail every
            // concurrent awaiter even though the new token is good, and (b)
            // record a bogus `lastFailure`, blocking valid refreshes for the
            // whole cooldown window. Isolate the callback in its own try/catch
            // so its error never reaches the shared `refreshPromise` state.
            if (config.onTokenRefreshed !== undefined) {
              try {
                await config.onTokenRefreshed(tokens);
              } catch {
                // Swallowed deliberately: the refresh is authoritative. A
                // persistence failure is the caller's concern to handle inside
                // their own callback; it must not poison the refresh single-flight.
              }
            }
            lastFailure = null;
            return tokens;
          })
          .catch((err: unknown) => {
            if (failureCooldownMs > 0) {
              lastFailure = { error: err, at: Date.now() };
            }
            throw err;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newTokens = await refreshPromise;

      // Stagger post-refresh retries to avoid stampeding the API the moment
      // the shared refresh resolves. `sleepWithAbort` is shared with the
      // retry loop (`src/core/retry.ts`) so abort semantics — listener
      // cleanup, `signal.reason` normalisation — stay consistent across the
      // codebase. Skipped entirely when the computed delay is 0 (jitter
      // disabled via `retryJitterMs: 0`, or the rare `Math.random() === 0`
      // draw) so we don't schedule a no-op `setTimeout(_, 0)`.
      const jitterMs = Math.random() * retryJitterMs;
      if (jitterMs > 0) {
        await sleepWithAbort(jitterMs, options.signal);
      }

      return sendWithBearerToken(options, newTokens.accessToken, next);
    }
  };
}

/**
 * Validates a non-negative finite number property of `OAuthRefreshConfig`. The code uses the
 * function for `retryJitterMs` and for `failureCooldownMs`. The function accepts `0`. This value
 * disables the feature, as the documentation says. A negative number, `NaN`, `Infinity`, and a
 * value that is not a number at runtime cause `ValidationError`.
 */
function resolveNonNegFiniteNumber(
  value: number | undefined,
  dflt: number,
  fieldName: string,
): number {
  if (value === undefined) return dflt;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative finite number`);
  }
  return value;
}

function sendWithBearerToken(
  options: RequestOptions,
  token: string,
  next: (options: RequestOptions) => Promise<ApiResponse<unknown>>,
): Promise<ApiResponse<unknown>> {
  // Set the trusted in-chain override (not `headers.Authorization`, which the
  // transport strips as a caller header) so the refreshed token reaches the
  // wire (#243). The field holds a reference, not the token, so a later
  // middleware that logs the options cannot print it.
  return nextWithAuthorizationOverride(options, `Bearer ${token}`, next);
}

/**
 * Sends a request to the token endpoint with the refresh token and returns new
 * {@link OAuthTokens}. The module exports this function for direct use, for example for a
 * proactive token refresh.
 *
 * SECURITY (B036): The function validates the host of `tokenEndpoint` against the allowlist.
 * `createOAuthRefreshMiddleware` also does this check when the caller constructs the middleware,
 * and this function does the check again. Because of this, a caller that calls this exported
 * function directly (for example a proactive refresh or a custom orchestration) also gets the
 * protection against credential leaks.
 */
export async function fetchRefreshedTokens(
  config: Pick<
    OAuthRefreshConfig,
    'clientId' | 'clientSecret' | 'tokenEndpoint' | 'fetch' | 'allowedTokenEndpointHosts'
  >,
  refreshToken: string,
): Promise<OAuthTokens> {
  const endpoint = validateTokenEndpoint(config.tokenEndpoint, config.allowedTokenEndpointHosts);

  const doFetch = config.fetch ?? fetch;
  const response = await doFetch(endpoint, {
    method: 'POST',
    // A 307/308 would replay client_secret and refresh_token to whatever host
    // `Location` names, past the allowlist checked above. Never follow: a 3xx
    // is not `ok`, so it fails below as an OAuthError carrying its status.
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: refreshToken,
    }),
  });

  const rawText = await response.text().catch(() => '');
  let body: unknown;
  try {
    body = rawText === '' ? undefined : (JSON.parse(rawText) as unknown);
  } catch {
    body = undefined;
  }

  if (!response.ok) {
    const snippet = formatBodySnippet(rawText, body, [refreshToken, config.clientSecret]);
    const detail = snippet === '' ? '' : `: ${snippet}`;
    throw new OAuthError(
      `Token refresh failed with HTTP ${response.status}${detail}`,
      response.status,
    );
  }

  if (
    body === null ||
    body === undefined ||
    typeof body !== 'object' ||
    typeof (body as Record<string, unknown>)['access_token'] !== 'string' ||
    (body as Record<string, unknown>)['access_token'] === ''
  ) {
    const snippet = formatBodySnippet(rawText, body, [refreshToken, config.clientSecret]);
    const detail = snippet === '' ? '' : `: ${snippet}`;
    throw new OAuthError(
      `Token refresh response missing access_token (HTTP ${response.status})${detail}`,
      response.status,
    );
  }

  const data = body as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  };

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresIn: data.expires_in,
    tokenType: data.token_type,
  };
}

/**
 * Validates a `tokenEndpoint` URL against the host allowlist. It returns the normalized endpoint
 * string for the later `fetch` calls. It throws `ValidationError` for these problems:
 *   - a URL that has an incorrect format
 *   - a URL scheme that is not HTTPS
 *   - a host that is not on the allowlist
 *   - embedded userinfo (`https://user:pw@host/…`)
 *   - a non-default port (`https://host:8443/…`)
 *   - `allowedTokenEndpointHosts` entries that are not correct (empty, with a port, or with
 *     whitespace, slashes, control characters, or IPv6 brackets)
 *
 * SECURITY: This function is the only place that answers the question "is this URL a legitimate
 * OAuth token endpoint?" The code calls it BOTH when the caller constructs the middleware (fail
 * fast) AND inside `fetchRefreshedTokens` (defense-in-depth for direct callers). The OAuth
 * refresh path is a different code path, and it does not go through the `ClientConfig.allowedHosts`
 * check of the transport (a decision of the architecture). Because of this, this function is the
 * SEPARATE allowlist for the OAuth channel that carries credentials.
 *
 * Returns `URL.href`, not the original input string. This is the normalized form: the scheme and
 * the host are in lowercase, and the default port is removed. Because of this, the later `fetch`
 * call receives the URL that the function already validated. If the original string goes into
 * logs, the canonical form is the URL that the code really used.
 *
 * The matching rules are different from the rules of `ClientConfig.allowedHosts`. This validator
 * always uses EXACT matching, for the default list and for the list that the caller supplies.
 * `allowedHosts` uses SUFFIX matching for the built-in Atlassian API suffixes (tenant
 * subdomains), but it uses exact matching for the list that the caller supplies. The OAuth
 * allowlist is stricter because the credential at risk (refresh_token + client_secret) is more
 * valuable. This is a decision of the architecture.
 */
function validateTokenEndpoint(
  configured: string | undefined,
  allowedHosts: readonly string[] | undefined,
): string {
  const endpoint = configured ?? DEFAULT_OAUTH_TOKEN_ENDPOINT;

  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    // B1041(4): never echo the raw unparseable endpoint into the error. A
    // pasted/poisoned `tokenEndpoint` may carry userinfo, a query string, or
    // an embedded credential, and these ValidationErrors are commonly logged.
    // Use a `<unparseable>` placeholder — mirrors `assertOverrideBaseUrl` in
    // transport.ts, which already redacts the same class of untrusted input.
    throw new ValidationError('tokenEndpoint is not a valid URL: <unparseable>');
  }

  if (parsed.protocol !== 'https:') {
    throw new ValidationError('tokenEndpoint must use HTTPS');
  }

  const allowlist =
    allowedHosts !== undefined ? validateAllowedTokenEndpointHosts(allowedHosts) : undefined;
  const effectiveAllowlist = allowlist ?? DEFAULT_ATLASSIAN_OAUTH_TOKEN_HOSTS;

  if (!hostMatchesExact(parsed.hostname, effectiveAllowlist)) {
    throw new ValidationError(
      `tokenEndpoint host "${parsed.hostname}" is not on the allowed token-endpoint host list ` +
        `[${effectiveAllowlist.join(', ')}]. ` +
        `Set OAuthRefreshConfig.allowedTokenEndpointHosts to opt in for self-hosted IdPs or ` +
        `proxied auth endpoints. This guard protects refresh_token + client_secret from ` +
        `leaking to a misconfigured or attacker-controlled host.`,
    );
  }

  // The transport rejects non-default ports on ANY credential-bearing URL
  // (`assertDefaultPort` in request.ts, and the mirrored check in
  // `resolveConfig`) because `:8443` on an allow-listed host may be a
  // completely different service — an admin console, a debug listener, a
  // developer's tunnel. This check was hostname-only, so
  // `https://auth.atlassian.com:8443/oauth/token` passed with the DEFAULT
  // allowlist and shipped the refresh_token + client_secret there. Those are
  // the highest-value secrets the library handles, so this path should be at
  // least as strict as the tenant-API path, not looser.
  // Userinfo is the same class of smuggling: `https://attacker:pw@auth.atlassian.com/`
  // matches the hostname check, and every refresh would then also ship a Basic
  // credential the caller never intended. Atlassian's token endpoint never uses
  // userinfo, so its presence signals a pasted or tampered URL.
  if (parsed.username !== '' || parsed.password !== '') {
    throw new ValidationError(
      `tokenEndpoint must not embed userinfo credentials: ${parsed.protocol}//${parsed.hostname}. ` +
        `Pass client credentials via clientId / clientSecret instead.`,
    );
  }

  if (parsed.port !== '') {
    throw new ValidationError(
      `tokenEndpoint must not include a non-default port: ${parsed.protocol}//${parsed.hostname}:${parsed.port}. ` +
        `A non-default port on an allow-listed host may route to a different service; ` +
        `refresh_token and client_secret must not be sent there. ` +
        `Route via the host's normal name and rely on DNS / a proxy if a non-default port is required.`,
    );
  }

  return parsed.href;
}

/**
 * Validates the `allowedTokenEndpointHosts` that the caller supplies. The rules are the same as
 * the rules of `validateAllowedHosts` in config.ts. The array must not be empty. Each string must
 * not be empty. It must not have a port, whitespace, slashes, control characters, or IPv6
 * brackets. The shared character policy is in `isInvalidBareHostChar` (atlassian-hosts.ts), so
 * that the two validators use the same rules.
 */
function validateAllowedTokenEndpointHosts(hosts: readonly string[]): readonly string[] {
  if (!Array.isArray(hosts)) {
    throw new ValidationError('allowedTokenEndpointHosts must be an array of host strings');
  }
  if (hosts.length === 0) {
    throw new ValidationError('allowedTokenEndpointHosts must contain at least one host');
  }
  for (const host of hosts) {
    if (typeof host !== 'string' || host.length === 0) {
      throw new ValidationError('allowedTokenEndpointHosts entries must be non-empty strings');
    }
    for (let i = 0; i < host.length; i++) {
      const code = host.charCodeAt(i);
      if (code === 0x3a /* : */) {
        // Targeted error first — `isInvalidBareHostChar` also rejects `:`,
        // but the user gets a clearer message via this branch.
        throw new ValidationError(
          `allowedTokenEndpointHosts entry must not include a port: "${host}". ` +
            `Atlassian's OAuth token endpoint uses the implicit 443; ` +
            `self-hosted IdPs should route via the host's normal name.`,
        );
      }
      if (isInvalidBareHostChar(code)) {
        throw new ValidationError(
          `allowedTokenEndpointHosts entry must be a bare host ` +
            `(no whitespace, slashes, or control chars): "${host}"`,
        );
      }
    }
  }
  return hosts;
}

// Any key that ends in `token` or `secret`: access_token, refreshToken, client-secret, …
const SECRET_KEY = String.raw`[\w-]*(?:token|secret)`;
// JSON `"key": "value"`. The value may hold escaped quotes or be unterminated.
const JSON_SECRET_FIELD = new RegExp(
  String.raw`("${SECRET_KEY}"\s*:\s*")(?:[^"\\]|\\[\s\S])*`,
  'gi',
);
// Form-encoded `key=value`. The lookbehind starts a match only at the start of
// a key, so a long run of word characters cannot backtrack quadratically.
const FORM_SECRET_FIELD = new RegExp(String.raw`(?<![\w-])(${SECRET_KEY}=)[^&\s"]*`, 'gi');

// RFC 6749 §5.2 error fields: the only JSON values that a snippet shows.
const OAUTH_ERROR_FIELDS: ReadonlySet<string> = new Set([
  'error',
  'error_description',
  'error_uri',
]);

/**
 * Builds a short diagnostic snippet of a token-endpoint response body. This makes sure that a
 * credential that the endpoint repeats never goes into an error message or a log.
 *
 * For a JSON object, the snippet shows the keys, but it shows only the values of the RFC 6749
 * §5.2 error fields. The function replaces each other value, and any other JSON value, with
 * `***`. For a body that is not JSON, the snippet shows the text of the body. The function
 * replaces the value of each JSON or form field that has a token or secret name. In all the shown
 * text, the function then replaces each known secret in each of its forms (raw, JSON-escaped,
 * URL- or form-encoded, any case). Last, the function truncates the snippet to 200 characters.
 */
function formatBodySnippet(raw: string, body: unknown, secrets: readonly string[]): string {
  if (raw === '') return '';
  const knownSecret = knownSecretPattern(secrets);
  // Fields go first: a known secret inside a key name would break the key match.
  const redact = (text: string): string => {
    const fields = text.replace(JSON_SECRET_FIELD, '$1***').replace(FORM_SECRET_FIELD, '$1***');
    return knownSecret === undefined ? fields : fields.replace(knownSecret, '***');
  };
  let shown: string;
  if (body === undefined) {
    shown = redact(raw);
  } else if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
    const entries = Object.entries(body).map(([key, value]) => [
      redact(key),
      OAUTH_ERROR_FIELDS.has(key) && typeof value === 'string' ? redact(value) : '***',
    ]);
    shown = JSON.stringify(Object.fromEntries(entries));
  } else {
    shown = '***';
  }
  // Again on the output: JSON.stringify can rebuild a secret that holds `\` or `"`.
  if (knownSecret !== undefined) shown = shown.replace(knownSecret, '***');
  const trimmed = shown.trim();
  if (trimmed.length <= 200) return trimmed;
  return trimmed.slice(0, 200) + '…';
}

/**
 * Returns one case-insensitive pattern for each form of each known secret. The pattern has the
 * longest forms first, so that the caller replaces a secret that contains another secret as a
 * whole. Returns `undefined` if there is no secret that is a string and is not empty (untyped JS
 * callers can pass other values).
 */
function knownSecretPattern(secrets: readonly unknown[]): RegExp | undefined {
  const forms = new Set<string>();
  for (const secret of secrets) {
    if (typeof secret !== 'string' || secret === '') continue;
    const json = JSON.stringify(secret).slice(1, -1);
    forms
      .add(secret)
      .add(json)
      .add(json.replaceAll('/', '\\/'))
      .add(new URLSearchParams([['', secret]]).toString().slice(1));
    try {
      forms.add(encodeURIComponent(secret));
    } catch {
      // A lone surrogate makes encodeURIComponent throw, which would replace
      // the OAuthError. The URLSearchParams form above still covers it.
    }
  }
  if (forms.size === 0) return undefined;
  const alternatives = [...forms]
    .sort((a, b) => b.length - a.length)
    .map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(alternatives.join('|'), 'gi');
}
