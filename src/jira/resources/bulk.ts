import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { ValidationError } from '../../core/errors.js';
import type { Task } from './task.js';

export interface BulkIssueUpdate {
  readonly fields: Record<string, unknown>;
  readonly update?: Record<string, unknown[]>;
}

/**
 * Spec: CreatedIssue. The properties are id, key, and self, and the optional nested responses
 * transition and watchers.
 */
export interface BulkCreatedIssue {
  readonly id: string;
  readonly key: string;
  readonly self: string;
  /**
   * The response code and the messages for a transition that the caller requested (spec:
   * NestedResponse).
   */
  readonly transition?: {
    readonly status?: number;
    readonly errorCollection?: {
      readonly errorMessages?: string[];
      readonly errors?: Record<string, string>;
    };
  };
  /**
   * The response code and the messages for watchers that the caller requested (spec:
   * NestedResponse).
   */
  readonly watchers?: {
    readonly status?: number;
    readonly errorCollection?: {
      readonly errorMessages?: string[];
      readonly errors?: Record<string, string>;
    };
  };
}

/** Spec: ErrorCollection */
export interface BulkErrorCollection {
  readonly errorMessages?: string[];
  readonly errors?: Record<string, string>;
  readonly status?: number;
}

/** Spec: BulkOperationErrorResult */
export interface BulkIssueError {
  readonly status?: number;
  readonly elementErrors?: BulkErrorCollection;
  readonly failedElementNumber?: number;
}

/** The request body to create multiple Jira issues in bulk with one request. */
export interface BulkCreateIssueData {
  readonly issueUpdates: BulkIssueUpdate[];
}

/**
 * The response of the bulk issue creation endpoint. It lists the created issues and the errors
 * of each issue, if there are errors.
 */
export interface BulkCreatedIssues {
  readonly issues: BulkCreatedIssue[];
  readonly errors?: BulkIssueError[];
}

/**
 * The request body to set a property value on multiple Jira issues in bulk.
 * Spec: BulkIssuePropertyUpdateRequest
 */
export interface BulkSetIssuePropertyData {
  readonly value: unknown;
  /** EXPERIMENTAL. A Jira expression that calculates the value of the property. */
  readonly expression?: string;
  readonly filter?: {
    /** The list of issues that the bulk operation applies to (spec: int64). */
    readonly entityIds?: number[];
    readonly currentValue?: unknown;
    readonly hasProperty?: boolean;
  };
}

/**
 * The filter to delete a property from multiple Jira issues in bulk. The request body IS this
 * filter (spec: IssueFilterForBulkPropertyDelete, with only the top-level `entityIds` and
 * `currentValue`). Jira combines the two criteria with AND. If the caller gives no criterion, Jira
 * deletes the property from all the issues that the caller can edit.
 */
export interface BulkDeleteIssuePropertyData {
  /**
   * Jira deletes the property only from these issues. The values are numeric issue IDs (spec:
   * int64).
   */
  readonly entityIds?: number[];
  /**
   * Jira deletes the property only from the issues in which the property has this value at this
   * time.
   */
  readonly currentValue?: unknown;
  /**
   * @deprecated The 4.0.0 shape. Jira does not accept a nested `filter`, so
   * its keys are sent at the top level of the body. Pass `entityIds` /
   * `currentValue` directly; combining `filter` with them is rejected.
   */
  readonly filter?: {
    /** The list of issues that the bulk delete operation applies to (spec: int64). */
    readonly entityIds?: number[];
    readonly currentValue?: unknown;
  };
}

/**
 * The options for {@link BulkResource.setPropertyBulk} and
 * {@link BulkResource.deletePropertyBulk}.
 */
export interface BulkIssuePropertyOptions {
  /** If true, the method returns the progress of the asynchronous task and does not discard it. */
  readonly returnTask?: boolean;
}

/**
 * The ID of the asynchronous task that all the bulk POST endpoints return (B345, B347, B348, B350,
 * B351, B352). Callers send `GET /rest/api/3/bulk/queue/{taskId}` (B353) again and again until
 * `status` is COMPLETE or FAILED. The POST methods do NOT do this automatically, so that the
 * caller can control the interval and the timeout.
 */
