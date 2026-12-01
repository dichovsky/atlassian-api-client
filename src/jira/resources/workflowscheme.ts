import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';

// ─── Response types ────────────────────────────────────────────────────────

/**
 * The details of a workflow scheme.
 *
 * This type has the same properties as the spec component `WorkflowScheme`. The type marks the
 * read-only properties as read-only. Callers should not set them when they send request bodies.
 */
export interface WorkflowScheme {
  readonly defaultWorkflow?: string;
  readonly description?: string;
  readonly draft?: boolean;
  readonly id?: number;
  readonly issueTypeMappings?: Readonly<Record<string, string>>;
  readonly issueTypes?: Readonly<Record<string, unknown>>;
  readonly lastModified?: string;
  readonly lastModifiedUser?: unknown;
  readonly name?: string;
  readonly originalDefaultWorkflow?: string;
  readonly originalIssueTypeMappings?: Readonly<Record<string, string>>;
  readonly self?: string;
  readonly updateDraftIfNeeded?: boolean;
}

/** The details of the default workflow (the B862 response and the B863 request body). */
export interface DefaultWorkflow {
  readonly workflow: string;
  readonly updateDraftIfNeeded?: boolean;
}

/**
 * The mapping between an issue type and a workflow (the B878 response and the B879 request body).
 */
export interface IssueTypeWorkflowMapping {
  readonly issueType?: string;
  readonly updateDraftIfNeeded?: boolean;
  readonly workflow?: string;
}

/**
 * The mapping between issue types and a workflow (the B881 response and the B882 request body).
 */
export interface IssueTypesWorkflowMapping {
  readonly defaultMapping?: boolean;
  readonly issueTypes?: string[];
  readonly updateDraftIfNeeded?: boolean;
  readonly workflow?: string;
}

/** A project ID entry in a project-usage page (B883 sub-schema). */
export interface ProjectUsage {
  readonly id?: string;
}

/** A page of the projects that use a workflow scheme (B883 sub-schema). */
export interface ProjectUsagePage {
  readonly nextPageToken?: string;
  readonly values?: ProjectUsage[];
}

/** The response of GET /rest/api/3/workflowscheme/{workflowSchemeId}/projectUsages (B883). */
export interface WorkflowSchemeProjectUsageDTO {
  readonly projects?: ProjectUsagePage;
  readonly workflowSchemeId?: string;
}

/** A workflow scheme with the projects that use it (B884 sub-schema). */
export interface WorkflowSchemeAssociations {
  readonly projectIds: string[];
  readonly workflowScheme: WorkflowScheme;
}

/** The response of GET /rest/api/3/workflowscheme/project (B884). */
export interface ContainerOfWorkflowSchemeAssociations {
  readonly values: WorkflowSchemeAssociations[];
}

/** A status-mapping override that the project switch endpoint uses (B886 sub-schema). */
export interface WorkflowAssociationStatusMapping {
  readonly newStatusId?: string;
  readonly oldStatusId?: string;
}

/** An override entry for one issue type, for the project switch endpoint (B886 sub-schema). */
export interface MappingsByIssueTypeOverride {
  readonly issueTypeId?: string;
  readonly statusMappings?: WorkflowAssociationStatusMapping[];
}

/** A progress envelope for a long-running task. The project switch endpoint returns it (B886). */
export interface TaskProgressBeanObject {
  readonly description?: string;
  readonly elapsedRuntime: number;
  readonly finished?: number;
  readonly id: string;
  readonly lastUpdate: number;
  readonly message?: string;
  readonly progress: number;
  readonly result?: unknown;
  readonly self: string;
  readonly started?: number;
  readonly status:
    | 'ENQUEUED'
    | 'RUNNING'
    | 'COMPLETE'
    | 'FAILED'
    | 'CANCEL_REQUESTED'
    | 'CANCELLED'
    | 'DEAD';
  readonly submitted: number;
  readonly submittedBy: number;
}

// ─── Request body types ───────────────────────────────────────────────────

/**
 * The request body for POST /rest/api/3/workflowscheme (B856).
 *
 * The spec text makes `name` necessary when a caller creates a workflow scheme. The other
 * properties are optional. This type does not have the read-only properties of `WorkflowScheme`
 * (id, draft, self, issueTypes, lastModified, lastModifiedUser, originalDefaultWorkflow,
 * originalIssueTypeMappings). This is on purpose.
 */
