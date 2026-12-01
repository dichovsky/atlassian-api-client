import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

// ─── Enum types ────────────────────────────────────────────────────────────

/** The plan status values. */
export type PlanStatus = 'Active' | 'Trashed' | 'Archived';

/** The planning style values for teams. */
export type PlanningStyle = 'Scrum' | 'Kanban';

/** The scheduling dependencies values. */
export type SchedulingDependencies = 'Sequential' | 'Concurrent';

/** The scheduling estimation values. */
export type SchedulingEstimation = 'StoryPoints' | 'Days' | 'Hours';

/**
 * The date inference modes. The server accepts them on the request that creates a plan. The server
 * returns them in the scheduling settings of the plan.
 */
export type SchedulingInferredDates = 'None' | 'SprintDates' | 'ReleaseDates' | 'AnySprintDates';

/** The date field type values. */
export type DateFieldType = 'DueDate' | 'TargetStartDate' | 'TargetEndDate' | 'DateCustomField';

/** The issue source type values. */
export type IssueSourceType = 'Board' | 'Project' | 'Filter' | 'Custom';

/** The permission holder type values. */
export type PermissionHolderType = 'Group' | 'AccountId';

/** The permission type values. */
export type PermissionType = 'View' | 'Edit';

/** The team type values for the list-teams response. */
export type PlanTeamType = 'PlanOnly' | 'Atlassian';

// ─── Pagination ────────────────────────────────────────────────────────────

/** The response of GET /rest/api/3/plans/plan. It uses cursor pagination. */
export interface PlanPage {
  readonly cursor?: string;
  readonly last?: boolean;
  readonly nextPageCursor?: string;
  readonly size?: number;
  readonly total?: number;
  readonly values: PlanSummary[];
}

/** The response of GET /rest/api/3/plans/plan/{planId}/team. It uses cursor pagination. */
export interface PlanTeamPage {
  readonly cursor?: string;
  readonly last?: boolean;
  readonly nextPageCursor?: string;
  readonly size?: number;
  readonly total?: number;
  readonly values: PlanTeamSummary[];
}

// ─── Response types ────────────────────────────────────────────────────────

/** A plan summary that the list endpoint returns (GetPlanResponseForPage). */
export interface PlanSummary {
  readonly id: string;
  readonly issueSources?: PlanIssueSource[];
  readonly name: string;
  readonly scenarioId: string;
  readonly status: PlanStatus;
}

/** A team summary that the list teams endpoint returns (GetTeamResponseForPage). */
export interface PlanTeamSummary {
  readonly id: string;
  readonly name?: string;
  readonly type: PlanTeamType;
}

/** The date field configuration that the server returns in a plan. */
export interface PlanDateField {
  readonly dateCustomFieldId?: number;
  readonly type: DateFieldType;
}

/** The scheduling configuration that the server returns in a plan. */
export interface PlanScheduling {
  readonly dependencies: SchedulingDependencies;
  readonly endDate: PlanDateField;
  readonly estimation: SchedulingEstimation;
  readonly inferredDates: SchedulingInferredDates;
  readonly startDate: PlanDateField;
}

/** The exclusion rules that the server returns in a plan. */
export interface PlanExclusionRules {
  readonly issueIds?: number[];
  readonly issueTypeIds?: number[];
  readonly numberOfDaysToShowCompletedIssues: number;
  readonly releaseIds?: number[];
  readonly workStatusCategoryIds?: number[];
  readonly workStatusIds?: number[];
}

/** The cross-project release that the server returns in a plan. */
export interface PlanCrossProjectRelease {
  readonly name?: string;
  readonly releaseIds?: number[];
}

/** The custom field that the server returns in a plan. */
export interface PlanCustomField {
  readonly customFieldId: number;
  readonly filter?: boolean;
}

/** The issue source that the server returns in a plan. */
export interface PlanIssueSource {
  readonly type: IssueSourceType;
  readonly value: number;
}

/** The permission holder that the server returns in a plan. */
export interface PlanPermissionHolder {
  readonly type: PermissionHolderType;
  readonly value: string;
}

/** The permission that the server returns in a plan. */
export interface PlanPermission {
  readonly holder: PlanPermissionHolder;
  readonly type: PermissionType;
}