export interface SubmittedBulkOperation {
  readonly taskId: string;
}

// ── B345: POST /rest/api/3/bulk/issues/delete ──────────────────────────────

export interface BulkDeleteIssuesInput {
  readonly selectedIssueIdsOrKeys: string[];
  readonly sendBulkNotification?: boolean;
}

// ── B346: GET /rest/api/3/bulk/issues/fields ───────────────────────────────

export interface BulkGetIssueFieldsParams {
  readonly issueIdsOrKeys: string;
  readonly searchText?: string;
  readonly endingBefore?: string;
  readonly startingAfter?: string;
}

/** Spec: IssueBulkEditField */
export interface BulkEditableField {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly description?: string;
  readonly isRequired?: boolean;
  readonly searchUrl?: string;
  /**
   * The supported actions for multi-select fields. Spec enum: ADD | REMOVE | REPLACE | REMOVE_ALL
   */
  readonly multiSelectFieldOptions?: ('ADD' | 'REMOVE' | 'REPLACE' | 'REMOVE_ALL')[];
  readonly fieldOptions?: unknown[];
  readonly unavailableMessage?: string;
}

/** Spec: BulkEditGetFields */
export interface BulkEditableFieldsResponse {
  readonly fields: BulkEditableField[];
  /** The cursor for the end of this page. Use it as endingBefore for the previous page. */
  readonly endingBefore?: string;
  /** The cursor for the start of the next page. Use it as startingAfter. */
  readonly startingAfter?: string;
}

// ── B347: POST /rest/api/3/bulk/issues/fields ──────────────────────────────
// Body shape (editedFieldsInput) is large and field-type-specific; the
// resource keeps it as `Record<string, unknown>` so callers can pass any
// valid Atlassian payload without us re-typing 30+ field kinds.

export interface BulkEditIssueFieldsInput {
  readonly editedFieldsInput: Record<string, unknown>;
  readonly selectedActions: string[];
  readonly selectedIssueIdsOrKeys: string[];
  readonly sendBulkNotification?: boolean;
}

// ── B348: POST /rest/api/3/bulk/issues/move ────────────────────────────────

export interface BulkMoveIssuesInput {
  readonly sendBulkNotification?: boolean;
  readonly targetToSourcesMapping: Record<string, unknown>;
}

// ── B349: GET /rest/api/3/bulk/issues/transition ───────────────────────────

export interface BulkGetTransitionsParams {
  readonly issueIdsOrKeys: string;
  /** The cursor for pagination back to the previous pages. */
  readonly endingBefore?: string;
  /** The cursor for forward pagination. */
  readonly startingAfter?: string;
}

/** Spec: IssueTransitionStatus */
export interface BulkAvailableTransitionTarget {
  /** The unique ID of the status (spec: int32). */
  readonly statusId: number;
  readonly statusName: string;
}

/** Spec: SimplifiedIssueTransition */
export interface BulkAvailableTransition {
  readonly to: BulkAvailableTransitionTarget;
  /** The unique ID of the transition (spec: int32). */
  readonly transitionId: number;
  readonly transitionName: string;
}

/** Spec: IssueBulkTransitionForWorkflow */
export interface BulkAvailableTransitionsForIssues {
  readonly isTransitionsFiltered: boolean;
  readonly issues: string[];
  readonly transitions: BulkAvailableTransition[];
}

/** Spec: BulkTransitionGetAvailableTransitions */
export interface BulkAvailableTransitionsResponse {
  readonly availableTransitions: BulkAvailableTransitionsForIssues[];
  /** The cursor for the end of this page. */
  readonly endingBefore?: string;
  /** The cursor for the start of the next page. */
  readonly startingAfter?: string;
}

// ── B350: POST /rest/api/3/bulk/issues/transition ──────────────────────────

export interface BulkTransitionInput {
  readonly selectedIssueIdsOrKeys: string[];
  readonly transitionId: string;
}

