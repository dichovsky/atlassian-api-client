import type { ClientConfig, ResolvedConfig } from './types.js';
import { ValidationError } from './errors.js';
import { trimTrailingSlashes } from './path.js';
import {
  DEFAULT_ATLASSIAN_API_HOST_SUFFIXES,
  hostMatchesSuffix,
  hostMatchesExact,
  isInvalidBareHostChar,
} from './atlassian-hosts.js';

const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_RETRIES = 3;
const DEFAULT_RETRY_DELAY = 1_000;
const DEFAULT_MAX_RETRY_DELAY = 30_000;
const MAX_TIMER_DELAY = 2_147_483_647;

/**
 * Resolves the set of hosts that can receive the configured `Authorization` header. If the caller
 * gives an allowlist, the function returns it. If not, the function returns only the `baseUrl`
 * host, so the transport can send a request with an absolute URL only to the configured tenant.
 *
 * This list and the origin check of {@link buildUrl} are a defense-in-depth pair. A caller can put
 * an absolute URL in `RequestOptions.path`. In that case too, the transport does not send
 * credentials to a host that is not on this list. The OAuth refresh has its own allowlist (B036,
 * see `OAuthRefreshConfig.allowedTokenEndpointHosts`), because the credential model is different.
 * This list guards `Authorization: Basic/Bearer` for the tenant API. The OAuth list guards
 * `refresh_token` + `client_secret` for the central token endpoint.
 */
function resolveAllowedHosts(
  baseUrlHostname: string,
  configured: readonly string[] | undefined,
): readonly string[] {
  if (configured !== undefined) {
    return [...configured];
  }
  return [baseUrlHostname];
}

/**
 * Validates a {@link ClientConfig} and resolves it into a {@link ResolvedConfig} that has the
 * defaults applied.
 *
 * The function validates `baseUrl` (it must be a correct HTTPS URL), `auth` (it must be set and
 * correct), and the optional numeric fields that the caller gives. Each numeric field must be
 * positive, but the number of retries can also be 0. The function throws {@link ValidationError}
 * for incorrect input.
 *
 * @param config - The raw client configuration to validate and resolve.
 * @returns The resolved configuration with all the defaults applied.
 * @throws {ValidationError} if the config is incorrect.
 */
export function resolveConfig(config: ClientConfig): ResolvedConfig {
  validateConfig(config);

  const baseUrl = trimTrailingSlashes(config.baseUrl);
  const baseUrlHostname = new URL(baseUrl).hostname;
  const allowedHosts = resolveAllowedHosts(baseUrlHostname, config.allowedHosts);

  return {
    baseUrl,
    auth: config.auth,
    timeout: config.timeout ?? DEFAULT_TIMEOUT,
    retries: config.retries ?? DEFAULT_RETRIES,
    retryDelay: config.retryDelay ?? DEFAULT_RETRY_DELAY,
    maxRetryDelay: config.maxRetryDelay ?? DEFAULT_MAX_RETRY_DELAY,
    maxResponseBytes: config.maxResponseBytes,
    allowedHosts,
    fetch: config.fetch,
    logger: config.logger,
    middleware: config.middleware,
    requestId: config.requestId,
  };
}

