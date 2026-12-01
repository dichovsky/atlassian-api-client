import { ValidationError } from '../../core/errors.js';
import type { Transport } from '../../core/types.js';
import type {
  CheckAccessByEmailResponse,
  CheckAccessOrInviteByEmailRequest,
} from '../types/users.js';

/**
 * The resource methods for the Confluence v2 single-user access APIs.
 *
 * Endpoints:
 *  - `POST /user/access/check-access-by-email` — gets the emails from a batch that do **not**
 *    have access to the site at this time. The response also lists the emails that the server
 *    rejects because the syntax is not correct.
 *  - `POST /user/access/invite-by-email` — invites a batch of emails to the site, and the server
 *    does this asynchronously. The server skips the emails that are provisioned. It ignores the
 *    entries that have an incorrect syntax. It gives no error for these emails.
 *
 * The Confluence server enforces a range of 1-100 items for `emails`. The client validates that
 * the batch is not empty. If the batch is empty, the client throws an error. The client does not
 * send a request, so the caller gets the error immediately.
 *
 * A different resource does the bulk lookup of account IDs. See {@link UsersBulkResource}.
 *
 * See https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-user/
 */
export class UsersResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Returns the emails in `emails` that do **not** have access to the site at this time. It also
   * returns the entries that the server rejected as incorrect.
   *
   * @param data - The request body that contains the `emails` to check. It must contain one or
   *   more entries. Confluence rejects an empty array, and the maximum number of entries is 100.
   * @returns The `{ emailsWithoutAccess?, invalidEmails? }` envelope. Each bucket can be missing
   *   from the envelope if it is empty.
   * @experimental Atlassian marks this operation as experimental.
   */
  async checkAccessByEmail(
    data: CheckAccessOrInviteByEmailRequest,
  ): Promise<CheckAccessByEmailResponse> {
    assertNonEmptyEmails(data);
    const response = await this.transport.request<CheckAccessByEmailResponse>({
      method: 'POST',
      path: `${this.baseUrl}/user/access/check-access-by-email`,
      body: data,
    });
    return response.data;
  }

  /**
   * Invites a batch of emails to the site. The endpoint is asynchronous. A 200 response shows that
   * the server accepted the invitations. It does not show that the server has provisioned the
   * target accounts. The server drops invalid emails without an error. It does nothing for emails
   * that are provisioned.
   *
   * @param data - The request body that contains the `emails` to invite. It must contain one or
   *   more entries. Confluence rejects an empty array, and the maximum number of entries is 100.
   * @experimental Atlassian marks this operation as experimental.
   */
  async inviteByEmail(data: CheckAccessOrInviteByEmailRequest): Promise<void> {
    assertNonEmptyEmails(data);
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/user/access/invite-by-email`,
      body: data,
    });
  }
}

/**
 * Validates the request data before the client sends the request. The two resource methods use this
 * function. It does the same check as the server for the constraint minItems=1. The client then
 * does not send a request for an empty batch. The server alone checks the maximum of 100 items.
 */
function assertNonEmptyEmails(data: CheckAccessOrInviteByEmailRequest): void {
  if (!Array.isArray(data.emails) || data.emails.length === 0) {
    throw new ValidationError('emails must contain at least one entry');
  }
}