export interface BulkTransitionIssuesInput {
  readonly bulkTransitionInputs: BulkTransitionInput[];
  readonly sendBulkNotification?: boolean;
}

// ── B351/B352: POST /rest/api/3/bulk/issues/(unwatch|watch) ────────────────

export interface BulkWatchIssuesInput {
  readonly selectedIssueIdsOrKeys: string[];
}

// ── B353: GET /rest/api/3/bulk/queue/{taskId} ──────────────────────────────

/** Spec: BulkOperationProgress. The submittedBy property refers to the full User schema. */
export interface BulkOperationSubmittedBy {
  readonly accountId?: string;
  readonly accountType?: string;
  readonly active?: boolean;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly self?: string;
  readonly timeZone?: string;
  readonly locale?: string;
}

/** Spec: BulkOperationProgress */
export interface BulkOperationProgress {
  readonly taskId: string;
  /** Spec enum: ENQUEUED | RUNNING | COMPLETE | FAILED | CANCEL_REQUESTED | CANCELLED | DEAD */
  readonly status:
    | 'ENQUEUED'
    | 'RUNNING'
    | 'COMPLETE'
    | 'FAILED'
    | 'CANCEL_REQUESTED'
    | 'CANCELLED'
    | 'DEAD'
    | string;
  /** The progress of the task as a percentage (spec: int64). */
  readonly progressPercent: number;
  /**
   * The number of issues for which the server made an attempt at the bulk operation (spec: int32).
   */
  readonly totalIssueCount: number;
  /** The number of issues that are invalid or cannot be accessed (spec: int32). */
  readonly invalidOrInaccessibleIssueCount: number;
  /** The IDs of the issues for which the operation was successful (spec: int64 items). */
  readonly processedAccessibleIssues: number[];
  /**
   * A map. Each key is the ID of an issue for which the operation failed. Each value is an
   * array of strings that give the cause of the error for that issue.
   * Spec: additionalProperties: { type: array, items: { type: string } }
   */
  readonly failedAccessibleIssues?: Record<string, string[]>;
  /** The time when the task was submitted (spec: date-time string). */
  readonly created: string;
  /** The time when the task started (spec: date-time string). */
  readonly started: string;
  /** The time when the server last updated the progress of the task (spec: date-time string). */
  readonly updated: string;
  readonly submittedBy: BulkOperationSubmittedBy;
}

// ── DevOps bulk POST responses ─────────────────────────────────────────────
// Each DevOps integration API returns a different envelope shape; we model
// them individually per spec (B952, B956, B961, B967, B971, B980, B989, B993).

/** The error message shape that different DevOps bulk responses use. */
export interface DevopsBulkErrorMessage {
  readonly message: string;
  readonly errorTraceId?: string;
}

// ── B952: POST /rest/builds/0.1/bulk ─────────────────────────────────────
// Spec: SubmitBuildsResponse

export interface DevopsBuildKey {
  readonly pipelineId: string;
  readonly buildNumber: number;
}

export interface DevopsRejectedBuild {
  readonly key: DevopsBuildKey;
  readonly errors: DevopsBulkErrorMessage[];
}

export interface SubmitBuildsResponse {
  readonly acceptedBuilds?: DevopsBuildKey[];
  readonly rejectedBuilds?: DevopsRejectedBuild[];
  readonly unknownIssueKeys?: string[];
  readonly unknownAssociations?: unknown[];
}

// ── B956: POST /rest/deployments/0.1/bulk ────────────────────────────────
// Spec: SubmitDeploymentsResponse

export interface DevopsDeploymentKey {
  readonly pipelineId: string;
  readonly environmentId: string;
  readonly deploymentSequenceNumber: number;
}

export interface DevopsRejectedDeployment {
  readonly key: DevopsDeploymentKey;
  readonly errors: DevopsBulkErrorMessage[];
}

export interface SubmitDeploymentsResponse {
  readonly acceptedDeployments?: DevopsDeploymentKey[];
  readonly rejectedDeployments?: DevopsRejectedDeployment[];
  readonly unknownIssueKeys?: string[];
  readonly unknownAssociations?: unknown[];
}

