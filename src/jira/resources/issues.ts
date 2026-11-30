import type { ApiResponse, Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import { appendRepeatedParams } from '../../core/query.js';
import type {
  Issue,
  CreatedIssue,
  GetIssueParams,
  CreateIssueData,
  UpdateIssueData,
  TransitionData,
  Transition,
} from '../types.js';

// ── Worklog ───────────────────────────────────────────────────────────────────

export interface IssueWorklog {
  readonly id?: string;
  readonly self?: string;
  readonly author?: Record<string, unknown>;
  readonly updateAuthor?: Record<string, unknown>;
  readonly comment?: Record<string, unknown>;
  readonly created?: string;
  readonly updated?: string;
  readonly visibility?: Record<string, unknown>;
  readonly started?: string;
  readonly timeSpent?: string;
  readonly timeSpentSeconds?: number;
  readonly issueId?: string;
}

export interface WorklogList {
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly worklogs: IssueWorklog[];
}

export interface ListWorklogsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly startedAfter?: number;
  readonly startedBefore?: number;
  readonly expand?: string;
}

export interface AddWorklogData {
  readonly comment?: Record<string, unknown>;
  readonly visibility?: Record<string, unknown>;
  readonly started?: string;
  readonly timeSpentSeconds?: number;
  readonly timeSpent?: string;
}

export type UpdateWorklogData = AddWorklogData;

export interface AddWorklogParams {
  readonly notifyUsers?: boolean;
  readonly adjustEstimate?: string;
  readonly newEstimate?: string;
  readonly reduceBy?: string;
  readonly expand?: string;
  readonly overrideEditableFlag?: boolean;
}

export interface DeleteWorklogParams {
  readonly notifyUsers?: boolean;
  readonly adjustEstimate?: string;
  readonly newEstimate?: string;
  readonly increaseBy?: string;
  readonly overrideEditableFlag?: boolean;
}

/**
 * The optional query parameters for DELETE /rest/api/3/issue/{issueIdOrKey}/worklog
 * (bulkDeleteWorklogs).
 * Spec: adjustEstimate (enum: "leave" | "auto"), overrideEditableFlag (boolean).
 */
export interface DeleteAllWorklogsParams {
  /**
   * The method that the server uses to update the time estimate of the issue. The enum is
   * "leave" | "auto". The default is "auto".
   */
  readonly adjustEstimate?: 'leave' | 'auto';
  /** If true, the server removes the worklogs also if the issue is not editable. */
  readonly overrideEditableFlag?: boolean;
  /**
   * This option is for the client only, and the client never sends it. If `true`, the resource
   * method returns a {@link WorklogBulkOutcome} and not `void`. Then a partial success shows in
   * the result.
   */
  readonly returnOutcome?: boolean;
}

/**
 * The outcome of a bulk worklog delete or move. The resource method returns it if the caller gives
 * `returnOutcome: true`. Jira returns 204 when it processes all the worklogs. Jira returns 200 with
 * a message when it processes only some of the worklogs (spec: bulkDeleteWorklogs,
 * bulkMoveWorklogs). In the spec, the 200 response body has no schema.
 */
export interface WorklogBulkOutcome {
  /** This is `true` if Jira returned 200 (partial success). It is `false` if Jira returned 204. */
  readonly partial: boolean;
  /** The 200 response body (the partial-success message of Jira), if there is one. */
  readonly details?: unknown;
}

export interface GetWorklogParams {
  readonly expand?: string;
}

export interface UpdateWorklogParams {
  readonly notifyUsers?: boolean;
  readonly adjustEstimate?: string;
  readonly newEstimate?: string;
  readonly expand?: string;
  readonly overrideEditableFlag?: boolean;
}

export interface WorklogMoveData {
  /** The IDs (int64) of the worklogs to move. */
  readonly ids: number[];
  /** The ID or key of the destination issue. */
  readonly issueIdOrKey?: string;
}

export interface MoveWorklogParams {
  readonly adjustEstimate?: string;
  readonly overrideEditableFlag?: boolean;
  /**
   * This option is for the client only, and the client never sends it. If `true`, the resource
   * method returns a {@link WorklogBulkOutcome}.
   */
  readonly returnOutcome?: boolean;
}

// ── Worklog properties ────────────────────────────────────────────────────────

export interface WorklogPropertyKey {
  readonly self?: string;
  readonly key?: string;
}

export interface WorklogPropertyKeys {
  readonly keys: WorklogPropertyKey[];
}

export interface WorklogProperty {
  readonly key: string;
  readonly value: unknown;
}

// ── Issue archive ─────────────────────────────────────────────────────────────

/**
 * The result of a synchronous request to archive or unarchive issues.
 * Spec: IssueArchivalSyncResponse — { errors?, numberOfIssuesUpdated? }.
 * Note: the `errors` field in the spec is an object of named error categories (Errors schema),
 * and it is not an array. `numberOfIssuesUpdated` is the count of the issues that the server
 * processed successfully.
 */
export interface IssueArchiveResult {
  readonly errors?: Record<string, { count?: number; issueIdsOrKeys?: string[]; message?: string }>;
  readonly numberOfIssuesUpdated?: number;
}

// ── Bulk fetch ────────────────────────────────────────────────────────────────

export interface BulkFetchData {
  readonly issueIdsOrKeys: string[];
  readonly fieldsByKeys?: boolean;
  readonly fields?: string[];
  readonly properties?: string[];
  readonly expand?: string[];
}

/**
 * An error for one issue from a bulk fetch.
 * Spec: IssueError — { id (issue ID), errorMessage }.
 */
export interface BulkFetchIssueError {
  readonly id?: string;
  readonly errorMessage?: string;
}

/**
 * The result of a bulk issue fetch.
 * Spec: BulkIssueResults — { issues?, issueErrors? }.
 * Note: the field in the spec is `issueErrors`, and not `errors`.
 */
export interface BulkFetchResult {
  readonly issues?: Record<string, unknown>[];
  readonly issueErrors?: BulkFetchIssueError[];
}

// ── Create meta ───────────────────────────────────────────────────────────────

export interface CreateMetaParams {
  readonly projectIds?: string[];
  readonly projectKeys?: string[];
  readonly issuetypeIds?: string[];
  readonly issuetypeNames?: string[];
  readonly expand?: string;
}

export interface CreateMetaIssueTypesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

// ── Issue limit report ────────────────────────────────────────────────────────

/**
 * The response of the issue limit report.
 * Spec: IssueLimitReportResponseBean — { issuesApproachingLimit?, issuesBreachingLimit?, limits? }.
 * The count maps have the field name as the first key and the issue ID or key as the second key.
 */
