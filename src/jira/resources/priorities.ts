import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { Priority } from '../types.js';

/**
 * The request body of POST /rest/api/3/priority. The spec `CreatePriorityDetails` makes `name` and
 * `statusColor` necessary. It also makes one of `avatarId` or `iconUrl` necessary, and the request
 * must have only one of them. The SDK recommends `avatarId`, because the sunset of `iconUrl` by
 * Atlassian was on 16 Mar 2025 (CHANGE-1525).
 */
export interface CreatePriorityData {
  readonly name: string;
  readonly description?: string;
  /**
   * An HTTP(S) icon URL, or a built-in path such as `/images/icons/priorities/high.png`.
   * The sunset of this property was on 16 Mar 2025, and `avatarId` replaces it (CHANGE-1525).
   * The SDK keeps it, because the spec schema continues to accept it.
   */
  readonly iconUrl?: string;
  /** The status color in 3-digit or 6-digit hex, for example `#FF0000`. */
  readonly statusColor?: string;
  /**
   * The avatar ID of the priority. It replaces `iconUrl` (sunset). Do not give the two properties
   * together.
   */
  readonly avatarId?: number;
}

/**
 * The request body of PUT /rest/api/3/priority/{id}. The spec `UpdatePriorityDetails` has no
 * necessary fields. Send only the fields that change. Send a minimum of one field.
 * Do not use `iconUrl` together with `avatarId`.
 */
export interface UpdatePriorityData {
  readonly name?: string;
  readonly description?: string;
  /**
   * The sunset of this property was on 16 Mar 2025, and `avatarId` replaces it (CHANGE-1525).
   * The SDK recommends `avatarId`.
   */
  readonly iconUrl?: string;
  readonly statusColor?: string;
  readonly avatarId?: number;
}

/** The query parameters of DELETE /rest/api/3/priority/{id}. */
export interface DeletePriorityParams {
  /**
   * @deprecated This parameter is not part of the Jira spec. The spec of `deletePriority` has no
   * query parameters, so this parameter has no effect that the spec describes. The SDK continues
   * to send it when a value is given.
   */
  readonly replaceWith?: string;
}

/** The request body of PUT /rest/api/3/priority/default. */
export interface SetDefaultPriorityData {
  /**
   * The ID of the priority to set as the default, or `null` so that no priority is the default.
   * The SDK sends it as JSON `null`.
   */
  readonly id: string | null;
}

/** The request body of PUT /rest/api/3/priority/move. */
export interface MovePriorityData {
  /** The IDs of the priorities to move. */
  readonly ids: string[];
  /**
   * The ID of the priority. Jira puts the moved priorities after this priority. Do not use it
   * together with `position`.
   */
  readonly after?: string;
  /**
   * The name of a position to move the priorities to ("First", "Last", and so on). It is necessary
   * if `after` is not given. Spec: ReorderIssuePriorities.position.
   */
  readonly position?: string;
}

/** The query parameters of GET /rest/api/3/priority/search. */
export interface SearchPrioritiesParams {
  /** The pagination start offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of priorities to return in each page. */
  readonly maxResults?: number;
  /**
   * The IDs of the priorities to filter the results by. The SDK sends one `id=` query parameter
   * for each ID.
   */
  readonly id?: string[];
  /**
   * The IDs of the projects. The results have only the priorities that these projects use. The
   * SDK sends one `projectId=` query parameter for each ID.
   */
  readonly projectId?: string[];
  /**
   * If true, Jira returns only the default priority. Atlassian deprecated this parameter and marked
   * it for removal (CHANGE-1655).
   */
  readonly onlyDefault?: boolean;
  /** The text to match against the priority name. */
  readonly priorityName?: string;
  /** The fields to expand in the response. */
  readonly expand?: string;
}

