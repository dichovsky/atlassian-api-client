import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * A Jira issue resolution, for example Fixed, Won't Fix, or Duplicate.
 *
 * Resolutions are global for each Jira site. All resolutions are available for all
 * issues, in all projects and for all issue types.
 *
 * The spec `Resolution` schema has this shape. GET /resolution and
 * GET /resolution/{id} use it. The deprecated GET /resolution list endpoint
 * also returns this shape.
 */
export interface Resolution {
  readonly id: string;
  readonly name: string;
  readonly self?: string;
  readonly description?: string;
}

/**
 * A resolution that the search endpoint returns (GET /resolution/search).
 *
 * The spec `ResolutionJsonBean` schema has this shape. The name of the
 * property is `default`, not `isDefault`. The schema includes `iconUrl`.
 */
export interface ResolutionJsonBean {
  readonly id?: string;
  readonly name?: string;
  readonly self?: string;
  readonly description?: string;
  readonly iconUrl?: string;
  /**
   * If true, this is the default resolution.
   * In the spec, the name of this property is `default`.
   */
  readonly default?: boolean;
}

/**
 * The ID of a new resolution.
 *
 * The spec `ResolutionId` schema has this shape. POST /resolution
 * returns it in a 201 response.
 */
export interface ResolutionId {
  /** The ID of the issue resolution. */
  readonly id: string;
}

/**
 * A task that runs for an asynchronous operation.
 *
 * The spec `TaskProgressBeanObject` schema has this shape. DELETE /resolution/{id}
 * returns it in a 303 response.
 */
export interface ResolutionTaskProgress {
  readonly id: string;
  readonly description?: string;
  readonly status: string;
  readonly progress: number;
  readonly elapsedRuntime: number;
  readonly submitted?: number;
  readonly started?: number;
  readonly finished?: number;
  readonly lastUpdate?: number;
  readonly message?: string;
  readonly result?: unknown;
  readonly self: string;
}

/** Request body for POST /rest/api/3/resolution. */
export interface CreateResolutionData {
  readonly name: string;
  readonly description?: string;
}

/** Request body for PUT /rest/api/3/resolution/{id}. */
export interface UpdateResolutionData {
  /** The spec makes this property necessary (UpdateResolutionDetails: required: ["name"]). */
  readonly name: string;
  readonly description?: string;
}

/** Query parameters for DELETE /rest/api/3/resolution/{id}. */
export interface DeleteResolutionParams {
  /**
   * The ID of the resolution to which the server moves the issues of the deleted resolution.
   * The Jira v3 spec makes this property necessary (replaceWith: required: true). The SDK keeps
   * it optional so that the public signature does not change. The CLI always sends it.
   */
  readonly replaceWith?: string;
}

/** Request body for PUT /rest/api/3/resolution/default. */
export interface SetDefaultResolutionData {
  /**
   * The ID of the resolution to set as the default. Use `null` so that no resolution is the
   * default. The SDK sends it as JSON `null`.
   */
  readonly id: string | null;
}

/** Request body for PUT /rest/api/3/resolution/move. */
export interface MoveResolutionData {
  /** The IDs of the resolutions to move, in the new sequence that you want. */
  readonly ids: string[];
  /**
   * The ID of the resolution after which the server puts the moved resolutions.
   * You cannot use this property and `position` together.
   */
  readonly after?: string;
  /**
   * A named position to move the resolutions to, for example "First" or "Last".
   * You must give this property if you do not give `after`.
   * In the spec, this is ReorderIssueResolutionsRequest.position.
   */
  readonly position?: string;
}

/** Query parameters for GET /rest/api/3/resolution/search. */
export interface SearchResolutionsParams {
  /** The pagination start offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of resolutions to return in each page. */
  readonly maxResults?: number;
  /**
   * A filter for the specified resolution IDs.
   * The SDK sends one `id` query parameter for each ID.
   */
  readonly id?: string[];
  /** If true, the server returns only the default resolution. */
  readonly onlyDefault?: boolean;
}

/**
 * The Jira Issue Resolutions resource. It has the CRUD endpoints for
 * `/rest/api/3/resolution` and for the `default` and `move` sub-resources.
 *
 * B931 (`list`) is deprecated in the Jira Cloud REST v3 spec. This SDK recommends the `search`
 * method (B718) for production use. The SDK keeps the `list` method for completeness. A caller
 * for the previous API behavior, or a caller that must have a full unsorted list, can use it
 * without workarounds.
 */
