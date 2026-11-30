import type { Transport } from '../../core/types.js';
import { NotFoundError, ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { WorkflowScope, DocumentVersion } from './workflowscheme.js';

// ── B838 types ─────────────────────────────────────────────────────────────

/** One entry for an issue type in the issueTypeUsages response. */
export interface WorkflowIssueTypeUsage {
  readonly id: string;
}

/** One page of the issue types that use the workflow in a project. It uses cursor pagination. */
export interface WorkflowIssueTypeUsagePage {
  readonly values: WorkflowIssueTypeUsage[];
  readonly nextPageToken?: string;
}

/** The response of GET /workflow/{workflowId}/project/{projectId}/issueTypeUsages (B838). */
export interface WorkflowProjectIssueTypeUsage {
  readonly workflowId: string;
  readonly projectId: string;
  readonly issueTypes: WorkflowIssueTypeUsagePage;
}

// ── B839 types ─────────────────────────────────────────────────────────────

/** One project entry in the projectUsages response. */
export interface WorkflowProjectUsageItem {
  readonly id: string;
}

/** One page of the projects that use the workflow. It uses cursor pagination. */
export interface WorkflowProjectUsagePage {
  readonly values: WorkflowProjectUsageItem[];
  readonly nextPageToken?: string;
}

/** The response of GET /workflow/{workflowId}/projectUsages (B839). */
export interface WorkflowProjectUsage {
  readonly workflowId: string;
  readonly projects: WorkflowProjectUsagePage;
}

// ── B840 types ─────────────────────────────────────────────────────────────

/** One workflow scheme entry in the workflowSchemes response. */
export interface WorkflowSchemeUsageItem {
  readonly id: string;
}

/** One page of the workflow schemes that use the workflow. It uses cursor pagination. */
export interface WorkflowSchemeUsagePage {
  readonly values: WorkflowSchemeUsageItem[];
  readonly nextPageToken?: string;
}

/** The response of GET /workflow/{workflowId}/workflowSchemes (B840). */
export interface WorkflowSchemeUsage {
  readonly workflowId: string;
  readonly workflowSchemes: WorkflowSchemeUsagePage;
}

// ── Shared cursor-pagination params ────────────────────────────────────────

export interface WorkflowUsagesParams {
  readonly nextPageToken?: string;
  readonly maxResults?: number;
}

/** A workflow transition that connects two statuses in a Jira workflow. */
export interface WorkflowTransition {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly from?: string[];
  readonly to: string;
  readonly type: 'initial' | 'global' | 'directed';
  readonly screen?: Record<string, unknown>;
  readonly rules?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
}

/** A status node in a Jira workflow. */
export interface WorkflowStatus {
  readonly id: string;
  readonly name: string;
  readonly properties?: Record<string, unknown>;
}

/** A Jira workflow definition. It includes the transitions and the statuses of the workflow. */
export interface Workflow {
  readonly id: { readonly name: string; readonly entityId?: string };
  readonly description: string;
  readonly transitions?: WorkflowTransition[];
  readonly statuses?: WorkflowStatus[];
  readonly isDefault?: boolean;
  readonly schemes?: Record<string, unknown>[];
  readonly projects?: Record<string, unknown>[];
  readonly hasDraftWorkflow?: boolean;
  readonly operations?: Record<string, unknown>;
  readonly created?: string;
  readonly updated?: string;
}

/** The query parameters to get one page of Jira workflows (GET /rest/api/3/workflow/search). */
export interface ListWorkflowsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /**
   * The workflow names that filter the results. The SDK sends one query parameter for each name.
   * The spec parameter is type:array.
   */
  readonly workflowName?: string[];
  readonly expand?: string;
  readonly queryString?: string;
  readonly orderBy?: string;
  readonly isActive?: boolean;
}

/**
 * The message for the `draft` workflow-rule parameter that Atlassian removed on 2026-11-02
 * (CHANGE-3147).
 */
function draftRemovedMessage(where: string): string {
  return `${where} was removed by Atlassian on 2026-11-02 (CHANGE-3147); the API now rejects it with HTTP 400. Omit it.`;
}

/**
 * Removes the `workflowId.draft` property (removed 2026-11-02) from workflow-rule entries. The
 * function removes `draft: false` (published, the only state that is available). Thus 4.0.0
 * callers and `workflowId` round-trips continue to work. The function throws an error for any
 * other value (`true`, or a non-Boolean such as `"true"` from untyped CLI JSON). Such a value is
 * for something that Atlassian removed. The function also throws an error for entries that are
 * not objects (for example `null`). The function does not check other shape errors. The server
 * checks them.
 */
function withoutDraftWorkflowIds<T extends { readonly workflowId: WorkflowIdRef }>(
  entries: readonly T[],
): T[] {
  return entries.map((entry: unknown, i) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ValidationError(`workflows[${i}] must be an object`);
    }
    const typed = entry as T;
    const workflowId = typed.workflowId as WorkflowIdRef | null | undefined;
    if (workflowId?.draft === undefined) return typed;
    if ((workflowId.draft as unknown) !== false) {
      throw new ValidationError(draftRemovedMessage('workflowId.draft'));
    }
    const { draft: _draft, ...rest } = workflowId;
    return { ...typed, workflowId: rest };
  });
}

