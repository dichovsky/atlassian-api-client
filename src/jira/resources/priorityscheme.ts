import type { Transport } from '../../core/types.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { encodePathSegment } from '../../core/path.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { Task } from './task.js';

/**
 * The sort options for `GET /rest/api/3/priorityscheme`. `name` and `+name` sort the results
 * ascending. `-name` sorts them descending.
 */
export type PrioritySchemeOrderBy = 'name' | '+name' | '-name';

/**
 * A Jira priority scheme (`/rest/api/3/priorityscheme`).
 *
 * Note: No name in `src/jira/types.ts` is the same as `PriorityScheme`. The type uses the name
 * without a prefix.
 */
export interface PriorityScheme {
  readonly id: string;
  readonly name: string;
  readonly self?: string;
  readonly description?: string;
  readonly defaultPriorityId?: string;
  /**
   * If true, this scheme is the default priority scheme. Spec: the field that you can read is
   * `default`. The field `isDefault` is write-only (an input of create and update). Jira never
   * returns it, so a read of it always gave `undefined`.
   */
  readonly default?: boolean;
  readonly priorities?: OffsetPaginatedResponse<PriorityWithSequence>;
  readonly projects?: OffsetPaginatedResponse<PrioritySchemeProject>;
}

/**
 * A priority with sequence data, as it occurs in the pages that the priority-scheme endpoints
 * return.
 *
 * This type is different from the legacy `Priority` interface in `src/jira/types.ts`. It adds the
 * `sequence` field that the priority-scheme endpoints return.
 */
export interface PriorityWithSequence {
  readonly id: string;
  readonly name: string;
  readonly self?: string;
  readonly description?: string;
  readonly iconUrl?: string;
  readonly statusColor?: string;
  readonly isDefault?: boolean;
  readonly sequence?: string;
}

/**
 * A project entry that `GET /rest/api/3/priorityscheme/{schemeId}/projects` returns.
 *
 * Note: The name of this type is different from the name of the legacy `Project` interface in
 * `src/jira/types.ts`. That interface has a different shape with more data.
 */
export interface PrioritySchemeProject {
  readonly id: string;
  readonly key?: string;
  readonly name?: string;
  readonly self?: string;
  /** The project type. */
  readonly projectTypeKey?: 'software' | 'service_desk' | 'business' | 'product_discovery';
  readonly simplified?: boolean;
  readonly avatarUrls?: Readonly<Record<string, string>>;
  readonly projectCategory?: {
    readonly id?: string;
    readonly name?: string;
    readonly description?: string;
    /** The URL of the project category. */
    readonly self?: string;
  };
}

/**
 * The `add` / `remove` lists that the update request body uses for `priorities` and `projects`.
 */
export interface IdListUpdate {
  readonly add?: { readonly ids: number[] };
  readonly remove?: { readonly ids: number[] };
}

/**
 * The mapping of issue priorities for changes in priority schemes. The keys are the priority IDs
 * before the change. The values are the priority IDs after the change.
 *
 * - `in`: The mappings for issues that move **into** this priority scheme.
 * - `out`: The mappings for issues that move **out of** this priority scheme. They are necessary
 *   in an update that removes projects. Jira ignores them in a create request.
 */
export interface PriorityMapping {
  readonly in?: Readonly<Record<string, number>>;
  readonly out?: Readonly<Record<string, number>>;
}

/** The query parameters of `GET /rest/api/3/priorityscheme`. */
export interface ListPrioritySchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /**
   * The priority IDs to filter the results by. The results have the schemes that include one or
   * more of these priorities.
   */
  readonly priorityId?: number[];
  /** The IDs of the schemes to filter the results by. */
  readonly schemeId?: number[];
  /** The text for a substring match on the scheme name. */
  readonly schemeName?: string;
  /** If true, Jira returns only the default priority scheme. */
  readonly onlyDefault?: boolean;
  readonly orderBy?: PrioritySchemeOrderBy;
  /** The expand keys, separated by commas, for example `"priorities,projects"`. */
  readonly expand?: string;
}

