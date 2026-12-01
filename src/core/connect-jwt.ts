import {
  constants as cryptoConstants,
  createHash,
  createHmac,
  createPublicKey,
  verify as cryptoVerify,
} from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import type { Middleware, RequestOptions, HttpMethod } from './types.js';
import { nextWithAuthorizationOverride } from './auth-identity.js';
import { ValidationError } from './errors.js';
import { trimTrailingSlashes } from './path.js';

/** The configuration of the Atlassian Connect JWT middleware. */
export interface ConnectJwtConfig {
  /** The app key. It is the value of the JWT `iss` (issuer) claim. */
  readonly issuer: string;
  /** The shared secret that the middleware uses to sign the JWT with HMAC-SHA256. */
  readonly sharedSecret: string;
  /**
   * The number of seconds before the JWT expires.
   * @default 180
   */
  readonly tokenLifetimeSeconds?: number;
  /**
   * The product context path that the middleware removes from the QSH canonical URI. For example,
   * use `'/wiki'` for Confluence Cloud (the Connect base URL of Confluence Cloud is
   * `https://<site>.atlassian.net/wiki`). You can also give a full base URL
   * (`'https://<site>.atlassian.net/wiki'`) and the middleware uses only the path of that URL.
   * Jira Cloud has no context path, so do not set this property for Jira Cloud.
   */
  readonly contextPath?: string;
}

/**
 * Constructs a middleware that signs each request with an Atlassian Connect JWT.
 *
 * The JWT follows the Atlassian Connect JWT specification:
 * - The algorithm is HS256 (HMAC-SHA256).
 * - The claims are `iss`, `iat`, `exp`, and `qsh`.
 * - The middleware sets `Authorization: JWT <token>` on each request.
 *
 * The middleware computes the QSH from `RequestOptions.path`. It does this before the transport
 * puts `baseUrl` before the path. Each resource method passes an absolute URL, so this applies
 * only if you call `transport.request()` directly. If you do this, also pass an absolute URL. The
 * middleware hashes a relative path such as `'/pages'` without a change. It does not hash the
 * `/api/v2/pages` that the transport sends the request to. Atlassian then sends a 401 response.
 *
 * @see https://developer.atlassian.com/cloud/jira/platform/understanding-jwt-for-connect-apps/
 */
export function createConnectJwtMiddleware(config: ConnectJwtConfig): Middleware {
  return async (options, next) => {
    const token = signConnectJwt(config, options);
    // Set the trusted in-chain override (not `headers.Authorization`, which the
    // transport strips as a caller header) so the signed JWT reaches the wire (#243).
    // The field holds a reference, not the JWT, so a later middleware that logs
    // the options cannot print it.
    return nextWithAuthorizationOverride(options, `JWT ${token}`, next);
  };
}

/**
 * Signs a Connect JWT for the specified request options.
 * The module exports this function for tests and for other uses, for example if you sign a
 * request outside the middleware.
 */
export function signConnectJwt(config: ConnectJwtConfig, options: RequestOptions): string {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (config.tokenLifetimeSeconds ?? 180);
  const qsh = computeQsh(options.method, options.path, options.query, config.contextPath);

  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify({ iss: config.issuer, iat: now, exp, qsh }));

  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = createHmac('sha256', config.sharedSecret)
    .update(signingInput)
    .digest('base64url');

  return `${signingInput}.${signature}`;
}

/**
 * Computes the Query String Hash (QSH) as in the Atlassian Connect specification.
 *
 * QSH = SHA-256(`METHOD&canonicalPath&canonicalQuery`)
 * - `canonicalPath` is the request path only. The function removes the protocol, the host, and
 *   the port of an absolute URL, the `contextPath` prefix, and the query string. It also removes
 *   a trailing `/` and percent-encodes `&`.
 * - `canonicalQuery` is the key=value pairs, percent-encoded and sorted by codepoint. An uppercase
 *   letter sorts before a lowercase letter, as in the Connect spec. The function does not
 *   include the `undefined` values.
 *
 * Give the absolute request URL as `path`. Each resource method sends this URL. The function
 * hashes a relative path without a change. It does not resolve the path against the `baseUrl`
 * of the client.
 *
 * The module exports this function for tests and for manual checks.
 * @throws {ValidationError} if `path` or `contextPath` is an absolute URL that the function cannot
 *   parse.
 */
