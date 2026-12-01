import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * A status that the bulk get, create, and search endpoints return.
 *
 * Spec: `BulkJiraStatus`. `statusCategory` is a string enum (`TODO` | `IN_PROGRESS` | `DONE`), not
 * an object. In the `/rest/api/3/status` endpoint, this property is a `StatusCategory` object,
 * which has more properties. The `/rest/api/3/statuses/search` endpoint (offset pagination) returns
 * this type.
 */
export interface BulkJiraStatus {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly statusCategory?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  /**
   * The scope of the status (`GLOBAL` for company-managed projects, `PROJECT` for team-managed
   * projects).
   */
  readonly scope?: {
    readonly type: 'GLOBAL' | 'PROJECT';
    readonly project?: { readonly id: string };
  };
}

// ─── New types for extended endpoints (B777-B784) ───────────────────────────

/** A status entry in the request body of a bulk create request. */
export interface CreateStatusData {
  readonly name: string;
  readonly description?: string;
  readonly statusCategory: 'TODO' | 'IN_PROGRESS' | 'DONE';
}

/**
 * The scope of the statuses that the request creates (B778).
 *
 * Spec: `StatusScope` (`type` is necessary). `GLOBAL` is for company-managed projects. `PROJECT` is
 * for team-managed projects. The `project.id` property is necessary if `type === 'PROJECT'`.
 */
export interface StatusScope {
  readonly type: 'GLOBAL' | 'PROJECT';
  readonly project?: { readonly id: string };
}

/**
 * A status entry in the request body of a bulk update request.
 * Spec: `StatusUpdate`. The spec makes the ID, `name`, and `statusCategory` necessary.
 */
export interface UpdateStatusData {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly statusCategory: 'TODO' | 'IN_PROGRESS' | 'DONE';
}

/** The enum of `StatusUpdate.statusCategory` in the spec. */
const STATUS_UPDATE_CATEGORIES: readonly string[] = ['TODO', 'IN_PROGRESS', 'DONE'];

/**
 * A page of usage entries. The page is nested in the DTOs of the usage listings (B780
 * issueTypeUsages, B781 projectUsages, B782 workflowUsages).
 *
 * These endpoints use `nextPageToken` (an opaque cursor string) and not the standard offset model.
 * The page is **nested** in the response DTO. The key of the page is different in each response DTO
 * (`projects` / `workflows` / `issueTypes`). The page is not at the top level.
 */
export interface StatusUsagesPage<T> {
  readonly values: T[];
  /** The opaque cursor for the next page. The cursor is missing if there are no more results. */
  readonly nextPageToken?: string;
}

/** One project-usage entry that B781 returns. Spec: `StatusProjectUsage`. */
export interface StatusProjectUsage {
  readonly id: string;
}

/** One workflow-usage entry that B782 returns. Spec: `StatusWorkflowUsageWorkflow`. */
export interface StatusWorkflowUsage {
  readonly id: string;
}

/** One issue-type usage entry that B780 returns. Spec: `StatusProjectIssueTypeUsage`. */
export interface StatusIssueTypeUsage {
  readonly id: string;
}

/**
 * The response DTO for B781 (`GET /statuses/{statusId}/projectUsages`).
 * Spec: `StatusProjectUsageDTO`. The page is nested in the `projects` property.
 */
export interface StatusProjectUsageDTO {
  readonly statusId?: string;
  readonly projects?: StatusUsagesPage<StatusProjectUsage>;
}

/**
 * The response DTO for B782 (`GET /statuses/{statusId}/workflowUsages`).
 * Spec: `StatusWorkflowUsageDTO`. The page is nested in the `workflows` property.
 */
export interface StatusWorkflowUsageDTO {
  readonly statusId?: string;
  readonly workflows?: StatusUsagesPage<StatusWorkflowUsage>;
}

/**
 * The response DTO for B780
 * (`GET /statuses/{statusId}/project/{projectId}/issueTypeUsages`).
 * Spec: `StatusProjectIssueTypeUsageDTO`. The page is nested in the `issueTypes` property.
 */
export interface StatusProjectIssueTypeUsageDTO {
  readonly statusId?: string;
  readonly projectId?: string;
  readonly issueTypes?: StatusUsagesPage<StatusIssueTypeUsage>;
}

/**
 * The query parameters for GET /rest/api/3/statuses/search (B784).
 *
 * The endpoint uses standard Jira offset pagination (`startAt` / `maxResults`).
 */