// ── B961: POST /rest/devinfo/0.10/bulk ───────────────────────────────────
// Spec: StoreDevinfoResult — acceptedDevinfoEntities is an object map, not an array.

export interface DevopsDevinfoEntityIds {
  readonly commits?: string[];
  readonly branches?: string[];
  readonly pullRequests?: string[];
}

export interface SubmitDevInfoResponse {
  /**
   * The IDs of the devinfo entities that the server accepted. The keys of the map are repository
   * IDs.
   * Spec: object map of { repositoryId → EntityIds }
   */
  readonly acceptedDevinfoEntities?: Record<string, DevopsDevinfoEntityIds>;
  /**
   * The IDs of the devinfo entities for which the submission failed. The keys of the map are
   * repository IDs.
   * Spec: object map of { repositoryId → RepositoryErrors }
   */
  readonly failedDevinfoEntities?: Record<string, unknown>;
  readonly unknownIssueKeys?: string[];
}

// ── B967: POST /rest/devopscomponents/1.0/bulk ───────────────────────────
// Spec: properties — acceptedComponents, failedComponents, unknownProjectKeys

export interface SubmitDevopsComponentsResponse {
  readonly acceptedComponents?: unknown[];
  readonly failedComponents?: unknown[];
  readonly unknownProjectKeys?: string[];
}

// ── B971: POST tenant or integration-proxy Feature Flags /bulk ──────────

export interface SubmitFeatureFlagsResponse {
  readonly acceptedFeatureFlags?: unknown[];
  readonly failedFeatureFlags?: unknown[];
  readonly unknownIssueKeys?: string[];
  readonly unknownAssociations?: unknown[];
}

// ── B980: POST /rest/operations/1.0/bulk ────────────────────────────────

export interface SubmitOperationsResponse {
  readonly acceptedIncidents?: unknown[];
  readonly failedIncidents?: unknown[];
  readonly unknownProjectKeys?: string[];
}

// ── B989: POST /rest/remotelinks/1.0/bulk ───────────────────────────────

export interface SubmitRemoteLinksResponse {
  readonly acceptedRemoteLinks?: unknown[];
  readonly rejectedRemoteLinks?: unknown[];
  readonly unknownAssociations?: unknown[];
}

// ── B993: POST /rest/security/1.0/bulk ──────────────────────────────────

export interface SubmitSecurityResponse {
  readonly acceptedVulnerabilities?: unknown[];
  readonly failedVulnerabilities?: unknown[];
  readonly unknownAssociations?: unknown[];
}

// ── Backward-compat aliases ────────────────────────────────────────────────
// These names were previously exported and are still re-exported from the
// barrel (src/jira/index.ts). Keep them as aliases so downstream code that
// imported the old names continues to compile.

/** @deprecated Use SubmitBuildsResponse, SubmitDeploymentsResponse, or per-API response types. */
export type DevopsBulkAcceptedEntity = DevopsBuildKey;

/** @deprecated Use DevopsRejectedBuild, DevopsRejectedDeployment, or per-API error types. */
export interface DevopsBulkFailedEntity {
  readonly key?: string;
  readonly errors?: DevopsBulkErrorMessage[];
}

/**
 * @deprecated Use per-API response types: SubmitBuildsResponse, SubmitDeploymentsResponse,
 * SubmitDevInfoResponse, SubmitDevopsComponentsResponse, SubmitFeatureFlagsResponse,
 * SubmitOperationsResponse, SubmitRemoteLinksResponse, SubmitSecurityResponse.
 */
export interface DevopsBulkSubmitResponse {
  readonly acceptedBuilds?: DevopsBuildKey[];
  readonly acceptedDeployments?: DevopsDeploymentKey[];
  readonly rejectedBuilds?: DevopsRejectedBuild[];
  readonly rejectedDeployments?: DevopsRejectedDeployment[];
  readonly unknownIssueKeys?: string[];
  readonly unknownAssociations?: unknown[];
}

