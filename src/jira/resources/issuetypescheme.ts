import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/** A Jira issue type scheme. */
export interface IssueTypeScheme {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly defaultIssueTypeId?: string;
  readonly isDefault?: boolean;
}

/** The values that the `orderBy` query parameter of GET /rest/api/3/issuetypescheme accepts. */
export type IssueTypeSchemeOrderBy = 'name' | '-name' | '+name' | 'id' | '-id' | '+id';

/** The query parameters of GET /rest/api/3/issuetypescheme. */
export interface ListIssueTypeSchemesParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of results in one page. The default is 50. */
  readonly maxResults?: number;
  /** The filter for the scheme IDs. */
  readonly id?: string[];
  /** The field to sort the results by. */
  readonly orderBy?: IssueTypeSchemeOrderBy;
  /** The expand value. It makes the server return more scheme fields. */
  readonly expand?: string;
  /** The filter for a substring of the scheme name. */
  readonly queryString?: string;
}

/** The request body of POST /rest/api/3/issuetypescheme. */
export interface CreateIssueTypeSchemeData {
  readonly name: string;
  readonly description?: string;
  readonly defaultIssueTypeId?: string;
  /**
   * The issue type IDs. One or more of the IDs must be the ID of a standard issue type. The spec
   * makes this property necessary.
   */
  readonly issueTypeIds: string[];
}

/** The request body of PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}. */
export interface UpdateIssueTypeSchemeData {
  readonly name?: string;
  readonly description?: string;
  readonly defaultIssueTypeId?: string;
}

/** The request body of PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}/issuetype. */
export interface AddIssueTypesToSchemeData {
  readonly issueTypeIds: string[];
}

/** The special position values to move issue types in a scheme. */
export type IssueTypeMovePosition = 'First' | 'Last';

/** The request body of PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}/issuetype/move. */
export interface MoveIssueTypesData {
  readonly issueTypeIds: string[];
  readonly after?: string;
  readonly position?: IssueTypeMovePosition;
}

/** One mapping entry that GET /rest/api/3/issuetypescheme/mapping returns. */
export interface IssueTypeSchemeMapping {
  readonly issueTypeSchemeId: string;
  readonly issueTypeId: string;
}

/** The query parameters of GET /rest/api/3/issuetypescheme/mapping. */
export interface ListIssueTypeSchemeMappingsParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of results in one page. The default is 50. */
  readonly maxResults?: number;
  /** The filter for the issue type scheme IDs. */
  readonly issueTypeSchemeId?: string[];
}

/** One project-scheme mapping entry that GET /rest/api/3/issuetypescheme/project returns. */
export interface IssueTypeSchemeProjectAssociation {
  readonly issueTypeScheme: IssueTypeScheme;
  readonly projectIds: string[];
}

/** The query parameters of GET /rest/api/3/issuetypescheme/project. */
export interface ListIssueTypeSchemeProjectAssociationParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of results in one page. The default is 50. */
  readonly maxResults?: number;
  /** The filter for the project IDs. The API makes this parameter necessary. */
  readonly projectId: string[];
}

/** The request body of PUT /rest/api/3/issuetypescheme/project. */
export interface AssignIssueTypeSchemeToProjectData {
  readonly issueTypeSchemeId: string;
  readonly projectId: string;
}

/**
 * The response of POST /rest/api/3/issuetypescheme.
 *
 * Spec: `IssueTypeSchemeID`. The property is `issueTypeSchemeId`, not `id`.
 */
export interface CreatedIssueTypeScheme {
  readonly issueTypeSchemeId: string;
}

/**
 * The resource for Jira issue type schemes (B566-B575).
 *
 * It has the resource methods for all the endpoints of `/rest/api/3/issuetypescheme`:
 * - lists with pagination
 * - create, update, and delete requests
 * - mapping queries
 * - assignments of schemes to projects
 * - the management of the issue types in a scheme
 */
