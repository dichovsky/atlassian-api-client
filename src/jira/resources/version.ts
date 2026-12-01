import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** A link to an operation that is available for a version. Spec: `SimpleLink`. */
export interface SimpleLink {
  readonly id?: string;
  readonly styleClass?: string;
  readonly iconClass?: string;
  readonly label?: string;
  readonly title?: string;
  readonly href?: string;
  readonly weight?: number;
}

/** An approver of a version. Spec: `VersionApprover`. */
export interface VersionApprover {
  readonly accountId?: string;
  readonly declineReason?: string;
  readonly description?: string;
  readonly status?: string;
}

/** The number of issues in each group of Jira workflow statuses. Spec: `VersionIssuesStatus`. */
export interface VersionIssuesStatus {
  readonly toDo?: number;
  readonly inProgress?: number;
  readonly done?: number;
  readonly unmapped?: number;
}

/** The use of this version in one custom field. Spec: `VersionUsageInCustomField`. */
export interface VersionUsageInCustomField {
  readonly customFieldId?: number;
  readonly fieldName?: string;
  readonly issueCountWithVersionInCustomField?: number;
}

/**
 * A Jira project version (a fix version or a release).
 *
 * The GET/PUT/POST endpoints with URL paths that start with `/rest/api/3/version` return it.
 */
export interface Version {
  readonly id?: string;
  readonly name?: string;
  readonly self?: string;
  readonly description?: string;
  readonly archived?: boolean;
  readonly released?: boolean;
  readonly startDate?: string;
  readonly releaseDate?: string;
  readonly userStartDate?: string;
  readonly userReleaseDate?: string;
  readonly overdue?: boolean;
  readonly project?: string;
  readonly projectId?: number;
  readonly moveUnfixedIssuesTo?: string;
  readonly expand?: string;
  readonly driver?: string;
  /**
   * A list of approvers for this version. The server returns this list only if the request uses
   * the expand option. Spec: `VersionApprover[]` (readOnly).
   */
  readonly approvers?: readonly VersionApprover[];
  /**
   * A list of the operations that are available for this version. The server returns this list
   * only if the request uses the expand option. Spec: `SimpleLink[]` (readOnly).
   */
  readonly operations?: readonly SimpleLink[];
  /**
   * The number of issues for each status category. The server returns this value only if the
   * request uses the expand option. Spec: `VersionIssuesStatus` (readOnly).
   */
  readonly issuesStatusForFixVersion?: VersionIssuesStatus;
}

/**
 * A related-work entry. The GET/POST/PUT `/rest/api/3/version/{id}/relatedwork` endpoints return
 * it.
 */
export interface VersionRelatedWork {
  readonly relatedWorkId?: string;
  readonly category: string;
  readonly issueId?: number;
  readonly title?: string;
  readonly url?: string;
}

/** The response of GET `/rest/api/3/version/{id}/relatedIssueCounts`. */
export interface VersionRelatedIssueCounts {
  readonly self?: string;
  readonly issuesFixedCount?: number;
  readonly issuesAffectedCount?: number;
  readonly issueCountWithCustomFieldsShowingVersion?: number;
  /**
   * A list of the custom fields that use this version. Spec: `VersionUsageInCustomField[]`
   * (readOnly).
   */
  readonly customFieldUsage?: readonly VersionUsageInCustomField[];
}

/** The response of GET `/rest/api/3/version/{id}/unresolvedIssueCount`. */
export interface VersionUnresolvedIssueCount {
  readonly self?: string;
  readonly issuesUnresolvedCount?: number;
  readonly issuesCount?: number;
}

/** The request body for POST `/rest/api/3/version` and PUT `/rest/api/3/version/{id}`. */
export interface VersionData {
  readonly name?: string;
  readonly description?: string;
  readonly archived?: boolean;
  readonly released?: boolean;
  /**
   * An ISO 8601 date (yyyy-mm-dd). The spec lets the caller write this property. Use this property
   * in place of the readOnly `userStartDate`.
   */
  readonly startDate?: string;
  /**
   * An ISO 8601 date (yyyy-mm-dd). The spec lets the caller write this property. Use this property
   * in place of the readOnly `userReleaseDate`.
   */
  readonly releaseDate?: string;
  readonly project?: string;
  readonly projectId?: number;
  readonly moveUnfixedIssuesTo?: string;
  readonly expand?: string;
  readonly driver?: string;
}

/** The request body for POST `/rest/api/3/version/{id}/move`. */
export interface MoveVersionData {
  /**
   * The URL of the version after which the server puts the moved version. Do not give this
   * property and `position` together.
   */
  readonly after?: string;
  /**
   * The position to move the version to: `First`, `Last`, `Earlier`, or `Later`. Do not give this
   * property and `after` together.
   */
  readonly position?: 'Earlier' | 'Later' | 'First' | 'Last';
}

