/**
 * The host allowlist code that these modules use:
 * - {@link ../core/config.ts} uses it for `ClientConfig.baseUrl` and `ClientConfig.allowedHosts`.
 *   This is the credential boundary of the transport (B021/B034).
 * - {@link ../core/oauth.ts} uses it for `OAuthRefreshConfig.tokenEndpoint` and
 *   `OAuthRefreshConfig.allowedTokenEndpointHosts`. This is the credential boundary of the token
 *   refresh (B036).
 *
 * The two threat models use the same code but NOT the same default lists. The credentials of the
 * transport (Authorization: Basic/Bearer) are for the tenant API hosts (for example
 * `*.atlassian.net`). The OAuth refresh credentials (refresh_token + client_secret) are for the
 * central OAuth token endpoint of Atlassian. One default list for the two models makes each side
 * weaker.
 *
 * How the functions compare a host:
 * - {@link hostMatchesSuffix}: For a default list, the function compares the end of the host with
 *   each suffix. Each suffix has a leading dot. A host that contains the suffix only as a substring
 *   does not pass, for example `evil.example.atlassian.net.attacker.com`.
 * - {@link hostMatchesExact}: For a list that the caller gives, the function compares the full
 *   hostname with each entry. The entries have no port, and uppercase and lowercase letters are the
 *   same. The validation rejects ports.
 */

/**
 * The built-in suffixes of the Atlassian-managed API hosts that the client accepts in
 * `ClientConfig.baseUrl`, for defense-in-depth (B034). Each suffix has a leading dot.
 */
export const DEFAULT_ATLASSIAN_API_HOST_SUFFIXES: readonly string[] = [
  '.atlassian.net',
  '.atlassian.com',
  '.jira-dev.com',
  '.jira.com',
];

/**
 * The built-in hosts that the SDK accepts in `OAuthRefreshConfig.tokenEndpoint` as OAuth 2.0 token
 * endpoints (B036). The validation compares the full host. It does not compare only the end of
 * the host. The Atlassian documentation gives the OAuth 2.0 3LO endpoint host as
 * `auth.atlassian.com`. The default `tokenEndpoint` of the SDK is
 * `https://auth.atlassian.com/oauth/token`.
 *
 * You MUST give each other host in `OAuthRefreshConfig.allowedTokenEndpointHosts`. This includes
 * the host for Connect token exchange, self-hosted IdPs, staging endpoints, and future Atlassian
 * authentication domains. The default list is small on purpose. The credentials at risk
 * (refresh_token + client_secret) have the highest value of all the credentials that the SDK uses.
 * Thus the default list must be minimal, so that a person can audit it quickly.
 */
export const DEFAULT_ATLASSIAN_OAUTH_TOKEN_HOSTS: readonly string[] = ['auth.atlassian.com'];

/**
 * Normalizes a hostname so that the client can compare it with an allowlist. The function changes
 * the hostname to lowercase and removes one trailing FQDN dot. `new URL()` keeps trailing dots on
 * Node (`https://auth.atlassian.com.` → `hostname === 'auth.atlassian.com.'`). But a trailing dot
 * resolves to the same DNS target as the hostname without the dot. Without this normalization, the
 * functions that compare hosts reject a correct FQDN URL by mistake. The URL points to the same
 * host that the allowlist names.
 *
 * The function removes only ONE trailing dot. `'x..'` becomes `'x.'`, which is then not the same as
 * `'x'`. This is the correct result, because `x..` is not a correct FQDN.
 */
function normalizeHostForCompare(hostname: string): string {
  const lower = hostname.toLowerCase();
  return lower.endsWith('.') ? lower.slice(0, -1) : lower;
}

/**
 * Compares a hostname with a list of suffixes that have a leading dot (`.atlassian.net`). Uppercase
 * and lowercase letters are the same. The function removes a trailing FQDN dot.
 *
 * The function protects against hosts that are easy to confuse because they contain a suffix as a
 * substring, for example `evil.atlassian.net.attacker.example`. These hosts do NOT end in
 * `.atlassian.net`, although they contain it.
 *
 * @param hostname - The host part of the URL to test (typically `new URL(x).hostname`).
 * @param suffixes - The suffixes that have a leading dot. The function changes them to lowercase.
 * @returns `true` if `hostname` ends with a suffix from the list. `false` if it does not.
 */
export function hostMatchesSuffix(hostname: string, suffixes: readonly string[]): boolean {
  const normalized = normalizeHostForCompare(hostname);
  return suffixes.some((suffix) => normalized.endsWith(suffix.toLowerCase()));
}

/**
 * Compares a hostname with a list of bare host strings. The function compares the full hostname.
 * Uppercase and lowercase letters are the same. The function removes a trailing FQDN dot. The
 * function assumes that the inputs have no port. The validation of the lists that the caller gives
 * rejects an entry that has a port (see `validateAllowedHosts` in config.ts and
 * `validateAllowedTokenEndpointHosts` in oauth.ts).
 *
 * @param hostname - The host part of the URL to test (typically `new URL(x).hostname`).
 * @param allowlist - The bare host strings. The function changes them to lowercase.
 * @returns `true` if `hostname` is the same as an entry of the allowlist. `false` if it is not.
 */
export function hostMatchesExact(hostname: string, allowlist: readonly string[]): boolean {
  const normalized = normalizeHostForCompare(hostname);
  return allowlist.some((entry) => normalizeHostForCompare(entry) === normalized);
}

/**
 * Rejects the characters that a bare hostname cannot contain: C0 (0x00–0x1F), space (0x20), DEL
 * (0x7F), C1 (0x80–0x9F), and the structural URL characters `/ ? # @ \ : [ ]`. A port-bearing
 * entry and an entry in the IPv6 bracket format make the allowlist wider than the caller expects.
 * Thus the validation rejects them with a clear error.
 *
 * `validateAllowedHosts` (config.ts) and `validateAllowedTokenEndpointHosts` (oauth.ts) use this
 * function. Thus the two validators always accept the same characters. If you add a character here,
 * the two validators reject it at the same time.
 *
 * This function also rejects `:`, although the two validators check it in a different step and give
 * their own error message. This is defense-in-depth: a future caller of `isInvalidBareHostChar`
 * that has no colon check of its own also rejects ports.
 */
export function isInvalidBareHostChar(code: number): boolean {
  if (code <= 0x20) return true;
  if (code === 0x7f) return true;
  if (code >= 0x80 && code <= 0x9f) return true;
  return (
    code === 0x2f /* / */ ||
    code === 0x3a /* : */ ||
    code === 0x3f /* ? */ ||
    code === 0x23 /* # */ ||
    code === 0x40 /* @ */ ||
    code === 0x5b /* [ */ ||
    code === 0x5c /* backslash */ ||
    code === 0x5d /* ] */
  );
}
