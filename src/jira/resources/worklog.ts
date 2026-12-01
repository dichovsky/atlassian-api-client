import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';

/**
 * One changed worklog entry in a {@link ChangedWorklogs} page. The entry has these properties:
 * `worklogId` (int64), `updatedTime` (int64 epoch ms), and `properties`.
 */
export interface ChangedWorklog {
  readonly worklogId?: number;
  readonly updatedTime?: number;
  readonly properties?: { key?: string; value?: unknown }[];
}

/**
 * The response of GET /worklog/deleted and GET /worklog/updated.
 *
 * These endpoints use a custom cursor that has the properties `since`, `until`, `lastPage`, and
 * `nextPage`. This cursor does NOT work with `paginateOffset` or with `paginateCursor`.
 *
 * To get all the pages, examine `lastPage`. If it is `false`, call the method again with
 * `since = until` from this response. The `nextPage` property also contains the full URL of the
 * next page, for the caller to use.
 */
export interface ChangedWorklogs {
  readonly values?: ChangedWorklog[];
  readonly since?: number;
  readonly until?: number;
  readonly self?: string;
  readonly lastPage?: boolean;
  readonly nextPage?: string;
}

/**
 * The set of avatar URLs for a Jira user (spec component `AvatarUrlsBean`). The keys start with
 * numeric dimensions.
 */
export interface WorklogAvatarUrls {
  readonly '16x16'?: string;
  readonly '24x24'?: string;
  readonly '32x32'?: string;
  readonly '48x48'?: string;
}

/**
 * The full user details of a worklog (spec component `UserDetails`). This type includes all the
 * properties of the previous inline type. That type had a small number of properties.
 */
export interface WorklogUserDetails {
  readonly accountId?: string;
  readonly accountType?: string;
  readonly active?: boolean;
  readonly avatarUrls?: WorklogAvatarUrls;
  readonly displayName?: string;
  readonly emailAddress?: string;
  /**
   * @deprecated Atlassian removed this property from the Jira v3 user model. The type keeps it so
   * that the code that uses it does not get type errors.
   */
  readonly key?: string;
  /**
   * @deprecated Atlassian removed this property from the Jira v3 user model. The type keeps it so
   * that the code that uses it does not get type errors.
   */
  readonly name?: string;
  readonly self?: string;
  readonly timeZone?: string;
}

/**
 * A restriction on the visibility of a worklog (spec component `Visibility`).
 */
export interface WorklogVisibility {
  readonly type?: 'group' | 'role';
  readonly value?: string;
  readonly identifier?: string | null;
}

/**
 * A full Jira worklog record that POST /worklog/list returns. The spec component `Worklog` has
 * `additionalProperties: true`, so the record can have more properties.
 */
export interface Worklog {
  readonly id?: string;
  readonly issueId?: string;
  readonly author?: WorklogUserDetails;
  readonly updateAuthor?: WorklogUserDetails;
  readonly comment?: unknown;
  readonly created?: string;
  readonly updated?: string;
  readonly started?: string;
  readonly timeSpent?: string;
  readonly timeSpentSeconds?: number;
  readonly self?: string;
  /** A restriction on the visibility of the worklog (spec component `Visibility`). */
  readonly visibility?: WorklogVisibility;
  /** The entity properties of the worklog (spec type `EntityProperty[]`). */
  readonly properties?: { readonly key?: string; readonly value?: unknown }[];
  [key: string]: unknown;
}

/**
 * The Jira global worklog resource. Its resource methods work across issues. The URL paths start
 * with `/rest/api/3/worklog` (B890-B892).
 *
 * This resource is DIFFERENT from the worklog methods for one issue on `IssuesResource`
 * (`/rest/api/3/issue/{id}/worklog`).
 */
export class WorklogResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B890: Gets the IDs of the deleted worklogs.
   * GET /rest/api/3/worklog/deleted
   *
   * Returns one page of `ChangedWorklogs`. The `since` parameter is an epoch timestamp in
   * milliseconds. To get the first page, do not give this parameter.
   *
   * To get all the pages, examine `lastPage`. If it is `false`, call the method again with
   * `since = result.until`.
   */
  async getDeleted(since?: number): Promise<ChangedWorklogs> {
    const query: Record<string, string> = {};
    if (since !== undefined) query['since'] = String(since);

    const response = await this.transport.request<ChangedWorklogs>({
      method: 'GET',
      path: `${this.baseUrl}/worklog/deleted`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B891: Gets the worklogs that have the specified IDs.
   * POST /rest/api/3/worklog/list
   *
   * Returns a bare `Worklog[]`. The array is NOT wrapped in an object and is NOT paginated.
   * The spec limits `ids` to 1–1000 entries.
   *
   * @param ids   The array of worklog IDs (int64). It must not be empty and must not have more than
   *   1000 IDs.
   * @param expand The optional comma-separated list of fields to expand.
   */
  async getList(ids: number[], expand?: string): Promise<Worklog[]> {
    if (ids.length === 0) {
      throw new ValidationError('--ids must contain at least one ID');
    }
    if (ids.length > 1000) {
      throw new ValidationError('--ids cannot exceed 1000 (Atlassian API limit)');
    }

    const query: Record<string, string> = {};
    if (expand !== undefined) query['expand'] = expand;

    const response = await this.transport.request<Worklog[]>({
      method: 'POST',
      path: `${this.baseUrl}/worklog/list`,
      body: { ids },
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B892: Gets the IDs of the updated worklogs.
   * GET /rest/api/3/worklog/updated
   *
   * Returns one page of `ChangedWorklogs`. The `since` parameter is an epoch timestamp in
   * milliseconds. To get the first page, do not give this parameter.
   *
   * To get all the pages, examine `lastPage`. If it is `false`, call the method again with
   * `since = result.until`.
   *
   * @param params.since  The epoch timestamp in milliseconds. The server returns only the worklogs
   *   that were updated after this time.
   * @param params.expand The optional comma-separated list of fields to expand.
   */
  async getUpdated(params?: { since?: number; expand?: string }): Promise<ChangedWorklogs> {
    const query: Record<string, string> = {};
    if (params?.since !== undefined) query['since'] = String(params.since);
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<ChangedWorklogs>({
      method: 'GET',
      path: `${this.baseUrl}/worklog/updated`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }
}