export function computeQsh(
  method: HttpMethod,
  path: string,
  query?: Readonly<Record<string, string | number | boolean | undefined>>,
  contextPath?: string,
): string {
  const canonicalMethod = method.toUpperCase();
  const questionMark = path.indexOf('?');
  const canonicalPath = canonicalizePath(
    questionMark >= 0 ? path.slice(0, questionMark) : path,
    contextPath,
  );

  // Collect ALL request query parameters into key → values, from two sources:
  // (1) params baked into the path's query string — notably REPEATED array
  // params built by `appendRepeatedParams` (B1037), which the single-value
  // `query` map cannot represent — and (2) the structured `query` map.
  // Excluding the path-baked params produced a qsh the server cannot reproduce
  // → JWT rejected (401).
  //
  // The two sources COMBINE across distinct keys but do NOT merge on a shared
  // key: `buildUrl` applies the map with `URLSearchParams.set`, so for a key
  // present in both, the map's value REPLACES the path's on the wire. See the
  // set-vs-add distinction below.
  const params = new Map<string, string[]>();
  const add = (key: string, value: string): void => {
    const existing = params.get(key);
    if (existing) existing.push(value);
    else params.set(key, [value]);
  };
  if (questionMark >= 0) {
    // URLSearchParams decodes percent-encoding; values are re-encoded below so
    // the canonical form is RFC-3986 regardless of how the path encoded them.
    for (const [key, value] of new URLSearchParams(path.slice(questionMark + 1))) {
      // The `jwt` param itself is never part of its own QSH.
      if (key !== 'jwt') add(key, value);
    }
  }
  if (query) {
    for (const key of Object.keys(query)) {
      // The `jwt` param is never part of its own QSH — the same rule the
      // path-baked loop above applies. It matters here because Atlassian puts
      // the token in `?jwt=…` for inbound GET requests that cannot carry an
      // Authorization header, so a caller verifying such a request naturally
      // passes the parsed query (e.g. Express `req.query`) straight in.
      if (key === 'jwt') continue;
      const value = query[key];
      // REPLACE, don't accumulate. `buildUrl` applies the query map with
      // `URLSearchParams.set`, which overwrites any same-named parameter
      // already baked into the path — so the wire carries only the map's
      // value. Merging both here signed `id=a,b` for a request that actually
      // sent `id=b`; the server recomputes the hash from what it received and
      // rejects the JWT with a 401 that points nowhere near the query map.
      if (value !== undefined) params.set(key, [String(value)]);
    }
  }

  // Sort keys by codepoint (UTF-16 code-unit) order — what the Connect QSH spec
  // and the reference impl (`atlassian-jwt`) require: sort(["a","A"]) => ["A","a"].
  // A parameter with multiple values has them SORTED FIRST and then encoded,
  // matching the reference impl. Encoding before sorting reorders values,
  // because every percent-escape begins with '%' (0x25) while every character
  // encodeRfc3986 leaves literal is '-' (0x2D) or above — so an encoded value
  // always sorts ahead of an unencoded one regardless of the raw characters.
  // (The comma separator is literal; commas WITHIN a value are %2C-encoded.)
  const canonicalQuery = [...params.entries()]
    // Map keys are unique, so the two keys are never equal — a two-way
    // comparator suffices and matches default codepoint order for distinct keys.
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, values]) => {
      const encodedValues = [...values]
        .sort()
        .map((v) => encodeRfc3986(v))
        .join(',');
      return `${encodeRfc3986(key)}=${encodedValues}`;
    })
    .join('&');

  const qshInput = `${canonicalMethod}&${canonicalPath}&${canonicalQuery}`;
  return createHash('sha256').update(qshInput).digest('hex');
}

/**
 * Makes the canonical URI as in the Connect spec. The function removes the protocol, the
 * server, and the port. Each resource method passes an absolute `https://host/rest/...` URL as
 * `path`. The function also removes the product context path. It removes a trailing `/`, unless
 * that is the only character. It never returns an empty path, and it percent-encodes `&`.
 */
function canonicalizePath(pathWithoutQuery: string, contextPath?: string): string {
  const pathname = ABSOLUTE_URL_RE.test(pathWithoutQuery)
    ? parsePathname(pathWithoutQuery, 'path')
    : pathWithoutQuery;
  const prefix = normalizeContextPath(contextPath);
  const stripsPrefix = prefix !== '' && (pathname === prefix || pathname.startsWith(`${prefix}/`));
  const relative = stripsPrefix ? pathname.slice(prefix.length) : pathname;
  const trimmed = relative.length > 1 ? relative.replace(/\/$/, '') : relative;
  return (trimmed === '' ? '/' : trimmed).replace(/&/g, '%26');
}