export interface IssueLimitReport {
  /**
   * The IDs of the individual entities that breach a limit. The object groups them by field and
   * by issue. For single-value fields, for example description, the object maps an issue to an
   * empty array.
   */
  readonly entitiesBreachingLimit?: Record<string, Record<string, number[]>>;
  /** The issues that are near the field limit: { fieldName: { issueIdOrKey: count } } */
  readonly issuesApproachingLimit?: Record<string, Record<string, number>>;
  /** The issues that breach the field limit at this time: { fieldName: { issueIdOrKey: count } } */
  readonly issuesBreachingLimit?: Record<string, Record<string, number>>;
  /** The limits that are set for each field: { fieldName: limit } */
  readonly limits?: Record<string, number>;
}

/** The query parameters that the issue entity-count report and the ADF limit report share. */
export interface GetIssueLimitReportParams {
  /** If true, the server returns issue keys and not numeric issue IDs. The default is false. */
  readonly isReturningKeys?: boolean;
}

/** The ADF field kinds that the experimental ADF limit report accepts. */
export type IssueAdfLimitFieldType =
  | 'comment_adf'
  | 'worklog_adf'
  | 'customfield_adf'
  | 'description_adf'
  | 'environment_adf'
  | (string & {});

/** The query parameters for GET /rest/api/3/issue/limit/adf/report. */
export interface GetIssueAdfLimitReportParams extends GetIssueLimitReportParams {
  /**
   * A filter for the report. The report includes only the ADF field kinds in this list. The SDK
   * sends one query parameter for each value.
   */
  readonly fieldType?: readonly IssueAdfLimitFieldType[];
}

// ── Issue picker ──────────────────────────────────────────────────────────────

export interface IssuePickerResult {
  readonly sections?: {
    id?: string;
    label?: string;
    sub?: string;
    issues?: unknown[];
    msg?: string;
  }[];
}

export interface IssuePickerParams {
  readonly query?: string;
  readonly currentJQL?: string;
  readonly currentIssueKey?: string;
  readonly currentProjectId?: string;
  readonly showSubTasks?: boolean;
  readonly showSubTaskParent?: boolean;
}

// ── Issue properties bulk ─────────────────────────────────────────────────────

export interface SetIssuePropertiesData {
  readonly entitiesIds?: number[];
  readonly properties?: Record<string, unknown>;
}

export interface MultiIssueProperties {
  readonly issues: { issueID?: number; properties?: Record<string, unknown> }[];
}

// ── Issue watching ────────────────────────────────────────────────────────────

/**
 * The result of a bulk-watch request.
 * Spec: POST /rest/api/3/bulk/issues/watch (operationId submitBulkWatch) returns 201
 * with SubmittedBulkOperation { taskId }, and not { watched, failed } (#207).
 */
export interface IssueBulkWatchResult {
  readonly taskId: string;
}

/**
 * The result of the bulk "is watching" read-check.
 * Spec: POST /rest/api/3/issue/watching (operationId getIsWatchingIssueBulk).
 * This object maps each issue ID to `true` if the current user is watching the issue. If not, it
 * maps the issue ID to `false`.
 */
export interface BulkIssueIsWatchingResult {
  /** A map of each issue ID to a Boolean value. The value shows if the current user watches it. */
  readonly issuesIsWatching?: Record<string, boolean>;
}

// ── Archive export ────────────────────────────────────────────────────────────

/**
 * The date range filter for the export of archived issues.
 * Spec: DateRangeFilterRequest — the spec makes dateAfter and dateBefore necessary.
 */
export interface DateRangeFilterRequest {
  /** The lower bound, in the YYYY-MM-DD format. */
  readonly dateAfter: string;
  /** The upper bound, in the YYYY-MM-DD format. */
  readonly dateBefore: string;
}

/**
 * The request body for PUT /rest/api/3/issues/archive/export.
 * Spec: ArchivedIssuesFilterRequest — { archivedBy?, archivedDateRange?, issueTypes?, projects?, reporters? }.
 *
 */
export interface IssueArchiveExportData {
  /** A filter for the account IDs of the users that archived the issues. */
  readonly archivedBy?: string[];
  /** A filter for the date range in which the issues were archived. */
  readonly archivedDateRange?: DateRangeFilterRequest;
  /** A filter for the issue type IDs. */
  readonly issueTypes?: string[];
  /** A filter for the project keys. */
  readonly projects?: string[];
  /** A filter for the account IDs of the reporters. */
  readonly reporters?: string[];
}

/**
 * The response of PUT /rest/api/3/issues/archive/export (202 Accepted).
 * Spec: ExportArchivedIssuesTaskProgressResponse.
 */
export interface ExportArchivedIssuesResult {
  readonly taskId?: string;
  readonly status?: string;
  readonly progress?: number;
  readonly submittedTime?: string;
  readonly payload?: string;
  readonly fileUrl?: string;
}

/**
 * The agile view of a Jira issue, as /rest/agile/1.0/issue/{key} returns it.
 *
 * This type adds the sprint fields and the estimation fields to the standard issue shape. The
 * Agile API supplies the values of these fields.
 */
export interface AgileIssue {
  readonly id: string;
  readonly key: string;
  readonly self: string;
  readonly fields: Record<string, unknown>;
  readonly expand?: string;
}

/**
 * The estimation value that GET /rest/agile/1.0/issue/{key}/estimation returns.
 *
 * `value` is the raw story-point or time-tracking estimate. The Jira Agile API serializes it as a
 * string for each type of the underlying field (for example story points and original estimate).
 * It can be null if no estimate is set.
 */
export interface IssueEstimation {
  readonly fieldId: string;
  readonly value: string | null;
}

/** The query parameters for GET /rest/agile/1.0/issue/{key}/estimation. */
export interface GetEstimationParams {
  /** The agile board. The server uses the estimation field configuration of this board. */
  readonly boardId?: number;
}

/** The request body for PUT /rest/agile/1.0/issue/{key}/estimation. */
export interface SetEstimationData {
  /** The estimate value as a string (for example "3" or "1.5"). */
  readonly value: string | null;
}

/** The request body for PUT /rest/agile/1.0/issue/rank. */
export interface RankIssuesData {
  /** The keys or IDs of the issues to rank. */
  readonly issues: readonly string[];
  /** The key or ID of an issue. The server ranks the issues immediately before this issue. */
  readonly rankBeforeIssue?: string;
  /** The key or ID of an issue. The server ranks the issues immediately after this issue. */
  readonly rankAfterIssue?: string;
  /**
   * The ID of the custom field for the rank, if the board uses a rank field that is not the
   * default.
   */
  readonly rankCustomFieldId?: number;
}

