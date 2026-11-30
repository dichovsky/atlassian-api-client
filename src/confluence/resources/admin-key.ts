import { ValidationError } from '../../core/errors.js';
import type { Transport } from '../../core/types.js';
import type { AdminKey, CreateAdminKeyData } from '../types/admin-key.js';

/**
 * The resource methods for the Confluence admin key.
 *
 * The admin key is a credential for one tenant, and it has a time limit. It lets an organization
 * admin do privileged operations, for example permanently delete pages or spaces. The admin does
 * not have to get higher privileges for each request. Only one admin key can be active at a time.
 * If you call {@link AdminKeyResource.create} when there is an admin key, the call rotates it.
 *
 * See: https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-admin-key/
 */
export class AdminKeyResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Fetch metadata for the currently active admin key. */
  async get(): Promise<AdminKey> {
    const response = await this.transport.request<AdminKey>({
      method: 'GET',
      path: `${this.baseUrl}/admin-key`,
    });
    return response.data;
  }

  /**
   * Enables the admin key, or rotates it if an admin key is active.
   *
   * If you give no request body, the Confluence server uses its default of 10 minutes. If you give
   * `durationInMinutes`, it must be an integer in the range 1–60. The SDK validates this value
   * before it sends the request. The server also has a maximum of 60 minutes.
   *
   * @throws {ValidationError} If `durationInMinutes` is not an integer in the range 1–60.
   */
  async create(data?: CreateAdminKeyData): Promise<AdminKey> {
    if (data?.durationInMinutes !== undefined) {
      const d = data.durationInMinutes;
      if (!Number.isInteger(d) || d < 1 || d > 60) {
        throw new ValidationError('durationInMinutes must be an integer between 1 and 60');
      }
    }
    const response = await this.transport.request<AdminKey>({
      method: 'POST',
      path: `${this.baseUrl}/admin-key`,
      body: data,
    });
    return response.data;
  }

  /** Revokes the active admin key. If there is no admin key, the request has no effect. */
  async delete(): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/admin-key`,
    });
  }
}
