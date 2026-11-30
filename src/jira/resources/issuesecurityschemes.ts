import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { TaskProgressBeanObject } from './workflowscheme.js';

// ─── Response types ────────────────────────────────────────────────────────

/** A security level bean that is embedded in a scheme response (spec: SecurityLevel). */
export interface SecuritySchemeLevel {
  readonly description?: string;
  readonly id?: string;
  readonly isDefault?: boolean;
  readonly issueSecuritySchemeId?: string;
  readonly name?: string;
  readonly self?: string;
}

/** An issue security scheme summary. */
export interface IssueSecurityScheme {
  readonly defaultSecurityLevelId?: number;
  readonly description?: string;
  readonly id?: number;
  readonly levels?: SecuritySchemeLevel[];
  readonly name?: string;
  readonly self?: string;
}

/** The response of GET /rest/api/3/issuesecurityschemes. */
export interface SecuritySchemesResponse {
  readonly issueSecuritySchemes?: IssueSecurityScheme[];
}

/** The response of POST /rest/api/3/issuesecurityschemes. It has only the ID of the new scheme. */
export interface CreatedIssueSecurityScheme {
  readonly id: string;
}

/** A security level that GET /rest/api/3/issuesecurityschemes/level returns. */
export interface IssueSecurityLevel {
  readonly description?: string;
  readonly id?: string;
  readonly isDefault?: boolean;
  readonly issueSecuritySchemeId?: string;
  readonly name?: string;
  readonly self?: string;
}

/** A security level member. */
export interface SecurityLevelMember {
  readonly holder: SecurityLevelMemberHolder;
  readonly id: string;
  readonly issueSecurityLevelId: string;
  readonly issueSecuritySchemeId: string;
  /**
   * @deprecated This field is writeOnly in the spec. It is not in API responses.
   */
  readonly managed?: never;
}

/** The holder details in a security level member (spec: PermissionHolder). */
export interface SecurityLevelMemberHolder {
  readonly expand?: string;
  readonly parameter?: string;
  readonly type: string;
  readonly value?: string;
}

/** A mapping from an issue security scheme to a project. */
export interface IssueSecuritySchemeToProjectMapping {
  readonly issueSecuritySchemeId?: string;
  readonly projectId?: string;
}

/** An issue security scheme with the IDs of its projects. */
export interface SecuritySchemeWithProjects {
  readonly defaultLevel?: number;
  readonly description?: string;
  readonly id: number;
  readonly name: string;
  readonly projectIds?: number[];
  readonly self: string;
}

/** A member of an issue security level (legacy endpoint B543). */
export interface IssueSecurityLevelMember {
  readonly holder: SecurityLevelMemberHolder;
  readonly id: number;
  readonly issueSecurityLevelId: number;
}

// ─── Request body types ───────────────────────────────────────────────────

/** A member item in a security scheme level. */
export interface SecuritySchemeLevelMemberBean {
  /**
   * The type of the issue security level member, for example `reporter`, `group`, `user`,
   * `projectrole`.
   */
  readonly type: string;
  readonly parameter?: string;
}

/** A level item for the create and add-level operations. */
export interface SecuritySchemeLevelBean {
  readonly name: string;
  readonly description?: string;
  readonly isDefault?: boolean;
  readonly members?: SecuritySchemeLevelMemberBean[];
}

/** The request body of POST /rest/api/3/issuesecurityschemes (B540). */
export interface CreateIssueSecuritySchemeData {
  /** The name of the scheme. This property is necessary. */
  readonly name: string;
  readonly description?: string;
  readonly levels?: SecuritySchemeLevelBean[];
}

/** The request body of PUT /rest/api/3/issuesecurityschemes/{id} (B542). */
export interface UpdateIssueSecuritySchemeData {
  readonly name?: string;
  readonly description?: string;
}