function validateConfig(config: ClientConfig): void {
  if (!config.baseUrl) {
    throw new ValidationError('baseUrl is required');
  }

  // Never echo the raw `baseUrl`: a pasted URL may carry userinfo or a query
  // token, and the CLI prints these messages to stderr. Same policy as
  // `assertOverrideBaseUrl` (transport.ts) and `validateTokenEndpoint` (oauth.ts).
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(config.baseUrl);
  } catch {
    throw new ValidationError('baseUrl is not a valid URL: <unparseable>');
  }
  const safeOrigin = `${parsedUrl.protocol}//${parsedUrl.hostname}`;

  // `https://email:TOKEN@host` would otherwise put the credential into every
  // resource's `baseUrl` and into `fetch`'s TypeError, which echoes the URL.
  if (parsedUrl.username !== '' || parsedUrl.password !== '') {
    throw new ValidationError(
      `baseUrl must not embed userinfo credentials: ${safeOrigin}. Pass credentials via auth instead.`,
    );
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new ValidationError(`baseUrl must use HTTPS: ${safeOrigin}`);
  }

  // PR review (round 4): `buildUrl` rejects any resolved URL whose `URL.port`
  // is non-empty (port-bearing entries are also rejected from `allowedHosts`).
  // Without mirroring that policy here, a config like
  // `https://host.atlassian.net:8443` validates successfully and then breaks
  // EVERY relative-path request later with the same error. Surface the
  // mismatch at construction so the failure mode is obvious instead of a
  // confused first-request crash. `URL.port` is the empty string for the
  // scheme's default port (443 for https), so this only fires on
  // non-default ports.
  if (parsedUrl.port !== '') {
    throw new ValidationError(
      `baseUrl must not include a non-default port: ${parsedUrl.protocol}//${parsedUrl.hostname}:${parsedUrl.port}. ` +
        `Atlassian Cloud uses the implicit 443; allowedHosts entries are forbidden from carrying ports ` +
        `for the same reason. Route via the host's normal name and rely on DNS / a proxy if a non-default ` +
        `port is required.`,
    );
  }

  if (config.allowedHosts !== undefined) {
    validateAllowedHosts(config.allowedHosts);
    // A contradictory config — `allowedHosts` claims to be the credential-safe
    // set, but `baseUrl` itself points outside it — would silently leak
    // credentials on the very first request. Reject up front so the conflict
    // surfaces during construction rather than during a confused 4xx loop.
    if (!hostMatchesExact(parsedUrl.hostname, config.allowedHosts)) {
      throw new ValidationError(
        `baseUrl host "${parsedUrl.hostname}" is not present in allowedHosts ` +
          `[${config.allowedHosts.join(', ')}]. ` +
          `allowedHosts must include the baseUrl host so the client can actually call it.`,
      );
    }
  } else if (!hostMatchesSuffix(parsedUrl.hostname, DEFAULT_ATLASSIAN_API_HOST_SUFFIXES)) {
    throw new ValidationError(
      `baseUrl host "${parsedUrl.hostname}" is not on the default Atlassian host allowlist ` +
        `(${DEFAULT_ATLASSIAN_API_HOST_SUFFIXES.join(', ')}). ` +
        `Pass ClientConfig.allowedHosts to opt in for self-hosted or proxy setups.`,
    );
  }

  if (!config.auth) {
    throw new ValidationError('auth is required');
  }

  validateAuth(config.auth);

  if (config.timeout !== undefined) {
    if (
      typeof config.timeout !== 'number' ||
      !Number.isFinite(config.timeout) ||
      config.timeout <= 0
    ) {
      throw new ValidationError('timeout must be a finite positive number');
    }
    if (config.timeout > MAX_TIMER_DELAY) {
      throw new ValidationError(`timeout must not exceed ${MAX_TIMER_DELAY}ms`);
    }
  }

  if (config.retries !== undefined) {
    if (
      typeof config.retries !== 'number' ||
      config.retries < 0 ||
      !Number.isInteger(config.retries)
    ) {
      throw new ValidationError('retries must be a non-negative integer');
    }
  }

  if (config.retryDelay !== undefined) {
    if (!Number.isFinite(config.retryDelay) || config.retryDelay <= 0) {
      throw new ValidationError('retryDelay must be a finite positive number');
    }
    if (config.retryDelay > MAX_TIMER_DELAY) {
      throw new ValidationError(`retryDelay must not exceed ${MAX_TIMER_DELAY}ms`);
    }
  }

  if (config.maxRetryDelay !== undefined) {
    // Must be finite: the retry loop clamps server-supplied Retry-After against
    // this ceiling (B023). With `Infinity`, the clamp degenerates and a hostile
    // `Retry-After: 9999999999` parks the calling process for years again.
    if (
      typeof config.maxRetryDelay !== 'number' ||
      !Number.isFinite(config.maxRetryDelay) ||
      config.maxRetryDelay <= 0
    ) {
      throw new ValidationError('maxRetryDelay must be a finite positive number');
    }
    if (config.maxRetryDelay > MAX_TIMER_DELAY) {
      throw new ValidationError(`maxRetryDelay must not exceed ${MAX_TIMER_DELAY}ms`);
    }
  }

  if (config.maxResponseBytes !== undefined) {
    // B026: must be a finite positive integer. Floats / Infinity / NaN /
    // zero would make the cap either unenforceable or trivially trip on
    // the first byte; reject up front rather than letting the response
    // pipeline behave inconsistently.
    if (
      typeof config.maxResponseBytes !== 'number' ||
      !Number.isFinite(config.maxResponseBytes) ||
      !Number.isInteger(config.maxResponseBytes) ||
      config.maxResponseBytes <= 0
    ) {
      throw new ValidationError('maxResponseBytes must be a finite positive integer');
    }
  }

  if (config.requestId !== undefined) {
    validateRequestIdOptions(config.requestId);
  }
}

