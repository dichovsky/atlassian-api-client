import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/** The summary of one policy. Spec: `PolicySummary`. */
export interface PolicySummary {
  /** The IDs of the projects that the policy is applied to. */
  readonly appliedProjectIds?: readonly number[];
  /** The policy ID. */
  readonly id?: string;
  /** If true, this policy is the default policy. */
  readonly isDefault?: boolean;
  /** The policy description. */
  readonly policyDescription?: string;
  /** The policy name. */
  readonly policyName?: string;
  /** The policy version. */
  readonly version?: number;
}

/**
 * One page of policy summaries. Spec: `PolicySummaryResponse`.
 *
 * @remarks
 * In cursor mode, Jira returns null for `startAt` and `total`.
 * To request the next page, use `nextPageCursor`.
 */
export interface PolicySummaryResponse {
  readonly values?: readonly PolicySummary[];
  readonly startAt?: number | null;
  readonly maxResults?: number;
  readonly total?: number | null;
  readonly isLast?: boolean;
  /** The opaque cursor for the next page (cursor mode). */
  readonly nextPageCursor?: string;
}

/** One rule of a policy that is applied to a project. Spec: `StatePolicyRule`. */
export interface StatePolicyRule {
  readonly description?: string;
  readonly domain?: string;
  /** The configuration of the rule. The shape is different for each `ruleTypeId`. */
  readonly properties?: Readonly<Record<string, unknown>>;
  readonly ruleId?: string;
  readonly ruleTypeId?: string;
}

/**
 * A policy that is applied to a project, with its rules for each domain.
 * Spec: `StatePolicyDocument`.
 */
export interface StatePolicyDocument {
  readonly id?: string;
  readonly isDefault?: boolean;
  readonly policyDescription?: string;
  readonly policyName?: string;
  readonly rulesByDomain?: Readonly<Record<string, readonly StatePolicyRule[]>>;
  readonly version?: number;
}

/**
 * A cause for which Jira cannot apply a policy to a project. Spec: `PolicyApplicationViolation`.
 *
 * @remarks
 * The HTTP 409 `responseBody` of `setProjectPolicies` / `validateProjectPolicies` contains objects
 * of this type. {@link PolicyProjectResult.errors} also contains objects of this type.
 */
export interface PolicyApplicationViolation {
  readonly entityId?: string;
  readonly entityName?: string;
  readonly entityType?: string;
  readonly remediationHint?: string;
  readonly ruleTypeId?: string;
}

/** The result of a bulk policy operation for one project. Spec: `ProjectResult`. */
export interface PolicyProjectResult {
  readonly errors?: readonly PolicyApplicationViolation[];
  readonly message?: string;
  readonly projectId?: number;
}

/**
 * The result of an operation that adds a policy to projects or removes it from projects.
 * Spec: `BulkPolicyOperationResponse`.
 */
export interface BulkPolicyOperationResponse {
  readonly failed?: readonly PolicyProjectResult[];
  readonly successful?: readonly PolicyProjectResult[];
}

/** The query parameters of GET /rest/api/3/policies. */
export interface ListPoliciesParams {
  /** The legacy 0-based offset. The default is 0. In cursor mode, Jira accepts only 0. */
  readonly startAt?: number;
  /**
   * The maximum number of items in one page. The default is 50. In cursor mode, the maximum is 50.
   */
  readonly maxResults?: number;
  /**
   * The opaque cursor from `nextPageCursor` of the previous page. Do not give this property for
   * the first page.
   */
  readonly cursor?: string;
}

/** The request body of PUT /policies/project/{projectIdOrKey}/policies and POST .../validate. */
export interface PolicyIdsData {
  /**
   * The policy IDs. For `setProjectPolicies`, the IDs are the complete set that replaces the
   * policies of the project.
   */
  readonly policyIds: readonly string[];
}

/** The request body of POST /policies/{policyId}/apply and /remove. */
export interface PolicyProjectIdsData {
  /** The project IDs as numbers (int64). */
  readonly projectIds: readonly number[];
}