export interface CreateWorkflowSchemeData {
  readonly name: string;
  readonly defaultWorkflow?: string;
  readonly description?: string;
  readonly issueTypeMappings?: Readonly<Record<string, string>>;
  readonly updateDraftIfNeeded?: boolean;
}

/** The request body for PUT /rest/api/3/workflowscheme/{id} (B859). */
export interface UpdateWorkflowSchemeData {
  readonly defaultWorkflow?: string;
  readonly description?: string;
  readonly issueTypeMappings?: Readonly<Record<string, string>>;
  readonly name?: string;
  readonly updateDraftIfNeeded?: boolean;
}

/** The request body for PUT /rest/api/3/workflowscheme/{id}/default (B863). */
export interface UpdateDefaultWorkflowData {
  readonly workflow: string;
  readonly updateDraftIfNeeded?: boolean;
}

/** The request body for PUT /rest/api/3/workflowscheme/{id}/issuetype/{issueType} (B879). */
export interface SetIssueTypeMappingData {
  readonly issueType?: string;
  readonly updateDraftIfNeeded?: boolean;
  readonly workflow?: string;
}

/** The request body for PUT /rest/api/3/workflowscheme/{id}/workflow (B882). */
export interface UpdateWorkflowMappingData {
  readonly defaultMapping?: boolean;
  readonly issueTypes?: string[];
  readonly updateDraftIfNeeded?: boolean;
  readonly workflow?: string;
}

/** The request body for PUT /rest/api/3/workflowscheme/project (B885). */
export interface AssignSchemeToProjectData {
  /** This property is necessary. */
  readonly projectId: string;
  /** If the value is null, the server assigns the default workflow scheme. */
  readonly workflowSchemeId?: string;
}

/** The request body for POST /rest/api/3/workflowscheme/project/switch (B886). */
export interface SwitchSchemeForProjectData {
  readonly projectId?: string;
  readonly targetSchemeId?: string;
  readonly mappingsByIssueTypeOverride?: MappingsByIssueTypeOverride[];
}

// ─── Draft + bulk schema types (B860, B864–B876, B887–B889) ───────────────

/** A status-mapping element for the request that publishes a draft (B873 sub-schema). */
export interface StatusMapping {
  readonly issueTypeId: string;
  readonly newStatusId: string;
  readonly statusId: string;
}

/** The request body for POST /rest/api/3/workflowscheme/{id}/draft/publish (B873). */
export interface PublishDraftWorkflowSchemeData {
  readonly statusMappings?: StatusMapping[];
}

/** The document version envelope for the bulk workflow scheme endpoints (B888/B889 sub-schema). */
export interface DocumentVersion {
  readonly id?: string;
  readonly versionNumber?: number;
}

/** The metadata and the version of a workflow (B887 sub-schema). */
export interface WorkflowMetadataRestModel {
  readonly description: string;
  readonly id: string;
  readonly name: string;
  readonly version: DocumentVersion;
}

/** The metadata of a workflow and the IDs of the issue types that use it (B887 sub-schema). */
export interface WorkflowMetadataAndIssueTypeRestModel {
  readonly issueTypeIds: string[];
  readonly workflow: WorkflowMetadataRestModel;
}

/**
 * An object that refers to a project by ID, in a {@link WorkflowScope}.
 * This type has the same properties as the spec ProjectId. The id is necessary, and the project
 * property can be null.
 */
export interface ProjectIdRef {
  readonly id: string;
}

/** The scope of a workflow scheme (B887 sub-schema). */
export interface WorkflowScope {
  /**
   * The spec makes this property nullable. The object that refers to the project can be missing.
   */
  readonly project?: ProjectIdRef | null;
  readonly type?: 'PROJECT' | 'GLOBAL';
}

/**
 * An explicit association of issue types with a workflow, for the bulk workflow scheme endpoints
 * (B888/B889 sub-schema).
 */
export interface WorkflowSchemeAssociation {
  readonly issueTypeIds: string[];
  readonly workflowId: string;
}

/** The status mappings between the previous workflow and the new workflow (B888 sub-schema). */
export interface MappingsByWorkflow {
  readonly newWorkflowId: string;
  readonly oldWorkflowId: string;
  readonly statusMappings: WorkflowAssociationStatusMapping[];
}

/** The request body for POST /rest/api/3/workflowscheme/read (B887). */
export interface ReadWorkflowSchemesData {
  readonly projectIds?: readonly string[];
  readonly workflowSchemeIds?: readonly string[];
}

