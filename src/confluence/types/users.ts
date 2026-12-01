/** The account status of a Confluence user. */
export type ConfluenceAccountStatus = 'active' | 'inactive' | 'closed' | 'unknown';

/** The account type of a Confluence user. */
export type ConfluenceAccountType = 'atlassian' | 'app' | 'customer' | 'unknown';

/**
 * The profile picture icon of a Confluence user. The server can return `null` if the privacy
 * settings of the user hide the icon.
 */
export interface ConfluenceUserIcon {
  readonly path: string;
  readonly isDefault: boolean;
}

/** A Confluence user. The v2 user-lookup endpoints return it. */
export interface ConfluenceUser {
  readonly accountId?: string;
  readonly accountType?: ConfluenceAccountType;
  readonly accountStatus?: ConfluenceAccountStatus;
  readonly displayName?: string;
  readonly publicName?: string;
  readonly email?: string;
  readonly timeZone?: string;
  readonly personalSpaceId?: string;
  readonly isExternalCollaborator?: boolean;
  readonly profilePicture?: ConfluenceUserIcon | null;
}

/**
 * The request body of `POST /users-bulk`.
 *
 * The Confluence REST API requires 1-250 items in `accountIds`. The resource method also rejects
 * an empty array before it sends a request, so the caller gets the error quickly.
 */
export interface BulkUsersRequest {
  readonly accountIds: readonly string[];
}

/**
 * The response of `POST /users-bulk`. The endpoint returns the `MultiEntityResult<User>` wrapper.
 * `results` can be empty if the server finds no user for the IDs in the request. The wrapper has
 * `_links`. But the endpoint is single-shot, so the response has no `next`.
 */
export interface BulkUsersResponse {
  readonly results?: readonly ConfluenceUser[];
  readonly _links?: {
    readonly next?: string;
    readonly base?: string;
  };
}

/**
 * The request body of `POST /user/access/check-access-by-email` and
 * `POST /user/access/invite-by-email`.
 *
 * The OpenAPI spec marks `emails` as required. The server requires 1-100 entries. The resource
 * method also rejects an empty array before it sends a request. The caller gets the error
 * quickly, and the SDK does not send an HTTP request.
 */
export interface CheckAccessOrInviteByEmailRequest {
  readonly emails: readonly string[];
}

/**
 * The response of `POST /user/access/check-access-by-email`.
 *
 * The OpenAPI spec documents the two arrays as optional. Confluence can return no key for an
 * array that is empty.
 */
export interface CheckAccessByEmailResponse {
  /** The email addresses in the request that do not have access to the site. */
  readonly emailsWithoutAccess?: readonly string[];
  /** The email addresses in the request that have a syntax error. */
  readonly invalidEmails?: readonly string[];
}
