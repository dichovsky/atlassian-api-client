import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

// ─── Types ────────────────────────────────────────────────────────────────────

/** A mapping entry of an issue type and its screen scheme. */
export interface IssueTypeScreenSchemeMapping {
  readonly issueTypeId: string;
  readonly screenSchemeId: string;
}

/** The default mapping that Jira uses if no mapping is configured for the issue type. */
export interface IssueTypeScreenSchemeDefaultMapping {
  readonly screenSchemeId: string;
}

/** An issue type screen scheme. */
export interface IssueTypeScreenScheme {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
}

/** One mapping item that GET /issuetypescreenscheme/mapping returns. */
export interface IssueTypeScreenSchemeMappingDetails {
  readonly issueTypeScreenSchemeId: string;
  readonly issueTypeId: string;
  readonly screenSchemeId: string;
}

/**
 * A project category with the properties of the `UpdatedProjectCategory` schema of the Jira spec.
 */
export interface ProjectCategory {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly self?: string;
}

/**
 * One project that GET /issuetypescreenscheme/{id}/project returns (B583).
 * It has the same structure as PageBeanProjectDetails in the Jira spec.
 */
export interface ProjectDetails {
  readonly id: string;
  readonly key?: string;
  readonly name?: string;
  readonly projectTypeKey?: string;
  readonly self?: string;
  readonly avatarUrls?: Record<string, string>;
  readonly simplified?: boolean;
  readonly projectCategory?: ProjectCategory;
}

/**
 * One project-to-scheme mapping that GET /issuetypescreenscheme/project returns (B585).
 * The Jira spec makes the two properties necessary.
 */
export interface IssueTypeScreenSchemesProjects {
  readonly issueTypeScreenScheme: IssueTypeScreenScheme;
  readonly projectIds: string[];
}

/**
 * The values that the `orderBy` query parameter of GET /rest/api/3/issuetypescreenscheme accepts.
 */
export type IssueTypeScreenSchemeOrderBy = 'name' | '-name' | '+name' | 'id' | '-id' | '+id';

/** The query parameters of GET /rest/api/3/issuetypescreenscheme. */
export interface ListIssueTypeScreenSchemesParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /**
   * The maximum number of results in one page. The default is 50. The maximum value of this
   * parameter is 50.
   */
  readonly maxResults?: number;
  /** The filter for the scheme IDs. */
  readonly id?: number[];
  /** The filter for a substring of the name. */
  readonly queryString?: string;
  /** The field to sort the results by. */
  readonly orderBy?: IssueTypeScreenSchemeOrderBy;
  /** The expand value. It makes the server return more fields in the response. */
  readonly expand?: string;
}

/** The request body of POST /rest/api/3/issuetypescreenscheme. */
export interface CreateIssueTypeScreenSchemeData {
  readonly name: string;
  readonly description?: string;
  readonly issueTypeMappings: IssueTypeScreenSchemeMapping[];
}

/** The request body of PUT /rest/api/3/issuetypescreenscheme/{id}. */
export interface UpdateIssueTypeScreenSchemeData {
  readonly name?: string;
  readonly description?: string;
}

/** The request body of PUT /rest/api/3/issuetypescreenscheme/{id}/mapping. */
export interface UpdateIssueTypeScreenSchemeMappingData {
  readonly issueTypeMappings: IssueTypeScreenSchemeMapping[];
}

/** The request body of PUT /rest/api/3/issuetypescreenscheme/{id}/mapping/default. */
export interface UpdateIssueTypeScreenSchemeDefaultMappingData {
  readonly screenSchemeId: string;
}

/** The request body of POST /rest/api/3/issuetypescreenscheme/{id}/mapping/remove. */
export interface RemoveIssueTypeScreenSchemeMappingData {
  readonly issueTypeIds: string[];
}

/** The query parameters of GET /rest/api/3/issuetypescreenscheme/{id}/project. */
export interface ListIssueTypeScreenSchemeProjectsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The filter for a substring of the project name. */
  readonly query?: string;
}

/** The query parameters of GET /rest/api/3/issuetypescreenscheme/mapping. */
export interface ListIssueTypeScreenSchemeMappingParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The filter for the scheme IDs. */
  readonly issueTypeScreenSchemeId?: number[];
}