/** The full plan response from GET /rest/api/3/plans/plan/{planId}. */
export interface PlanResponse {
  readonly crossProjectReleases?: PlanCrossProjectRelease[];
  readonly customFields?: PlanCustomField[];
  readonly exclusionRules?: PlanExclusionRules;
  readonly id: number;
  readonly issueSources?: PlanIssueSource[];
  readonly lastSaved?: string;
  readonly leadAccountId?: string;
  readonly name?: string;
  readonly permissions?: PlanPermission[];
  readonly scheduling: PlanScheduling;
  readonly status: PlanStatus;
}

/** Atlassian team response from GET /rest/api/3/plans/plan/{planId}/team/atlassian/{atlassianTeamId}. */
export interface AtlassianTeamResponse {
  readonly capacity?: number;
  readonly id: string;
  readonly issueSourceId?: number;
  readonly planningStyle: PlanningStyle;
  readonly sprintLength?: number;
}

/** Plan-only team response from GET /rest/api/3/plans/plan/{planId}/team/planonly/{planOnlyTeamId}. */
export interface PlanOnlyTeamResponse {
  readonly capacity?: number;
  readonly id: number;
  readonly issueSourceId?: number;
  readonly memberAccountIds?: string[];
  readonly name: string;
  readonly planningStyle: PlanningStyle;
  readonly sprintLength?: number;
}

// ─── JSON Patch ───────────────────────────────────────────────────────────

/**
 * One JSON Patch operation, as RFC 6902 defines it.
 * The PUT endpoints that accept `application/json-patch+json` use this type.
 */
export interface JsonPatchOperation {
  readonly op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
  readonly path: string;
  readonly value?: unknown;
  readonly from?: string;
}

// ─── Request body types ───────────────────────────────────────────────────

/** The date field configuration for the request that creates a plan. */
export interface CreateDateFieldData {
  readonly dateCustomFieldId?: number;
  readonly type: DateFieldType;
}

/** The scheduling configuration for the request that creates a plan. */
export interface CreateSchedulingData {
  readonly dependencies?: SchedulingDependencies;
  readonly endDate?: CreateDateFieldData;
  readonly estimation: SchedulingEstimation;
  readonly inferredDates?: SchedulingInferredDates;
  readonly startDate?: CreateDateFieldData;
}

/** The exclusion rules configuration for the request that creates a plan. */
export interface CreateExclusionRulesData {
  readonly issueIds?: number[];
  readonly issueTypeIds?: number[];
  readonly numberOfDaysToShowCompletedIssues?: number;
  readonly releaseIds?: number[];
  readonly workStatusCategoryIds?: number[];
  readonly workStatusIds?: number[];
}

/** The cross-project release for the request that creates a plan. */
export interface CreateCrossProjectReleaseData {
  readonly name: string;
  readonly releaseIds?: number[];
}

/** The custom field for the request that creates a plan. */
export interface CreateCustomFieldData {
  readonly customFieldId: number;
  readonly filter?: boolean;
}

/** The issue source for the request that creates a plan. */
export interface CreateIssueSourceData {
  /**
   * `Board`, `Project`, or `Filter`. `Custom` occurs only in responses. Jira rejects it on a
   * create request (spec `CreateIssueSourceRequest`).
   */
  readonly type: IssueSourceType;
  readonly value: number;
}

/** The permission holder for the request that creates a plan. */
export interface CreatePermissionHolderData {
  readonly type: PermissionHolderType;
  readonly value: string;
}

/** The permission for the request that creates a plan. */
export interface CreatePermissionData {
  readonly holder: CreatePermissionHolderData;
  readonly type: PermissionType;
}

/** The request body of POST /rest/api/3/plans/plan. */
export interface CreatePlanData {
  readonly crossProjectReleases?: CreateCrossProjectReleaseData[];
  readonly customFields?: CreateCustomFieldData[];
  readonly exclusionRules?: CreateExclusionRulesData;
  readonly issueSources: CreateIssueSourceData[];
  readonly leadAccountId?: string;
  readonly name: string;
  readonly permissions?: CreatePermissionData[];
  readonly scheduling: CreateSchedulingData;
}

/** The request body of POST /rest/api/3/plans/plan/{planId}/duplicate. */
export interface DuplicatePlanData {
  readonly name: string;
}