/**
 * Changes `'wiki'`, `'/wiki/'`, or `'https://site.atlassian.net/wiki'` to `'/wiki'`.
 * Changes `undefined`, `''`, or `'/'` to `''` (there is nothing to remove).
 */
function normalizeContextPath(contextPath: string | undefined): string {
  if (contextPath === undefined) return '';
  const path = ABSOLUTE_URL_RE.test(contextPath)
    ? parsePathname(contextPath, 'contextPath')
    : contextPath;
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return trimTrailingSlashes(withSlash);
}

const ABSOLUTE_URL_RE = /^https?:\/\//i;

/**
 * Returns `URL.pathname` of an absolute URL. If the URL is not valid, the function throws a
 * ValidationError. The error message never contains the value of the URL.
 */
function parsePathname(url: string, what: 'path' | 'contextPath'): string {
  try {
    return new URL(url).pathname;
  } catch {
    throw new ValidationError(`computeQsh: ${what} is not a valid absolute URL`);
  }
}

/**
 * Percent-encodes a value as in RFC-3986, for the QSH canonicalization.
 *
 * `encodeURIComponent` does not change the sub-delimiters `! ' ( ) *`. The Atlassian Connect QSH
 * spec makes it necessary to percent-encode the sub-delimiters, for example `*` as `%2A`. This
 * is the same as the canonicalization of the server. Without this step, a query that has one of
 * those characters gives a `qsh` that the server cannot reproduce. Then the server returns a 401.
 * The character `~` stays as it is (RFC-3986 unreserved). The function `encodeURIComponent` also
 * keeps this character.
 *
 * @see https://developer.atlassian.com/cloud/jira/platform/understanding-jwt-for-connect-apps/
 */
function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

/**
 * The only signing algorithm that Atlassian uses for asymmetric Connect JWTs.
 *
 * The code pins this value. This is a SECURITY control, not a convenience. If the code accepts a
 * different value, it opens the classic JWT algorithm-confusion hole. For example, an attacker
 * who knows only the (public) RSA key can forge an `HS256` token. The attacker signs the token
 * with HMAC and uses the public key as the secret. A function that verifies the token with the
 * same key in HMAC mode then accepts the forgery. The code rejects each algorithm that is not
 * `RS256`. Because of this, the code uses the RSA public key only in an RSA signature check. The
 * code also rejects the `'none'` algorithm (unsigned tokens).
 */
const ASYMMETRIC_JWT_ALG = 'RS256';

/**
 * The default clock-skew tolerance, in seconds. The code uses it when it validates
 * `exp`/`iat`/`nbf`.
 *
 * Atlassian recommends that you give "a little leeway" for clock drift between peers. The value
 * 30s is a small and careful tolerance. It is more than a typical NTP clock drift. It is also
 * small, so the code does not accept an expired token for a long time. A caller can change this
 * value with {@link AsymmetricJwtVerifyOptions.maxClockSkewSeconds}.
 */
const DEFAULT_MAX_CLOCK_SKEW_SECONDS = 30;

/**
 * The options of {@link verifyConnectAsymmetricJwt}.
 *
 * The caller must supply {@link publicKey} or {@link publicKeyResolver}. If the caller supplies the
 * two, the function uses the public key and does not call the resolver. The architecture of the
 * package keeps the core layer free of network requests. Only a {@link publicKeyResolver} that the
 * caller supplies can send a request to get a key for a `kid`. Because of this, the package adds no
 * SSRF surface of its own.
 */