/** The request body of PUT /rest/api/3/issuesecurityschemes/{schemeId}/level (B545). */
export interface AddSecuritySchemeLevelsData {
  readonly levels?: SecuritySchemeLevelBean[];
}

/** The request body of PUT /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId} (B547). */
export interface UpdateIssueSecurityLevelData {
  readonly name?: string;
  readonly description?: string;
}

/**
 * The request body of PUT /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}/member
 * (B548).
 */
export interface AddSecurityLevelMembersData {
  readonly members?: SecuritySchemeLevelMemberBean[];
}

/** A default level value entry for PUT /rest/api/3/issuesecurityschemes/level/default (B551). */
export interface DefaultLevelValue {
  /**
   * The ID of the issue security level to set as the default. The value null resets the default.
   */
  readonly defaultLevelId: string;
  readonly issueSecuritySchemeId: string;
}

/** The request body of PUT /rest/api/3/issuesecurityschemes/level/default (B551). */
export interface SetDefaultLevelsData {
  readonly defaultValues: DefaultLevelValue[];
}

/** An old-to-new security level mapping entry for associate-to-project (B554). */
export interface OldToNewSecurityLevelMapping {
  /**
   * The new issue security level ID. This property is necessary. The value null clears the
   * assigned old level.
   */
  readonly newLevelId: string | null;
  /**
   * The old issue security level ID. This property is necessary. The value null remaps all the
   * issues that have no assigned levels.
   */
  readonly oldLevelId: string | null;
}

/** The request body of PUT /rest/api/3/issuesecurityschemes/project (B554). */
export interface AssociateSchemesToProjectsData {
  readonly projectId: string;
  /** The issue security scheme ID. The value `null` clears the association of the project. */
  readonly schemeId: string | null;
  readonly oldToNewSecurityLevelMappings?: OldToNewSecurityLevelMapping[];
}

/** The options of {@link IssueSecuritySchemesResource.associateToProject}. */
export interface AssociateSchemesToProjectsOptions {
  /**
   * Only the SDK uses this option, and the SDK never sends it. If true, the method resolves with
   * the association task (`TaskProgressBeanObject`) and not with `void`.
   */
  readonly returnTask?: boolean;
}

// ─── Query param interfaces ───────────────────────────────────────────────

/**
 * The query parameters of GET /rest/api/3/issuesecurityschemes/{issueSecuritySchemeId}/members
 * (B543).
 */
export interface ListSecurityLevelMembersParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The security level IDs to filter the results by. */
  readonly issueSecurityLevelId?: string[];
  readonly expand?: string;
}

/**
 * The options of DELETE /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}
 * (B546): the `replaceWith` query parameter and the `returnTask` option of the client.
 */
export interface RemoveSecurityLevelParams {
  /** The ID of the level that replaces the deleted level. This property is optional. */
  readonly replaceWith?: string;
  /**
   * Only the SDK uses this option, and the SDK never sends it. If true, the method resolves with
   * the removal task (`TaskProgressBeanObject`) and not with `void`.
   */
  readonly returnTask?: boolean;
}

/** The query parameters of GET /rest/api/3/issuesecurityschemes/level (B550). */
export interface GetSecurityLevelsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The level IDs to filter the results by. */
  readonly id?: string[];
  /** The scheme IDs to filter the results by. */
  readonly schemeId?: string[];
  readonly onlyDefault?: boolean;
}

/** The query parameters of GET /rest/api/3/issuesecurityschemes/level/member (B552). */
export interface GetSecurityLevelMembersParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The member IDs to filter the results by. */
  readonly id?: string[];
  /** The scheme IDs to filter the results by. */
  readonly schemeId?: string[];
  /** The level IDs to filter the results by. */
  readonly levelId?: string[];
  readonly expand?: string;
}

/** The query parameters of GET /rest/api/3/issuesecurityschemes/project (B553). */
export interface SearchProjectsUsingSecuritySchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The scheme IDs to filter the results by. */
  readonly issueSecuritySchemeId?: string[];
  /** The project IDs to filter the results by. */
  readonly projectId?: string[];
}

