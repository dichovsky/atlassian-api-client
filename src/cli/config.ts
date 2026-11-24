import type { AuthType, GlobalOptions, OutputFormat } from './types.js';
import type { ClientConfig } from '../core/types.js';
import type { JiraClientConfig } from '../jira/client.js';

/** Resolves the global CLI options from the parsed flags and the environment variables. */
export function resolveGlobalOptions(
  options: Record<string, string | boolean | undefined>,
): GlobalOptions {
  const baseUrl = resolveValue(options['base-url'], 'ATLASSIAN_BASE_URL');
  const authType = resolveAuthType(options['auth-type']);
  const email = resolveValue(options['email'], 'ATLASSIAN_EMAIL');
  const token = resolveValue(options['token'], 'ATLASSIAN_API_TOKEN');
  const format = resolveFormat(options['format']);
  const allowedHosts = resolveAllowedHosts(options['allowed-hosts']);
  const softwareCloudIdValue = resolveValue(
    options['software-cloud-id'],
    'ATLASSIAN_SOFTWARE_CLOUD_ID',
  );
  const softwareCloudId = softwareCloudIdValue.length > 0 ? softwareCloudIdValue : undefined;

  if (!baseUrl) {
    throw new Error('Missing --base-url or ATLASSIAN_BASE_URL environment variable');
  }
  if (authType === 'basic' && !email) {
    throw new Error('Missing --email or ATLASSIAN_EMAIL environment variable');
  }
  if (!token) {
    throw new Error('Missing --token or ATLASSIAN_API_TOKEN environment variable');
  }

  return { baseUrl, authType, email, token, format, allowedHosts, softwareCloudId };
}

/** Makes a ClientConfig from the resolved global options. */
export function buildClientConfig(globals: GlobalOptions): ClientConfig {
  const auth =
    globals.authType === 'bearer'
      ? { type: 'bearer' as const, token: globals.token }
      : { type: 'basic' as const, email: globals.email, apiToken: globals.token };

  return globals.allowedHosts !== undefined
    ? { baseUrl: globals.baseUrl, auth, allowedHosts: globals.allowedHosts }
    : { baseUrl: globals.baseUrl, auth };
}

/**
 * Makes a JiraClientConfig. It includes the opt-in Software integration proxy only if the global
 * options give a Software cloud ID.
 */
export function buildJiraClientConfig(globals: GlobalOptions): JiraClientConfig {
  const config = buildClientConfig(globals);
  return globals.softwareCloudId === undefined
    ? config
    : {
        ...config,
        softwareIntegrationProxy: { cloudId: globals.softwareCloudId },
      };
}

/**
 * Parses `--allowed-hosts host1,host2[,...]` (or `ATLASSIAN_ALLOWED_HOSTS`) into an array. Returns
 * `undefined` if the flag and the environment variable are not set. Then the default Atlassian
 * suffix allowlist applies. The function drops the entries that are empty or that have only white
 * space. `resolveConfig` does more validation (for example, that each entry is a bare hostname
 * with no port). PR review (round 3).
 */
function resolveAllowedHosts(flag: string | boolean | undefined): readonly string[] | undefined {
  const raw =
    typeof flag === 'string' && flag.length > 0 ? flag : process.env['ATLASSIAN_ALLOWED_HOSTS'];
  if (raw === undefined || raw.length === 0) return undefined;
  const parts = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return parts.length === 0 ? undefined : parts;
}

function resolveValue(flag: string | boolean | undefined, envKey: string): string {
  if (typeof flag === 'string' && flag.length > 0) {
    return flag;
  }
  const envVal = process.env[envKey];
  if (envVal !== undefined && envVal.length > 0) {
    return envVal;
  }
  return '';
}

function resolveAuthType(flag: string | boolean | undefined): AuthType {
  const raw =
    typeof flag === 'string' && flag.length > 0 ? flag : process.env['ATLASSIAN_AUTH_TYPE'];
  // B1042: compare case-insensitively so `Bearer`/`BEARER` are accepted.
  // Unknown or undefined still falls back to 'basic' — preserves historical
  // default so existing CLI invocations continue to work unchanged.
  if (raw?.toLowerCase() === 'bearer') {
    return 'bearer';
  }
  return 'basic';
}

function resolveFormat(flag: string | boolean | undefined): OutputFormat {
  if (flag === 'json' || flag === 'table' || flag === 'minimal') {
    return flag;
  }
  return 'json';
}