/** The request body of `POST /rest/api/3/priorityscheme`. */
export interface CreatePrioritySchemeData {
  readonly name: string;
  readonly defaultPriorityId: number;
  readonly priorityIds: number[];
  readonly description?: string;
  readonly projectIds?: number[];
  readonly mappings?: PriorityMapping;
}

/** The request body of `PUT /rest/api/3/priorityscheme/{schemeId}`. */
export interface UpdatePrioritySchemeData {
  readonly name?: string;
  readonly description?: string;
  readonly defaultPriorityId?: number;
  readonly priorities?: IdListUpdate;
  readonly projects?: IdListUpdate;
  readonly mappings?: PriorityMapping;
}

/**
 * The response envelope of `POST /rest/api/3/priorityscheme`. The response of `PUT` also has the
 * task field.
 */
export interface PrioritySchemeId {
  readonly id?: string;
  readonly task?: Task;
}

/** The response envelope of `PUT /rest/api/3/priorityscheme/{schemeId}`. */
export interface UpdatePrioritySchemeResponse {
  readonly task?: Task;
  readonly priorityScheme?: PriorityScheme;
}

/** The query parameters of `GET /rest/api/3/priorityscheme/{schemeId}/priorities`. */
export interface ListPrioritySchemePrioritiesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The query parameters of `GET /rest/api/3/priorityscheme/{schemeId}/projects`. */
export interface ListPrioritySchemeProjectsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly projectId?: number[];
  readonly query?: string;
}

/** The lists to add and to remove in the suggested-mappings request. */
export interface SuggestedPriorityChanges {
  readonly add?: number[];
  readonly remove?: number[];
}

/** The list to add in the suggested-mappings request. This type has no list to remove. */
export interface SuggestedProjectChanges {
  readonly add?: number[];
}

/** The request body of `POST /rest/api/3/priorityscheme/mappings`. */
export interface SuggestedMappingsData {
  readonly schemeId?: number;
  readonly priorities?: SuggestedPriorityChanges;
  readonly projects?: SuggestedProjectChanges;
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The query parameters of `GET /rest/api/3/priorityscheme/priorities/available`. */
export interface ListAvailablePrioritiesParams {
  readonly schemeId: string;
  readonly query?: string;
  readonly exclude?: string[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/**
 * The resource methods for Jira priority schemes — B644-B651.
 *
 * The methods are for all of the `/rest/api/3/priorityscheme` API. They get lists of schemes in
 * pages, and they create, update, and delete schemes. They get lists of the priorities and of the
 * projects of one scheme in pages. They also send requests to the two helper endpoints
 * `/priorityscheme/mappings` (suggested mappings) and `/priorityscheme/priorities/available` (the
 * priorities that you can add to a scheme).
 *
 * In the Jira v3 spec, the server can complete the operation of `create` synchronously (201,
 * returns `{id}`) or asynchronously (202, returns `{id, task}`). The server always completes the
 * operation of `update` asynchronously (202) and returns `{task, priorityScheme}`. `delete` returns
 * `204 No Content`.
 */
export class PrioritySchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B644: Gets one page of priority schemes, with offset pagination.
   * GET /rest/api/3/priorityscheme
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(params?: ListPrioritySchemesParams): Promise<OffsetPaginatedResponse<PriorityScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<PriorityScheme>>({
      method: 'GET',
      path: buildListPath(`${this.baseUrl}/priorityscheme`, params),
      query,
    });
    return response.data;
  }