/** The request body of POST /rest/api/3/plans/plan/{planId}/team/atlassian. */
export interface AddAtlassianTeamData {
  readonly capacity?: number;
  readonly id: string;
  readonly issueSourceId?: number;
  readonly planningStyle: PlanningStyle;
  readonly sprintLength?: number;
}

/** The request body of POST /rest/api/3/plans/plan/{planId}/team/planonly. */
export interface CreatePlanOnlyTeamData {
  readonly capacity?: number;
  readonly issueSourceId?: number;
  readonly memberAccountIds?: string[];
  readonly name: string;
  readonly planningStyle: PlanningStyle;
  readonly sprintLength?: number;
}

// ─── Query param interfaces ───────────────────────────────────────────────

/** The query parameters of GET /rest/api/3/plans/plan. */
export interface ListPlansParams {
  readonly cursor?: string;
  readonly includeTrashed?: boolean;
  readonly includeArchived?: boolean;
  readonly maxResults?: number;
}

/** The query parameters of GET /rest/api/3/plans/plan/{planId}. */
export interface GetPlanParams {
  readonly useGroupId?: boolean;
}

/** The query parameters of GET /rest/api/3/plans/plan/{planId}/team. */
export interface ListPlanTeamsParams {
  readonly cursor?: string;
  readonly maxResults?: number;
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The Jira Plans resource (B625-B640).
 *
 * It has the resource methods for the `/rest/api/3/plans/plan` endpoints. They get pages of plans
 * (cursor pagination). They create, get, update, archive, trash, and duplicate a plan. They also
 * add, create, get, update, and remove the teams of a plan (Atlassian teams and plan-only teams).
 */
export class PlansResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B625: Gets one page of plans. The method uses cursor pagination.
   * GET /rest/api/3/plans/plan
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(params?: ListPlansParams): Promise<PlanPage> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.includeTrashed !== undefined) query['includeTrashed'] = params.includeTrashed;
    if (params?.includeArchived !== undefined) query['includeArchived'] = params.includeArchived;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<PlanPage>({
      method: 'GET',
      path: `${this.baseUrl}/plans/plan`,
      query,
    });
    return response.data;
  }

  /**
   * B625: Gets each plan from all the pages. The generator uses cursor pagination.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAll(params?: Omit<ListPlansParams, 'cursor'>): AsyncGenerator<PlanSummary> {
    const baseQuery: Record<string, string | number | boolean | undefined> = {};
    if (params?.includeTrashed !== undefined) baseQuery['includeTrashed'] = params.includeTrashed;
    if (params?.includeArchived !== undefined)
      baseQuery['includeArchived'] = params.includeArchived;
    if (params?.maxResults !== undefined) baseQuery['maxResults'] = params.maxResults;

    let cursor: string | undefined;
    for (;;) {
      const query = { ...baseQuery, ...(cursor !== undefined ? { cursor } : {}) };
      const response = await this.transport.request<PlanPage>({
        method: 'GET',
        path: `${this.baseUrl}/plans/plan`,
        query,
      });
      const page = response.data;
      for (const item of page.values) {
        yield item;
      }
      if (page.last === true || page.values.length === 0 || !page.nextPageCursor) break;
      const nextCursor = page.nextPageCursor;
      if (nextCursor === cursor) break;
      cursor = nextCursor;
    }
  }

  /**
   * B626: Creates a plan.
   * POST /rest/api/3/plans/plan
   * Returns the new plan ID (integer).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreatePlanData, useGroupId?: boolean): Promise<number> {
    const query: Record<string, boolean | undefined> = {};
    if (useGroupId !== undefined) query['useGroupId'] = useGroupId;
    const body: Record<string, unknown> = {
      name: data.name,
      issueSources: data.issueSources,
      scheduling: data.scheduling,
    };
    if (data.crossProjectReleases !== undefined)
      body['crossProjectReleases'] = data.crossProjectReleases;
    if (data.customFields !== undefined) body['customFields'] = data.customFields;
    if (data.exclusionRules !== undefined) body['exclusionRules'] = data.exclusionRules;
    if (data.leadAccountId !== undefined) body['leadAccountId'] = data.leadAccountId;
    if (data.permissions !== undefined) body['permissions'] = data.permissions;
    const response = await this.transport.request<number>({
      method: 'POST',
      path: `${this.baseUrl}/plans/plan`,
      query,
      body,
    });
    return response.data;
  }

  /**
   * B627: Gets the plan that has the specified ID.
   * GET /rest/api/3/plans/plan/{planId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async get(planId: number, params?: GetPlanParams): Promise<PlanResponse> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.useGroupId !== undefined) query['useGroupId'] = params.useGroupId;
    const response = await this.transport.request<PlanResponse>({
      method: 'GET',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}`,
      query,
    });
    return response.data;
  }

  /**
   * B628: Updates a plan (JSON-patch).
   * PUT /rest/api/3/plans/plan/{planId}
   *
   * The spec media type is `application/json-patch+json`. The method serializes the patch to JSON
   * and sends it as a raw binary blob. Because of this, the transport sets the correct
   * `Content-Type` request header and does not use the default `application/json`.
   *
   * Give a `JsonPatchOperation[]` array (RFC 6902). The method continues to accept one operation
   * object for backward compatibility, and it sends the object in an array. The SDK recommends
   * that callers use an array.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(
    planId: number,
    patch: JsonPatchOperation[] | Record<string, unknown>,
    useGroupId?: boolean,
  ): Promise<void> {
    const query: Record<string, boolean | undefined> = {};
    if (useGroupId !== undefined) query['useGroupId'] = useGroupId;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}`,
      query,
      binaryBody: jsonPatchBlob(patch),
    });
  }

  /**
   * B629: Archives a plan.
   * PUT /rest/api/3/plans/plan/{planId}/archive
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async archive(planId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/archive`,
    });
  }

  /**
   * B630: Duplicates a plan.
   * POST /rest/api/3/plans/plan/{planId}/duplicate
   * Returns the new plan ID (integer).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async duplicate(planId: number, data: DuplicatePlanData): Promise<number> {
    const response = await this.transport.request<number>({
      method: 'POST',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/duplicate`,
      body: { name: data.name },
    });
    return response.data;
  }

  /**
   * B631: Gets one page of the teams of a plan. The method uses cursor pagination.
   * GET /rest/api/3/plans/plan/{planId}/team
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listTeams(planId: number, params?: ListPlanTeamsParams): Promise<PlanTeamPage> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<PlanTeamPage>({
      method: 'GET',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team`,
      query,
    });
    return response.data;
  }

  /**
   * B631: Gets each team of a plan from all the pages. The generator uses cursor pagination.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listTeamsAll(
    planId: number,
    params?: Omit<ListPlanTeamsParams, 'cursor'>,
  ): AsyncGenerator<PlanTeamSummary> {
    const baseQuery: Record<string, number | undefined> = {};
    if (params?.maxResults !== undefined) baseQuery['maxResults'] = params.maxResults;

    let cursor: string | undefined;
    for (;;) {
      const query: Record<string, string | number | undefined> = {
        ...baseQuery,
        ...(cursor !== undefined ? { cursor } : {}),
      };
      const response = await this.transport.request<PlanTeamPage>({
        method: 'GET',
        path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team`,
        query,
      });
      const page = response.data;
      for (const item of page.values) {
        yield item;
      }
      if (page.last === true || page.values.length === 0 || !page.nextPageCursor) break;
      const nextCursor = page.nextPageCursor;
      if (nextCursor === cursor) break;
      cursor = nextCursor;
    }
  }

  /**
   * B632: Adds an Atlassian team to a plan.
   * POST /rest/api/3/plans/plan/{planId}/team/atlassian
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async addAtlassianTeam(planId: number, data: AddAtlassianTeamData): Promise<void> {
    const body: Record<string, unknown> = {
      id: data.id,
      planningStyle: data.planningStyle,
    };
    if (data.capacity !== undefined) body['capacity'] = data.capacity;
    if (data.issueSourceId !== undefined) body['issueSourceId'] = data.issueSourceId;
    if (data.sprintLength !== undefined) body['sprintLength'] = data.sprintLength;
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/atlassian`,
      body,
    });
  }

  /**
   * B633: Removes an Atlassian team from a plan.
   * DELETE /rest/api/3/plans/plan/{planId}/team/atlassian/{atlassianTeamId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async deleteAtlassianTeam(planId: number, atlassianTeamId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/atlassian/${encodePathSegment(atlassianTeamId)}`,
    });
  }

  /**
   * B634: Gets an Atlassian team from a plan.
   * GET /rest/api/3/plans/plan/{planId}/team/atlassian/{atlassianTeamId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getAtlassianTeam(planId: number, atlassianTeamId: string): Promise<AtlassianTeamResponse> {
    const response = await this.transport.request<AtlassianTeamResponse>({
      method: 'GET',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/atlassian/${encodePathSegment(atlassianTeamId)}`,
    });
    return response.data;
  }

  /**
   * B635: Updates an Atlassian team in a plan (JSON-patch).
   * PUT /rest/api/3/plans/plan/{planId}/team/atlassian/{atlassianTeamId}
   *
   * The spec media type is `application/json-patch+json`. Give a `JsonPatchOperation[]` array
   * (RFC 6902). The method continues to accept one operation object for backward compatibility,
   * and it sends the object in an array.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updateAtlassianTeam(
    planId: number,
    atlassianTeamId: string,
    patch: JsonPatchOperation[] | Record<string, unknown>,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/atlassian/${encodePathSegment(atlassianTeamId)}`,
      binaryBody: jsonPatchBlob(patch),
    });
  }

  /**
   * B636: Creates a plan-only team in a plan.
   * POST /rest/api/3/plans/plan/{planId}/team/planonly
   * Returns the new team ID (integer).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async createPlanOnlyTeam(planId: number, data: CreatePlanOnlyTeamData): Promise<number> {
    const body: Record<string, unknown> = {
      name: data.name,
      planningStyle: data.planningStyle,
    };
    if (data.capacity !== undefined) body['capacity'] = data.capacity;
    if (data.issueSourceId !== undefined) body['issueSourceId'] = data.issueSourceId;
    if (data.memberAccountIds !== undefined) body['memberAccountIds'] = data.memberAccountIds;
    if (data.sprintLength !== undefined) body['sprintLength'] = data.sprintLength;
    const response = await this.transport.request<number>({
      method: 'POST',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/planonly`,
      body,
    });
    return response.data;
  }

  /**
   * B637: Removes a plan-only team from a plan.
   * DELETE /rest/api/3/plans/plan/{planId}/team/planonly/{planOnlyTeamId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async deletePlanOnlyTeam(planId: number, planOnlyTeamId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/planonly/${encodePathSegment(String(planOnlyTeamId))}`,
    });
  }

  /**
   * B638: Gets a plan-only team from a plan.
   * GET /rest/api/3/plans/plan/{planId}/team/planonly/{planOnlyTeamId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getPlanOnlyTeam(planId: number, planOnlyTeamId: number): Promise<PlanOnlyTeamResponse> {
    const response = await this.transport.request<PlanOnlyTeamResponse>({
      method: 'GET',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/planonly/${encodePathSegment(String(planOnlyTeamId))}`,
    });
    return response.data;
  }

  /**
   * B639: Updates a plan-only team in a plan (JSON-patch).
   * PUT /rest/api/3/plans/plan/{planId}/team/planonly/{planOnlyTeamId}
   *
   * The spec media type is `application/json-patch+json`. Give a `JsonPatchOperation[]` array
   * (RFC 6902). The method continues to accept one operation object for backward compatibility,
   * and it sends the object in an array.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updatePlanOnlyTeam(
    planId: number,
    planOnlyTeamId: number,
    patch: JsonPatchOperation[] | Record<string, unknown>,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/team/planonly/${encodePathSegment(String(planOnlyTeamId))}`,
      binaryBody: jsonPatchBlob(patch),
    });
  }

  /**
   * B640: Moves a plan to the trash.
   * PUT /rest/api/3/plans/plan/{planId}/trash
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async trash(planId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/plans/plan/${encodePathSegment(String(planId))}/trash`,
    });
  }
}

/**
 * Serializes a JSON Patch for an `application/json-patch+json` request body. RFC 6902 makes an
 * array necessary, so the function puts one operation object in an array.
 */
function jsonPatchBlob(patch: JsonPatchOperation[] | Record<string, unknown>): Blob {
  const document = Array.isArray(patch) ? patch : [patch];
  return new Blob([JSON.stringify(document)], { type: 'application/json-patch+json' });
}