export interface AsymmetricJwtVerifyOptions {
  /**
   * The RSA public key that the function verifies the signature with, as a PEM string or a
   * {@link KeyObject}. Use it if you have the key before you call the function, for example in a
   * cache. If you give the two properties, the function uses this key and does not call
   * {@link publicKeyResolver}.
   */
  readonly publicKey?: string | KeyObject;
  /**
   * A function that gets the public key. The verifier calls it with the `kid` of the token header,
   * if {@link publicKey} is not supplied. This is the ONLY function that the architecture lets do
   * network I/O (for example GET `https://connect-install-keys.atlassian.com/{kid}`). The code of
   * the caller gets the key, so the core makes no network requests.
   */
  readonly publicKeyResolver?: (kid: string) => Promise<string | KeyObject> | string | KeyObject;
  /** If set, the `iss` claim of the token must be this value (the `clientKey` of the app). */
  readonly issuer?: string;
  /**
   * If set, this value must be in the `aud` claim of the token. Atlassian sends `aud` as a string
   * or as an array of strings. The function accepts the two forms.
   */
  readonly audience?: string;
  /**
   * If set, the `qsh` claim of the token must be the same as the expected query-string hash. Give
   * the request shape (method/path/query), and the function computes the hash with
   * {@link computeQsh}. Or give a precomputed hash string, for example the fixed `'context-qsh'`
   * value that context tokens use.
   */
  readonly qsh?:
    | {
        readonly method: HttpMethod;
        readonly path: string;
        readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
      }
    | string;
  /**
   * The clock-skew tolerance, in seconds, that the function applies to `exp`/`iat`/`nbf`.
   *
   * The value must be a non-negative finite number that is not greater than 86,400 (one day). For
   * all other values, the function throws {@link ValidationError}. A `NaN`, an infinite, or a very
   * large value makes each time comparison pass. Then the function does no expiry check, and it
   * gives no error. For this reason, the function rejects such a value.
   *
   * @default 30
   */
  readonly maxClockSkewSeconds?: number;
  /**
   * A function that replaces the clock, for tests. It returns the current time in ms.
   * @default Date.now
   */
  readonly now?: () => number;
}

/**
 * Verifies an inbound Atlassian Connect asymmetric (RS256) JWT and returns its claims.
 *
 * Atlassian signs lifecycle callbacks (and context/iframe tokens) with RS256 and a key pair for
 * each installation. An app must verify the signature with the matching public key. The app signs
 * outbound product-API requests with HS256, in a different operation (see {@link signConnectJwt}).
 * This function is only for the inbound flow.
 *
 * The function verifies the token in a strict sequence. It checks the signature BEFORE it trusts
 * any claim:
 * 1. It splits the token into 3 segments and decodes the JOSE header.
 * 2. **Algorithm pinning (security):** It requires `header.alg === 'RS256'`. It rejects all other
 *    values, especially `'none'` and `'HS256'` (algorithm confusion).
 * 3. It gets the public key from {@link AsymmetricJwtVerifyOptions.publicKey}. If you do not give
 *    that property, it passes the `kid` of the header to
 *    {@link AsymmetricJwtVerifyOptions.publicKeyResolver}. Then it **pins the type of the key to
 *    RSA**. It rejects an EC/Ed25519 key with an `RS256` header. This is because
 *    `crypto.verify` chooses the signature algorithm from the type of the key, not from the `alg`
 *    string. The pin makes sure that the verification is always an RSA-PKCS1 operation.
 * 4. It verifies the RSA-SHA256 (PKCS#1 v1.5) signature of `header.payload`.
 * 5. It validates the claims `exp`/`iat`/`nbf` (with clock skew), `iss`, `aud`, and `qsh`.
 * 6. It returns the decoded claims.
 *
 * For each problem, the function throws {@link ValidationError} with a message that is different
 * for each problem and does not leak data. The message never contains the token, the signature,
 * or the key material in their original form. If the resolver function throws an error, the
 * function does not change that error.
 *
 * @param token - The JWT in its compact serialization (`header.payload.signature`).
 * @param options - The options of the function. Give `publicKey` or `publicKeyResolver`.
 * @returns The claims that the function verified (the decoded payload).
 * @throws {ValidationError} if the algorithm is not RS256 or the format of the token is not
 *   correct. The function also throws it if the key is missing or is not RSA, or if the key
 *   material is not correct. The function also throws it if the signature is not correct, or if
 *   the token has expired or is not yet valid. The function also throws it if `iss`/`aud`/`qsh`
 *   is not the same as the expected value.
 *
 * @see https://developer.atlassian.com/cloud/jira/platform/understanding-jwt-for-connect-apps/
 *
 * @example
 * ```ts
 * const claims = await verifyConnectAsymmetricJwt(token, {
 *   publicKeyResolver: async (kid) =>
 *     fetch(`https://connect-install-keys.atlassian.com/${kid}`).then((r) => r.text()),
 *   issuer: clientKey,
 *   audience: 'https://my-app.example.com',
 * });
 * ```
 */
