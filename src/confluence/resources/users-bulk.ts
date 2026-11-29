import { ValidationError } from '../../core/errors.js';
import type { Transport } from '../../core/types.js';
import type { BulkUsersRequest, BulkUsersResponse } from '../types/users.js';

/**
 * The resource methods for the Confluence v2 users-bulk lookup API.
 *
 * Endpoints:
 *  - `POST /users-bulk` — gets the details of the users for a batch of account IDs.
 *
 * The Confluence server enforces a range of 1-250 items for `accountIds`. The client validates
 * that the batch is not empty. If the batch is empty, the client throws an error. The client does
 * not send a request, so the caller gets the error immediately.
 *
 * See https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-user/
 */
export class UsersBulkResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the users that have the specified `accountId` values, in one request.
   *
   * @param data - The request body that contains the `accountIds` to look up. It must contain one
   *   or more entries. Confluence rejects an empty array, and the maximum number of entries is 250.
   * @returns A `MultiEntityResult<User>` wrapper. `results` can be empty if the server finds
   *   no user for the IDs. The endpoint is not paginated, so the response has no
   *   `_links.next`.
   */
  async lookup(data: BulkUsersRequest): Promise<BulkUsersResponse> {
    if (!Array.isArray(data.accountIds) || data.accountIds.length === 0) {
      throw new ValidationError('accountIds must contain at least one entry');
    }
    const response = await this.transport.request<BulkUsersResponse>({
      method: 'POST',
      path: `${this.baseUrl}/users-bulk`,
      body: data,
    });
    return response.data;
  }
}