export class PrioritiesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets all the priorities. GET /rest/api/3/priority
   *
   * @deprecated Atlassian deprecates `getPriorities`. Use {@link search}, because it returns the
   * results in pages and can filter them.
   */
  async list(): Promise<Priority[]> {
    const response = await this.transport.request<Priority[]>({
      method: 'GET',
      path: `${this.baseUrl}/priority`,
    });
    return response.data;
  }

  /** Gets the priority that has the specified ID. GET /rest/api/3/priority/{id} */
  async get(id: string): Promise<Priority> {
    const response = await this.transport.request<Priority>({
      method: 'GET',
      path: `${this.baseUrl}/priority/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /**
   * B926: Creates a new priority.
   * POST /rest/api/3/priority
   */
  async create(data: CreatePriorityData): Promise<Priority> {
    rejectIconAndAvatar(data, 'create');
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.iconUrl !== undefined) body['iconUrl'] = data.iconUrl;
    if (data.statusColor !== undefined) body['statusColor'] = data.statusColor;
    if (data.avatarId !== undefined) body['avatarId'] = data.avatarId;

    const response = await this.transport.request<Priority>({
      method: 'POST',
      path: `${this.baseUrl}/priority`,
      body,
    });
    return response.data;
  }

  /**
   * B927: Updates a priority.
   * PUT /rest/api/3/priority/{id}
   *
   * Returns void (204 No Content on success). Only the fields that the caller gives change.
   */
  async update(id: string, data: UpdatePriorityData): Promise<void> {
    rejectIconAndAvatar(data, 'update');
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.iconUrl !== undefined) body['iconUrl'] = data.iconUrl;
    if (data.statusColor !== undefined) body['statusColor'] = data.statusColor;
    if (data.avatarId !== undefined) body['avatarId'] = data.avatarId;
    if (Object.keys(body).length === 0) {
      throw new ValidationError(
        'priorities.update requires at least one of name, description, iconUrl, statusColor or avatarId',
      );
    }

    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/priority/${encodePathSegment(id)}`,
      body,
    });
  }

  /**
   * B641: Deletes a priority.
   * DELETE /rest/api/3/priority/{id}
   *
   * The operation is asynchronous on the server. Jira sends a 303 response that redirects to a
   * task, and the transport follows the redirect. If the promise resolves, Jira accepted the
   * delete. This does not show that Jira completed the delete.
   */
  async delete(id: string, params?: DeletePriorityParams): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.replaceWith !== undefined) query['replaceWith'] = params.replaceWith;

    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/priority/${encodePathSegment(id)}`,
      query,
    });
  }

  /**
   * B642: Sets the default priority.
   * PUT /rest/api/3/priority/default
   */
  async setDefault(data: SetDefaultPriorityData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/priority/default`,
      body: { id: data.id },
    });
  }

  /**
   * B643: Moves priorities to a different position.
   * PUT /rest/api/3/priority/move
   */
  async move(data: MovePriorityData): Promise<void> {
    if (data.ids === undefined || data.ids.length === 0) {
      throw new ValidationError('priorities.move requires at least one id (--ids)');
    }
    if (data.after === undefined && data.position === undefined) {
      throw new ValidationError('priorities.move requires either --after or --position');
    }
    if (data.after !== undefined && data.position !== undefined) {
      throw new ValidationError('priorities.move accepts either --after or --position, not both');
    }
    const body: Record<string, unknown> = { ids: data.ids };
    if (data.after !== undefined) body['after'] = data.after;
    if (data.position !== undefined) body['position'] = data.position;

    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/priority/move`,
      body,
    });
  }

  /**
   * B928: Gets priorities, with optional filters.
   * GET /rest/api/3/priority/search
   *
   * Returns one page of results. To get each priority from all the pages, use {@link searchAll}.
   */
  async search(params?: SearchPrioritiesParams): Promise<OffsetPaginatedResponse<Priority>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<Priority>>({
      method: 'GET',
      path: appendRepeatedParams(
        appendRepeatedParams(`${this.baseUrl}/priority/search`, 'id', params?.id),
        'projectId',
        params?.projectId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B928: Gets each priority from all the pages of GET /rest/api/3/priority/search. The method
   * calls {@link paginateOffset}.
   */
  async *searchAll(params?: Omit<SearchPrioritiesParams, 'startAt'>): AsyncGenerator<Priority> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<Priority>(
      this.transport,
      appendRepeatedParams(
        appendRepeatedParams(`${this.baseUrl}/priority/search`, 'id', params?.id),
        'projectId',
        params?.projectId,
      ),
      query,
      params?.maxResults,
    );
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

/** Spec: `iconUrl` and `avatarId` cannot have a value at the same time. */
function rejectIconAndAvatar(data: { iconUrl?: string; avatarId?: number }, op: string): void {
  if (data.iconUrl !== undefined && data.avatarId !== undefined) {
    throw new ValidationError(`priorities.${op} accepts iconUrl or avatarId, not both`);
  }
}

function buildSearchQuery(
  params: SearchPrioritiesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` / `projectId` are `type: array` query params (repeated `id=a&id=b`),
  // built into the path via `appendRepeatedParams` at each call site.
  if (params?.onlyDefault !== undefined) query['onlyDefault'] = params.onlyDefault;
  if (params?.priorityName !== undefined) query['priorityName'] = params.priorityName;
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}