  /**
   * B644: Gets each priority scheme from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAll(
    params?: Omit<ListPrioritySchemesParams, 'startAt'>,
  ): AsyncGenerator<PriorityScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<PriorityScheme>(
      this.transport,
      buildListPath(`${this.baseUrl}/priorityscheme`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B645: Creates a new priority scheme.
   * POST /rest/api/3/priorityscheme
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreatePrioritySchemeData): Promise<PrioritySchemeId> {
    const body: Record<string, unknown> = {
      name: data.name,
      defaultPriorityId: data.defaultPriorityId,
      priorityIds: data.priorityIds,
    };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.projectIds !== undefined) body['projectIds'] = data.projectIds;
    if (data.mappings !== undefined) body['mappings'] = data.mappings;
    const response = await this.transport.request<PrioritySchemeId>({
      method: 'POST',
      path: `${this.baseUrl}/priorityscheme`,
      body,
    });
    return response.data;
  }

  /**
   * B646: Deletes a priority scheme.
   * DELETE /rest/api/3/priorityscheme/{schemeId}
   *
   * This operation is available only for schemes that have no associated projects.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(schemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}`,
    });
  }

  /**
   * B647: Updates a priority scheme. Returns the task envelope, as in the spec. The server
   * completes the update asynchronously.
   * PUT /rest/api/3/priorityscheme/{schemeId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(
    schemeId: string,
    data: UpdatePrioritySchemeData,
  ): Promise<UpdatePrioritySchemeResponse> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.defaultPriorityId !== undefined) body['defaultPriorityId'] = data.defaultPriorityId;
    if (data.priorities !== undefined) body['priorities'] = data.priorities;
    if (data.projects !== undefined) body['projects'] = data.projects;
    if (data.mappings !== undefined) body['mappings'] = data.mappings;
    const response = await this.transport.request<UpdatePrioritySchemeResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}`,
      body,
    });
    return response.data;
  }

  /**
   * B648: Gets one page of the priorities in a scheme.
   * GET /rest/api/3/priorityscheme/{schemeId}/priorities
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listPriorities(
    schemeId: string,
    params?: ListPrioritySchemePrioritiesParams,
  ): Promise<OffsetPaginatedResponse<PriorityWithSequence>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildPaginationQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<PriorityWithSequence>>({
      method: 'GET',
      path: `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}/priorities`,
      query,
    });
    return response.data;
  }

  /**
   * B648: Gets each priority in a scheme from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listPrioritiesAll(
    schemeId: string,
    params?: Omit<ListPrioritySchemePrioritiesParams, 'startAt'>,
  ): AsyncGenerator<PriorityWithSequence> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildPaginationQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<PriorityWithSequence>(
      this.transport,
      `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}/priorities`,
      query,
      params?.maxResults,
    );
  }

  /**
   * B649: Gets one page of the projects that are associated with a priority scheme.
   * GET /rest/api/3/priorityscheme/{schemeId}/projects
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listProjects(
    schemeId: string,
    params?: ListPrioritySchemeProjectsParams,
  ): Promise<OffsetPaginatedResponse<PrioritySchemeProject>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectsQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<PrioritySchemeProject>>({
      method: 'GET',
      path: buildProjectsPath(
        `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}/projects`,
        params,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B649: Gets each project in a scheme from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listProjectsAll(
    schemeId: string,
    params?: Omit<ListPrioritySchemeProjectsParams, 'startAt'>,
  ): AsyncGenerator<PrioritySchemeProject> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectsQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<PrioritySchemeProject>(
      this.transport,
      buildProjectsPath(
        `${this.baseUrl}/priorityscheme/${encodePathSegment(schemeId)}/projects`,
        params,
      ),
      query,
      params?.maxResults,
    );
  }

  /**
   * B650: Gets suggested priority mappings for a proposed scheme change.
   * POST /rest/api/3/priorityscheme/mappings
   *
   * The request body gives the priorities and projects that the change adds or removes. The
   * response lists the priorities for which a mapping is necessary to apply the change safely.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async suggestedMappings(
    data?: SuggestedMappingsData,
  ): Promise<OffsetPaginatedResponse<PriorityWithSequence>> {
    if (data?.maxResults !== undefined) validatePageSize(data.maxResults, 'maxResults');
    const body: Record<string, unknown> = {};
    if (data?.schemeId !== undefined) body['schemeId'] = data.schemeId;
    if (data?.priorities !== undefined) body['priorities'] = data.priorities;
    if (data?.projects !== undefined) body['projects'] = data.projects;
    if (data?.startAt !== undefined) body['startAt'] = data.startAt;
    if (data?.maxResults !== undefined) body['maxResults'] = data.maxResults;
    const response = await this.transport.request<OffsetPaginatedResponse<PriorityWithSequence>>({
      method: 'POST',
      path: `${this.baseUrl}/priorityscheme/mappings`,
      body,
    });
    return response.data;
  }

  /**
   * B651: Gets one page of the priorities that you can add to a scheme.
   * GET /rest/api/3/priorityscheme/priorities/available
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listAvailablePriorities(
    params: ListAvailablePrioritiesParams,
  ): Promise<OffsetPaginatedResponse<PriorityWithSequence>> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildAvailablePrioritiesQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<PriorityWithSequence>>({
      method: 'GET',
      path: buildAvailablePrioritiesPath(
        `${this.baseUrl}/priorityscheme/priorities/available`,
        params,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B651: Gets each available priority for a scheme from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAvailablePrioritiesAll(
    params: Omit<ListAvailablePrioritiesParams, 'startAt'>,
  ): AsyncGenerator<PriorityWithSequence> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildAvailablePrioritiesQuery({
      ...params,
      startAt: undefined,
      maxResults: undefined,
    });
    yield* paginateOffset<PriorityWithSequence>(
      this.transport,
      buildAvailablePrioritiesPath(`${this.baseUrl}/priorityscheme/priorities/available`, params),
      query,
      params.maxResults,
    );
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListPrioritySchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `priorityId` and `schemeId` are `type: array` query params, emitted as
  // repeated params via `buildListPath` (not CSV-joined into the scalar bag).
  if (params?.schemeName !== undefined) query['schemeName'] = params.schemeName;
  if (params?.onlyDefault !== undefined) query['onlyDefault'] = params.onlyDefault;
  if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}

/**
 * Appends the `priorityId` and `schemeId` (`type: array`) query parameters to a scheme-list path.
 * It adds one query parameter for each value.
 */
function buildListPath(basePath: string, params: ListPrioritySchemesParams | undefined): string {
  let path = appendRepeatedParams(basePath, 'priorityId', params?.priorityId);
  path = appendRepeatedParams(path, 'schemeId', params?.schemeId);
  return path;
}

function buildPaginationQuery(
  params: ListPrioritySchemePrioritiesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  return query;
}

function buildProjectsQuery(
  params: ListPrioritySchemeProjectsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is a `type: array` query param, emitted as repeated params via
  // `buildProjectsPath` (not CSV-joined into the scalar query bag).
  if (params?.query !== undefined) query['query'] = params.query;
  return query;
}

/**
 * Appends the `projectId` (`type: array`) query parameter to a scheme-projects path. It adds one
 * query parameter for each value.
 */
function buildProjectsPath(
  basePath: string,
  params: ListPrioritySchemeProjectsParams | undefined,
): string {
  return appendRepeatedParams(basePath, 'projectId', params?.projectId);
}

function buildAvailablePrioritiesQuery(
  params: ListAvailablePrioritiesParams,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {
    schemeId: params.schemeId,
  };
  if (params.startAt !== undefined) query['startAt'] = params.startAt;
  if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
  if (params.query !== undefined) query['query'] = params.query;
  // `exclude` is a `type: array` query param, emitted as repeated params via
  // `buildAvailablePrioritiesPath` (not CSV-joined into the scalar bag).
  // `schemeId` is `type: string` here, so it stays a scalar query param.
  return query;
}

/**
 * Appends the `exclude` (`type: array`) query parameter to an available-priorities path. It adds
 * one query parameter for each value.
 */
function buildAvailablePrioritiesPath(
  basePath: string,
  params: ListAvailablePrioritiesParams,
): string {
  return appendRepeatedParams(basePath, 'exclude', params.exclude);
}