// ── Changelog ─────────────────────────────────────────────────────────────

export interface IssueChangelogEntry {
  readonly id?: string;
  readonly author?: Record<string, unknown>;
  readonly created?: string;
  readonly items?: {
    field?: string;
    fieldtype?: string;
    fieldId?: string;
    from?: string | null;
    fromString?: string | null;
    to?: string | null;
    toString?: string | null;
  }[];
}

/**
 * One page of changelogs from GET /issue/{key}/changelog.
 * Spec: PageBeanChangelog — a page of offset pagination with `values[]` and the optional `isLast`
 * and `nextPage`.
 */
export interface IssueChangelog {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly total?: number;
  readonly values: IssueChangelogEntry[];
  /** If true, this is the last page of results. */
  readonly isLast?: boolean;
  /** The URL of the next page, if one exists. */
  readonly nextPage?: string;
  /** The URL of this page. */
  readonly self?: string;
}

/**
 * One page of changelogs from POST /issue/{key}/changelog/list (filterChangelog).
 * Spec: PageOfChangelogs — it uses `histories[]`, and not `values[]`.
 */
export interface PageOfChangelogs {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly total?: number;
  readonly histories: IssueChangelogEntry[];
}

export interface ListChangelogParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

// ── Properties ────────────────────────────────────────────────────────────

export interface IssuePropertyKey {
  readonly self?: string;
  readonly key?: string;
}

export interface IssuePropertyKeys {
  readonly keys: IssuePropertyKey[];
}

export interface IssueProperty {
  readonly key: string;
  readonly value: unknown;
}

// ── Remote links ──────────────────────────────────────────────────────────

export interface RemoteIssueLinkObject {
  readonly url?: string;
  readonly title?: string;
  readonly summary?: string;
  readonly icon?: { url16x16?: string; title?: string; link?: string };
  readonly status?: {
    resolved?: boolean;
    icon?: { url16x16?: string; title?: string; link?: string };
  };
}

export interface RemoteIssueLink {
  readonly id?: number;
  readonly self?: string;
  readonly globalId?: string;
  readonly application?: { type?: string; name?: string };
  readonly relationship?: string;
  readonly object?: RemoteIssueLinkObject;
}

export interface CreateRemoteLinkData {
  readonly globalId?: string;
  readonly application?: { type?: string; name?: string };
  readonly relationship?: string;
  readonly object: RemoteIssueLinkObject;
}

export interface CreateRemoteLinkResult {
  readonly id?: number;
  readonly self?: string;
}

// ── Votes ─────────────────────────────────────────────────────────────────

export interface IssueVotes {
  readonly self?: string;
  readonly votes?: number;
  readonly hasVoted?: boolean;
  readonly voters?: { accountId?: string; displayName?: string }[];
}

// ── Watchers ──────────────────────────────────────────────────────────────

/**
 * A Jira user in the lists of watchers and voters.
 * Spec: UserDetails — a subset of the full user object that the API returns for watchers and
 * voters.
 */
export interface IssueUserDetails {
  readonly accountId?: string;
  readonly accountType?: string;
  readonly active?: boolean;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly self?: string;
  readonly avatarUrls?: Record<string, string>;
}

export interface IssueWatchers {
  readonly self?: string;
  readonly isWatching?: boolean;
  readonly watchCount?: number;
  readonly watchers?: IssueUserDetails[];
}

// ── Notify ────────────────────────────────────────────────────────────────

export interface IssueNotifyData {
  readonly htmlBody?: string;
  readonly subject?: string;
  readonly textBody?: string;
  readonly restrict?: Record<string, unknown>;
  readonly to?: Record<string, unknown>;
}

// ── Update issue query params ─────────────────────────────────────────────

/**
 * The optional query parameters for PUT /rest/api/3/issue/{issueIdOrKey} (editIssue).
 * Spec: 5 query parameters: notifyUsers, overrideScreenSecurity, overrideEditableFlag,
 * returnIssue, expand.
 */
export interface UpdateIssueParams {
  /**
   * If true, Jira sends a notification email about the issue update to all the watchers. The
   * default is true.
   */
  readonly notifyUsers?: boolean;
  /** If true, the server overrides the screen security. Then the caller can edit hidden fields. */
  readonly overrideScreenSecurity?: boolean;
  /**
   * If true, the server overrides the screen security. Then the caller can edit the fields that
   * are not editable.
   */
  readonly overrideEditableFlag?: boolean;
  /** If true, the response contains the issue with the edited fields. */
  readonly returnIssue?: boolean;
  /** The expand parameter of the Get issue API. The server uses it if returnIssue is true. */
  readonly expand?: string;
}

/** The optional query parameters for POST /rest/api/3/issue (createIssue). */
export interface CreateIssueParams {
  /**
   * If true, Jira adds the project, the issue type, and the request type to the recently used
   * history of the user (Jira preselects them the next time). The default is false.
   */
  readonly updateHistory?: boolean;
}

/** The optional query parameters for GET /rest/api/3/issue/{issueIdOrKey}/editmeta. */
export interface GetEditMetaParams {
  /**
   * If true, the server returns hidden fields. This query parameter is for Connect and Forge apps
   * that have Administer Jira.
   */
  readonly overrideScreenSecurity?: boolean;
  /**
   * If true, the server returns the fields that are not editable. This query parameter is for
   * Connect and Forge apps that have Administer Jira.
   */
  readonly overrideEditableFlag?: boolean;
}

// ── Delete issue query params ─────────────────────────────────────────────

/**
 * The optional query parameters for DELETE /rest/api/3/issue/{issueIdOrKey} (deleteIssue).
 * Spec: { deleteSubtasks: "true" | "false" } — a string enum, and not a Boolean.
 */
export interface DeleteIssueParams {
  /**
   * If the value is "true", the server deletes the subtasks of the issue when it deletes the
   * issue. The default is "false".
   */
  readonly deleteSubtasks?: 'true' | 'false';
}

// ── Get transitions query params ──────────────────────────────────────────

/**
 * The optional query parameters for GET /rest/api/3/issue/{issueIdOrKey}/transitions.
 * Spec: expand, transitionId, skipRemoteOnlyCondition, includeUnavailableTransitions, sortByOpsBarAndStatus.
 */