export async function verifyConnectAsymmetricJwt(
  token: string,
  options: AsymmetricJwtVerifyOptions,
): Promise<Record<string, unknown>> {
  const { signingInput, header, payload, signature } = parseJwt(token);

  // Step 2 — algorithm pinning (must run before any key handling so the RSA
  // public key can never reach an HMAC verify path).
  if (header['alg'] !== ASYMMETRIC_JWT_ALG) {
    throw new ValidationError(
      `Unsupported JWT algorithm; expected ${ASYMMETRIC_JWT_ALG} for asymmetric Connect tokens`,
    );
  }

  // Step 3 — resolve the public key (network-free unless the caller's resolver
  // reaches out).
  const key = await resolvePublicKey(header, options);

  // Step 3b — pin the key TYPE to RSA. `crypto.verify('RSA-SHA256', …)`
  // dispatches by the *key* type, not the algorithm string, so an EC (e.g.
  // P-256) or Ed25519 public key would be verified with ECDSA/EdDSA even though
  // the header claims `alg:RS256`. That is an algorithm/key-confusion hole: an
  // attacker who controls the key delivered to a resolver (or who substitutes a
  // key) could present an EC keypair and have an ECDSA signature accepted under
  // an RS256 header. Asserting the key is RSA here keeps the invariant that an
  // RS256 token is *only ever* verified by an RSA-PKCS1 operation.
  if (key.asymmetricKeyType !== 'rsa') {
    throw new ValidationError('JWT verification key must be RSA for RS256');
  }

  // Step 4 — verify the RSA-SHA256 signature before trusting any claim. The key
  // is passed in object form with explicit PKCS#1 v1.5 padding as defence-in-depth
  // so the verify can only ever be an RSA-PKCS1 operation. An incompatible key can
  // no longer reach here (the RSA type-pin above rejects non-RSA keys) and the
  // signature is always a Buffer, so `crypto.verify` returns false rather than
  // throwing on a bad signature — it does not need a try/catch wrapper.
  const signatureValid = cryptoVerify(
    'RSA-SHA256',
    Buffer.from(signingInput, 'utf8'),
    { key, padding: cryptoConstants.RSA_PKCS1_PADDING },
    signature,
  );
  if (!signatureValid) {
    throw new ValidationError('JWT signature verification failed');
  }

  // Step 5 — validate claims now that the signature is trusted.
  validateTimeClaims(payload, options);
  validateIssuer(payload, options);
  validateAudience(payload, options);
  validateQsh(payload, options);

  // Step 6 — return the verified claims.
  return payload;
}

/** Splits and decodes a compact JWT. It validates the structure only. */
function parseJwt(token: string): {
  signingInput: string;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: Buffer;
} {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new ValidationError('Malformed JWT: expected three dot-separated segments');
  }
  const [headerB64, payloadB64, signatureB64] = parts as [string, string, string];
  const header = decodeJsonSegment(headerB64, 'header');
  const payload = decodeJsonSegment(payloadB64, 'payload');
  return {
    signingInput: `${headerB64}.${payloadB64}`,
    header,
    payload,
    signature: Buffer.from(signatureB64, 'base64url'),
  };
}

/** Decodes a base64url JSON segment into a plain object. */
function decodeJsonSegment(segment: string, name: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new ValidationError(`Malformed JWT: ${name} is not valid base64url JSON`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ValidationError(`Malformed JWT: ${name} is not a JSON object`);
  }
  return parsed as Record<string, unknown>;
}

/** Gets the key to verify with, from the key that the caller gave or from the caller's resolver. */
async function resolvePublicKey(
  header: Record<string, unknown>,
  options: AsymmetricJwtVerifyOptions,
): Promise<KeyObject> {
  if (options.publicKey !== undefined) {
    return toKeyObject(options.publicKey);
  }
  if (options.publicKeyResolver !== undefined) {
    const kid = header['kid'];
    if (typeof kid !== 'string' || kid.length === 0) {
      throw new ValidationError('Malformed JWT: missing "kid" header for key resolution');
    }
    const resolved = await options.publicKeyResolver(kid);
    return toKeyObject(resolved);
  }
  throw new ValidationError(
    'No verification key: provide options.publicKey or options.publicKeyResolver',
  );
}

/**
 * Changes a PEM string or a KeyObject into a public KeyObject.
 *
 * If the PEM is not correct, `createPublicKey` throws an OpenSSL error (for example
 * `error:1E08010C…`). The function then throws a {@link ValidationError}, not the OpenSSL error.
 * The caller gets an error from the error taxonomy, and no part of the key material is in the
 * message.
 */
function toKeyObject(key: string | KeyObject): KeyObject {
  if (typeof key === 'string') {
    try {
      return createPublicKey(key);
    } catch {
      throw new ValidationError('invalid verification key');
    }
  }
  return key;
}