/**
 * The resource methods for the Jira policies API, `/rest/api/3/policies`.
 *
 * @remarks
 * **EXPERIMENTAL:** Atlassian marks all the operations in this group `x-experimental`. Atlassian
 * can change the shapes and the behavior at any time, and possibly does not tell the callers before
 * the change. The *Administer Jira* global permission is necessary for the methods that send write
 * requests. These methods are `setProjectPolicies`, `validateProjectPolicies`, `applyToProjects`,
 * and `removeFromProjects`. If a request of one of these methods gets a 409 response, the SDK
 * throws an `HttpError`. The `responseBody` of the error contains the
 * {@link PolicyApplicationViolation} objects (or a {@link BulkPolicyOperationResponse}).
 */
export class PoliciesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * GET /rest/api/3/policies — gets one page of policies (`listPolicies`).
   * Do not give `cursor` in the first request. For each next page, give `cursor` the value of
   * `nextPageCursor` from the previous response. In cursor mode, the only legacy `startAt` value
   * that Jira accepts is 0.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(params?: ListPoliciesParams): Promise<PolicySummaryResponse> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    const response = await this.transport.request<PolicySummaryResponse>({
      method: 'GET',
      path: `${this.baseUrl}/policies`,
      query,
    });
    return response.data;
  }

  /**
   * GET /rest/api/3/policies/project/{projectIdOrKey} — gets the policies that are applied to a
   * project (`getPolicyState`).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getProjectState(projectIdOrKey: string): Promise<StatePolicyDocument[]> {
    const response = await this.transport.request<StatePolicyDocument[]>({
      method: 'GET',
      path: `${this.baseUrl}/policies/project/${encodePathSegment(projectIdOrKey)}`,
    });
    return response.data;
  }

  /**
   * GET /rest/api/3/policies/project/{projectIdOrKey}/rules — gets the configuration of the rule
   * types in the query that are active on a project (`getProjectRules`).
   *
   * @remarks
   * `ruleTypeIds` is a `type: array` query parameter. The SDK sends one query parameter for each
   * value (`?ruleTypeIds=a&ruleTypeIds=b`). Jira does not return the rules that are not active.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getProjectRules(
    projectIdOrKey: string,
    ruleTypeIds?: readonly string[],
  ): Promise<StatePolicyRule[]> {
    const response = await this.transport.request<StatePolicyRule[]>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/policies/project/${encodePathSegment(projectIdOrKey)}/rules`,
        'ruleTypeIds',
        ruleTypeIds,
      ),
    });
    return response.data;
  }

  /**
   * PUT /rest/api/3/policies/project/{projectIdOrKey}/policies — replaces the complete set of
   * policies on a project (`setProjectPolicies`). The response has the status 200 and no response
   * body.
   *
   * @remarks
   * A project can have at most one policy. The *Administer Jira* permission is necessary.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async setProjectPolicies(projectIdOrKey: string, data: PolicyIdsData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/policies/project/${encodePathSegment(projectIdOrKey)}/policies`,
      body: { policyIds: data.policyIds },
    });
  }

  /**
   * POST /rest/api/3/policies/project/{projectIdOrKey}/validate — checks if policies can be
   * applied to a project, and does not apply them (`validatePolicyApplication`). The response has
   * the status 200 and no response body. Jira returns the violations in a 409 response.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async validateProjectPolicies(projectIdOrKey: string, data: PolicyIdsData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/policies/project/${encodePathSegment(projectIdOrKey)}/validate`,
      body: { policyIds: data.policyIds },
    });
  }

  /**
   * POST /rest/api/3/policies/{policyId}/apply — adds a policy to projects
   * (`addPolicyToProjects`). Jira does the operation on each project independently.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async applyToProjects(
    policyId: string,
    data: PolicyProjectIdsData,
  ): Promise<BulkPolicyOperationResponse> {
    const response = await this.transport.request<BulkPolicyOperationResponse>({
      method: 'POST',
      path: `${this.baseUrl}/policies/${encodePathSegment(policyId)}/apply`,
      body: { projectIds: data.projectIds },
    });
    return response.data;
  }

  /**
   * POST /rest/api/3/policies/{policyId}/remove — removes a policy from projects
   * (`removePolicyFromProjects`). Jira does the operation on each project independently.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async removeFromProjects(
    policyId: string,
    data: PolicyProjectIdsData,
  ): Promise<BulkPolicyOperationResponse> {
    const response = await this.transport.request<BulkPolicyOperationResponse>({
      method: 'POST',
      path: `${this.baseUrl}/policies/${encodePathSegment(policyId)}/remove`,
      body: { projectIds: data.projectIds },
    });
    return response.data;
  }
}