export interface GetTransitionsParams {
  /** The expand options for transitions (for example "transitions.fields"). */
  readonly expand?: string;
  /** The ID of one transition to return. */
  readonly transitionId?: string;
  /**
   * If true, the response includes the transitions that have the condition Hide From User
   * Condition.
   */
  readonly skipRemoteOnlyCondition?: boolean;
  /** If true, the response includes the details of the transitions that fail a condition. */
  readonly includeUnavailableTransitions?: boolean;
  /**
   * If true, the server sorts the transitions by the ops-bar sequence value, and then by the
   * sequence of the categories.
   */
  readonly sortByOpsBarAndStatus?: boolean;
}

// ── Get agile issue query params ──────────────────────────────────────────

/**
 * The optional query parameters for GET /rest/agile/1.0/issue/{issueIdOrKey}.
 * Spec: fields (array), expand (string), updateHistory (boolean).
 */
export interface GetAgileIssueParams {
  /** The list of the fields to return. The default is all the navigable fields and Agile fields. */
  readonly fields?: string[];
  /** A comma-separated list of the parameters to expand. */
  readonly expand?: string;
  /** If true, Jira adds the issue to the issue history of the current user. */
  readonly updateHistory?: boolean;
}

// ── Assignee ──────────────────────────────────────────────────────────────

export interface AssignIssueData {
  readonly accountId?: string | null;
}

/**
 * A response with status 204 shows that Jira processed all the worklogs. A response with status 200
 * shows a partial success, and the outcome keeps its body as `details`.
 */
function worklogBulkOutcome(response: ApiResponse<unknown>): WorklogBulkOutcome {
  if (response.status !== 200) return { partial: false };
  return response.data === undefined
    ? { partial: true }
    : { partial: true, details: response.data };
}