/** One entry that POST /rest/api/3/workflowscheme/read returns (B887 response item). */
export interface WorkflowSchemeReadResponse {
  readonly defaultWorkflow?: WorkflowMetadataRestModel;
  readonly description?: string | null;
  readonly id: string;
  readonly name: string;
  readonly scope: WorkflowScope;
  readonly taskId?: string | null;
  readonly version: DocumentVersion;
  readonly workflowsForIssueTypes: WorkflowMetadataAndIssueTypeRestModel[];
}

/** The request body for POST /rest/api/3/workflowscheme/update (B888). */
export interface BulkUpdateWorkflowSchemeData {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: DocumentVersion;
  readonly defaultWorkflowId?: string;
  readonly statusMappingsByIssueTypeOverride?: MappingsByIssueTypeOverride[];
  readonly statusMappingsByWorkflows?: MappingsByWorkflow[];
  readonly workflowsForIssueTypes?: WorkflowSchemeAssociation[];
}

/** The request body for POST /rest/api/3/workflowscheme/update/mappings (B889). */
export interface BulkRequiredMappingsData {
  readonly id: string;
  readonly workflowsForIssueTypes: WorkflowSchemeAssociation[];
  readonly defaultWorkflowId?: string | null;
}

/** A necessary status mapping that is grouped by issue type (B889 response sub-schema). */
export interface RequiredMappingByIssueType {
  readonly issueTypeId?: string;
  readonly statusIds?: string[];
}

/** A necessary status mapping that is grouped by workflow (B889 response sub-schema). */
export interface RequiredMappingByWorkflows {
  readonly sourceWorkflowId?: string;
  readonly statusIds?: string[];
  readonly targetWorkflowId?: string;
}

/** The status metadata that bulk-mappings returns (B889 response sub-schema). */
export interface StatusMetadata {
  readonly category?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  readonly id?: string;
  readonly name?: string;
}

/** The statuses of each workflow (B889 response sub-schema). */
export interface StatusesPerWorkflow {
  readonly initialStatusId?: string;
  readonly statuses?: string[];
  readonly workflowId?: string;
}

/** The response of POST /rest/api/3/workflowscheme/update/mappings (B889). */
export interface RequiredWorkflowSchemeMappingsResponse {
  readonly statusMappingsByIssueTypes?: RequiredMappingByIssueType[];
  readonly statusMappingsByWorkflows?: RequiredMappingByWorkflows[];
  readonly statuses?: StatusMetadata[];
  readonly statusesPerWorkflow?: StatusesPerWorkflow[];
}

// ─── Query param interfaces ───────────────────────────────────────────────

/** The query parameters for GET /rest/api/3/workflowscheme (B855). */
export interface ListWorkflowSchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The query parameters for GET /rest/api/3/workflowscheme/{id} (B858). */
export interface GetWorkflowSchemeParams {
  readonly returnDraftIfExists?: boolean;
}

/** The query parameters for DELETE /rest/api/3/workflowscheme/{id}/default (B861). */
export interface DeleteDefaultWorkflowParams {
  readonly updateDraftIfNeeded?: boolean;
}

/** The query parameters for GET /rest/api/3/workflowscheme/{id}/default (B862). */
export interface GetDefaultWorkflowParams {
  readonly returnDraftIfExists?: boolean;
}

/** The query parameters for DELETE /rest/api/3/workflowscheme/{id}/issuetype/{issueType} (B877). */
export interface DeleteIssueTypeMappingParams {
  readonly updateDraftIfNeeded?: boolean;
}

/** The query parameters for GET /rest/api/3/workflowscheme/{id}/issuetype/{issueType} (B878). */
export interface GetIssueTypeMappingParams {
  readonly returnDraftIfExists?: boolean;
}

/** The query parameters for DELETE /rest/api/3/workflowscheme/{id}/workflow (B880). */
export interface DeleteWorkflowMappingParams {
  /**
   * The name of the workflow. The server removes the mapping of this workflow. This property is
   * necessary.
   */
  readonly workflowName: string;
  readonly updateDraftIfNeeded?: boolean;
}

/** The query parameters for GET /rest/api/3/workflowscheme/{id}/workflow (B881). */
export interface GetWorkflowMappingParams {
  readonly workflowName?: string;
  readonly returnDraftIfExists?: boolean;
}