export class ResolutionResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B931 (deprecated): Gets all the resolutions.
   *
   * @deprecated Use {@link search} / {@link searchAll} and not this method. Atlassian
   * deprecates the `/resolution` bare GET in the v3 spec. Atlassian can remove it in a future
   * API version. It cannot paginate or filter the results.
   *
   * GET /rest/api/3/resolution
   */
  async list(): Promise<Resolution[]> {
    const response = await this.transport.request<Resolution[]>({
      method: 'GET',
      path: `${this.baseUrl}/resolution`,
    });
    return response.data;
  }

  /**
   * B714: Gets the resolution that has the specified ID.
   * GET /rest/api/3/resolution/{id}
   */
  async get(id: string): Promise<Resolution> {
    const response = await this.transport.request<Resolution>({
      method: 'GET',
      path: `${this.baseUrl}/resolution/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /**
   * B712: Creates a new resolution.
   * POST /rest/api/3/resolution
   *
   * Returns the ID of the new resolution (spec 201: ResolutionId).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateResolutionData): Promise<ResolutionId> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;

    const response = await this.transport.request<ResolutionId>({
      method: 'POST',
      path: `${this.baseUrl}/resolution`,
      body,
    });
    return response.data;
  }

  /**
   * B715: Updates a resolution.
   * PUT /rest/api/3/resolution/{id}
   *
   * Returns void. The server returns 204 No Content when it completes the update.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(id: string, data: UpdateResolutionData): Promise<void> {
    if (data.name === undefined || data.name === null || data.name === '') {
      throw new ValidationError(
        'resolutions.update requires name (Jira spec: name is required for PUT /resolution/{id})',
      );
    }
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;

    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/resolution/${encodePathSegment(id)}`,
      body,
    });
  }

  /**
   * B713: Deletes a resolution (asynchronous operation).
   * DELETE /rest/api/3/resolution/{id}
   *
   * The operation is asynchronous. It returns a task progress object
   * (spec 303: TaskProgressBeanObject). Follow the `self` link to monitor
   * the status of the task.
   *
   * The Jira v3 spec makes the `replaceWith` parameter necessary.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(id: string, params?: DeleteResolutionParams): Promise<ResolutionTaskProgress> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.replaceWith !== undefined) query['replaceWith'] = params.replaceWith;

    const response = await this.transport.request<ResolutionTaskProgress>({
      method: 'DELETE',
      path: `${this.baseUrl}/resolution/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * B716: Sets the default resolution.
   * PUT /rest/api/3/resolution/default
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async setDefault(data: SetDefaultResolutionData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/resolution/default`,
      body: { id: data.id },
    });
  }

  /**
   * B717: Changes the sequence of the resolutions.
   * PUT /rest/api/3/resolution/move
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async moveResolutions(data: MoveResolutionData): Promise<void> {
    if (data.ids === undefined || data.ids.length === 0) {
      throw new ValidationError('moveResolutions requires at least one id (--ids)');
    }
    if (data.after === undefined && data.position === undefined) {
      throw new ValidationError('moveResolutions requires either --after or --position');
    }
    if (data.after !== undefined && data.position !== undefined) {
      throw new ValidationError('moveResolutions accepts either --after or --position, not both');
    }
    const body: Record<string, unknown> = { ids: data.ids };
    if (data.after !== undefined) body['after'] = data.after;
    if (data.position !== undefined) body['position'] = data.position;

    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/resolution/move`,
      body,
    });
  }

  /**
   * B718: Gets one page of resolutions. The optional filters limit the results.
   * GET /rest/api/3/resolution/search
   *
   * Returns one page of results. To get each resolution from all the pages, use
   * {@link searchAll}. The type of each item is {@link ResolutionJsonBean}. This is the spec
   * schema for this endpoint.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async search(
    params?: SearchResolutionsParams,
  ): Promise<OffsetPaginatedResponse<ResolutionJsonBean>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<ResolutionJsonBean>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/resolution/search`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /**
   * B718: Gets each resolution from all the pages of the search endpoint.
   * It uses {@link paginateOffset} to get the pages.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *searchAll(
    params?: Omit<SearchResolutionsParams, 'startAt'>,
  ): AsyncGenerator<ResolutionJsonBean> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    // Omit `startAt` and `maxResults` from base query — `paginateOffset` sets
    // them per page (startAt from cursor, maxResults from pageSize argument).
    const query = buildSearchQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<ResolutionJsonBean>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/resolution/search`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

function buildSearchQuery(
  params: SearchResolutionsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` is a `type: array` query parameter (repeated `id=a&id=b` per the v3
  // spec), built into the path via `appendRepeatedParams` at each call site —
  // not CSV-joined here (the transport `query` map collapses duplicate keys).
  if (params?.onlyDefault !== undefined) query['onlyDefault'] = params.onlyDefault;
  return query;
}