/** The query parameters of GET /rest/api/3/issuetypescreenscheme/project. */
export interface ListIssueTypeScreenSchemeProjectMappingsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The filter for the project IDs. The API makes this parameter necessary. */
  readonly projectId: string[];
}

/** The request body of PUT /rest/api/3/issuetypescreenscheme/project. */
export interface AssignIssueTypeScreenSchemeToProjectData {
  readonly issueTypeScreenSchemeId: string;
  readonly projectId: string;
}

// ─── Resource ─────────────────────────────────────────────────────────────────

/**
 * The resource for Jira issue type screen schemes (B576-B586). It has the resource methods to
 * create, read, update, and delete the schemes. It also has the resource methods to manage the
 * mappings and to assign schemes to projects.
 */
export class IssueTypeScreenSchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B576: Gets one page of issue type screen schemes with offset pagination.
   * The route is GET /rest/api/3/issuetypescreenscheme.
   */
  async list(
    params?: ListIssueTypeScreenSchemesParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeScreenScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<IssueTypeScreenScheme>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/issuetypescreenscheme`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /**
   * B576: Gets each issue type screen scheme from all the pages. This method uses
   * {@link paginateOffset}.
   */
  async *listAll(
    params?: Omit<ListIssueTypeScreenSchemesParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeScreenScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueTypeScreenScheme>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/issuetypescreenscheme`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }

  /**
   * B577: Creates an issue type screen scheme.
   * The route is POST /rest/api/3/issuetypescreenscheme.
   */
  async create(data: CreateIssueTypeScreenSchemeData): Promise<{ id: string }> {
    const body: Record<string, unknown> = {
      name: data.name,
      issueTypeMappings: data.issueTypeMappings,
    };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<{ id: string }>({
      method: 'POST',
      path: `${this.baseUrl}/issuetypescreenscheme`,
      body,
    });
    return response.data;
  }

  /**
   * B579: Updates an issue type screen scheme.
   * The route is PUT /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}.
   */
  async update(schemeId: string, data: UpdateIssueTypeScreenSchemeData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}`,
      body,
    });
  }

  /**
   * B578: Deletes an issue type screen scheme.
   * The route is DELETE /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}.
   */
  async delete(schemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}`,
    });
  }

  /**
   * B580: Adds issue type to screen scheme mappings.
   * The route is PUT /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}/mapping.
   */
  async updateMapping(
    schemeId: string,
    data: UpdateIssueTypeScreenSchemeMappingData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}/mapping`,
      body: { issueTypeMappings: data.issueTypeMappings },
    });
  }

  /**
   * B581: Updates the default screen scheme mapping.
   * The route is PUT /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}/mapping/default.
   */
  async updateDefaultMapping(
    schemeId: string,
    data: UpdateIssueTypeScreenSchemeDefaultMappingData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}/mapping/default`,
      body: { screenSchemeId: data.screenSchemeId },
    });
  }

  /**
   * B582: Removes issue type mappings from an issue type screen scheme.
   * The route is POST /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}/mapping/remove.
   */
  async removeMappings(
    schemeId: string,
    data: RemoveIssueTypeScreenSchemeMappingData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}/mapping/remove`,
      body: { issueTypeIds: data.issueTypeIds },
    });
  }

  /**
   * B583: Gets one page of the projects that use a given issue type screen scheme. The method
   * uses offset pagination.
   * The route is GET /rest/api/3/issuetypescreenscheme/{issueTypeScreenSchemeId}/project.
   */
  async listProject(
    schemeId: string,
    params?: ListIssueTypeScreenSchemeProjectsParams,
  ): Promise<OffsetPaginatedResponse<ProjectDetails>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.query !== undefined) query['query'] = params.query;
    const response = await this.transport.request<OffsetPaginatedResponse<ProjectDetails>>({
      method: 'GET',
      path: `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}/project`,
      query,
    });
    return response.data;
  }

  /**
   * B583: Gets each project that uses a given issue type screen scheme from all the pages.
   */
  async *listProjectAll(
    schemeId: string,
    params?: Omit<ListIssueTypeScreenSchemeProjectsParams, 'startAt'>,
  ): AsyncGenerator<ProjectDetails> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.query !== undefined) query['query'] = params.query;
    yield* paginateOffset<ProjectDetails>(
      this.transport,
      `${this.baseUrl}/issuetypescreenscheme/${encodePathSegment(schemeId)}/project`,
      query,
      params?.maxResults,
    );
  }

  /**
   * B584: Gets one page of the issue type to screen scheme mappings (from more than one scheme).
   * The method uses offset pagination.
   * The route is GET /rest/api/3/issuetypescreenscheme/mapping.
   */
  async listMapping(
    params?: ListIssueTypeScreenSchemeMappingParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeScreenSchemeMappingDetails>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildMappingQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<IssueTypeScreenSchemeMappingDetails>
    >({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/issuetypescreenscheme/mapping`,
        'issueTypeScreenSchemeId',
        params?.issueTypeScreenSchemeId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B584: Gets each issue type screen scheme mapping from all the pages.
   */
  async *listMappingAll(
    params?: Omit<ListIssueTypeScreenSchemeMappingParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeScreenSchemeMappingDetails> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildMappingQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueTypeScreenSchemeMappingDetails>(
      this.transport,
      appendRepeatedParams(
        `${this.baseUrl}/issuetypescreenscheme/mapping`,
        'issueTypeScreenSchemeId',
        params?.issueTypeScreenSchemeId,
      ),
      query,
      params?.maxResults,
    );
  }

  /**
   * B585: Gets one page of the issue type screen scheme assignments for projects. The method uses
   * offset pagination.
   * The route is GET /rest/api/3/issuetypescreenscheme/project.
   */
  async listProjectMappings(
    params: ListIssueTypeScreenSchemeProjectMappingsParams,
  ): Promise<OffsetPaginatedResponse<IssueTypeScreenSchemesProjects>> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectMappingQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<IssueTypeScreenSchemesProjects>
    >({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/issuetypescreenscheme/project`,
        'projectId',
        params?.projectId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B585: Gets each project-to-scheme mapping from all the pages.
   */
  async *listProjectMappingsAll(
    params: Omit<ListIssueTypeScreenSchemeProjectMappingsParams, 'startAt'>,
  ): AsyncGenerator<IssueTypeScreenSchemesProjects> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectMappingQuery({
      ...params,
      startAt: undefined,
      maxResults: undefined,
    });
    yield* paginateOffset<IssueTypeScreenSchemesProjects>(
      this.transport,
      appendRepeatedParams(
        `${this.baseUrl}/issuetypescreenscheme/project`,
        'projectId',
        params.projectId,
      ),
      query,
      params.maxResults,
    );
  }

  /**
   * B586: Assigns an issue type screen scheme to a project.
   * The route is PUT /rest/api/3/issuetypescreenscheme/project.
   */
  async assignToProject(data: AssignIssueTypeScreenSchemeToProjectData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetypescreenscheme/project`,
      body: {
        issueTypeScreenSchemeId: data.issueTypeScreenSchemeId,
        projectId: data.projectId,
      },
    });
  }
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

function buildListQuery(
  params: ListIssueTypeScreenSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` is a `type: array` query param, emitted as repeated params built into
  // the path at each call site (not CSV-joined into the scalar query bag).
  if (params?.queryString !== undefined) query['queryString'] = params.queryString;
  if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}

function buildMappingQuery(
  params: ListIssueTypeScreenSchemeMappingParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `issueTypeScreenSchemeId` is a `type: array` query param, emitted as
  // repeated params built into the path at each call site (not CSV-joined).
  return query;
}

function buildProjectMappingQuery(
  params:
    | ListIssueTypeScreenSchemeProjectMappingsParams
    | Omit<ListIssueTypeScreenSchemeProjectMappingsParams, 'startAt'>,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if ('startAt' in params && params.startAt !== undefined) query['startAt'] = params.startAt;
  if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is a `type: array` query param, emitted as repeated params
  // built into the path at each call site (not CSV-joined here).
  return query;
}