export class WorkflowsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets one page of workflows. You can filter the workflows. This method uses offset pagination.
   * @deprecated This method sends GET /rest/api/3/workflow/search (getWorkflowsPaginated), a
   * deprecated endpoint. Use searchWorkflows() (B852) for new code.
   */
  async list(params?: ListWorkflowsParams): Promise<OffsetPaginatedResponse<Workflow>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    let path = `${this.baseUrl}/workflow/search`;
    if (params?.workflowName?.length) {
      path = appendRepeatedParams(path, 'workflowName', params.workflowName);
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.queryString !== undefined) query['queryString'] = params.queryString;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.isActive !== undefined) query['isActive'] = params.isActive;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<Workflow>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the workflow that has the specified name. The method uses the legacy workflow search
   * endpoint.
   * @deprecated Use searchWorkflows({ queryString }) or bulkGet() for new code.
   */
  async get(workflowName: string): Promise<Workflow> {
    const resp = await this.transport.request<{ values: Workflow[] }>({
      method: 'GET',
      path: `${this.baseUrl}/workflow/search`,
      query: { workflowName },
    });
    if (!resp.data.values[0]) {
      throw new NotFoundError(`Workflow not found: ${workflowName}`);
    }
    return resp.data.values[0];
  }

  /**
   * Deletes a workflow that is not active (B837).
   * DELETE /rest/api/3/workflow/{entityId}
   */
  async deleteWorkflow(entityId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflow/${encodePathSegment(entityId, 'entityId')}`,
    });
  }

  /**
   * Gets one page of the issue types that use a workflow in a project (B838). This method uses
   * cursor pagination.
   * GET /rest/api/3/workflow/{workflowId}/project/{projectId}/issueTypeUsages
   */
  async getIssueTypeUsages(
    workflowId: string,
    projectId: string,
    params?: WorkflowUsagesParams,
  ): Promise<WorkflowProjectIssueTypeUsage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const resp = await this.transport.request<WorkflowProjectIssueTypeUsage>({
      method: 'GET',
      path: `${this.baseUrl}/workflow/${encodePathSegment(workflowId, 'workflowId')}/project/${encodePathSegment(projectId, 'projectId')}/issueTypeUsages`,
      query,
    });
    return resp.data;
  }

  /**
   * Gets one page of the projects that use a workflow (B839). This method uses cursor pagination.
   * GET /rest/api/3/workflow/{workflowId}/projectUsages
   */
  async getProjectUsages(
    workflowId: string,
    params?: WorkflowUsagesParams,
  ): Promise<WorkflowProjectUsage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const resp = await this.transport.request<WorkflowProjectUsage>({
      method: 'GET',
      path: `${this.baseUrl}/workflow/${encodePathSegment(workflowId, 'workflowId')}/projectUsages`,
      query,
    });
    return resp.data;
  }

  /**
   * Gets one page of the workflow schemes that use a workflow (B840). This method uses cursor
   * pagination.
   * GET /rest/api/3/workflow/{workflowId}/workflowSchemes
   */
  async getWorkflowSchemeUsages(
    workflowId: string,
    params?: WorkflowUsagesParams,
  ): Promise<WorkflowSchemeUsage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const resp = await this.transport.request<WorkflowSchemeUsage>({
      method: 'GET',
      path: `${this.baseUrl}/workflow/${encodePathSegment(workflowId, 'workflowId')}/workflowSchemes`,
      query,
    });
    return resp.data;
  }

  /**
   * Gets a preview of workflows for a project (B851).
   * POST /rest/api/3/workflows/preview
   */
  async previewWorkflows(body: WorkflowPreviewRequest): Promise<WorkflowPreviewResponse> {
    const resp = await this.transport.request<WorkflowPreviewResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/preview`,
      body,
    });
    return resp.data;
  }

  /**
   * Gets many workflows in one request, by IDs, names, or project and issue type pairs (B846).
   * POST /rest/api/3/workflows
   */
  async bulkGet(body: WorkflowReadRequest): Promise<WorkflowReadResponse> {
    const resp = await this.transport.request<WorkflowReadResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflows`,
      body,
    });
    return resp.data;
  }

  /**
   * Searches workflows (B852).
   * GET /rest/api/3/workflows/search
   */
  async searchWorkflows(params?: WorkflowSearchParams): Promise<WorkflowSearchResponse> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.queryString !== undefined) query['queryString'] = params.queryString;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.scope !== undefined) query['scope'] = params.scope;
      if (params.isActive !== undefined) query['isActive'] = params.isActive;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
    }
    const resp = await this.transport.request<WorkflowSearchResponse>({
      method: 'GET',
      path: `${this.baseUrl}/workflows/search`,
      query,
    });
    return resp.data;
  }

  /**
   * Gets a workflow version from the history (B841).
   * POST /rest/api/3/workflow/history
   */
  async readWorkflowFromHistory(
    body: WorkflowHistoryReadRequest,
  ): Promise<WorkflowHistoryReadResponse> {
    const resp = await this.transport.request<WorkflowHistoryReadResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflow/history`,
      body,
    });
    return resp.data;
  }

  /**
   * Gets the available workflow capabilities (B847).
   * GET /rest/api/3/workflows/capabilities
   */
  async getCapabilities(params?: WorkflowCapabilitiesParams): Promise<WorkflowCapabilities> {
    const query: Record<string, string | undefined> = {};
    if (params?.workflowId !== undefined) query['workflowId'] = params.workflowId;
    if (params?.projectId !== undefined) query['projectId'] = params.projectId;
    if (params?.issueTypeId !== undefined) query['issueTypeId'] = params.issueTypeId;
    const resp = await this.transport.request<WorkflowCapabilities>({
      method: 'GET',
      path: `${this.baseUrl}/workflows/capabilities`,
      query,
    });
    return resp.data;
  }

  /**
   * Updates many workflows in one request (B853).
   * POST /rest/api/3/workflows/update
   */
  async updateWorkflows(body: WorkflowUpdateRequest): Promise<WorkflowUpdateResponse> {
    const resp = await this.transport.request<WorkflowUpdateResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/update`,
      body,
    });
    return resp.data;
  }

  /**
   * Gets the workflow history entries (B842).
   * POST /rest/api/3/workflow/history/list
   */
  async listWorkflowHistory(
    body: WorkflowHistoryListRequest,
    params?: WorkflowHistoryListParams,
  ): Promise<WorkflowHistoryListResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const resp = await this.transport.request<WorkflowHistoryListResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflow/history/list`,
      query,
      body,
    });
    return resp.data;
  }

  /**
   * Validates a request body that updates workflows (B854).
   * POST /rest/api/3/workflows/update/validation
   */
  async validateWorkflowUpdate(
    body: WorkflowUpdateValidateRequest,
  ): Promise<WorkflowValidationErrorList> {
    const resp = await this.transport.request<WorkflowValidationErrorList>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/update/validation`,
      body,
    });
    return resp.data;
  }

  /**
   * Creates many workflows and the related statuses in one request (B848).
   * POST /rest/api/3/workflows/create
   */
  async bulkCreate(body: WorkflowCreateRequest): Promise<WorkflowCreateResponse> {
    const resp = await this.transport.request<WorkflowCreateResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/create`,
      body,
    });
    return resp.data;
  }

  /**
   * Copies a workflow, and the statuses that it uses, into a new workflow.
   * POST /rest/api/3/workflows/copy (`copyWorkflow`).
   *
   * @remarks
   * The server creates the copy in the same scope as its source. The caller must have permission
   * to read the source and to create the copy (*Administer Jira*, or the project permissions for a
   * project-scoped workflow). The server returns a 409 response while a different workflow
   * configuration update task runs.
   */
  async copyWorkflow(body: WorkflowCopyRequest): Promise<WorkflowCreateResponse> {
    const resp = await this.transport.request<WorkflowCreateResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/copy`,
      body,
    });
    return resp.data;
  }

  /**
   * Gets one page of the workflow transition rule configurations (B843). The SDK sends one query
   * parameter for each value of an array parameter. This method uses offset pagination.
   * GET /rest/api/3/workflow/rule/config
   */
  async getTransitionRuleConfigs(
    params: WorkflowTransitionRuleConfigParams,
  ): Promise<WorkflowTransitionRuleConfigPage> {
    if (!params.types || params.types.length === 0) {
      throw new ValidationError('types is required for getTransitionRuleConfigs');
    }
    // `draft: false` is the only state left and is simply not sent; any other
    // value (incl. a non-boolean from untyped input) is refused.
    if (params.draft !== undefined && (params.draft as unknown) !== false) {
      throw new ValidationError(draftRemovedMessage('draft'));
    }
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.expand !== undefined) query['expand'] = params.expand;
    let path = appendRepeatedParams(`${this.baseUrl}/workflow/rule/config`, 'types', params.types);
    path = appendRepeatedParams(path, 'keys', params.keys);
    path = appendRepeatedParams(path, 'workflowNames', params.workflowNames);
    path = appendRepeatedParams(path, 'withTags', params.withTags);
    const resp = await this.transport.request<WorkflowTransitionRuleConfigPage>({
      method: 'GET',
      path,
      query,
    });
    return resp.data;
  }

  /**
   * Validates a request body that creates many workflows (B849).
   * POST /rest/api/3/workflows/create/validation
   */
  async validateCreate(body: WorkflowCreateValidateRequest): Promise<WorkflowValidationErrorList> {
    const resp = await this.transport.request<WorkflowValidationErrorList>({
      method: 'POST',
      path: `${this.baseUrl}/workflows/create/validation`,
      body,
    });
    return resp.data;
  }

  /**
   * Updates workflow transition rule configurations (B844).
   * PUT /rest/api/3/workflow/rule/config
   */
  async updateTransitionRuleConfigs(
    body: WorkflowTransitionRulesUpdateBody,
  ): Promise<WorkflowTransitionRulesUpdateErrors> {
    if (!body.workflows || body.workflows.length === 0) {
      throw new ValidationError('workflows array is required for updateTransitionRuleConfigs');
    }
    const resp = await this.transport.request<WorkflowTransitionRulesUpdateErrors>({
      method: 'PUT',
      path: `${this.baseUrl}/workflow/rule/config`,
      body: { ...body, workflows: withoutDraftWorkflowIds(body.workflows) },
    });
    return resp.data;
  }

  /**
   * Gets the default workflow editor of the user (B850).
   * GET /rest/api/3/workflows/defaultEditor
   */
  async getDefaultEditor(): Promise<DefaultWorkflowEditorResponse> {
    const resp = await this.transport.request<DefaultWorkflowEditorResponse>({
      method: 'GET',
      path: `${this.baseUrl}/workflows/defaultEditor`,
    });
    return resp.data;
  }

  /**
   * Deletes workflow transition rule configurations (B845).
   * PUT /rest/api/3/workflow/rule/config/delete
   */
  async deleteTransitionRuleConfigs(
    body: WorkflowsWithTransitionRulesDetails,
  ): Promise<WorkflowTransitionRulesUpdateErrors> {
    if (!body.workflows || body.workflows.length === 0) {
      throw new ValidationError('workflows array is required for deleteTransitionRuleConfigs');
    }
    const resp = await this.transport.request<WorkflowTransitionRulesUpdateErrors>({
      method: 'PUT',
      path: `${this.baseUrl}/workflow/rule/config/delete`,
      body: { ...body, workflows: withoutDraftWorkflowIds(body.workflows) },
    });
    return resp.data;
  }
}

// ── Shared sub-schema types ────────────────────────────────────────────────

/**
 * The approval configuration for a JSM workflow status. It has the same shape as spec
 * ApprovalConfiguration (nullable).
 */
export interface ApprovalConfiguration {
  /** If the value is 'true', the approval configuration is active. This property is necessary. */
  readonly active: 'true' | 'false';
  /** How the number of necessary approvals is calculated. This property is necessary. */
  readonly conditionType: 'number' | 'percent' | 'numberPerPrincipal';
  /** The number or percentage of approvals that are necessary. This property is necessary. */
  readonly conditionValue: string;
  /**
   * The custom field ID of the Approvers or Approver Groups field. This property is necessary.
   */
  readonly fieldId: string;
  /** The numeric ID of the transition to run if approved. This property is necessary. */
  readonly transitionApproved: string;
  /** The numeric ID of the transition to run if rejected. This property is necessary. */
  readonly transitionRejected: string;
  readonly exclude?: ('assignee' | 'reporter' | null)[];
  readonly prePopulatedFieldId?: string | null;
}

/**
 * A condition group for a workflow transition. It has the same shape as spec
 * ConditionGroupConfiguration (nullable, recursive).
 */
export interface ConditionGroupConfiguration {
  readonly operation?: 'ANY' | 'ALL';
  readonly conditions?: WorkflowRuleConfiguration[];
  readonly conditionGroups?: ConditionGroupConfiguration[];
}

// ── B846-B850 types ────────────────────────────────────────────────────────

/** A project and issue type pair for the request that gets many workflows (B846). */
export interface ProjectAndIssueTypePair {
  readonly issueTypeId: string;
  readonly projectId: string;
}

/** The request body for POST /rest/api/3/workflows (bulk get, B846). */
export interface WorkflowReadRequest {
  readonly projectAndIssueTypes?: ProjectAndIssueTypePair[];
  readonly workflowIds?: string[];
  readonly workflowNames?: string[];
}

/**
 * A workflow that the bulk-read API returns (B846/B848 response). It has the same shape as spec
 * JiraWorkflow.
 */
export interface JiraWorkflow {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly isEditable?: boolean;
  readonly scope?: WorkflowScope;
  readonly startPointLayout?: WorkflowLayout | null;
  readonly loopedTransitionContainerLayout?: WorkflowLayout | null;
  readonly statuses?: WorkflowReferenceStatus[];
  readonly transitions?: WorkflowTransitions[];
  readonly taskId?: string | null;
  readonly version?: DocumentVersion;
  readonly created?: string | null;
  readonly updated?: string | null;
}

/**
 * The layout coordinates that the workflow editor uses (sub-schema). It has the same shape as spec
 * WorkflowLayout (format:double).
 */
export interface WorkflowLayout {
  readonly x?: number;
  readonly y?: number;
}

/**
 * A status reference with layout information. JiraWorkflow uses it. It has the same shape as spec
 * WorkflowReferenceStatus.
 */
export interface WorkflowReferenceStatus {
  readonly statusReference?: string;
  readonly layout?: WorkflowLayout;
  readonly properties?: Record<string, string>;
  readonly deprecated?: boolean;
  /** The approval configuration for JSM approval statuses (nullable in the spec). */
  readonly approvalConfiguration?: ApprovalConfiguration | null;
}

/** A transition in a JiraWorkflow response. It has the same shape as spec WorkflowTransitions. */
export interface WorkflowTransitions {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
  readonly toStatusReference?: string;
  readonly links?: WorkflowTransitionLink[];
  readonly actions?: WorkflowRuleConfiguration[];
  readonly validators?: WorkflowRuleConfiguration[];
  readonly triggers?: WorkflowTrigger[];
  readonly properties?: Record<string, string>;
  /** The conditions group for this transition (nullable in the spec). */
  readonly conditions?: ConditionGroupConfiguration | null;
  /** The screen that is shown on this transition (nullable in the spec). */
  readonly transitionScreen?: WorkflowRuleConfiguration | null;
  /** The custom issue event ID for this transition (nullable in the spec). */
  readonly customIssueEventId?: string | null;
}

/**
 * A link between two statuses in a transition. It has the same shape as spec
 * WorkflowTransitionLinks.
 */
export interface WorkflowTransitionLink {
  readonly fromStatusReference?: string | null;
  readonly fromPort?: number | null;
  readonly toPort?: number | null;
}

/**
 * A rule (action or validator) configuration on a transition. It has the same shape as spec
 * WorkflowRuleConfiguration. The spec makes ruleKey necessary.
 */
export interface WorkflowRuleConfiguration {
  /** The spec makes this property necessary. */
  readonly ruleKey: string;
  readonly parameters?: Record<string, string>;
  readonly id?: string | null;
}

/**
 * A trigger for a transition. It has the same shape as spec WorkflowTrigger. The spec makes
 * ruleKey and parameters necessary.
 */
export interface WorkflowTrigger {
  /** The spec makes this property necessary. */
  readonly ruleKey: string;
  /** The spec makes this property necessary. */
  readonly parameters: Record<string, string>;
  readonly id?: string;
}

/**
 * A status that the bulk-read API returns (B846/B848 response). It has the same shape as spec
 * JiraWorkflowStatus.
 */
export interface JiraWorkflowStatus {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly scope?: WorkflowScope;
  readonly statusCategory?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  readonly statusReference?: string;
}

/** The response of POST /rest/api/3/workflows (bulk get, B846). */
export interface WorkflowReadResponse {
  readonly workflows?: JiraWorkflow[];
  readonly statuses?: JiraWorkflowStatus[];
}

/** The query parameters for GET /rest/api/3/workflows/capabilities (B847). */
export interface WorkflowCapabilitiesParams {
  readonly workflowId?: string;
  readonly projectId?: string;
  readonly issueTypeId?: string;
}

/** A Connect rule that is available in the workflow editor. */
export interface AvailableWorkflowConnectRule {
  readonly addonKey?: string;
  readonly createUrl?: string;
  readonly description?: string;
  readonly editUrl?: string;
  readonly moduleKey?: string;
  readonly name?: string;
  readonly ruleKey?: string;
  readonly ruleType?: string;
  readonly viewUrl?: string;
}

/** A Forge rule that is available in the workflow editor. */
export interface AvailableWorkflowForgeRule {
  readonly description?: string;
  readonly id?: string;
  readonly name?: string;
  readonly ruleKey?: string;
  readonly ruleType?: string;
}

/** A system rule that is available in the workflow editor. */
export interface AvailableWorkflowSystemRule {
  readonly description?: string;
  readonly incompatibleRuleKeys?: string[];
  readonly isAvailableForInitialTransition?: boolean;
  readonly isVisible?: boolean;
  readonly name?: string;
  readonly ruleKey?: string;
  readonly ruleType?: string;
}

/**
 * The trigger rules that are available in the workflow editor. It has the same shape as spec
 * AvailableWorkflowTriggers. The spec makes availableTypes and ruleKey necessary.
 */
export interface AvailableWorkflowTriggers {
  /** The spec makes this property necessary. */
  readonly availableTypes: AvailableWorkflowTriggerType[];
  /** The spec makes this property necessary. */
  readonly ruleKey: string;
}

/** A type of trigger that is available in the workflow editor. */
export interface AvailableWorkflowTriggerType {
  readonly description?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The response of GET /rest/api/3/workflows/capabilities (B847). */
export interface WorkflowCapabilities {
  readonly connectRules?: AvailableWorkflowConnectRule[];
  /**
   * The scope of the workflow capabilities. The spec lets the value be only 'PROJECT' | 'GLOBAL'.
   */
  readonly editorScope?: 'PROJECT' | 'GLOBAL';
  readonly forgeRules?: AvailableWorkflowForgeRule[];
  readonly projectTypes?: string[];
  readonly systemRules?: AvailableWorkflowSystemRule[];
  readonly triggerRules?: AvailableWorkflowTriggers[];
}

/**
 * A status entry in the create request and the update request (B848/B853). It has the same shape
 * as spec WorkflowStatusUpdate.
 */
export interface WorkflowStatusUpdate {
  readonly id?: string;
  readonly name: string;
  readonly statusCategory: string;
  readonly statusReference: string;
  readonly description?: string;
}

/**
 * A status with layout information in a WorkflowCreate or WorkflowUpdate entry. It has the same
 * shape as spec StatusLayoutUpdate. The spec makes approvalConfiguration optional.
 */
export interface StatusLayoutUpdate {
  readonly statusReference: string;
  readonly layout?: WorkflowLayout;
  readonly properties: Record<string, string>;
  /** The optional JSM approval configuration for this status (nullable in the spec). */
  readonly approvalConfiguration?: ApprovalConfiguration | null;
}

/** A transition in a WorkflowCreate or WorkflowUpdate entry. */
export interface TransitionUpdateDTO {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly toStatusReference?: string;
  readonly description?: string;
  readonly links?: WorkflowTransitionLink[];
  readonly actions?: WorkflowRuleConfiguration[];
  readonly validators?: WorkflowRuleConfiguration[];
  readonly triggers?: WorkflowTrigger[];
  readonly properties?: Record<string, string>;
}

/** One workflow definition in the create request. */
export interface WorkflowCreate {
  readonly name: string;
  readonly description?: string;
  readonly statuses: StatusLayoutUpdate[];
  readonly transitions: TransitionUpdateDTO[];
  readonly startPointLayout?: WorkflowLayout;
  readonly loopedTransitionContainerLayout?: WorkflowLayout;
}

/** The request body for POST /rest/api/3/workflows/create (B848). */
export interface WorkflowCreateRequest {
  readonly scope?: WorkflowScope;
  readonly statuses?: WorkflowStatusUpdate[];
  readonly workflows?: WorkflowCreate[];
}

/** The response of POST /rest/api/3/workflows/create (B848). */
export interface WorkflowCreateResponse {
  readonly workflows?: JiraWorkflow[];
  readonly statuses?: JiraWorkflowStatus[];
}

/**
 * The request body for POST /rest/api/3/workflows/copy (`copyWorkflow`). Spec:
 * `WorkflowCopyRequest`.
 */
export interface WorkflowCopyRequest {
  /** The ID of the workflow to copy (1-255 characters). */
  readonly workflowId: string;
  /** The name of the new workflow (1-255 characters). */
  readonly workflowName: string;
  /** The description of the new workflow (maximum 2048 characters). The default is empty. */
  readonly description?: string;
}

/** The validation level options for validate-create. */
export interface ValidationOptionsForCreate {
  readonly levels?: string[];
}

/** The request body for POST /rest/api/3/workflows/create/validation (B849). */
export interface WorkflowCreateValidateRequest {
  readonly payload: WorkflowCreateRequest;
  readonly validationOptions?: ValidationOptionsForCreate;
}

/** An element reference in a validation error. */
export interface WorkflowElementReference {
  readonly ruleId?: string;
  readonly statusMappingReference?: ProjectAndIssueTypePair;
  readonly statusReference?: string;
  readonly transitionId?: string;
  readonly propertyKey?: string;
}

/** One validation error from create/validate or update/validate. */
export interface WorkflowValidationError {
  readonly message?: string;
  readonly code?: string;
  readonly level?: string;
  readonly type?: string;
  readonly additionalDetails?: string;
  readonly elementReference?: WorkflowElementReference;
}

/**
 * The response of POST /rest/api/3/workflows/create/validation (B849) and
 * POST /rest/api/3/workflows/update/validation (B854).
 */
export interface WorkflowValidationErrorList {
  readonly errors?: WorkflowValidationError[];
}

/** The response of GET /rest/api/3/workflows/defaultEditor (B850). */
export interface DefaultWorkflowEditorResponse {
  readonly value?: string;
}

// ── B841 types ─────────────────────────────────────────────────────────────

/**
 * The request body for POST /workflow/history (B841).
 * The spec does not make workflowId necessary.
 */
export interface WorkflowHistoryReadRequest {
  readonly workflowId?: string;
  readonly version?: number;
}

/**
 * A status entry in the response of POST /workflow/history.
 * It has the same shape as spec WorkflowDocumentStatusDTO.
 */
export interface WorkflowDocumentStatus {
  readonly description?: string;
  readonly id?: string;
  readonly name?: string;
  readonly scope?: WorkflowScope;
  readonly statusCategory?: string;
  readonly statusReference?: string;
}

/**
 * A workflow document in the response of POST /workflow/history. It has the same shape as spec
 * WorkflowDocumentDTO. The layouts use WorkflowLayout (format:double x/y in the spec).
 */
export interface WorkflowDocument {
  readonly created?: string;
  readonly description?: string;
  readonly id?: string;
  readonly lastUpdateAuthorAAID?: string;
  /** The spec uses WorkflowLayout (format:double, nullable). */
  readonly loopedTransitionContainerLayout?: WorkflowLayout | null;
  readonly name?: string;
  readonly scope?: WorkflowScope;
  /** The spec uses WorkflowLayout (format:double, nullable). */
  readonly startPointLayout?: WorkflowLayout | null;
  /** The spec uses WorkflowReferenceStatus (the same as JiraWorkflow.statuses). */
  readonly statuses?: WorkflowReferenceStatus[];
  /** The spec uses WorkflowTransitions (the same as JiraWorkflow.transitions). */
  readonly transitions?: WorkflowTransitions[];
  readonly updated?: string;
  readonly version?: DocumentVersion;
}

/**
 * The response of POST /workflow/history (B841). It has the same shape as spec
 * WorkflowHistoryReadResponseDTO.
 */
export interface WorkflowHistoryReadResponse {
  readonly statuses?: WorkflowDocumentStatus[];
  readonly workflows?: WorkflowDocument[];
}

// ── B842 types ─────────────────────────────────────────────────────────────

/**
 * The request body for POST /workflow/history/list (B842).
 * The spec does not make workflowId necessary.
 */
export interface WorkflowHistoryListRequest {
  readonly workflowId?: string;
}

/** The query parameters for POST /workflow/history/list (B842). */
export interface WorkflowHistoryListParams {
  readonly expand?: string;
}

/** One workflow history entry. */
export interface WorkflowHistoryItem {
  readonly isIntermediate?: boolean;
  readonly workflowId?: string;
  readonly workflowVersion?: number;
  readonly writtenAt?: string;
}

/** The response of POST /workflow/history/list (B842). */
export interface WorkflowHistoryListResponse {
  readonly entries?: WorkflowHistoryItem[];
}

// ── B843 types ─────────────────────────────────────────────────────────────

/** The query parameters for GET /workflow/rule/config (B843). */
export interface WorkflowTransitionRuleConfigParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** One or more of: 'postfunction' | 'condition' | 'validator'. This property is necessary. */
  readonly types: ('postfunction' | 'condition' | 'validator')[];
  readonly keys?: string[];
  readonly workflowNames?: string[];
  readonly withTags?: string[];
  /**
   * @deprecated Atlassian removed this query parameter on 2026-11-02 (CHANGE-3147). After that
   * date, requests that include `draft` fail with HTTP 400, so the SDK never sends it.
   * `getTransitionRuleConfigs` ignores `false` (published, the only state that is available). It
   * throws a `ValidationError` for `true`.
   */
  readonly draft?: boolean;
  readonly expand?: string;
}

/** A rule configuration on a transition rule. */
export interface TransitionRuleConfiguration {
  /** The configuration value string. This property is necessary. */
  readonly value: string;
  readonly disabled?: boolean;
  readonly tag?: string;
}

/** A workflow transition reference in a rule. */
export interface TransitionRuleTransitionRef {
  readonly id: number;
  readonly name: string;
}

/** One workflow transition rule (an item in the GET response). */
export interface AppWorkflowTransitionRuleItem {
  readonly id: string;
  readonly key: string;
  readonly configuration: TransitionRuleConfiguration;
  readonly transition?: TransitionRuleTransitionRef;
}

/** A reference that identifies a workflow by name. It has the same shape as spec WorkflowId. */
export interface WorkflowIdRef {
  readonly name: string;
  /**
   * @deprecated Atlassian removed this property from the API on 2026-11-02 (CHANGE-3147). Responses
   * no longer contain it. `updateTransitionRuleConfigs` and `deleteTransitionRuleConfigs` remove
   * `draft: false` before they send the request. They throw a `ValidationError` for `draft: true`.
   */
  readonly draft?: boolean;
}

/** A workflow entry in the transition rule config response. */
export interface WorkflowTransitionRulesEntry {
  readonly workflowId: WorkflowIdRef;
  readonly postFunctions?: AppWorkflowTransitionRuleItem[];
  readonly conditions?: AppWorkflowTransitionRuleItem[];
  readonly validators?: AppWorkflowTransitionRuleItem[];
}

/** The response of GET /workflow/rule/config (B843). It has one page of results. */
export interface WorkflowTransitionRuleConfigPage {
  readonly isLast?: boolean;
  readonly maxResults?: number;
  readonly nextPage?: string;
  readonly self?: string;
  readonly startAt?: number;
  readonly total?: number;
  readonly values?: WorkflowTransitionRulesEntry[];
}

// ── B844 types ─────────────────────────────────────────────────────────────

/**
 * One rule update item in the update body. It has the same shape as spec
 * AppWorkflowTransitionRule. The spec makes key necessary (readOnly: it identifies the rule to
 * update).
 */
export interface TransitionRuleUpdateItem {
  readonly id: string;
  /** The spec makes this property necessary (readOnly: it identifies the rule to update). */
  readonly key: string;
  readonly configuration: TransitionRuleConfiguration;
}

/** A workflow transition rule update entry. */
export interface WorkflowTransitionRulesUpdateEntry {
  readonly workflowId: WorkflowIdRef;
  readonly postFunctions?: TransitionRuleUpdateItem[];
  readonly conditions?: TransitionRuleUpdateItem[];
  readonly validators?: TransitionRuleUpdateItem[];
}

/** The request body for PUT /workflow/rule/config (B844). */
export interface WorkflowTransitionRulesUpdateBody {
  readonly workflows: WorkflowTransitionRulesUpdateEntry[];
}

/** The update result for one workflow in the response. */
export interface WorkflowTransitionRulesUpdateErrorDetail {
  readonly workflowId: WorkflowIdRef;
  readonly ruleUpdateErrors: Record<string, string[]>;
  readonly updateErrors: string[];
}

/** The response of PUT /workflow/rule/config (B844) and PUT /workflow/rule/config/delete (B845). */
export interface WorkflowTransitionRulesUpdateErrors {
  readonly updateResults: WorkflowTransitionRulesUpdateErrorDetail[];
}

// ── B845 types ─────────────────────────────────────────────────────────────

/** One workflow entry in the request that deletes transition rules. */
export interface WorkflowTransitionRulesDeleteEntry {
  readonly workflowId: WorkflowIdRef;
  readonly workflowRuleIds: string[];
}

/** The request body for PUT /workflow/rule/config/delete (B845). */
export interface WorkflowsWithTransitionRulesDetails {
  readonly workflows: WorkflowTransitionRulesDeleteEntry[];
}

// ── B851 types ──────────────────────────────────────────────────────────────

/** The request body for POST /rest/api/3/workflows/preview (B851). */
export interface WorkflowPreviewRequest {
  /** The project ID for permission checks. This property is necessary. */
  readonly projectId: string;
  /** The IDs of the workflows to preview (maximum 25). */
  readonly workflowIds?: string[];
  /** The names of the workflows to preview (maximum 25). */
  readonly workflowNames?: string[];
  /** The IDs of the issue types for the filter (maximum 25). */
  readonly issueTypeIds?: string[];
}

/**
 * The scope of a workflow in the preview context. It has the same shape as spec
 * WorkflowPreviewScope. project.id is optional (WorkflowProjectIdScope).
 */
export interface WorkflowPreviewScope {
  readonly type?: 'PROJECT' | 'GLOBAL';
  readonly project?: { readonly id?: string } | null;
}

/**
 * The approval configuration in a preview status. It has the same shape as spec
 * ApprovalConfigurationPreview.
 */
export interface ApprovalConfigurationPreview {
  readonly active?: string;
  readonly transitionApproved?: string;
  readonly transitionRejected?: string;
}

/** The layout for a workflow preview element (format:double in the spec). */
export interface WorkflowPreviewLayout {
  readonly x?: number;
  readonly y?: number;
}

/**
 * A status reference in a WorkflowPreview. It has the same shape as spec WorkflowPreviewStatus.
 */
export interface WorkflowPreviewStatus {
  readonly statusReference?: string;
  readonly layout?: WorkflowPreviewLayout;
  readonly deprecated?: boolean;
  readonly approvalConfiguration?: ApprovalConfigurationPreview;
}

/** A rule configuration in a preview transition (nullable in the spec). */
export interface PreviewRuleConfiguration {
  readonly id?: string;
  readonly parameters?: Record<string, string>;
  readonly ruleKey?: string;
}

/** A condition group in a preview transition (nullable, recursive). */
export interface PreviewConditionGroupConfiguration {
  readonly operation?: 'ANY' | 'ALL';
  readonly conditions?: PreviewRuleConfiguration[];
  readonly conditionGroups?: PreviewConditionGroupConfiguration[];
}

/** A trigger in a preview transition. */
export interface PreviewTrigger {
  readonly id?: string;
  readonly ruleKey?: string;
}

/** A link in a preview transition. */
export interface PreviewTransitionLink {
  readonly fromStatusReference?: string;
  readonly fromPort?: number;
  readonly toPort?: number;
}

/** A project and issue type query context. */
export interface ProjectIssueTypeQueryContext {
  readonly project?: string;
  readonly issueTypes?: string[];
}

/** A transition in a WorkflowPreview. */
export interface TransitionPreview {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly type?: 'INITIAL' | 'GLOBAL' | 'DIRECTED';
  readonly toStatusReference?: string;
  readonly links?: PreviewTransitionLink[];
  readonly actions?: PreviewRuleConfiguration[];
  readonly validators?: PreviewRuleConfiguration[];
  readonly triggers?: PreviewTrigger[];
  readonly conditions?: PreviewConditionGroupConfiguration | null;
  readonly transitionScreen?: PreviewRuleConfiguration | null;
  readonly customIssueEventId?: string;
}

/**
 * A workflow entry in a WorkflowPreviewResponse. It has the same shape as spec WorkflowPreview.
 * It uses WorkflowPreviewScope (project.id optional).
 */
export interface WorkflowPreviewWorkflow {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly version?: { readonly id?: string; readonly versionNumber?: number };
  readonly scope?: WorkflowPreviewScope;
  readonly startPointLayout?: WorkflowPreviewLayout;
  readonly loopedTransitionContainerLayout?: WorkflowPreviewLayout;
  readonly statuses?: WorkflowPreviewStatus[];
  readonly transitions?: TransitionPreview[];
  readonly queryContext?: ProjectIssueTypeQueryContext[];
}

/**
 * A status that the preview endpoint returns. It has the same shape as spec
 * JiraWorkflowPreviewStatus. It has one more property, rawName, and uses WorkflowPreviewScope.
 */
export interface JiraWorkflowPreviewStatus {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  /** The raw (untranslated) name of the status. JiraWorkflowStatus does not have this property. */
  readonly rawName?: string;
  readonly scope?: WorkflowPreviewScope;
  readonly statusCategory?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  readonly statusReference?: string;
}

/** The response of POST /rest/api/3/workflows/preview (B851). */
export interface WorkflowPreviewResponse {
  readonly workflows?: WorkflowPreviewWorkflow[];
  /**
   * The spec uses JiraWorkflowPreviewStatus (it has the rawName property and
   * WorkflowPreviewScope).
   */
  readonly statuses?: JiraWorkflowPreviewStatus[];
}

// ── B852 types ──────────────────────────────────────────────────────────────

/** The query parameters for GET /rest/api/3/workflows/search (B852). */
export interface WorkflowSearchParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly expand?: string;
  readonly queryString?: string;
  readonly orderBy?: string;
  readonly scope?: string;
  readonly isActive?: boolean;
  /**
   * The numeric ID of a project. The results include only the workflows that are associated with
   * this project.
   */
  readonly projectId?: number;
}

/** The response of GET /rest/api/3/workflows/search (B852). */
export interface WorkflowSearchResponse {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly total?: number;
  readonly isLast?: boolean;
  readonly self?: string;
  readonly nextPage?: string;
  readonly values?: JiraWorkflow[];
  readonly statuses?: JiraWorkflowStatus[];
}

// ── B853 types ──────────────────────────────────────────────────────────────

/**
 * A status migration mapping (oldStatusReference to newStatusReference). It has the same shape as
 * spec StatusMigration.
 */
export interface StatusMigration {
  readonly newStatusReference: string;
  readonly oldStatusReference: string;
}

/**
 * A status migration override for one project and issue type pair. It has the same shape as spec
 * StatusMappingDTO.
 */
export interface StatusMappingDTO {
  readonly issueTypeId: string;
  readonly projectId: string;
  readonly statusMigrations: StatusMigration[];
}

/**
 * One workflow in the update request body. It has the same shape as spec WorkflowUpdate.
 * These properties are necessary: id, statuses, transitions, version.
 */
export interface WorkflowUpdate {
  /** The spec makes this property necessary. */
  readonly id: string;
  /** The spec makes this property necessary. */
  readonly statuses: StatusLayoutUpdate[];
  /** The spec makes this property necessary. */
  readonly transitions: TransitionUpdateDTO[];
  /** The spec makes this property necessary. */
  readonly version: DocumentVersion;
  readonly description?: string;
  readonly startPointLayout?: WorkflowLayout;
  readonly loopedTransitionContainerLayout?: WorkflowLayout;
  readonly defaultStatusMappings?: StatusMigration[];
  readonly statusMappings?: StatusMappingDTO[];
}

/**
 * The request body for POST /rest/api/3/workflows/update (B853). It has the same shape as spec
 * WorkflowUpdateRequest. The workflows items are WorkflowUpdate. The statuses items are
 * WorkflowStatusUpdate.
 */
export interface WorkflowUpdateRequest {
  readonly workflows?: WorkflowUpdate[];
  readonly statuses?: WorkflowStatusUpdate[];
}

/**
 * The response of POST /rest/api/3/workflows/update (B853). It has the same shape as spec
 * WorkflowUpdateResponse. The workflows items are JiraWorkflow. The statuses items are
 * JiraWorkflowStatus.
 */
export interface WorkflowUpdateResponse {
  /** If the update started an asynchronous task in Jira, the ID of the task. */
  readonly taskId?: string | null;
  readonly workflows?: JiraWorkflow[];
  readonly statuses?: JiraWorkflowStatus[];
}

// ── B854 types ──────────────────────────────────────────────────────────────

/** The request body for POST /rest/api/3/workflows/update/validation (B854). */
export interface WorkflowUpdateValidateRequest {
  /** The update payload to validate. This property is necessary. */
  readonly payload: WorkflowUpdateRequest;
  readonly validationOptions?: {
    readonly levels?: ('WARNING' | 'ERROR')[];
  };
}
