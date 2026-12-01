import type { AuthConfig } from './types.js';
import { ValidationError } from './errors.js';

/**
 * A provider that makes Authorization headers for requests.
 *
 * The implementations make headers for Basic and Bearer authentication. Callers use this interface
 * for all types of authentication. The transport layer uses {@link createAuthProvider} to add the
 * headers to a request.
 *
 * @example
 * ```ts
 * const provider = createAuthProvider({ type: 'basic', email: 'user@example.com', apiToken: 'x-api-token' });
 * const headers = provider.getHeaders();
 * // → { Authorization: 'Basic base64(email:apiToken)' }
 * ```
 */
export interface AuthProvider {
  /** Returns a record of Authorization headers to add to the requests that the client sends. */
  getHeaders(): Record<string, string>;
}

/**
 * Constructs an {@link AuthProvider} from the {@link AuthConfig} that the caller gives.
 *
 * The provider adds the correct `Authorization` header (`Basic` or `Bearer`). The `type`
 * discriminator of the config controls which header the provider adds.
 *
 * @param config - The authentication configuration.
 * @returns An {@link AuthProvider} that makes the correct headers.
 *
 * @example
 * ```ts
 * const provider = createAuthProvider({ type: 'bearer', token: 'at&txxxxx' });
 * ```
 */
export function createAuthProvider(config: AuthConfig): AuthProvider {
  if (config.type === 'basic') {
    // B1041(6): fail fast on empty credentials. An empty `email`/`apiToken`
    // (e.g. an unset env var resolving to `''`) would otherwise silently build
    // a provider emitting `Basic base64(":")` — an invalid Authorization header
    // that produces an opaque 401 at request time instead of a clear config error.
    assertNonEmptyCredential(config.email, 'auth.email');
    assertNonEmptyCredential(config.apiToken, 'auth.apiToken');
    const encoded = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');
    return providerForHeader(`Basic ${encoded}`);
  }

  // B1041(6): an empty bearer `token` would emit `Bearer ` (no credential) and
  // fail opaquely at request time; reject it up front.
  assertNonEmptyCredential(config.token, 'auth.token');
  return providerForHeader(`Bearer ${config.token}`);
}

/**
 * B1041(6): Rejects a missing or empty credential field. The function throws a
 * {@link ValidationError}. Thus a client that has an incorrect configuration fails with a clear
 * error message when the caller constructs it. The client does not send a broken `Authorization`
 * header.
 */
function assertNonEmptyCredential(value: string, fieldName: string): void {
  if (typeof value !== 'string' || value === '') {
    throw new ValidationError(`${fieldName} must be a non-empty string`);
  }
}

function providerForHeader(value: string): AuthProvider {
  return { getHeaders: () => ({ Authorization: value }) };
}