export class IssuesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    private readonly agileBaseUrl?: string,
  ) {}

  /** Gets the issue that has the specified ID or key. */
  async get(issueIdOrKey: string, params?: GetIssueParams): Promise<Issue> {
    const query: Record<string, string | boolean | undefined> = {};
    // `/issue/{issueIdOrKey}` GET: `fields`/`properties` are `type: array` →
    // repeated params baked into the path; `expand` is `type: string` → CSV (B1049).
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.fieldsByKeys !== undefined) query['fieldsByKeys'] = params.fieldsByKeys;
    if (params?.updateHistory !== undefined) query['updateHistory'] = params.updateHistory;
    if (params?.failFast !== undefined) query['failFast'] = params.failFast;

    let path = appendRepeatedParams(
      `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}`,
      'fields',
      params?.fields,
    );
    path = appendRepeatedParams(path, 'properties', params?.properties);
    const response = await this.transport.request<Issue>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Creates a new issue. */
  async create(data: CreateIssueData, params?: CreateIssueParams): Promise<CreatedIssue> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.updateHistory !== undefined) query['updateHistory'] = params.updateHistory;
    const response = await this.transport.request<CreatedIssue>({
      method: 'POST',
      path: `${this.baseUrl}/issue`,
      query,
      body: data,
    });
    return response.data;
  }

  /**
   * Updates an issue. With `returnIssue: true`, Jira returns 200 with the edited issue. The
   * `expand` parameter sets the shape of the issue, and this method returns the issue. If not,
   * Jira returns 204 and the method returns `void`.
   *
   * Only a literal `returnIssue: true` (or an `as const` object) selects this `Promise<Issue>`
   * overload. With a `boolean` variable or a widened object, for example
   * `const p = { returnIssue: true }`, the return type is `Promise<void>`. But at runtime, the
   * method returns the issue if the value is `true`. If the server returns 204 when the caller
   * gives `returnIssue: true`, the method returns `undefined`.
   */
  update(
    issueIdOrKey: string,
    data: UpdateIssueData,
    params: UpdateIssueParams & { readonly returnIssue: true },
  ): Promise<Issue>;
  /** Updates an issue. */
  update(issueIdOrKey: string, data: UpdateIssueData, params?: UpdateIssueParams): Promise<void>;
  async update(
    issueIdOrKey: string,
    data: UpdateIssueData,
    params?: UpdateIssueParams,
  ): Promise<Issue | void> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.notifyUsers !== undefined) query['notifyUsers'] = params.notifyUsers;
    if (params?.overrideScreenSecurity !== undefined)
      query['overrideScreenSecurity'] = params.overrideScreenSecurity;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    if (params?.returnIssue !== undefined) query['returnIssue'] = params.returnIssue;
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Issue | undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}`,
      query,
      body: data,
    });
    return params?.returnIssue === true ? response.data : undefined;
  }

  /** Deletes an issue. */
  async delete(issueIdOrKey: string, params?: DeleteIssueParams): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (params?.deleteSubtasks !== undefined) query['deleteSubtasks'] = params.deleteSubtasks;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}`,
      query,
    });
  }

  /** Gets the available transitions of an issue. */
  async getTransitions(issueIdOrKey: string, params?: GetTransitionsParams): Promise<Transition[]> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.transitionId !== undefined) query['transitionId'] = params.transitionId;
    if (params?.skipRemoteOnlyCondition !== undefined)
      query['skipRemoteOnlyCondition'] = params.skipRemoteOnlyCondition;
    if (params?.includeUnavailableTransitions !== undefined)
      query['includeUnavailableTransitions'] = params.includeUnavailableTransitions;
    if (params?.sortByOpsBarAndStatus !== undefined)
      query['sortByOpsBarAndStatus'] = params.sortByOpsBarAndStatus;
    const response = await this.transport.request<{ transitions: Transition[] }>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/transitions`,
      query,
    });
    return response.data.transitions;
  }

  /** Does a transition on an issue. */
  async transition(issueIdOrKey: string, data: TransitionData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/transitions`,
      body: data,
    });
  }

  // ── Agile (B265–B268): /rest/agile/1.0/issue/... ─────────────────────────

  private requireAgileBaseUrl(): string {
    if (!this.agileBaseUrl) {
      throw new ValidationError('agileBaseUrl is required for agile issue operations');
    }
    return this.agileBaseUrl;
  }

  private buildBoardIdQuery(
    params?: GetEstimationParams,
  ): Record<string, string | number | undefined> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.boardId !== undefined) {
      if (!Number.isInteger(params.boardId) || params.boardId <= 0) {
        throw new ValidationError('boardId must be a positive integer');
      }
      query['boardId'] = params.boardId;
    }
    return query;
  }

  /**
   * Gets the agile view of an issue (B265).
   * The route is GET /rest/agile/1.0/issue/{issueIdOrKey}.
   */
  async getAgile(issueIdOrKey: string, params?: GetAgileIssueParams): Promise<AgileIssue> {
    const base = this.requireAgileBaseUrl();
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.updateHistory !== undefined) query['updateHistory'] = params.updateHistory;
    // `fields` is type:array in the agile spec — pass as repeated params baked into the path
    let path = `${base}/issue/${encodePathSegment(issueIdOrKey)}`;
    if (params?.fields !== undefined) {
      path = appendRepeatedParams(path, 'fields', params.fields);
    }
    const response = await this.transport.request<AgileIssue>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the estimation of an issue on a board (B266).
   * The route is GET /rest/agile/1.0/issue/{issueIdOrKey}/estimation.
   */
  async getEstimation(
    issueIdOrKey: string,
    params?: GetEstimationParams,
  ): Promise<IssueEstimation> {
    const base = this.requireAgileBaseUrl();
    const query = this.buildBoardIdQuery(params);
    const response = await this.transport.request<IssueEstimation>({
      method: 'GET',
      path: `${base}/issue/${encodePathSegment(issueIdOrKey)}/estimation`,
      query,
    });
    return response.data;
  }

  /**
   * Sets the estimation of an issue on a board (B267).
   * The route is PUT /rest/agile/1.0/issue/{issueIdOrKey}/estimation.
   */
  async setEstimation(
    issueIdOrKey: string,
    data: SetEstimationData,
    params?: GetEstimationParams,
  ): Promise<IssueEstimation> {
    const base = this.requireAgileBaseUrl();
    const query = this.buildBoardIdQuery(params);
    const response = await this.transport.request<IssueEstimation>({
      method: 'PUT',
      path: `${base}/issue/${encodePathSegment(issueIdOrKey)}/estimation`,
      query,
      body: data,
    });
    return response.data;
  }

  /**
   * Ranks issues (B268).
   * The route is PUT /rest/agile/1.0/issue/rank.
   */
  async rank(data: RankIssuesData): Promise<void> {
    const base = this.requireAgileBaseUrl();
    if (!Array.isArray(data.issues) || data.issues.length === 0) {
      throw new ValidationError('issues must be a non-empty array');
    }
    for (const entry of data.issues) {
      if (typeof entry !== 'string' || entry.length === 0) {
        throw new ValidationError('issues entries must be non-empty strings');
      }
    }
    if (data.rankBeforeIssue !== undefined && data.rankAfterIssue !== undefined) {
      throw new ValidationError('rankBeforeIssue and rankAfterIssue are mutually exclusive');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${base}/issue/rank`,
      body: data,
    });
  }

  // ── Sub-resource endpoints (B478–B504) ────────────────────────────────────

  /**
   * Assigns an issue to a user (B478).
   * The route is PUT /rest/api/3/issue/{issueIdOrKey}/assignee.
   * To unassign the issue, give `accountId: null`.
   */
  async assign(issueIdOrKey: string, data: AssignIssueData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/assignee`,
      body: data,
    });
  }

  /**
   * Gets one page of the changelog of an issue (B480).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/changelog.
   */
  async getChangelog(issueIdOrKey: string, params?: ListChangelogParams): Promise<IssueChangelog> {
    const query: Record<string, number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<IssueChangelog>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/changelog`,
      query,
    });
    return response.data;
  }

  /**
   * Filters the changelog entries by their IDs (B481).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/changelog/list.
   * Spec: the response is PageOfChangelogs — it uses `histories[]`, and not `values[]`.
   */
  async filterChangelog(issueIdOrKey: string, ids: number[]): Promise<PageOfChangelogs> {
    const response = await this.transport.request<PageOfChangelogs>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/changelog/list`,
      body: { changelogIds: ids },
    });
    return response.data;
  }

  /**
   * Gets the edit metadata of an issue (B487).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/editmeta.
   */
  async getEditMeta(
    issueIdOrKey: string,
    params?: GetEditMetaParams,
  ): Promise<Record<string, unknown>> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.overrideScreenSecurity !== undefined)
      query['overrideScreenSecurity'] = params.overrideScreenSecurity;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/editmeta`,
      query,
    });
    return response.data;
  }

  /**
   * Sends a notification for an issue (B488).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/notify.
   */
  async notify(issueIdOrKey: string, data: IssueNotifyData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/notify`,
      body: data,
    });
  }

  /**
   * Gets all the property keys of an issue (B489).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/properties.
   */
  async listProperties(issueIdOrKey: string): Promise<IssuePropertyKeys> {
    const response = await this.transport.request<IssuePropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/properties`,
    });
    return response.data;
  }

  /**
   * Deletes an issue property (B490).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/properties/{propertyKey}.
   */
  async deleteProperty(issueIdOrKey: string, propertyKey: string): Promise<void> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * Gets an issue property (B491).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/properties/{propertyKey}.
   */
  async getProperty(issueIdOrKey: string, propertyKey: string): Promise<IssueProperty> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    const response = await this.transport.request<IssueProperty>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Sets an issue property (B492).
   * The route is PUT /rest/api/3/issue/{issueIdOrKey}/properties/{propertyKey}.
   */
  async setProperty(issueIdOrKey: string, propertyKey: string, value: unknown): Promise<void> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /**
   * Deletes the remote link that has the global ID `params.globalId` (B493).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/remotelink
   * (deleteRemoteIssueLinkByGlobalId).
   *
   * The name of this method suggests that it deletes all the links, but Jira has no "delete every
   * link" operation. The spec makes `globalId` necessary. If it is missing or empty, this method
   * throws `ValidationError` before it sends a request. To delete a link by link ID, use
   * `deleteRemoteLink`.
   */
  async deleteAllRemoteLinks(issueIdOrKey: string, params?: { globalId?: string }): Promise<void> {
    if (!params?.globalId) {
      throw new ValidationError('globalId is required: Jira deletes a remote link by global ID');
    }
    const query: Record<string, string> = { globalId: params.globalId };
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink`,
      query,
    });
  }

  /**
   * Gets all the remote links of an issue (B494).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/remotelink.
   */
  async listRemoteLinks(
    issueIdOrKey: string,
    params?: { globalId?: string },
  ): Promise<RemoteIssueLink[]> {
    const query: Record<string, string | undefined> = {};
    if (params?.globalId !== undefined) query['globalId'] = params.globalId;
    const response = await this.transport.request<RemoteIssueLink[]>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink`,
      query,
    });
    return response.data;
  }

  /**
   * Creates a remote link for an issue (B495).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/remotelink.
   */
  async createRemoteLink(
    issueIdOrKey: string,
    data: CreateRemoteLinkData,
  ): Promise<CreateRemoteLinkResult> {
    const response = await this.transport.request<CreateRemoteLinkResult>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes the remote link that has the specified ID (B496).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/remotelink/{linkId}.
   */
  async deleteRemoteLink(issueIdOrKey: string, linkId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink/${encodePathSegment(linkId)}`,
    });
  }

  /**
   * Gets the remote link that has the specified ID (B497).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/remotelink/{linkId}.
   */
  async getRemoteLink(issueIdOrKey: string, linkId: string): Promise<RemoteIssueLink> {
    const response = await this.transport.request<RemoteIssueLink>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink/${encodePathSegment(linkId)}`,
    });
    return response.data;
  }

  /**
   * Updates the remote link that has the specified ID (B498).
   * The route is PUT /rest/api/3/issue/{issueIdOrKey}/remotelink/{linkId}.
   */
  async updateRemoteLink(
    issueIdOrKey: string,
    linkId: string,
    data: CreateRemoteLinkData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/remotelink/${encodePathSegment(linkId)}`,
      body: data,
    });
  }

  /**
   * Removes the vote of the current user from an issue (B499).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/votes.
   */
  async removeVote(issueIdOrKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/votes`,
    });
  }

  /**
   * Gets the vote information of an issue (B500).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/votes.
   */
  async getVotes(issueIdOrKey: string): Promise<IssueVotes> {
    const response = await this.transport.request<IssueVotes>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/votes`,
    });
    return response.data;
  }

  /**
   * Adds the vote of the current user to an issue (B501).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/votes.
   * Spec: no requestBody — this method sends the request without a request body.
   */
  async addVote(issueIdOrKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/votes`,
    });
  }

  /**
   * Removes a watcher from an issue (B502).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/watchers.
   *
   * The spec makes `accountId` necessary (Jira returns 400 without it). If it is missing or empty,
   * this method throws `ValidationError` before it sends a request. To remove the current user as
   * a watcher, give the account ID of the current user.
   */
  async removeWatcher(issueIdOrKey: string, params?: { accountId?: string }): Promise<void> {
    if (!params?.accountId) {
      throw new ValidationError('accountId is required to remove a watcher');
    }
    const query: Record<string, string> = { accountId: params.accountId };
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/watchers`,
      query,
    });
  }

  /**
   * Gets the watchers of an issue (B503).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/watchers.
   */
  async getWatchers(issueIdOrKey: string): Promise<IssueWatchers> {
    const response = await this.transport.request<IssueWatchers>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/watchers`,
    });
    return response.data;
  }

  /**
   * Adds a watcher to an issue (B504).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/watchers.
   * The request body is a raw JSON string of the accountId (the quoted string only).
   */
  async addWatcher(issueIdOrKey: string, accountId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/watchers`,
      body: accountId,
    });
  }

  // ── Worklog (B505–B515) ───────────────────────────────────────────────────

  /**
   * Deletes the worklogs of an issue in bulk (B505).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/worklog.
   * Spec: operationId bulkDeleteWorklogs — the request body WorklogIdsRequestBean { ids } is
   * necessary (#204).
   * Jira returns 204 (all the worklogs deleted) or 200 (partial success with a message). To tell
   * them apart, give `returnOutcome: true`. Then the method returns a {@link WorklogBulkOutcome}.
   * Without that value, the method returns `void` for the two results.
   *
   * Only a literal `returnOutcome: true` (or an `as const` object) selects this
   * `Promise<WorklogBulkOutcome>` overload. With a `boolean` variable or a widened object, for
   * example `const p = { returnOutcome: true }`, the return type is `Promise<void>`. But at
   * runtime, the method returns the outcome if the value is `true`. A subclass or a hand-typed fake
   * must implement the two overloads (a lone `Promise<void>` signature no longer type-checks).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  deleteAllWorklogs(
    issueIdOrKey: string,
    ids: number[],
    params: DeleteAllWorklogsParams & { readonly returnOutcome: true },
  ): Promise<WorklogBulkOutcome>;
  /**
   * Deletes the worklogs of an issue in bulk (B505). If `returnOutcome` is not `true`, the method
   * returns `void`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  deleteAllWorklogs(
    issueIdOrKey: string,
    ids: number[],
    params?: DeleteAllWorklogsParams,
  ): Promise<void>;
  async deleteAllWorklogs(
    issueIdOrKey: string,
    ids: number[],
    params?: DeleteAllWorklogsParams,
  ): Promise<WorklogBulkOutcome | void> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.adjustEstimate !== undefined) query['adjustEstimate'] = params.adjustEstimate;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    const response = await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog`,
      query,
      body: { ids },
    });
    return params?.returnOutcome === true ? worklogBulkOutcome(response) : undefined;
  }

  /**
   * Gets one page of the worklogs of an issue (B506).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/worklog.
   */
  async listWorklogs(issueIdOrKey: string, params?: ListWorklogsParams): Promise<WorklogList> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.startedAfter !== undefined) query['startedAfter'] = params.startedAfter;
    if (params?.startedBefore !== undefined) query['startedBefore'] = params.startedBefore;
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<WorklogList>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog`,
      query,
    });
    return response.data;
  }

  /**
   * Adds a worklog to an issue (B507).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/worklog.
   */
  async addWorklog(
    issueIdOrKey: string,
    data: AddWorklogData,
    params?: AddWorklogParams,
  ): Promise<IssueWorklog> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.notifyUsers !== undefined) query['notifyUsers'] = params.notifyUsers;
    if (params?.adjustEstimate !== undefined) query['adjustEstimate'] = params.adjustEstimate;
    if (params?.newEstimate !== undefined) query['newEstimate'] = params.newEstimate;
    if (params?.reduceBy !== undefined) query['reduceBy'] = params.reduceBy;
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    const response = await this.transport.request<IssueWorklog>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog`,
      query,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes one worklog from an issue (B508).
   * The route is DELETE /rest/api/3/issue/{issueIdOrKey}/worklog/{id}.
   */
  async deleteWorklog(
    issueIdOrKey: string,
    worklogId: string,
    params?: DeleteWorklogParams,
  ): Promise<void> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.notifyUsers !== undefined) query['notifyUsers'] = params.notifyUsers;
    if (params?.adjustEstimate !== undefined) query['adjustEstimate'] = params.adjustEstimate;
    if (params?.newEstimate !== undefined) query['newEstimate'] = params.newEstimate;
    if (params?.increaseBy !== undefined) query['increaseBy'] = params.increaseBy;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}`,
      query,
    });
  }

  /**
   * Gets one worklog from an issue (B509).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/worklog/{id}.
   */
  async getWorklog(
    issueIdOrKey: string,
    worklogId: string,
    params?: GetWorklogParams,
  ): Promise<IssueWorklog> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<IssueWorklog>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}`,
      query,
    });
    return response.data;
  }

  /**
   * Updates one worklog on an issue (B510).
   * The route is PUT /rest/api/3/issue/{issueIdOrKey}/worklog/{id}.
   */
  async updateWorklog(
    issueIdOrKey: string,
    worklogId: string,
    data: UpdateWorklogData,
    params?: UpdateWorklogParams,
  ): Promise<IssueWorklog> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.notifyUsers !== undefined) query['notifyUsers'] = params.notifyUsers;
    if (params?.adjustEstimate !== undefined) query['adjustEstimate'] = params.adjustEstimate;
    if (params?.newEstimate !== undefined) query['newEstimate'] = params.newEstimate;
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    const response = await this.transport.request<IssueWorklog>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}`,
      query,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the property keys of a worklog (B511).
   * The route is GET /rest/api/3/issue/{issueIdOrKey}/worklog/{worklogId}/properties.
   */
  async listWorklogProperties(
    issueIdOrKey: string,
    worklogId: string,
  ): Promise<WorklogPropertyKeys> {
    const response = await this.transport.request<WorklogPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}/properties`,
    });
    return response.data;
  }

  /**
   * Deletes a worklog property (B512).
   * The route is
   * DELETE /rest/api/3/issue/{issueIdOrKey}/worklog/{worklogId}/properties/{propertyKey}.
   */
  async deleteWorklogProperty(
    issueIdOrKey: string,
    worklogId: string,
    propertyKey: string,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * Gets a worklog property (B513).
   * The route is
   * GET /rest/api/3/issue/{issueIdOrKey}/worklog/{worklogId}/properties/{propertyKey}.
   */
  async getWorklogProperty(
    issueIdOrKey: string,
    worklogId: string,
    propertyKey: string,
  ): Promise<WorklogProperty> {
    const response = await this.transport.request<WorklogProperty>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Sets a worklog property (B514).
   * The route is
   * PUT /rest/api/3/issue/{issueIdOrKey}/worklog/{worklogId}/properties/{propertyKey}.
   */
  async setWorklogProperty(
    issueIdOrKey: string,
    worklogId: string,
    propertyKey: string,
    value: unknown,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/${encodePathSegment(worklogId)}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /**
   * Moves a worklog (B515).
   * The route is POST /rest/api/3/issue/{issueIdOrKey}/worklog/move.
   * The parameter issueIdOrKey is the SOURCE issue (in the URL path). The property
   * data.issueIdOrKey is the DESTINATION issue (in the request body).
   * Jira returns 204 (all the worklogs moved) or 200 (partial success, spec bulkMoveWorklogs). To
   * tell them apart, give `returnOutcome: true`. Then the method returns a
   * {@link WorklogBulkOutcome}.
   *
   * Only a literal `returnOutcome: true` (or an `as const` object) selects this
   * `Promise<WorklogBulkOutcome>` overload. With a `boolean` variable or a widened object, for
   * example `const p = { returnOutcome: true }`, the return type is `Promise<void>`. But at
   * runtime, the method returns the outcome if the value is `true`. A subclass or a hand-typed fake
   * must implement the two overloads (a lone `Promise<void>` signature no longer type-checks).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  moveWorklog(
    issueIdOrKey: string,
    data: WorklogMoveData,
    params: MoveWorklogParams & { readonly returnOutcome: true },
  ): Promise<WorklogBulkOutcome>;
  /**
   * Moves worklogs to a different issue (B515). If `returnOutcome` is not `true`, the method
   * returns `void`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  moveWorklog(
    issueIdOrKey: string,
    data: WorklogMoveData,
    params?: MoveWorklogParams,
  ): Promise<void>;
  async moveWorklog(
    issueIdOrKey: string,
    data: WorklogMoveData,
    params?: MoveWorklogParams,
  ): Promise<WorklogBulkOutcome | void> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.adjustEstimate !== undefined) query['adjustEstimate'] = params.adjustEstimate;
    if (params?.overrideEditableFlag !== undefined)
      query['overrideEditableFlag'] = params.overrideEditableFlag;
    const body: Record<string, unknown> = { ids: data.ids };
    if (data.issueIdOrKey !== undefined) body['issueIdOrKey'] = data.issueIdOrKey;
    const response = await this.transport.request<unknown>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/worklog/move`,
      query,
      body,
    });
    return params?.returnOutcome === true ? worklogBulkOutcome(response) : undefined;
  }

  // ── Issue archive (B516, B517, B528) ─────────────────────────────────────

  /**
   * Archives issues by IDs (B516). The request is synchronous.
   * The route is PUT /rest/api/3/issue/archive.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async archiveIssues(issueIdsOrKeys: string[]): Promise<IssueArchiveResult> {
    const response = await this.transport.request<IssueArchiveResult>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/archive`,
      body: { issueIdsOrKeys },
    });
    return response.data;
  }

  /**
   * Archives issues by JQL (B517). The request is asynchronous.
   * The route is POST /rest/api/3/issue/archive.
   * Spec: operationId archiveIssuesAsync — returns 202 with a status-URL string, and not
   * IssueArchiveResult (#206).
   * The returned string is the URL to monitor the status of the archive task.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async archiveIssuesByJql(jql: string): Promise<string> {
    const response = await this.transport.request<string>({
      method: 'POST',
      path: `${this.baseUrl}/issue/archive`,
      body: { jql },
    });
    return response.data;
  }

  /**
   * Unarchives issues (B528).
   * The route is PUT /rest/api/3/issue/unarchive.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async unarchiveIssues(issueIdsOrKeys: string[]): Promise<IssueArchiveResult> {
    const response = await this.transport.request<IssueArchiveResult>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/unarchive`,
      body: { issueIdsOrKeys },
    });
    return response.data;
  }

  // ── Bulk fetch (B519) ─────────────────────────────────────────────────────

  /**
   * Gets many issues with one request (B519).
   * The route is POST /rest/api/3/issue/bulkfetch.
   */
  async bulkFetch(data: BulkFetchData): Promise<BulkFetchResult> {
    const response = await this.transport.request<BulkFetchResult>({
      method: 'POST',
      path: `${this.baseUrl}/issue/bulkfetch`,
      body: data,
    });
    return response.data;
  }

  // ── Create meta (B924, B520, B521) ───────────────────────────────────────

  /**
   * Gets the issue create metadata (B924).
   * The route is GET /rest/api/3/issue/createmeta.
   *
   * @deprecated Atlassian deprecated this endpoint (CHANGE-1304). Use
   * {@link IssuesResource.getCreateMetaIssueTypes} and
   * {@link IssuesResource.getCreateMetaIssueType} as alternatives.
   */
  async getCreateMeta(params?: CreateMetaParams): Promise<Record<string, unknown>> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand) query['expand'] = params.expand;
    let path = appendRepeatedParams(
      `${this.baseUrl}/issue/createmeta`,
      'projectIds',
      params?.projectIds,
    );
    path = appendRepeatedParams(path, 'projectKeys', params?.projectKeys);
    path = appendRepeatedParams(path, 'issuetypeIds', params?.issuetypeIds);
    path = appendRepeatedParams(path, 'issuetypeNames', params?.issuetypeNames);
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the issue types for the create metadata (B520).
   * The route is GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes.
   */
  async getCreateMetaIssueTypes(
    projectIdOrKey: string,
    params?: CreateMetaIssueTypesParams,
  ): Promise<Record<string, unknown>> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/issue/createmeta/${encodePathSegment(projectIdOrKey)}/issuetypes`,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the fields of an issue type in the create metadata (B521).
   * The route is GET /rest/api/3/issue/createmeta/{projectIdOrKey}/issuetypes/{issueTypeId}.
   */
  async getCreateMetaIssueType(
    projectIdOrKey: string,
    issueTypeId: string,
    params?: CreateMetaIssueTypesParams,
  ): Promise<Record<string, unknown>> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/issue/createmeta/${encodePathSegment(projectIdOrKey)}/issuetypes/${encodePathSegment(issueTypeId)}`,
      query,
    });
    return response.data;
  }

  // ── Issue limit report (B522) ─────────────────────────────────────────────

  /**
   * Gets the issue limit report (B522).
   * The route is GET /rest/api/3/issue/limit/report.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getLimitReport(params?: GetIssueLimitReportParams): Promise<IssueLimitReport> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.isReturningKeys !== undefined) {
      query['isReturningKeys'] = params.isReturningKeys;
    }
    const response = await this.transport.request<IssueLimitReport>({
      method: 'GET',
      path: `${this.baseUrl}/issue/limit/report`,
      query,
    });
    return response.data;
  }

  /**
   * Gets the issues with rich-text fields that breach the universal ADF byte-size limit.
   * The route is GET /rest/api/3/issue/limit/adf/report.
   *
   * @experimental Atlassian currently marks this operation as experimental.
   */
  async getAdfLimitReport(params?: GetIssueAdfLimitReportParams): Promise<IssueLimitReport> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.isReturningKeys !== undefined) {
      query['isReturningKeys'] = params.isReturningKeys;
    }
    const response = await this.transport.request<IssueLimitReport>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/issue/limit/adf/report`,
        'fieldType',
        params?.fieldType,
      ),
      query,
    });
    return response.data;
  }

  // ── Issue picker (B523) ───────────────────────────────────────────────────

  /**
   * Gets the issue suggestions for a picker (B523).
   * The route is GET /rest/api/3/issue/picker.
   */
  async picker(params?: IssuePickerParams): Promise<IssuePickerResult> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.query !== undefined) query['query'] = params.query;
    if (params?.currentJQL !== undefined) query['currentJQL'] = params.currentJQL;
    if (params?.currentIssueKey !== undefined) query['currentIssueKey'] = params.currentIssueKey;
    if (params?.currentProjectId !== undefined) query['currentProjectId'] = params.currentProjectId;
    if (params?.showSubTasks !== undefined) query['showSubTasks'] = params.showSubTasks;
    if (params?.showSubTaskParent !== undefined)
      query['showSubTaskParent'] = params.showSubTaskParent;
    const response = await this.transport.request<IssuePickerResult>({
      method: 'GET',
      path: `${this.baseUrl}/issue/picker`,
      query,
    });
    return response.data;
  }

  // ── Issue properties bulk (B524, B527) ───────────────────────────────────

  /**
   * Sets issue properties by entity IDs (B524).
   * The route is POST /rest/api/3/issue/properties.
   */
  async setPropertiesByEntityIds(data: SetIssuePropertiesData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.entitiesIds !== undefined) body['entitiesIds'] = data.entitiesIds;
    if (data.properties !== undefined) body['properties'] = data.properties;
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/properties`,
      body,
    });
  }

  /**
   * Sets issue properties for many issues (B527).
   * The route is POST /rest/api/3/issue/properties/multi.
   */
  async setPropertiesMulti(data: MultiIssueProperties): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issue/properties/multi`,
      body: data,
    });
  }

  // ── Issue watching bulk (B529) ────────────────────────────────────────────

  /**
   * Starts to watch many issues in one bulk request (B529).
   * The route is POST /rest/api/3/bulk/issues/watch.
   * Spec: operationId submitBulkWatch — a write endpoint. The request body
   * { selectedIssueIdsOrKeys } is necessary (#207).
   * The earlier code sent requests to /issue/watching (getIsWatchingIssueBulk). This is a read-only
   * endpoint that watches nothing.
   */
  async watchIssuesBulk(data: { issueIds: string[] }): Promise<IssueBulkWatchResult> {
    const response = await this.transport.request<IssueBulkWatchResult>({
      method: 'POST',
      path: `${this.baseUrl}/bulk/issues/watch`,
      body: { selectedIssueIdsOrKeys: data.issueIds },
    });
    return response.data;
  }

  // ── Bulk watching read-check (B1022) ──────────────────────────────────────

  /**
   * Checks if the current user is watching each of the specified issues (B1022).
   * The route is POST /rest/api/3/issue/watching (operationId getIsWatchingIssueBulk).
   * READ-ONLY, although the HTTP method is POST — it returns the watch state and watches nothing.
   * This method is different from `watchIssuesBulk`, which is the WRITE endpoint at
   * /rest/api/3/bulk/issues/watch.
   */
  async isWatchingIssuesBulk(data: { issueIds: string[] }): Promise<BulkIssueIsWatchingResult> {
    const response = await this.transport.request<BulkIssueIsWatchingResult>({
      method: 'POST',
      path: `${this.baseUrl}/issue/watching`,
      body: { issueIds: data.issueIds },
    });
    return response.data;
  }

  // ── Archive export (B538) ─────────────────────────────────────────────────

  /**
   * Exports archived issues (B538).
   * The route is PUT /rest/api/3/issues/archive/export (note: "issues" is plural).
   * Spec: returns 202 with ExportArchivedIssuesTaskProgressResponse { taskId, status, progress,
   * submittedTime, payload, fileUrl }.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async exportArchivedIssues(data: IssueArchiveExportData): Promise<ExportArchivedIssuesResult> {
    const response = await this.transport.request<ExportArchivedIssuesResult>({
      method: 'PUT',
      path: `${this.baseUrl}/issues/archive/export`,
      body: data,
    });
    return response.data;
  }
}