/** The query parameters of GET /rest/api/3/issuesecurityschemes/search (B555). */
export interface SearchSecuritySchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The scheme IDs to filter the results by. */
  readonly id?: string[];
  /** The project IDs to filter the results by. */
  readonly projectId?: string[];
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The resource for Jira issue security schemes — B539-B555.
 *
 * Its methods send requests to the endpoints at `/rest/api/3/issuesecurityschemes`. They get lists,
 * create, update, and delete schemes, manage levels, manage members, and associate schemes with
 * projects.
 */
export class IssueSecuritySchemesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B539: Gets all the issue security schemes.
   * GET /rest/api/3/issuesecurityschemes
   */
  async getAll(): Promise<SecuritySchemesResponse> {
    const response = await this.transport.request<SecuritySchemesResponse>({
      method: 'GET',
      path: `${this.baseUrl}/issuesecurityschemes`,
    });
    return response.data;
  }

  /**
   * B540: Creates an issue security scheme.
   * POST /rest/api/3/issuesecurityschemes
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateIssueSecuritySchemeData): Promise<CreatedIssueSecurityScheme> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.levels !== undefined) body['levels'] = data.levels;
    const response = await this.transport.request<CreatedIssueSecurityScheme>({
      method: 'POST',
      path: `${this.baseUrl}/issuesecurityschemes`,
      body,
    });
    return response.data;
  }

  /**
   * B541: Gets the issue security scheme that has the specified ID.
   * GET /rest/api/3/issuesecurityschemes/{id}
   */
  async get(id: string): Promise<IssueSecurityScheme> {
    const response = await this.transport.request<IssueSecurityScheme>({
      method: 'GET',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /**
   * B542: Updates an issue security scheme.
   * PUT /rest/api/3/issuesecurityschemes/{id}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(id: string, data: UpdateIssueSecuritySchemeData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(id)}`,
      body,
    });
  }

  /**
   * B543: Gets one page of members of an issue security level.
   * GET /rest/api/3/issuesecurityschemes/{issueSecuritySchemeId}/members
   */
  async listMembers(
    issueSecuritySchemeId: string,
    params?: ListSecurityLevelMembersParams,
  ): Promise<OffsetPaginatedResponse<IssueSecurityLevelMember>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListMembersQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<IssueSecurityLevelMember>
    >({
      method: 'GET',
      path: buildListMembersPath(
        `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(issueSecuritySchemeId)}/members`,
        params,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B543: Gets each member of an issue security level from all the pages. The method calls
   * {@link paginateOffset}.
   */
  async *listMembersAll(
    issueSecuritySchemeId: string,
    params?: Omit<ListSecurityLevelMembersParams, 'startAt'>,
  ): AsyncGenerator<IssueSecurityLevelMember> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListMembersQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueSecurityLevelMember>(
      this.transport,
      buildListMembersPath(
        `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(issueSecuritySchemeId)}/members`,
        params,
      ),
      query,
      params?.maxResults,
    );
  }

  /**
   * B544: Deletes an issue security scheme.
   * DELETE /rest/api/3/issuesecurityschemes/{schemeId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(schemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}`,
    });
  }

  /**
   * B545: Adds security levels to an issue security scheme.
   * PUT /rest/api/3/issuesecurityschemes/{schemeId}/level
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async addLevels(schemeId: string, data: AddSecuritySchemeLevelsData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.levels !== undefined) body['levels'] = data.levels;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}/level`,
      body,
    });
  }

  /**
   * B546: Removes a security level from an issue security scheme.
   * DELETE /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}
   *
   * Asynchronous: Jira returns a 303 redirect to the removal task, and the transport follows the
   * redirect. If you use `returnTask: true`, the method resolves with that task, or with
   * `undefined` if Jira returns no task (a 204 or an empty 200). To monitor the task, use
   * `client.task.get(task.id)`. The spec documents only the 303.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  removeLevel(
    schemeId: string,
    levelId: string,
    params: RemoveSecurityLevelParams & { readonly returnTask: true },
  ): Promise<TaskProgressBeanObject | undefined>;
  /**
   * B546: Removes a security level (asynchronous, see the `returnTask` overload).
   * DELETE /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}
   *
   * Only a literal `returnTask: true` selects the overload with the task type. A
   * `RemoveSecurityLevelParams` value that has `returnTask` as `true` at runtime has the type
   * `Promise<void>` here. At runtime the method resolves with the task.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  removeLevel(schemeId: string, levelId: string, params?: RemoveSecurityLevelParams): Promise<void>;
  async removeLevel(
    schemeId: string,
    levelId: string,
    params?: RemoveSecurityLevelParams,
  ): Promise<TaskProgressBeanObject | void> {
    const query: Record<string, string | undefined> = {};
    if (params?.replaceWith !== undefined) query['replaceWith'] = params.replaceWith;
    const response = await this.transport.request<TaskProgressBeanObject>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}/level/${encodePathSegment(levelId)}`,
      query,
    });
    return params?.returnTask === true ? response.data : undefined;
  }

  /**
   * B547: Updates a security level in an issue security scheme.
   * PUT /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updateLevel(
    schemeId: string,
    levelId: string,
    data: UpdateIssueSecurityLevelData,
  ): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}/level/${encodePathSegment(levelId)}`,
      body,
    });
  }

  /**
   * B548: Adds members to a security level.
   * PUT /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}/member
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async addLevelMembers(
    schemeId: string,
    levelId: string,
    data: AddSecurityLevelMembersData,
  ): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.members !== undefined) body['members'] = data.members;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}/level/${encodePathSegment(levelId)}/member`,
      body,
    });
  }

  /**
   * B549: Removes a member from a security level.
   * DELETE /rest/api/3/issuesecurityschemes/{schemeId}/level/{levelId}/member/{memberId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async removeLevelMember(schemeId: string, levelId: string, memberId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuesecurityschemes/${encodePathSegment(schemeId)}/level/${encodePathSegment(levelId)}/member/${encodePathSegment(memberId)}`,
    });
  }

  /**
   * B550: Gets one page of security levels.
   * GET /rest/api/3/issuesecurityschemes/level
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listLevels(
    params?: GetSecurityLevelsParams,
  ): Promise<OffsetPaginatedResponse<IssueSecurityLevel>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildGetSecurityLevelsQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<IssueSecurityLevel>>({
      method: 'GET',
      path: buildGetSecurityLevelsPath(`${this.baseUrl}/issuesecurityschemes/level`, params),
      query,
    });
    return response.data;
  }

  /**
   * B550: Gets each security level from all the pages. The method calls {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listLevelsAll(
    params?: Omit<GetSecurityLevelsParams, 'startAt'>,
  ): AsyncGenerator<IssueSecurityLevel> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildGetSecurityLevelsQuery({
      ...params,
      startAt: undefined,
      maxResults: undefined,
    });
    yield* paginateOffset<IssueSecurityLevel>(
      this.transport,
      buildGetSecurityLevelsPath(`${this.baseUrl}/issuesecurityschemes/level`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B551: Sets the default security levels for issue security schemes.
   * PUT /rest/api/3/issuesecurityschemes/level/default
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async setDefaultLevels(data: SetDefaultLevelsData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/level/default`,
      body: { defaultValues: data.defaultValues },
    });
  }

  /**
   * B552: Gets one page of security level members.
   * GET /rest/api/3/issuesecurityschemes/level/member
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listLevelMembers(
    params?: GetSecurityLevelMembersParams,
  ): Promise<OffsetPaginatedResponse<SecurityLevelMember>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildGetSecurityLevelMembersQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<SecurityLevelMember>>({
      method: 'GET',
      path: buildGetSecurityLevelMembersPath(
        `${this.baseUrl}/issuesecurityschemes/level/member`,
        params,
      ),
      query,
    });
    return response.data;
  }

  /**
   * B552: Gets each security level member from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listLevelMembersAll(
    params?: Omit<GetSecurityLevelMembersParams, 'startAt'>,
  ): AsyncGenerator<SecurityLevelMember> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildGetSecurityLevelMembersQuery({
      ...params,
      startAt: undefined,
      maxResults: undefined,
    });
    yield* paginateOffset<SecurityLevelMember>(
      this.transport,
      buildGetSecurityLevelMembersPath(`${this.baseUrl}/issuesecurityschemes/level/member`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B553: Gets one page of project-to-scheme mappings.
   * GET /rest/api/3/issuesecurityschemes/project
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listProjects(
    params?: SearchProjectsUsingSecuritySchemesParams,
  ): Promise<OffsetPaginatedResponse<IssueSecuritySchemeToProjectMapping>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListProjectsQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<IssueSecuritySchemeToProjectMapping>
    >({
      method: 'GET',
      path: buildListProjectsPath(`${this.baseUrl}/issuesecurityschemes/project`, params),
      query,
    });
    return response.data;
  }

  /**
   * B553: Gets each project-to-scheme mapping from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listProjectsAll(
    params?: Omit<SearchProjectsUsingSecuritySchemesParams, 'startAt'>,
  ): AsyncGenerator<IssueSecuritySchemeToProjectMapping> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListProjectsQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<IssueSecuritySchemeToProjectMapping>(
      this.transport,
      buildListProjectsPath(`${this.baseUrl}/issuesecurityschemes/project`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B554: Associates security schemes to projects.
   * PUT /rest/api/3/issuesecurityschemes/project
   *
   * Asynchronous: Jira returns a 303 redirect to the association task, and the transport follows
   * the redirect. If you use `returnTask: true`, the method resolves with that task, or with
   * `undefined` if Jira returns no task (a 204 or an empty 200). To monitor the task, use
   * `client.task.get(task.id)`. The spec documents only the 303.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  associateToProject(
    data: AssociateSchemesToProjectsData,
    options: AssociateSchemesToProjectsOptions & { readonly returnTask: true },
  ): Promise<TaskProgressBeanObject | undefined>;
  /**
   * B554: Associates security schemes to projects (asynchronous, see the
   * `returnTask` overload).
   * PUT /rest/api/3/issuesecurityschemes/project
   *
   * Only a literal `returnTask: true` selects the overload with the task type. An
   * `AssociateSchemesToProjectsOptions` value that has `returnTask` as `true` at runtime has the
   * type `Promise<void>` here. At runtime the method resolves with the task.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  associateToProject(
    data: AssociateSchemesToProjectsData,
    options?: AssociateSchemesToProjectsOptions,
  ): Promise<void>;
  async associateToProject(
    data: AssociateSchemesToProjectsData,
    options?: AssociateSchemesToProjectsOptions,
  ): Promise<TaskProgressBeanObject | void> {
    const body: Record<string, unknown> = {
      projectId: data.projectId,
      schemeId: data.schemeId,
    };
    if (data.oldToNewSecurityLevelMappings !== undefined) {
      body['oldToNewSecurityLevelMappings'] = data.oldToNewSecurityLevelMappings;
    }
    const response = await this.transport.request<TaskProgressBeanObject>({
      method: 'PUT',
      path: `${this.baseUrl}/issuesecurityschemes/project`,
      body,
    });
    return options?.returnTask === true ? response.data : undefined;
  }

  /**
   * B555: Gets one page of results from a search for issue security schemes.
   * GET /rest/api/3/issuesecurityschemes/search
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async search(
    params?: SearchSecuritySchemesParams,
  ): Promise<OffsetPaginatedResponse<SecuritySchemeWithProjects>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<SecuritySchemeWithProjects>
    >({
      method: 'GET',
      path: buildSearchPath(`${this.baseUrl}/issuesecurityschemes/search`, params),
      query,
    });
    return response.data;
  }

  /**
   * B555: Gets each issue security scheme from all the pages of the search. The method calls
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *searchAll(
    params?: Omit<SearchSecuritySchemesParams, 'startAt'>,
  ): AsyncGenerator<SecuritySchemeWithProjects> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildSearchQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<SecuritySchemeWithProjects>(
      this.transport,
      buildSearchPath(`${this.baseUrl}/issuesecurityschemes/search`, params),
      query,
      params?.maxResults,
    );
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListMembersQuery(
  params: ListSecurityLevelMembersParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `issueSecurityLevelId` is a `type: array` query param, emitted as repeated
  // params via `buildListMembersPath` (not CSV-joined into the scalar bag).
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}

/**
 * Appends one query parameter for each value of `issueSecurityLevelId` (`type: array`) to a members
 * path.
 */
function buildListMembersPath(
  basePath: string,
  params: ListSecurityLevelMembersParams | undefined,
): string {
  return appendRepeatedParams(basePath, 'issueSecurityLevelId', params?.issueSecurityLevelId);
}

function buildGetSecurityLevelsQuery(
  params: GetSecurityLevelsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` and `schemeId` are `type: array` query params, emitted as repeated
  // params via `buildGetSecurityLevelsPath` (not CSV-joined here).
  if (params?.onlyDefault !== undefined) query['onlyDefault'] = params.onlyDefault;
  return query;
}

/**
 * Appends one query parameter for each value of `id` and `schemeId` (`type: array`) to a levels
 * path.
 */
function buildGetSecurityLevelsPath(
  basePath: string,
  params: GetSecurityLevelsParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'id', params?.id);
  path = appendRepeatedParams(path, 'schemeId', params?.schemeId);
  return path;
}

function buildGetSecurityLevelMembersQuery(
  params: GetSecurityLevelMembersParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id`, `schemeId` and `levelId` are `type: array` query params, emitted as
  // repeated params via `buildGetSecurityLevelMembersPath` (not CSV-joined).
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}

/**
 * Appends one query parameter for each value of `id`, `schemeId` and `levelId` (`type: array`) to a
 * level-member path.
 */
function buildGetSecurityLevelMembersPath(
  basePath: string,
  params: GetSecurityLevelMembersParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'id', params?.id);
  path = appendRepeatedParams(path, 'schemeId', params?.schemeId);
  path = appendRepeatedParams(path, 'levelId', params?.levelId);
  return path;
}

function buildListProjectsQuery(
  params: SearchProjectsUsingSecuritySchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `issueSecuritySchemeId` and `projectId` are `type: array` query params,
  // emitted as repeated params via `buildListProjectsPath` (not CSV-joined).
  return query;
}

/**
 * Appends one query parameter for each value of `issueSecuritySchemeId` and `projectId`
 * (`type: array`) to a project path.
 */
function buildListProjectsPath(
  basePath: string,
  params: SearchProjectsUsingSecuritySchemesParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'issueSecuritySchemeId', params?.issueSecuritySchemeId);
  path = appendRepeatedParams(path, 'projectId', params?.projectId);
  return path;
}

function buildSearchQuery(
  params: SearchSecuritySchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` and `projectId` are `type: array` query params, emitted as repeated
  // params via `buildSearchPath` (not CSV-joined into the scalar query bag).
  return query;
}

/**
 * Appends one query parameter for each value of `id` and `projectId` (`type: array`) to a
 * scheme-search path.
 */
function buildSearchPath(
  basePath: string,
  params: SearchSecuritySchemesParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'id', params?.id);
  path = appendRepeatedParams(path, 'projectId', params?.projectId);
  return path;
}
