import type { Transport } from '../../core/types.js';

/**
 * One `(issueId, worklogId)` lookup key.
 *
 * Spec: `WorklogCompositeKey`. The two IDs are int64 integers.
 */
export interface WorklogCompositeKey {
  readonly issueId: number;
  readonly worklogId: number;
}

/**
 * The request body of the bulk worklog lookup.
 *
 * Spec: `BulkWorklogKeyRequestBean`. It is a list of issue/worklog ID pairs for the lookup.
 * The endpoint (`getWorklogsByIssueIdAndWorklogId`) is a bulk *lookup*. It does not create a
 * worklog.
 */
export interface BulkWorklogData {
  readonly requests: readonly WorklogCompositeKey[];
}

/**
 * One found worklog key in the response.
 *
 * Spec: `WorklogKeyResult`. It has the issue ID and the worklog ID of a worklog that Jira found.
 * The schema makes the two properties optional.
 */
export interface WorklogKeyResult {
  readonly issueId?: number;
  readonly worklogId?: number;
}

/**
 * The response of the bulk worklog lookup.
 *
 * Spec: `BulkWorklogKeyResponseBean`. It has the worklogs that Jira found, with their issue IDs
 * and worklog IDs.
 */
export interface BulkWorklogResponse {
  readonly worklogs?: readonly WorklogKeyResult[];
}

/**
 * The resource for the Jira Latest (internal API): POST /rest/internal/api/latest/worklog/bulk.
 *
 * @devnotes The URL paths start with `/rest/internal/api/latest`. It is an internal Jira API alias
 * for the version of the API. The operation IS documented in the pinned platform v3 spec
 * (`getWorklogsByIssueIdAndWorklogId`). There is no other guarantee that it stays stable for a long
 * time.
 */
export class LatestResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets worklogs in bulk by `(issueId, worklogId)` pairs.
   * The route is POST /rest/internal/api/latest/worklog/bulk
   * (`getWorklogsByIssueIdAndWorklogId`).
   *
   * The path is `/worklog/bulk`, but this method gets worklogs. It does not create a worklog.
   * Give the ID pairs for the lookup in `data.requests`.
   */
  async bulkWorklog(data: BulkWorklogData): Promise<BulkWorklogResponse> {
    const response = await this.transport.request<BulkWorklogResponse>({
      method: 'POST',
      path: `${this.baseUrl}/worklog/bulk`,
      body: data,
    });
    return response.data;
  }
}