/**
 * The query parameters for GET /rest/api/3/workflowscheme/{workflowSchemeId}/projectUsages (B883).
 */
export interface GetProjectUsagesParams {
  readonly nextPageToken?: string;
  readonly maxResults?: number;
}

/** The query parameters for GET /rest/api/3/workflowscheme/project (B884). */
export interface GetSchemeProjectAssociationsParams {
  /**
   * One or more project IDs (minimum 1, maximum 100). This property is necessary. The spec has
   * type:array and items:integer.
   */
  readonly projectId: readonly number[];
}

/** The query parameters for POST /rest/api/3/workflowscheme/{id}/draft/publish (B873). */
export interface PublishDraftWorkflowSchemeParams {
  readonly validateOnly?: boolean;
}

/** The query parameters for DELETE /rest/api/3/workflowscheme/{id}/draft/workflow (B874). */
export interface DeleteDraftWorkflowMappingParams {
  /**
   * The name of the workflow. The server removes the mapping of this workflow. This property is
   * necessary.
   */
  readonly workflowName: string;
}

/** The query parameters for GET /rest/api/3/workflowscheme/{id}/draft/workflow (B875). */
export interface GetDraftWorkflowMappingParams {
  readonly workflowName?: string;
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The resource for Jira workflow schemes (B855–B889).
 *
 * The URL paths start with `/rest/api/3/workflowscheme`. The resource includes all the endpoints
 * that have these URL paths:
 *   - live: Resource methods that get a list of schemes, and create, get, update, and delete a
 *     scheme. They also work with the default workflow, the issue-type/workflow
 *     mappings, the project usages, and the project associations. They also assign a scheme to a
 *     project and switch a project to a new scheme (B855–B859, B861–B863, B877–B886).
 *   - draft: Resource methods that create, get, update, and delete a draft. They also work with
 *     the draft default workflow, the draft issue-type mappings, and the draft workflow mappings.
 *     They also publish a draft (B860, B864–B876).
 *   - bulk: Resource methods that get schemes, update a scheme, and get the necessary mappings
 *     (B887–B889).
 */
export class WorkflowSchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B855: Gets one page of the workflow schemes. The method uses offset pagination.
   * GET /rest/api/3/workflowscheme
   */
  async list(params?: ListWorkflowSchemesParams): Promise<OffsetPaginatedResponse<WorkflowScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<WorkflowScheme>>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme`,
      query,
    });
    return response.data;
  }

  /**
   * B855: Gets each workflow scheme from all the pages. It uses {@link paginateOffset}.
   */
  async *listAll(
    params?: Omit<ListWorkflowSchemesParams, 'startAt'>,
  ): AsyncGenerator<WorkflowScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    yield* paginateOffset<WorkflowScheme>(
      this.transport,
      `${this.baseUrl}/workflowscheme`,
      {},
      params?.maxResults,
    );
  }

  /**
   * B856: Creates a workflow scheme.
   * POST /rest/api/3/workflowscheme
   */
  async create(data: CreateWorkflowSchemeData): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.defaultWorkflow !== undefined) body['defaultWorkflow'] = data.defaultWorkflow;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.issueTypeMappings !== undefined) body['issueTypeMappings'] = data.issueTypeMappings;
    if (data.updateDraftIfNeeded !== undefined)
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    const response = await this.transport.request<WorkflowScheme>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme`,
      body,
    });
    return response.data;
  }

  /**
   * B857: Deletes a workflow scheme.
   * DELETE /rest/api/3/workflowscheme/{id}
   */
  async delete(id: string | number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}`,
    });
  }

  /**
   * B858: Gets the workflow scheme that has the specified ID.
   * GET /rest/api/3/workflowscheme/{id}
   */
  async get(id: string | number, params?: GetWorkflowSchemeParams): Promise<WorkflowScheme> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.returnDraftIfExists !== undefined) {
      query['returnDraftIfExists'] = params.returnDraftIfExists;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}`,
      query,
    });
    return response.data;
  }

  /**
   * B859: Updates a workflow scheme (classic update).
   * PUT /rest/api/3/workflowscheme/{id}
   */
  async update(id: string | number, data: UpdateWorkflowSchemeData): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.defaultWorkflow !== undefined) body['defaultWorkflow'] = data.defaultWorkflow;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.issueTypeMappings !== undefined) body['issueTypeMappings'] = data.issueTypeMappings;
    if (data.name !== undefined) body['name'] = data.name;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}`,
      body,
    });
    return response.data;
  }

  /**
   * B861: Resets the default workflow of a scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/default
   */
  async deleteDefault(
    id: string | number,
    params?: DeleteDefaultWorkflowParams,
  ): Promise<WorkflowScheme> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.updateDraftIfNeeded !== undefined) {
      query['updateDraftIfNeeded'] = params.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/default`,
      query,
    });
    return response.data;
  }

  /**
   * B862: Gets the default workflow of a scheme.
   * GET /rest/api/3/workflowscheme/{id}/default
   */
  async getDefault(
    id: string | number,
    params?: GetDefaultWorkflowParams,
  ): Promise<DefaultWorkflow> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.returnDraftIfExists !== undefined) {
      query['returnDraftIfExists'] = params.returnDraftIfExists;
    }
    const response = await this.transport.request<DefaultWorkflow>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/default`,
      query,
    });
    return response.data;
  }

  /**
   * B863: Sets the default workflow of a scheme.
   * PUT /rest/api/3/workflowscheme/{id}/default
   */
  async setDefault(id: string | number, data: UpdateDefaultWorkflowData): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = { workflow: data.workflow };
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/default`,
      body,
    });
    return response.data;
  }

  /**
   * B877: Deletes the mapping between an issue type and a workflow in a scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/issuetype/{issueType}
   */
  async deleteIssueTypeMapping(
    id: string | number,
    issueType: string,
    params?: DeleteIssueTypeMappingParams,
  ): Promise<WorkflowScheme> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.updateDraftIfNeeded !== undefined) {
      query['updateDraftIfNeeded'] = params.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/issuetype/${encodePathSegment(issueType)}`,
      query,
    });
    return response.data;
  }

  /**
   * B878: Gets the workflow for an issue type in a scheme.
   * GET /rest/api/3/workflowscheme/{id}/issuetype/{issueType}
   */
  async getIssueTypeMapping(
    id: string | number,
    issueType: string,
    params?: GetIssueTypeMappingParams,
  ): Promise<IssueTypeWorkflowMapping> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.returnDraftIfExists !== undefined) {
      query['returnDraftIfExists'] = params.returnDraftIfExists;
    }
    const response = await this.transport.request<IssueTypeWorkflowMapping>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/issuetype/${encodePathSegment(issueType)}`,
      query,
    });
    return response.data;
  }

  /**
   * B879: Sets the workflow for an issue type in a scheme.
   * PUT /rest/api/3/workflowscheme/{id}/issuetype/{issueType}
   */
  async setIssueTypeMapping(
    id: string | number,
    issueType: string,
    data: SetIssueTypeMappingData,
  ): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.issueType !== undefined) body['issueType'] = data.issueType;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    if (data.workflow !== undefined) body['workflow'] = data.workflow;
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/issuetype/${encodePathSegment(issueType)}`,
      body,
    });
    return response.data;
  }

  /**
   * B880: Deletes the workflow-issue-type mapping for a workflow in a scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/workflow
   */
  async deleteWorkflowMapping(
    id: string | number,
    params: DeleteWorkflowMappingParams,
  ): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {
      workflowName: params.workflowName,
    };
    if (params.updateDraftIfNeeded !== undefined) {
      query['updateDraftIfNeeded'] = params.updateDraftIfNeeded;
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/workflow`,
      query,
    });
  }

  /**
   * B881: Gets the workflow-to-issue-type mappings for a scheme.
   * GET /rest/api/3/workflowscheme/{id}/workflow
   */
  async getWorkflowMapping(
    id: string | number,
    params?: GetWorkflowMappingParams,
  ): Promise<IssueTypesWorkflowMapping> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.workflowName !== undefined) query['workflowName'] = params.workflowName;
    if (params?.returnDraftIfExists !== undefined) {
      query['returnDraftIfExists'] = params.returnDraftIfExists;
    }
    const response = await this.transport.request<IssueTypesWorkflowMapping>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/workflow`,
      query,
    });
    return response.data;
  }

  /**
   * B882: Sets the workflow-to-issue-type mapping for a workflow in a scheme.
   * PUT /rest/api/3/workflowscheme/{id}/workflow
   */
  async setWorkflowMapping(
    id: string | number,
    workflowName: string,
    data: UpdateWorkflowMappingData,
  ): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.defaultMapping !== undefined) body['defaultMapping'] = data.defaultMapping;
    if (data.issueTypes !== undefined) body['issueTypes'] = data.issueTypes;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    if (data.workflow !== undefined) body['workflow'] = data.workflow;
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/workflow`,
      query: { workflowName },
      body,
    });
    return response.data;
  }

  /**
   * B883: Gets one page of the projects that use a given workflow scheme. The method uses cursor
   * pagination.
   * GET /rest/api/3/workflowscheme/{workflowSchemeId}/projectUsages
   *
   * Pagination uses the cursor `nextPageToken`. The SDK has only a method that gets one page for
   * this endpoint. Callers get the next page when they call the method again with the
   * `projects.nextPageToken` that the response contains.
   */
  async getProjectUsages(
    workflowSchemeId: string,
    params?: GetProjectUsagesParams,
  ): Promise<WorkflowSchemeProjectUsageDTO> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<WorkflowSchemeProjectUsageDTO>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(workflowSchemeId)}/projectUsages`,
      query,
    });
    return response.data;
  }

  /**
   * B884: Gets the workflow scheme associations for one or more projects.
   * GET /rest/api/3/workflowscheme/project
   *
   * `projectId` is a necessary query parameter (minimum 1, maximum 100). The request sends one
   * query parameter for each value.
   */
  async getProjectAssociations(
    params: GetSchemeProjectAssociationsParams,
  ): Promise<ContainerOfWorkflowSchemeAssociations> {
    if (params.projectId.length === 0) {
      throw new ValidationError('projectId must contain at least one value');
    }
    // `projectId` is a repeatable query parameter (`projectId=10000&projectId=10001`,
    // per the spec) — Jira parses a comma-joined value as a single (nonexistent)
    // ID. The transport's `query` map collapses duplicate keys, so build the
    // repeated params into the path (see UsersResource.bulkGet for the pattern).
    const projectIdQs = params.projectId
      .map((id) => `projectId=${encodeURIComponent(String(id))}`)
      .join('&');
    const response = await this.transport.request<ContainerOfWorkflowSchemeAssociations>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/project?${projectIdQs}`,
    });
    return response.data;
  }

  /**
   * B885: Assigns a workflow scheme to a project.
   * PUT /rest/api/3/workflowscheme/project
   */
  async assignToProject(data: AssignSchemeToProjectData): Promise<void> {
    const body: Record<string, unknown> = { projectId: data.projectId };
    if (data.workflowSchemeId !== undefined) body['workflowSchemeId'] = data.workflowSchemeId;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/project`,
      body,
    });
  }

  /**
   * B886: Switches a project to a new workflow scheme.
   * POST /rest/api/3/workflowscheme/project/switch
   *
   * Returns a {@link TaskProgressBeanObject} that describes the long-running task. The spec gives
   * HTTP 303 for the response. The transport returns the response body.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async switchProject(data: SwitchSchemeForProjectData): Promise<TaskProgressBeanObject> {
    const body: Record<string, unknown> = {};
    if (data.projectId !== undefined) body['projectId'] = data.projectId;
    if (data.targetSchemeId !== undefined) body['targetSchemeId'] = data.targetSchemeId;
    if (data.mappingsByIssueTypeOverride !== undefined) {
      body['mappingsByIssueTypeOverride'] = data.mappingsByIssueTypeOverride;
    }
    const response = await this.transport.request<TaskProgressBeanObject>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/project/switch`,
      body,
    });
    return response.data;
  }

  // ─── Draft endpoints (B860, B864–B876) ──────────────────────────────────

  /**
   * B860: Creates a draft workflow scheme from an active workflow scheme.
   * POST /rest/api/3/workflowscheme/{id}/createdraft
   */
  async createDraft(id: string | number): Promise<WorkflowScheme> {
    const response = await this.transport.request<WorkflowScheme>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/createdraft`,
    });
    return response.data;
  }

  /**
   * B864: Deletes a draft workflow scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/draft
   */
  async deleteDraft(id: string | number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft`,
    });
  }

  /**
   * B865: Gets the draft workflow scheme for an active workflow scheme.
   * GET /rest/api/3/workflowscheme/{id}/draft
   */
  async getDraft(id: string | number): Promise<WorkflowScheme> {
    const response = await this.transport.request<WorkflowScheme>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft`,
    });
    return response.data;
  }

  /**
   * B866: Updates a draft workflow scheme.
   * PUT /rest/api/3/workflowscheme/{id}/draft
   *
   * The spec accepts the full WorkflowScheme shape. This method uses the same
   * {@link UpdateWorkflowSchemeData} shape as the method that updates a live workflow scheme.
   */
  async updateDraft(id: string | number, data: UpdateWorkflowSchemeData): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.defaultWorkflow !== undefined) body['defaultWorkflow'] = data.defaultWorkflow;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.issueTypeMappings !== undefined) body['issueTypeMappings'] = data.issueTypeMappings;
    if (data.name !== undefined) body['name'] = data.name;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft`,
      body,
    });
    return response.data;
  }

  /**
   * B867: Resets the default workflow of a draft workflow scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/draft/default
   */
  async deleteDraftDefault(id: string | number): Promise<WorkflowScheme> {
    const response = await this.transport.request<WorkflowScheme>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/default`,
    });
    return response.data;
  }

  /**
   * B868: Gets the default workflow of a draft workflow scheme.
   * GET /rest/api/3/workflowscheme/{id}/draft/default
   */
  async getDraftDefault(id: string | number): Promise<DefaultWorkflow> {
    const response = await this.transport.request<DefaultWorkflow>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/default`,
    });
    return response.data;
  }

  /**
   * B869: Sets the default workflow of a draft workflow scheme.
   * PUT /rest/api/3/workflowscheme/{id}/draft/default
   */
  async setDraftDefault(
    id: string | number,
    data: UpdateDefaultWorkflowData,
  ): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = { workflow: data.workflow };
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/default`,
      body,
    });
    return response.data;
  }

  /**
   * B870: Deletes the mapping between an issue type and a workflow in a draft scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/draft/issuetype/{issueType}
   */
  async deleteDraftIssueTypeMapping(
    id: string | number,
    issueType: string,
  ): Promise<WorkflowScheme> {
    const response = await this.transport.request<WorkflowScheme>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/issuetype/${encodePathSegment(issueType)}`,
    });
    return response.data;
  }

  /**
   * B871: Gets the workflow for an issue type in a draft scheme.
   * GET /rest/api/3/workflowscheme/{id}/draft/issuetype/{issueType}
   */
  async getDraftIssueTypeMapping(
    id: string | number,
    issueType: string,
  ): Promise<IssueTypeWorkflowMapping> {
    const response = await this.transport.request<IssueTypeWorkflowMapping>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/issuetype/${encodePathSegment(issueType)}`,
    });
    return response.data;
  }

  /**
   * B872: Sets the workflow for an issue type in a draft scheme.
   * PUT /rest/api/3/workflowscheme/{id}/draft/issuetype/{issueType}
   */
  async setDraftIssueTypeMapping(
    id: string | number,
    issueType: string,
    data: SetIssueTypeMappingData,
  ): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.issueType !== undefined) body['issueType'] = data.issueType;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    if (data.workflow !== undefined) body['workflow'] = data.workflow;
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/issuetype/${encodePathSegment(issueType)}`,
      body,
    });
    return response.data;
  }

  /**
   * B873: Publishes a draft workflow scheme.
   * POST /rest/api/3/workflowscheme/{id}/draft/publish
   *
   * In the spec, the server returns 303 with {@link TaskProgressBeanObject} if it publishes the
   * draft. If `validateOnly=true`, the server only validates the request. Then, if the request is
   * correct, the server returns 204.
   */
  async publishDraft(
    id: string | number,
    data?: PublishDraftWorkflowSchemeData,
    params?: PublishDraftWorkflowSchemeParams,
  ): Promise<TaskProgressBeanObject | undefined> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.validateOnly !== undefined) query['validateOnly'] = params.validateOnly;
    const body: Record<string, unknown> = {};
    if (data?.statusMappings !== undefined) body['statusMappings'] = data.statusMappings;
    const response = await this.transport.request<TaskProgressBeanObject | undefined>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/publish`,
      query,
      body,
    });
    return response.data;
  }

  /**
   * B874: Deletes the workflow-issue-type mapping for a workflow in a draft scheme.
   * DELETE /rest/api/3/workflowscheme/{id}/draft/workflow
   */
  async deleteDraftWorkflowMapping(
    id: string | number,
    params: DeleteDraftWorkflowMappingParams,
  ): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {
      workflowName: params.workflowName,
    };
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/workflow`,
      query,
    });
  }

  /**
   * B875: Gets the workflow-to-issue-type mapping for a draft scheme.
   * GET /rest/api/3/workflowscheme/{id}/draft/workflow
   */
  async getDraftWorkflowMapping(
    id: string | number,
    params?: GetDraftWorkflowMappingParams,
  ): Promise<IssueTypesWorkflowMapping> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.workflowName !== undefined) query['workflowName'] = params.workflowName;
    const response = await this.transport.request<IssueTypesWorkflowMapping>({
      method: 'GET',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/workflow`,
      query,
    });
    return response.data;
  }

  /**
   * B876: Sets the workflow-to-issue-type mapping for a workflow in a draft scheme.
   * PUT /rest/api/3/workflowscheme/{id}/draft/workflow
   *
   * The spec makes `workflowName` a necessary query parameter.
   */
  async setDraftWorkflowMapping(
    id: string | number,
    workflowName: string,
    data: UpdateWorkflowMappingData,
  ): Promise<WorkflowScheme> {
    const body: Record<string, unknown> = {};
    if (data.defaultMapping !== undefined) body['defaultMapping'] = data.defaultMapping;
    if (data.issueTypes !== undefined) body['issueTypes'] = data.issueTypes;
    if (data.updateDraftIfNeeded !== undefined) {
      body['updateDraftIfNeeded'] = data.updateDraftIfNeeded;
    }
    if (data.workflow !== undefined) body['workflow'] = data.workflow;
    const response = await this.transport.request<WorkflowScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/workflowscheme/${encodePathSegment(String(id))}/draft/workflow`,
      query: { workflowName },
      body,
    });
    return response.data;
  }

  // ─── Bulk endpoints (B887–B889) ─────────────────────────────────────────

  /**
   * B887: Gets workflow schemes in bulk by project IDs, by workflow scheme IDs, or by project IDs
   * and workflow scheme IDs together.
   * POST /rest/api/3/workflowscheme/read
   */
  async bulkRead(data?: ReadWorkflowSchemesData): Promise<WorkflowSchemeReadResponse[]> {
    const body: Record<string, unknown> = {};
    if (data?.projectIds !== undefined) body['projectIds'] = data.projectIds;
    if (data?.workflowSchemeIds !== undefined) body['workflowSchemeIds'] = data.workflowSchemeIds;
    const response = await this.transport.request<WorkflowSchemeReadResponse[]>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/read`,
      body,
    });
    return response.data;
  }

  /**
   * B888: Updates a workflow scheme in bulk.
   * POST /rest/api/3/workflowscheme/update
   *
   * In the spec, the server returns 200 with an empty body or 303 with
   * {@link TaskProgressBeanObject}.
   */
  async bulkUpdate(
    data: BulkUpdateWorkflowSchemeData,
  ): Promise<TaskProgressBeanObject | undefined> {
    const body: Record<string, unknown> = {
      id: data.id,
      name: data.name,
      description: data.description,
      version: data.version,
    };
    if (data.defaultWorkflowId !== undefined) body['defaultWorkflowId'] = data.defaultWorkflowId;
    if (data.statusMappingsByIssueTypeOverride !== undefined) {
      body['statusMappingsByIssueTypeOverride'] = data.statusMappingsByIssueTypeOverride;
    }
    if (data.statusMappingsByWorkflows !== undefined) {
      body['statusMappingsByWorkflows'] = data.statusMappingsByWorkflows;
    }
    if (data.workflowsForIssueTypes !== undefined) {
      body['workflowsForIssueTypes'] = data.workflowsForIssueTypes;
    }
    const response = await this.transport.request<TaskProgressBeanObject | undefined>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/update`,
      body,
    });
    return response.data;
  }

  /**
   * B889: Gets the status mappings that are necessary to update a workflow scheme in bulk.
   * POST /rest/api/3/workflowscheme/update/mappings
   */
  async bulkRequiredMappings(
    data: BulkRequiredMappingsData,
  ): Promise<RequiredWorkflowSchemeMappingsResponse> {
    const body: Record<string, unknown> = {
      id: data.id,
      workflowsForIssueTypes: data.workflowsForIssueTypes,
    };
    if (data.defaultWorkflowId !== undefined) body['defaultWorkflowId'] = data.defaultWorkflowId;
    const response = await this.transport.request<RequiredWorkflowSchemeMappingsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/workflowscheme/update/mappings`,
      body,
    });
    return response.data;
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListWorkflowSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  return query;
}