export interface SearchStatusesParams {
  /** The ID of the project to filter on. */
  readonly projectId?: string;
  /** The start offset for pagination. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of statuses that the server returns for each page. */
  readonly maxResults?: number;
  /** The text that the server compares with the status name. */
  readonly searchString?: string;
  /** The status category to filter on: `'TODO'`, `'IN_PROGRESS'`, or `'DONE'`. */
  readonly statusCategory?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  /**
   * If true, the response includes the global statuses when the request filters by a project. The
   * default is false.
   */
  readonly includeGlobalStatuses?: boolean;
}

/** The query parameters for the usages endpoints (B780-B782). */
export interface StatusUsagesParams {
  /** The opaque cursor that the response for the previous page returned. */
  readonly nextPageToken?: string;
  /** The maximum number of items that the server returns. */
  readonly maxResults?: number;
}

export class StatusesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the statuses that have the specified IDs (`getStatusesById`).
   * GET /rest/api/3/statuses
   *
   * The `id` query parameter of the endpoint is **necessary** (`type: array`). The previous call
   * without a parameter always got a 400 response. To get all the statuses, use the `status`
   * resource (`GET /rest/api/3/status`).
   */
  async list(ids: readonly string[]): Promise<BulkJiraStatus[]> {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new ValidationError('list requires at least one status id (--ids)');
    }
    if (ids.some((id) => id.trim() === '')) {
      throw new ValidationError('list requires non-empty status IDs');
    }
    // `id` is a `type: array` query parameter — emit repeated `id=a&id=b`
    // built into the path (the transport query map collapses duplicate keys).
    const response = await this.transport.request<BulkJiraStatus[]>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/statuses`, 'id', ids),
    });
    return response.data;
  }

  // ── Extended endpoints (B777-B784) ─────────────────────────────────────────

  /**
   * B777: Deletes statuses in bulk.
   * DELETE /rest/api/3/statuses
   *
   * The method returns void. The server sends the status code 200 or 204 if it completes the
   * request.
   */
  async bulkDelete(params: { id: string[] }): Promise<void> {
    if (params.id === undefined || params.id.length === 0) {
      throw new ValidationError('bulkDelete requires at least one id (--ids)');
    }
    if (params.id.some((id) => id.trim() === '')) {
      throw new ValidationError('bulkDelete requires non-empty status IDs');
    }
    // `id` is a `type: array` query parameter — emit repeated `id=a&id=b`
    // (per the v3 spec) built into the path, since the transport `query` map
    // collapses duplicate keys into a single CSV value Jira cannot match.
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: appendRepeatedParams(`${this.baseUrl}/statuses`, 'id', params.id),
    });
  }

  /**
   * B778: Creates statuses in bulk.
   * POST /rest/api/3/statuses
   *
   * The method returns the statuses that the request created.
   */
  async bulkCreate(data: {
    scope: StatusScope;
    statuses: CreateStatusData[];
  }): Promise<BulkJiraStatus[]> {
    if (data.statuses === undefined || data.statuses.length === 0) {
      throw new ValidationError('bulkCreate requires at least one status entry (--value)');
    }
    if (data.scope === undefined) {
      throw new ValidationError('bulkCreate requires a scope (--scope)');
    }
    const response = await this.transport.request<BulkJiraStatus[]>({
      method: 'POST',
      path: `${this.baseUrl}/statuses`,
      body: { scope: data.scope, statuses: data.statuses },
    });
    return response.data;
  }

  /**
   * B779: Updates statuses in bulk.
   * PUT /rest/api/3/statuses
   *
   * The method returns void. The server sends the status code 200 or 204 if it completes the
   * request.
   */
  async bulkUpdate(data: { statuses: UpdateStatusData[] }): Promise<void> {
    if (data.statuses === undefined || data.statuses.length === 0) {
      throw new ValidationError('bulkUpdate requires at least one status entry (--value)');
    }
    // Spec `StatusUpdate` requires id, name and statusCategory, all strings, on every entry.
    data.statuses.forEach((status, i) => {
      for (const key of ['id', 'name', 'statusCategory'] as const) {
        const value: unknown = status?.[key];
        if (value === undefined || value === null || value === '') {
          throw new ValidationError(
            `bulkUpdate statuses[${i}] requires ${key} (spec StatusUpdate)`,
          );
        }
        if (typeof value !== 'string') {
          throw new ValidationError(
            `bulkUpdate statuses[${i}].${key} must be a string, got: ${typeof value} (spec StatusUpdate)`,
          );
        }
      }
      if (!STATUS_UPDATE_CATEGORIES.includes(status.statusCategory)) {
        throw new ValidationError(
          `bulkUpdate statuses[${i}].statusCategory must be one of ${STATUS_UPDATE_CATEGORIES.join(', ')}`,
        );
      }
    });
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/statuses`,
      body: data,
    });
  }

  /**
   * B780: Gets the issue-type usages of a status in a project.
   * GET /rest/api/3/statuses/{statusId}/project/{projectId}/issueTypeUsages
   *
   * The method uses cursor pagination, and not offset pagination. To get the next page, put the
   * `nextPageToken` from the response in `params.nextPageToken`.
   */
  async getIssueTypeUsages(
    statusId: string,
    projectId: string,
    params?: StatusUsagesParams,
  ): Promise<StatusProjectIssueTypeUsageDTO> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;

    const response = await this.transport.request<StatusProjectIssueTypeUsageDTO>({
      method: 'GET',
      path: `${this.baseUrl}/statuses/${encodePathSegment(statusId)}/project/${encodePathSegment(projectId)}/issueTypeUsages`,
      query,
    });
    return response.data;
  }

  /**
   * B781: Gets the project usages of a status.
   * GET /rest/api/3/statuses/{statusId}/projectUsages
   *
   * The method uses cursor pagination. To get the next page, put the `nextPageToken` from the
   * response in `params.nextPageToken`.
   */
  async getProjectUsages(
    statusId: string,
    params?: StatusUsagesParams,
  ): Promise<StatusProjectUsageDTO> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;

    const response = await this.transport.request<StatusProjectUsageDTO>({
      method: 'GET',
      path: `${this.baseUrl}/statuses/${encodePathSegment(statusId)}/projectUsages`,
      query,
    });
    return response.data;
  }

  /**
   * B782: Gets the workflow usages of a status.
   * GET /rest/api/3/statuses/{statusId}/workflowUsages
   *
   * The method uses cursor pagination. To get the next page, put the `nextPageToken` from the
   * response in `params.nextPageToken`.
   */
  async getWorkflowUsages(
    statusId: string,
    params?: StatusUsagesParams,
  ): Promise<StatusWorkflowUsageDTO> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;

    const response = await this.transport.request<StatusWorkflowUsageDTO>({
      method: 'GET',
      path: `${this.baseUrl}/statuses/${encodePathSegment(statusId)}/workflowUsages`,
      query,
    });
    return response.data;
  }

  /**
   * B783: Gets the statuses that have the specified names.
   * GET /rest/api/3/statuses/byNames
   *
   * @param params.names The list of status names. This parameter is necessary (type:array). The SDK
   *   sends one `name=` query parameter for each name.
   * @param params.projectId The ID of the project that limits the search. This parameter is
   *   optional (spec: optional query parameter).
   */
  async byNames(params: { names: string[]; projectId?: string }): Promise<BulkJiraStatus[]> {
    // The spec parameter is `name` (NOT `statusName`), required, 1–50 items and
    // `type: array`: emit repeated `name=a&name=b` built into the path.
    if (params.names.length === 0) {
      throw new ValidationError('byNames requires at least one status name');
    }
    const response = await this.transport.request<BulkJiraStatus[]>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/statuses/byNames`, 'name', params.names),
      query: { projectId: params.projectId },
    });
    return response.data;
  }

  /**
   * B784: Gets one page of the status search results, with optional filters. The method uses offset
   * pagination.
   * GET /rest/api/3/statuses/search
   *
   * To get each status from all the pages, use {@link searchAll}.
   */
  async search(params?: SearchStatusesParams): Promise<OffsetPaginatedResponse<BulkJiraStatus>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<BulkJiraStatus>>({
      method: 'GET',
      path: `${this.baseUrl}/statuses/search`,
      query,
    });
    return response.data;
  }

  /**
   * B784: Gets each status from all the pages of `/statuses/search`. It uses
   * {@link paginateOffset}.
   */
  async *searchAll(params?: Omit<SearchStatusesParams, 'startAt'>): AsyncGenerator<BulkJiraStatus> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    // Omit `startAt` and `maxResults` from base query — `paginateOffset` sets
    // them per page (startAt from cursor, maxResults from pageSize argument).
    const query = buildSearchQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<BulkJiraStatus>(
      this.transport,
      `${this.baseUrl}/statuses/search`,
      query,
      params?.maxResults,
    );
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

function buildSearchQuery(
  params: SearchStatusesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.projectId !== undefined) query['projectId'] = params.projectId;
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  if (params?.searchString !== undefined) query['searchString'] = params.searchString;
  if (params?.statusCategory !== undefined) query['statusCategory'] = params.statusCategory;
  if (params?.includeGlobalStatuses !== undefined)
    query['includeGlobalStatuses'] = params.includeGlobalStatuses;
  return query;
}