export class IssueTypeSchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B566: Gets one page of issue type schemes with offset pagination.
   * The route is GET /rest/api/3/issuetypescheme.
   */
  async list(
    params?: ListIssueTypeSchemesParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<IssueTypeScheme>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/issuetypescheme`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /**
   * B566: Gets each issue type scheme from all the pages. This method uses {@link paginateOffset}.
   */
  async *listAll(
    params?: Omit<ListIssueTypeSchemesParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueTypeScheme>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/issuetypescheme`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }

  /**
   * B567: Creates a new issue type scheme.
   * The route is POST /rest/api/3/issuetypescheme.
   */
  async create(data: CreateIssueTypeSchemeData): Promise<CreatedIssueTypeScheme> {
    const body: Record<string, unknown> = { name: data.name, issueTypeIds: data.issueTypeIds };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.defaultIssueTypeId !== undefined) body['defaultIssueTypeId'] = data.defaultIssueTypeId;
    const response = await this.transport.request<CreatedIssueTypeScheme>({
      method: 'POST',
      path: `${this.baseUrl}/issuetypescheme`,
      body,
    });
    return response.data;
  }

  /**
   * B568: Deletes an issue type scheme.
   * The route is DELETE /rest/api/3/issuetypescheme/{issueTypeSchemeId}.
   */
  async delete(issueTypeSchemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuetypescheme/${encodePathSegment(issueTypeSchemeId)}`,
    });
  }

  /**
   * B569: Updates an issue type scheme. This method returns void (204 No Content).
   * The route is PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}.
   */
  async update(issueTypeSchemeId: string, data: UpdateIssueTypeSchemeData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.defaultIssueTypeId !== undefined) body['defaultIssueTypeId'] = data.defaultIssueTypeId;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescheme/${encodePathSegment(issueTypeSchemeId)}`,
      body,
    });
  }

  /**
   * B570: Adds issue types to an issue type scheme.
   * The route is PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}/issuetype.
   */
  async addIssueTypes(issueTypeSchemeId: string, data: AddIssueTypesToSchemeData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescheme/${encodePathSegment(issueTypeSchemeId)}/issuetype`,
      body: { issueTypeIds: data.issueTypeIds },
    });
  }

  /**
   * B571: Removes an issue type from an issue type scheme.
   * The route is DELETE /rest/api/3/issuetypescheme/{issueTypeSchemeId}/issuetype/{issueTypeId}.
   */
  async removeIssueType(issueTypeSchemeId: string, issueTypeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuetypescheme/${encodePathSegment(issueTypeSchemeId)}/issuetype/${encodePathSegment(issueTypeId)}`,
    });
  }

  /**
   * B572: Moves issue types in an issue type scheme.
   * The route is PUT /rest/api/3/issuetypescheme/{issueTypeSchemeId}/issuetype/move.
   */
  async moveIssueTypes(issueTypeSchemeId: string, data: MoveIssueTypesData): Promise<void> {
    const body: Record<string, unknown> = { issueTypeIds: data.issueTypeIds };
    if (data.after !== undefined) body['after'] = data.after;
    if (data.position !== undefined) body['position'] = data.position;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescheme/${encodePathSegment(issueTypeSchemeId)}/issuetype/move`,
      body,
    });
  }

  /**
   * B573: Gets one page of issue type scheme mappings (scheme → issue type).
   * The route is GET /rest/api/3/issuetypescheme/mapping.
   */
  async listMapping(
    params?: ListIssueTypeSchemeMappingsParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeSchemeMapping>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildMappingQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<IssueTypeSchemeMapping>>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/issuetypescheme/mapping`,
        'issueTypeSchemeId',
        params?.issueTypeSchemeId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B573: Gets each mapping entry from all the pages. This method uses {@link paginateOffset}.
   */
  async *listMappingAll(
    params?: Omit<ListIssueTypeSchemeMappingsParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeSchemeMapping> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildMappingQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueTypeSchemeMapping>(
      this.transport,
      appendRepeatedParams(
        `${this.baseUrl}/issuetypescheme/mapping`,
        'issueTypeSchemeId',
        params?.issueTypeSchemeId,
      ),
      query,
      params?.maxResults,
    );
  }

  /**
   * B574: Gets one page of issue type schemes with their projects.
   * The route is GET /rest/api/3/issuetypescheme/project.
   *
   * The Jira API makes `projectId` necessary.
   */
  async listProject(
    params: ListIssueTypeSchemeProjectAssociationParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeSchemeProjectAssociation>> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<IssueTypeSchemeProjectAssociation>
    >({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/issuetypescheme/project`,
        'projectId',
        params.projectId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B574: Gets each project-scheme mapping from all the pages. This method uses
   * {@link paginateOffset}.
   *
   * The Jira API makes `projectId` necessary.
   */
  async *listProjectAll(
    params: Omit<ListIssueTypeSchemeProjectAssociationParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeSchemeProjectAssociation> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueTypeSchemeProjectAssociation>(
      this.transport,
      appendRepeatedParams(
        `${this.baseUrl}/issuetypescheme/project`,
        'projectId',
        params.projectId,
      ),
      query,
      params.maxResults,
    );
  }

  /**
   * B575: Assigns an issue type scheme to a project.
   * The route is PUT /rest/api/3/issuetypescheme/project.
   */
  async assignToProject(data: AssignIssueTypeSchemeToProjectData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescheme/project`,
      body: { issueTypeSchemeId: data.issueTypeSchemeId, projectId: data.projectId },
    });
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListIssueTypeSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
  if (params?.expand !== undefined) query['expand'] = params.expand;
  if (params?.queryString !== undefined) query['queryString'] = params.queryString;
  // `id` is a `type: array` query param, emitted as repeated params built into
  // the path at each call site (not CSV-joined into the scalar query bag).
  return query;
}

function buildMappingQuery(
  params: ListIssueTypeSchemeMappingsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `issueTypeSchemeId` is a `type: array` query param, emitted as repeated
  // params built into the path at each call site (not CSV-joined here).
  return query;
}

function buildProjectQuery(
  params:
    | ListIssueTypeSchemeProjectAssociationParams
    | Omit<ListIssueTypeSchemeProjectAssociationParams, 'startAt'>,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if ('startAt' in params && params.startAt !== undefined) query['startAt'] = params.startAt;
  if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is a `type: array` query param, emitted as repeated params
  // built into the path at each call site (not CSV-joined here).
  return query;
}