/**
 * Validates `exp`, `iat`, and `nbf` with the clock-skew tolerance from the options. If the caller
 * does not set a tolerance, the function uses the default tolerance.
 */
function validateTimeClaims(
  payload: Record<string, unknown>,
  options: AsymmetricJwtVerifyOptions,
): void {
  const nowSeconds = Math.floor((options.now?.() ?? Date.now()) / 1000);
  const skew = resolveClockSkewSeconds(options.maxClockSkewSeconds);

  const exp = readNumericClaim(payload, 'exp');
  if (exp !== undefined && nowSeconds > exp + skew) {
    throw new ValidationError('JWT has expired');
  }

  const nbf = readNumericClaim(payload, 'nbf');
  if (nbf !== undefined && nowSeconds + skew < nbf) {
    throw new ValidationError('JWT is not yet valid (nbf)');
  }

  const iat = readNumericClaim(payload, 'iat');
  if (iat !== undefined && nowSeconds + skew < iat) {
    throw new ValidationError('JWT issued-at (iat) is in the future');
  }
}

/**
 * Gets the clock-skew tolerance. The function rejects a value that disables the time checks and
 * gives no error.
 *
 * Each `exp`/`nbf`/`iat` comparison adds `skew` to one side. Because of this, a `NaN` tolerance
 * makes ALL THREE comparisons false. Then a token that expired years ago passes the verification.
 * This is an authentication bypass with no error and no log line. `NaN` is not rare:
 * `Number(process.env.JWT_SKEW)` returns it if the variable is not set. `Infinity` disables the
 * checks in the same way.
 *
 * This function does the same as `resolveNonNegFiniteNumber` in oauth.ts. That function guards
 * the equivalent numeric options in oauth.ts.
 */
function resolveClockSkewSeconds(value: number | undefined): number {
  if (value === undefined) return DEFAULT_MAX_CLOCK_SKEW_SECONDS;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ValidationError('maxClockSkewSeconds must be a non-negative finite number');
  }
  // A large-but-finite skew reproduces the SAME bypass by another route: with
  // `1e15`, `exp + skew` outruns any real clock and every expired token
  // verifies. The realistic way to get there is a units mistake — passing
  // milliseconds into a seconds field — which is the same class of config error
  // as the NaN case. Clock skew is meant to absorb drift between two servers,
  // so a day is already far beyond generous.
  if (value > MAX_CLOCK_SKEW_CEILING_SECONDS) {
    throw new ValidationError(
      `maxClockSkewSeconds must not exceed ${MAX_CLOCK_SKEW_CEILING_SECONDS} (one day); ` +
        `a larger tolerance disables expiry checking. Did you pass milliseconds?`,
    );
  }
  return value;
}

/** One day. Above this value, `exp + skew` is more than all typical clock differences. */
const MAX_CLOCK_SKEW_CEILING_SECONDS = 86_400;

/** Reads a claim that must be a number. It rejects a claim that is present but is not a number. */
function readNumericClaim(payload: Record<string, unknown>, name: string): number | undefined {
  const value = payload[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`JWT claim "${name}" is not a valid number`);
  }
  return value;
}

/** Makes sure that `iss === options.issuer` if the caller sets an expected issuer. */
function validateIssuer(
  payload: Record<string, unknown>,
  options: AsymmetricJwtVerifyOptions,
): void {
  if (options.issuer === undefined) return;
  if (payload['iss'] !== options.issuer) {
    throw new ValidationError('JWT issuer (iss) mismatch');
  }
}

/** Makes sure that `aud` (string or string[]) contains `options.audience`. */
function validateAudience(
  payload: Record<string, unknown>,
  options: AsymmetricJwtVerifyOptions,
): void {
  if (options.audience === undefined) return;
  const aud = payload['aud'];
  const matches =
    typeof aud === 'string'
      ? aud === options.audience
      : Array.isArray(aud) && aud.includes(options.audience);
  if (!matches) {
    throw new ValidationError('JWT audience (aud) mismatch');
  }
}

/** Makes sure that the `qsh` claim is the same as the expected hash, if the caller sets one. */
function validateQsh(payload: Record<string, unknown>, options: AsymmetricJwtVerifyOptions): void {
  if (options.qsh === undefined) return;
  const expected =
    typeof options.qsh === 'string'
      ? options.qsh
      : computeQsh(options.qsh.method, options.qsh.path, options.qsh.query);
  if (payload['qsh'] !== expected) {
    throw new ValidationError('JWT query-string hash (qsh) mismatch');
  }
}