/** The request body for POST `/rest/api/3/version/{id}/relatedwork`. */
export interface CreateVersionRelatedWorkData {
  /** The category of the related work. This property is necessary. */
  readonly category: string;
  readonly title?: string;
  readonly url?: string;
}

/** The request body for PUT `/rest/api/3/version/{id}/relatedwork`. */
export interface UpdateVersionRelatedWorkData {
  /**
   * The ID of the related work entry to update. Get the ID from `listRelatedWork`. The URL path
   * gives only the version, so Jira reads the entry to update from this property. The pinned spec
   * marks `VersionRelatedWork.relatedWorkId` `readOnly`. But the request example of the spec for
   * this operation sends it. Continue to send this property. A change that removes the readOnly
   * properties must not remove this property. `test/jira/version.test.ts` checks this.
   */
  readonly relatedWorkId?: string;
  /** The category of the related work. This property is necessary. */
  readonly category: string;
  readonly title?: string;
  readonly url?: string;
}

/** The request body for POST `/rest/api/3/version/{id}/removeAndSwap`. */
export interface DeleteAndReplaceVersionData {
  readonly moveFixIssuesTo?: number;
  readonly moveAffectedIssuesTo?: number;
  readonly customFieldReplacementList?: readonly unknown[];
}

/** The query parameters for GET `/rest/api/3/version/{id}`. */
export interface GetVersionParams {
  readonly expand?: string;
}

/** The query parameters for DELETE `/rest/api/3/version/{id}`. */
export interface DeleteVersionParams {
  readonly moveFixIssuesTo?: string;
  readonly moveAffectedIssuesTo?: string;
}

/**
 * The Jira Version resource (B820-B831, B933).
 *
 * It includes all the endpoints with URL paths that start with `/rest/api/3/version`: create, get,
 * update, delete, merge, move, and related issue counts. It also includes related work (list,
 * create, update, and delete), delete-and-replace, and unresolved issue count.
 */