function validateRequestIdOptions(opts: NonNullable<ClientConfig['requestId']>): void {
  if (opts.generate !== undefined && typeof opts.generate !== 'boolean') {
    throw new ValidationError('requestId.generate must be a boolean');
  }
  if (opts.header !== undefined) {
    if (typeof opts.header !== 'string' || opts.header.trim() === '') {
      throw new ValidationError('requestId.header must be a non-empty string');
    }
  }
  if (opts.generator !== undefined && typeof opts.generator !== 'function') {
    throw new ValidationError('requestId.generator must be a function');
  }
  if (opts.readResponseHeaders !== undefined) {
    if (!Array.isArray(opts.readResponseHeaders) || opts.readResponseHeaders.length === 0) {
      throw new ValidationError('requestId.readResponseHeaders must be a non-empty array');
    }
    for (const h of opts.readResponseHeaders) {
      if (typeof h !== 'string' || h.trim() === '') {
        throw new ValidationError(
          'requestId.readResponseHeaders entries must be non-empty strings',
        );
      }
    }
  }
}

function validateAllowedHosts(hosts: readonly string[]): void {
  if (!Array.isArray(hosts)) {
    throw new ValidationError('allowedHosts must be an array of host strings');
  }
  if (hosts.length === 0) {
    throw new ValidationError('allowedHosts must contain at least one host');
  }
  for (const host of hosts) {
    if (typeof host !== 'string' || host.length === 0) {
      throw new ValidationError('allowedHosts entries must be non-empty strings');
    }
    for (let i = 0; i < host.length; i++) {
      const code = host.charCodeAt(i);
      if (code === 0x3a /* : */) {
        // Give a targeted error so the user understands WHY ports are
        // rejected (rather than the generic "invalid char" message). The
        // policy is documented on `ClientConfig.allowedHosts`.
        // `isInvalidBareHostChar` ALSO rejects `:`, but we check it first
        // for the specific error message.
        throw new ValidationError(
          `allowedHosts entry must not include a port: ${renderHostForError(host)}. ` +
            `Atlassian Cloud always uses the implicit 443; for non-default ports, ` +
            `route via the host's normal name and rely on DNS / a proxy.`,
        );
      }
      if (isInvalidBareHostChar(code)) {
        throw new ValidationError(
          `allowedHosts entry must be a bare host (no whitespace, slashes, or control chars), got: ${renderHostForError(host)}`,
        );
      }
    }
  }
}

/**
 * Renders a rejected `allowedHosts` entry so that it is safe to put in the message of a
 * `ValidationError`. `JSON.stringify` escapes C0 (0x00–0x1F), backslash, and the quotation mark,
 * but it does not escape DEL (0x7F) and C1 (0x80–0x9F). The validation calls this function for an
 * entry that has a port or a character that a bare hostname cannot contain. Such an entry can
 * contain DEL or a C1 byte. Without this escaping, the error message then carries the unescaped
 * terminal control byte (PR review of round 4).
 *
 * The function escapes each C0, DEL, and C1 byte as `\uNNNN`. This is the same format that
 * `JSON.stringify` uses for C0. The function puts a backslash before each double quotation mark and
 * each backslash. It does not escape the other characters outside `[0x20, 0x7E]` (printable ASCII),
 * for example a character above 0x9F. The function puts the result in double quotation marks, so
 * the result is clear to the reader.
 */
function renderHostForError(host: string): string {
  let out = '"';
  for (const ch of host) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
      out += '\\u' + code.toString(16).padStart(4, '0');
    } else if (ch === '"' || ch === '\\') {
      out += '\\' + ch;
    } else {
      out += ch;
    }
  }
  out += '"';
  return out;
}

function validateAuth(auth: ClientConfig['auth']): void {
  if (auth.type === 'basic') {
    if (!auth.email) {
      throw new ValidationError('auth.email is required for basic auth');
    }
    if (!auth.apiToken) {
      throw new ValidationError('auth.apiToken is required for basic auth');
    }
    return;
  }

  if (auth.type === 'bearer') {
    if (!auth.token) {
      throw new ValidationError('auth.token is required for bearer auth');
    }
    return;
  }

  throw new ValidationError(
    `Unsupported auth type: ${(auth as Record<string, unknown>)['type'] as string}`,
  );
}