/**
 * More base URLs that the resource accepts together with the v3 `baseUrl`. There is a 1:1
 * relation between these URLs and the DevOps integration APIs that have a POST `/bulk` endpoint
 * that receives data (B952, B956, B961, B967, B971, B980, B989, B993). `JiraClient` gives these
 * URLs to the resource, so the resource stays transport-agnostic, and all the prefixes are in one
 * location.
 */
export interface BulkResourceBaseUrls {
  readonly builds: string;
  readonly deployments: string;
  readonly devInfo: string;
  readonly devopsComponents: string;
  readonly featureFlags: string;
  readonly operations: string;
  readonly remoteLinks: string;
  readonly security: string;
}

export class BulkResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    private readonly devopsBaseUrls?: BulkResourceBaseUrls,
  ) {}

  /** Creates issues in bulk. */
  async createBulk(data: BulkCreateIssueData): Promise<BulkCreatedIssues> {
    const response = await this.transport.request<BulkCreatedIssues>({
      method: 'POST',
      path: `${this.baseUrl}/issue/bulk`,
      body: data,
    });
    return response.data;
  }

  /** Sets a property on a set of issues in bulk. */
  setPropertyBulk(
    propertyKey: string,
    data: BulkSetIssuePropertyData,
    options?: BulkIssuePropertyOptions & { readonly returnTask?: false },
  ): Promise<void>;
  /**
   * Sets a property on a set of issues in bulk. Jira runs this request as an asynchronous task.
   * Jira sends the response `303 See Other`. This response redirects to
   * `GET /rest/api/3/task/{taskId}`, and the transport follows the redirect. The method returns
   * the progress of that task only with `returnTask: true`. The caller can monitor the task with
   * `TaskResource.get`. In all other cases the method returns `undefined`. If Jira sends a
   * response that has no response body (the spec has only the 303), the method returns
   * `undefined` also with `returnTask: true`. The method throws a `ValidationError` before it
   * sends the request if `filter.entityIds` is empty.
   */
  setPropertyBulk(
    propertyKey: string,
    data: BulkSetIssuePropertyData,
    options?: BulkIssuePropertyOptions,
  ): Promise<Task | undefined>;
  async setPropertyBulk(
    propertyKey: string,
    data: BulkSetIssuePropertyData,
    options?: BulkIssuePropertyOptions,
  ): Promise<Task | void> {
    if (data.filter?.entityIds?.length === 0) {
      throw new ValidationError(
        'setPropertyBulk: filter.entityIds must not be empty; omit it to target every issue the caller can edit',
      );
    }
    const response = await this.transport.request<Task>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/properties/${encodePathSegment(propertyKey)}`,
      body: data,
    });
    return options?.returnTask === true ? response.data : undefined;
  }

  /** Deletes a property from a set of issues in bulk. */
  deletePropertyBulk(
    propertyKey: string,
    data: BulkDeleteIssuePropertyData,
    options?: BulkIssuePropertyOptions & { readonly returnTask?: false },
  ): Promise<void>;
  /**
   * Deletes a property from a set of issues in bulk. Jira runs this request as an asynchronous
   * task, as it does for {@link setPropertyBulk}. With `returnTask: true`, the method returns the
   * progress of the task, or `undefined` if Jira sends a response that has no response body. The
   * method throws a `ValidationError` before it sends the request if `entityIds` is empty.
   * Spec: requestBody.required = true — the body is required (not optional).
   */
  deletePropertyBulk(
    propertyKey: string,
    data: BulkDeleteIssuePropertyData,
    options?: BulkIssuePropertyOptions,
  ): Promise<Task | undefined>;
  async deletePropertyBulk(
    propertyKey: string,
    data: BulkDeleteIssuePropertyData,
    options?: BulkIssuePropertyOptions,
  ): Promise<Task | void> {
    const { filter, ...criteria } = data;
    if (filter !== undefined && Object.values(criteria).some((v) => v !== undefined)) {
      throw new ValidationError(
        'deletePropertyBulk: pass entityIds/currentValue either at the top level or in the deprecated filter, not both',
      );
    }
    // Jira does not say whether an empty list means no issue or every issue; the delete is bulk.
    if ((filter ?? criteria).entityIds?.length === 0) {
      throw new ValidationError(
        'deletePropertyBulk: entityIds must not be empty; omit it to target every issue the caller can edit',
      );
    }
    const response = await this.transport.request<Task>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/properties/${encodePathSegment(propertyKey)}`,
      // Flatten the deprecated 4.0.0 `{ filter }` shape: the spec body is the filter itself.
      // The guard proved every top-level criterion is undefined when `filter` is set, so send
      // `filter` alone: merging would let an explicit `entityIds: undefined` erase its criteria.
      body: filter ?? criteria,
    });
    return options?.returnTask === true ? response.data : undefined;
  }

  // ── B345 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue delete request.
   * POST /rest/api/3/bulk/issues/delete
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async deleteIssuesBulk(data: BulkDeleteIssuesInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/delete`,
      body: data,
    });
    return response.data;
  }

  // ── B346 ────────────────────────────────────────────────────────────────

  /**
   * Gets one page of the fields that are available for bulk edit of a set of issues.
   * GET /rest/api/3/bulk/issues/fields
   */
  async getIssueFieldsBulk(params: BulkGetIssueFieldsParams): Promise<BulkEditableFieldsResponse> {
    const query: Record<string, string> = { issueIdsOrKeys: params.issueIdsOrKeys };
    if (params.searchText !== undefined) query['searchText'] = params.searchText;
    if (params.endingBefore !== undefined) query['endingBefore'] = params.endingBefore;
    if (params.startingAfter !== undefined) query['startingAfter'] = params.startingAfter;
    const response = await this.transport.request<BulkEditableFieldsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/bulk/issues/fields`,
      query,
    });
    return response.data;
  }

  // ── B347 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue field-edit request.
   * POST /rest/api/3/bulk/issues/fields
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async editIssueFieldsBulk(data: BulkEditIssueFieldsInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/fields`,
      body: data,
    });
    return response.data;
  }

  // ── B348 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue move request.
   * POST /rest/api/3/bulk/issues/move
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async moveIssuesBulk(data: BulkMoveIssuesInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/move`,
      body: data,
    });
    return response.data;
  }

  // ── B349 ────────────────────────────────────────────────────────────────

  /**
   * Gets one page of the transitions that are available for a set of issues in bulk.
   * GET /rest/api/3/bulk/issues/transition
   */
  async getAvailableTransitionsBulk(
    params: BulkGetTransitionsParams,
  ): Promise<BulkAvailableTransitionsResponse> {
    const query: Record<string, string> = { issueIdsOrKeys: params.issueIdsOrKeys };
    if (params.endingBefore !== undefined) query['endingBefore'] = params.endingBefore;
    if (params.startingAfter !== undefined) query['startingAfter'] = params.startingAfter;
    const response = await this.transport.request<BulkAvailableTransitionsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/bulk/issues/transition`,
      query,
    });
    return response.data;
  }

  // ── B350 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue status transition request.
   * POST /rest/api/3/bulk/issues/transition
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async transitionIssuesBulk(data: BulkTransitionIssuesInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/transition`,
      body: data,
    });
    return response.data;
  }

  // ── B351 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue unwatch request.
   * POST /rest/api/3/bulk/issues/unwatch
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async unwatchIssuesBulk(data: BulkWatchIssuesInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/unwatch`,
      body: data,
    });
    return response.data;
  }

  // ── B352 ────────────────────────────────────────────────────────────────

  /**
   * Submits a bulk issue watch request.
   * POST /rest/api/3/bulk/issues/watch
   * Returns a `taskId`. The caller can monitor the task with `getBulkOperationStatus(taskId)`.
   */
  async watchIssuesBulk(data: BulkWatchIssuesInput): Promise<SubmittedBulkOperation> {
    const response = await this.transport.request<SubmittedBulkOperation>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/watch`,
      body: data,
    });
    return response.data;
  }

  // ── B353 ────────────────────────────────────────────────────────────────

  /**
   * Gets the progress of a bulk operation that the caller submitted before.
   * GET /rest/api/3/bulk/queue/{taskId}
   */
  async getBulkOperationStatus(taskId: string): Promise<BulkOperationProgress> {
    const response = await this.transport.request<BulkOperationProgress>({
      method: 'GET',
      path: `${this.baseUrl}/bulk/queue/${encodePathSegment(taskId)}`,
    });
    return response.data;
  }

  // ── DevOps bulk POST endpoints ─────────────────────────────────────────
  // Bodies are vendor-specific (builds vs deployments vs feature flags
  // vs operations vs security findings vs remote links vs devinfo vs
  // devopscomponents); each returns its own typed response envelope.

  // ── B952 ────────────────────────────────────────────────────────────────

  /** Submits builds in bulk. POST /rest/builds/0.1/bulk */
  async submitBuilds(data: unknown): Promise<SubmitBuildsResponse> {
    const response = await this.transport.request<SubmitBuildsResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().builds}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B956 ────────────────────────────────────────────────────────────────

  /** Submits deployments in bulk. POST /rest/deployments/0.1/bulk */
  async submitDeployments(data: unknown): Promise<SubmitDeploymentsResponse> {
    const response = await this.transport.request<SubmitDeploymentsResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().deployments}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B961 ────────────────────────────────────────────────────────────────

  /** Submits development information in bulk. POST /rest/devinfo/0.10/bulk */
  async submitDevInfo(data: unknown): Promise<SubmitDevInfoResponse> {
    const response = await this.transport.request<SubmitDevInfoResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().devInfo}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B967 ────────────────────────────────────────────────────────────────

  /** Submits DevOps components in bulk. POST /rest/devopscomponents/1.0/bulk */
  async submitDevopsComponents(data: unknown): Promise<SubmitDevopsComponentsResponse> {
    const response = await this.transport.request<SubmitDevopsComponentsResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().devopsComponents}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B971 ────────────────────────────────────────────────────────────────

  /**
   * Submits feature flags in bulk. The method uses the tenant route `/rest/featureflags/0.1/bulk`,
   * or the route `/jira/featureflags/0.1/cloud/{cloudId}/bulk` of the system-to-system OAuth proxy
   * if the client has this proxy configuration.
   */
  async submitFeatureFlags(data: unknown): Promise<SubmitFeatureFlagsResponse> {
    const response = await this.transport.request<SubmitFeatureFlagsResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().featureFlags}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B980 ────────────────────────────────────────────────────────────────

  /** Submits operations entities in bulk. POST /rest/operations/1.0/bulk */
  async submitOperations(data: unknown): Promise<SubmitOperationsResponse> {
    const response = await this.transport.request<SubmitOperationsResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().operations}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B989 ────────────────────────────────────────────────────────────────

  /** Submits remote links in bulk. POST /rest/remotelinks/1.0/bulk */
  async submitRemoteLinks(data: unknown): Promise<SubmitRemoteLinksResponse> {
    const response = await this.transport.request<SubmitRemoteLinksResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().remoteLinks}/bulk`,
      body: data,
    });
    return response.data;
  }

  // ── B993 ────────────────────────────────────────────────────────────────

  /** Submits security findings in bulk. POST /rest/security/1.0/bulk */
  async submitSecurity(data: unknown): Promise<SubmitSecurityResponse> {
    const response = await this.transport.request<SubmitSecurityResponse>({
      method: 'POST',
      path: `${this.requireDevopsBaseUrls().security}/bulk`,
      body: data,
    });
    return response.data;
  }

  private requireDevopsBaseUrls(): BulkResourceBaseUrls {
    if (!this.devopsBaseUrls) {
      throw new ValidationError(
        'BulkResource: DevOps base URLs not configured. Construct JiraClient instead of BulkResource directly.',
      );
    }
    return this.devopsBaseUrls;
  }
}