export class VersionResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B820: Creates a new version.
   * POST /rest/api/3/version
   */
  async create(data: VersionData): Promise<Version> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.archived !== undefined) body['archived'] = data.archived;
    if (data.released !== undefined) body['released'] = data.released;
    if (data.startDate !== undefined) body['startDate'] = data.startDate;
    if (data.releaseDate !== undefined) body['releaseDate'] = data.releaseDate;
    if (data.project !== undefined) body['project'] = data.project;
    if (data.projectId !== undefined) body['projectId'] = data.projectId;
    if (data.moveUnfixedIssuesTo !== undefined)
      body['moveUnfixedIssuesTo'] = data.moveUnfixedIssuesTo;
    if (data.expand !== undefined) body['expand'] = data.expand;
    if (data.driver !== undefined) body['driver'] = data.driver;
    const response = await this.transport.request<Version>({
      method: 'POST',
      path: `${this.baseUrl}/version`,
      body,
    });
    return response.data;
  }

  /**
   * B821: Gets the version that has the specified ID.
   * GET /rest/api/3/version/{id}
   */
  async get(id: string, params?: GetVersionParams): Promise<Version> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Version>({
      method: 'GET',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * B822: Updates a version.
   * PUT /rest/api/3/version/{id}
   */
  async update(id: string, data: VersionData): Promise<Version> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.archived !== undefined) body['archived'] = data.archived;
    if (data.released !== undefined) body['released'] = data.released;
    if (data.startDate !== undefined) body['startDate'] = data.startDate;
    if (data.releaseDate !== undefined) body['releaseDate'] = data.releaseDate;
    if (data.project !== undefined) body['project'] = data.project;
    if (data.projectId !== undefined) body['projectId'] = data.projectId;
    if (data.moveUnfixedIssuesTo !== undefined)
      body['moveUnfixedIssuesTo'] = data.moveUnfixedIssuesTo;
    if (data.expand !== undefined) body['expand'] = data.expand;
    if (data.driver !== undefined) body['driver'] = data.driver;
    const response = await this.transport.request<Version>({
      method: 'PUT',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}`,
      body,
    });
    return response.data;
  }

  /**
   * B933: Deletes a version.
   * DELETE /rest/api/3/version/{id}
   *
   * @deprecated Atlassian deprecates this operation. Use {@link deleteAndReplace}. It also
   * replaces the version in custom fields.
   */
  async delete(id: string, params?: DeleteVersionParams): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (params?.moveFixIssuesTo !== undefined) query['moveFixIssuesTo'] = params.moveFixIssuesTo;
    if (params?.moveAffectedIssuesTo !== undefined)
      query['moveAffectedIssuesTo'] = params.moveAffectedIssuesTo;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}`,
      query,
    });
  }

  /**
   * B823: Merges a version into a different version.
   * PUT /rest/api/3/version/{id}/mergeto/{moveIssuesTo}
   */
  async merge(id: string, moveIssuesTo: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/mergeto/${encodePathSegment(moveIssuesTo)}`,
    });
  }

  /**
   * B824: Moves a version in relation to a different version.
   * POST /rest/api/3/version/{id}/move
   */
  async move(id: string, data: MoveVersionData): Promise<Version> {
    const body: Record<string, unknown> = {};
    if (data.after !== undefined) body['after'] = data.after;
    if (data.position !== undefined) body['position'] = data.position;
    const response = await this.transport.request<Version>({
      method: 'POST',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/move`,
      body,
    });
    return response.data;
  }

  /**
   * B825: Gets the number of issues for a version (fix and affected).
   * GET /rest/api/3/version/{id}/relatedIssueCounts
   */
  async relatedIssueCounts(id: string): Promise<VersionRelatedIssueCounts> {
    const response = await this.transport.request<VersionRelatedIssueCounts>({
      method: 'GET',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/relatedIssueCounts`,
    });
    return response.data;
  }

  /**
   * B826: Gets the related work entries for a version.
   * GET /rest/api/3/version/{id}/relatedwork
   */
  async listRelatedWork(id: string): Promise<VersionRelatedWork[]> {
    const response = await this.transport.request<VersionRelatedWork[]>({
      method: 'GET',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/relatedwork`,
    });
    return response.data;
  }

  /**
   * B827: Creates related work for a version.
   * POST /rest/api/3/version/{id}/relatedwork
   */
  async createRelatedWork(
    id: string,
    data: CreateVersionRelatedWorkData,
  ): Promise<VersionRelatedWork> {
    const body: Record<string, unknown> = {
      category: data.category,
    };
    if (data.title !== undefined) body['title'] = data.title;
    if (data.url !== undefined) body['url'] = data.url;
    const response = await this.transport.request<VersionRelatedWork>({
      method: 'POST',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/relatedwork`,
      body,
    });
    return response.data;
  }

  /**
   * B828: Updates related work for a version.
   * PUT /rest/api/3/version/{id}/relatedwork
   */
  async updateRelatedWork(
    id: string,
    data: UpdateVersionRelatedWorkData,
  ): Promise<VersionRelatedWork> {
    const body: Record<string, unknown> = {
      ...(data.relatedWorkId !== undefined && { relatedWorkId: data.relatedWorkId }),
      category: data.category,
    };
    if (data.title !== undefined) body['title'] = data.title;
    if (data.url !== undefined) body['url'] = data.url;
    const response = await this.transport.request<VersionRelatedWork>({
      method: 'PUT',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/relatedwork`,
      body,
    });
    return response.data;
  }

  /**
   * B829: Deletes a version. The caller can also replace the version in the issues that have it as
   * a fix version or as an affected version.
   * POST /rest/api/3/version/{id}/removeAndSwap
   */
  async deleteAndReplace(id: string, data?: DeleteAndReplaceVersionData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data?.moveFixIssuesTo !== undefined) body['moveFixIssuesTo'] = data.moveFixIssuesTo;
    if (data?.moveAffectedIssuesTo !== undefined)
      body['moveAffectedIssuesTo'] = data.moveAffectedIssuesTo;
    if (data?.customFieldReplacementList !== undefined)
      body['customFieldReplacementList'] = data.customFieldReplacementList;
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/removeAndSwap`,
      body,
    });
  }

  /**
   * B830: Gets the number of unresolved issues for a version.
   * GET /rest/api/3/version/{id}/unresolvedIssueCount
   */
  async unresolvedIssueCount(id: string): Promise<VersionUnresolvedIssueCount> {
    const response = await this.transport.request<VersionUnresolvedIssueCount>({
      method: 'GET',
      path: `${this.baseUrl}/version/${encodePathSegment(id)}/unresolvedIssueCount`,
    });
    return response.data;
  }

  /**
   * B831: Deletes a related work entry for a version.
   * DELETE /rest/api/3/version/{versionId}/relatedwork/{relatedWorkId}
   */
  async deleteRelatedWork(versionId: string, relatedWorkId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/version/${encodePathSegment(versionId)}/relatedwork/${encodePathSegment(relatedWorkId)}`,
    });
  }
}
