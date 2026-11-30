import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import { ValidationError } from '../../core/errors.js';
import type { Project, ListProjectsParams } from '../types.js';
import type { TaskProgressBeanObject } from './workflowscheme.js';

/**
 * The sender email address of a project. `GET /rest/api/3/project/{id}/email` returns it.
 * Spec: `ProjectEmailAddress` (additionalProperties:false). This type has no `projectId` field.
 */
export interface ProjectEmail {
  readonly emailAddress?: string;
  readonly emailAddressStatus?: string[];
}

/**
 * One level of the issue type hierarchy of a project.
 * Spec: `ProjectIssueTypesHierarchyLevel` (additionalProperties:false). This type has no `id` field
 * and no `avatarId` field.
 */
export interface ProjectHierarchyLevel {
  /**
   * @deprecated See the Atlassian change notice. Atlassian removes hierarchy level IDs from
   * next-gen APIs.
   */
  readonly entityId?: string;
  readonly issueTypes?: unknown[];
  readonly level?: number;
  readonly name?: string;
}

export interface ProjectHierarchy {
  readonly projectId?: number;
  readonly hierarchy?: ProjectHierarchyLevel[];
}

/**
 * A project avatar. Spec: `Avatar` schema.
 */
export interface ProjectAvatar {
  readonly id: string;
  /** The file name of the avatar icon (system avatars only). */
  readonly fileName?: string;
  readonly isDeletable?: boolean;
  readonly isSelected?: boolean;
  readonly isSystemAvatar?: boolean;
  /**
   * The owner of the avatar. For system avatars, the value is null. For other avatars, it is the
   * project ID or the account ID.
   */
  readonly owner?: string;
  readonly urls?: Record<string, string>;
}

export interface ProjectAvatars {
  readonly system: ProjectAvatar[];
  readonly custom: ProjectAvatar[];
}

export interface ProjectClassificationConfig {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly guideline?: string;
  readonly status?: string;
  readonly color?: string;
  readonly rank?: number;
  readonly classifier?: unknown;
}

export interface ProjectClassificationLevel {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly guideline?: string;
  readonly status?: string;
  readonly color?: string;
  readonly rank?: number;
}

export interface ProjectComponent {
  readonly id?: string;
  readonly self?: string;
  readonly name?: string;
  readonly description?: string;
  readonly lead?: unknown;
  readonly leadUserName?: string;
  readonly leadAccountId?: string;
  readonly assigneeType?: string;
  readonly assignee?: unknown;
  readonly realAssigneeType?: string;
  readonly realAssignee?: unknown;
  readonly isAssigneeTypeValid?: boolean;
  readonly project?: string;
  readonly projectId?: number;
}

export interface ListComponentsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?: string;
  readonly componentSource?: string;
  readonly query?: string;
}

export interface ProjectFeature {
  readonly projectId?: number;
  readonly state?: 'ENABLED' | 'DISABLED' | 'COMING_SOON';
  readonly toggleLocked?: boolean;
  readonly feature?: string;
  readonly prerequisites?: string[];
  readonly localisedName?: string;
  readonly localisedDescription?: string;
  readonly imageUri?: string;
}

export interface ProjectFeatures {
  readonly features: ProjectFeature[];
}

// ── Roles ──────────────────────────────────────────────────────────────────

export interface ProjectRoleActor {
  readonly id?: number;
  readonly displayName?: string;
  readonly type?: string;
  readonly name?: string;
  readonly avatarUrl?: string;
  readonly actorGroup?: {
    readonly displayName?: string;
    readonly groupId?: string;
    readonly name?: string;
  };
  readonly actorUser?: { readonly accountId?: string };
}

export interface ProjectRole {
  readonly self?: string;
  readonly name?: string;
  readonly id?: number;
  readonly description?: string;
  readonly actors?: ProjectRoleActor[];
  readonly scope?: Record<string, unknown>;
}

export interface ProjectRoleDetails extends ProjectRole {
  readonly type?: 'DEFAULT' | 'GUEST_ROLE' | 'AI_AGENT_ROLE';
  readonly roleConfigurable?: boolean;
  readonly translatedName?: string;
  readonly currentUserRole?: boolean;
  readonly admin?: boolean;
  readonly default?: boolean;
}

export interface UpdateProjectRoleData {
  readonly categorisedActors?: Record<string, string[]>;
}

/**
 * The request body of `POST /rest/api/3/project/{projectIdOrKey}/role/{id}` (addActorUsers).
 * Spec: ActorsMap, additionalProperties:false.
 */
export interface ActorsMap {
  /** The account IDs of the users to add to the role. */
  readonly user?: readonly string[];
  /**
   * The names of the groups to add. This property is deprecated, and Atlassian recommends
   * groupId.
   */
  readonly group?: readonly string[];
  /** The IDs of the groups to add. Atlassian recommends this property, not group. */
  readonly groupId?: readonly string[];
}

// ── Statuses ───────────────────────────────────────────────────────────────

export interface ProjectIssueTypeStatus {
  readonly id?: string;
  readonly name?: string;
  readonly self?: string;
  readonly description?: string;
  readonly statusCategory?: Record<string, unknown>;
}

export interface ProjectIssueTypeWithStatuses {
  readonly id?: string;
  readonly name?: string;
  readonly statuses?: ProjectIssueTypeStatus[];
}

// ── Versions ───────────────────────────────────────────────────────────────

export interface ProjectVersion {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly released?: boolean;
  readonly archived?: boolean;
  readonly startDate?: string;
  readonly releaseDate?: string;
  readonly projectId?: number;
  readonly self?: string;
}

export interface ListProjectVersionsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?: string;
  readonly query?: string;
  readonly status?: string;
  readonly expand?: string;
}

/** The parameters of `GET /rest/api/3/project/{key}/versions` (flat list). */
export interface ListAllProjectVersionsParams {
  /**
   * Use expand to include more information in the response.
   * Jira accepts `operations` (the actions that you can do on the version).
   */
  readonly expand?: string;
}

// ── Security levels ────────────────────────────────────────────────────────

export interface ProjectSecurityLevel {
  readonly self?: string;
  readonly id?: string;
  readonly description?: string;
  readonly name?: string;
}

// ── Categories ─────────────────────────────────────────────────────────────

export interface ProjectCategory {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly self?: string;
}

export interface CreateProjectCategoryData {
  readonly name: string;
  readonly description?: string;
}

export interface UpdateProjectCategoryData {
  readonly name?: string;
  readonly description?: string;
}

// ── Validation ─────────────────────────────────────────────────────────────

/**
 * The result of `GET /rest/api/3/projectvalidate/key` (B707).
 *
 * Spec: `ErrorCollection`. There is **no** `valid` Boolean property. A key is correct if
 * `errorMessages` is empty (and `errors` has no entries). `errors` is a map of parameters to
 * messages, not a string array.
 */
export interface ProjectKeyValidation {
  readonly errorMessages?: string[];
  readonly errors?: Record<string, string>;
  readonly status?: number;
}

export interface ProjectType {
  readonly key: string;
  readonly color: string;
  readonly descriptionI18nKey: string;
  readonly formattedKey?: string;
  readonly icon?: string;
}

/** The parameters of `GET /rest/api/3/project` (deprecated legacy endpoint, B929). */
export interface ListLegacyProjectsParams {
  /**
   * The expand keys, separated by commas, for example `description,issueTypes,lead,projectKeys`.
   */
  readonly expand?: string;
  /** The number of recently accessed projects to prioritize. The range is 0 to 20. */
  readonly recent?: number;
  /**
   * The keys of the project properties to include. The SDK serializes them as one query
   * parameter for each key.
   */
  readonly properties?: readonly string[];
}

export interface CreateProjectData {
  readonly key: string;
  readonly name: string;
  /**
   * This property is necessary, unless `projectTemplateKey` is given. If the template key is
   * given, Jira uses the type of the template.
   */
  readonly projectTypeKey?: string;
  readonly description?: string;
  readonly leadAccountId?: string;
  readonly url?: string;
  readonly assigneeType?: 'PROJECT_LEAD' | 'UNASSIGNED';
  readonly avatarId?: number;
  readonly issueSecurityScheme?: number;
  readonly permissionScheme?: number;
  readonly notificationScheme?: number;
  readonly categoryId?: number;
  readonly workflowScheme?: number;
  readonly issueTypeScheme?: number;
  readonly issueTypeScreenScheme?: number;
  /**
   * The ID of the field scheme. Atlassian recommends this property, not
   * `fieldConfigurationScheme`.
   */
  readonly fieldScheme?: number;
  /**
   * @deprecated Use `fieldScheme`, as in the spec. The property continues to be accepted for
   * compatibility.
   */
  readonly fieldConfigurationScheme?: number;
  /** A predefined configuration for a project. It must agree with `projectTypeKey`. */
  readonly projectTemplateKey?: string;
}

/**
 * The identifiers of a new project. `POST /rest/api/3/project` (B652) returns them.
 * Spec: `ProjectIdentifiers` (201, additionalProperties:false).
 *
 * Note: In the spec, `id` is an integer. It is not the string that other project IDs use. This
 * type is **not** the full {@link Project} object. Jira returns only the three identifier fields.
 */
export interface ProjectIdentifiers {
  /** The ID of the created project. */
  readonly id: number;
  /** The key of the created project. */
  readonly key: string;
  /** The URL of the created project. */
  readonly self: string;
}

export interface UpdateProjectData {
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly leadAccountId?: string;
  readonly url?: string;
  readonly assigneeType?: 'PROJECT_LEAD' | 'UNASSIGNED';
  readonly avatarId?: number;
  readonly issueSecurityScheme?: number;
  readonly permissionScheme?: number;
  readonly notificationScheme?: number;
  readonly categoryId?: number;
  /** The previous project keys to release from the project (unique items). */
  readonly releasedProjectKeys?: readonly string[];
}

export interface DeleteProjectParams {
  readonly enableUndo?: boolean;
}

export interface RecentProjectsParams {
  /**
   * @deprecated The spec has no `maxResults` for `GET /project/recent` (the endpoint returns up
   * to 20 projects), so the SDK does not send the value. To get a smaller number of projects,
   * slice the result.
   */
  readonly maxResults?: number;
  readonly expand?: string[];
  /**
   * The keys of the project properties to include. The SDK sends one `properties` query parameter
   * for each key.
   */
  readonly properties?: readonly string[];
}

/** The query parameters of `GET /rest/api/3/project/{projectIdOrKey}`. */
export interface GetProjectParams {
  /**
   * The expand keys, for example `description`, `issueTypes`, `lead`, `projectKeys`, and
   * `issueTypeHierarchy`. The SDK sends them as CSV.
   */
  readonly expand?: string[];
  /**
   * The keys of the project properties to return in `properties`. The SDK sends one query
   * parameter for each key.
   */
  readonly properties?: readonly string[];
}

/** The crop region for {@link ProjectsResource.loadAvatar}. The default of each value is 0. */
export interface LoadProjectAvatarParams {
  /** The X coordinate of the top-left corner of the crop region. */
  readonly x?: number;
  /** The Y coordinate of the top-left corner of the crop region. */
  readonly y?: number;
  /** The length of each side of the crop region. */
  readonly size?: number;
}

/** The parameters of `GET /rest/api/3/projects/fields` (B706). */
export interface GetProjectsFieldsParams {
  /**
   * The IDs of the projects to return fields for. A minimum of one ID is necessary. The SDK sends
   * one `projectId` query parameter for each ID.
   */
  readonly projectId: readonly (number | string)[];
  /**
   * The IDs of the work types (issue types) to return fields for. A minimum of one ID is
   * necessary. The SDK sends one `workTypeId` query parameter for each ID.
   */
  readonly workTypeId: readonly (number | string)[];
  /**
   * The IDs of the fields to return. If you do not give this property, the response has all the
   * fields. The SDK sends one `fieldId` query parameter for each ID.
   */
  readonly fieldId?: readonly string[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** A field of a work type in a project. Spec: `ProjectFieldBean`. */
export interface ProjectFieldBean {
  readonly projectId?: number;
  readonly workTypeId?: number;
  readonly fieldId?: string;
  readonly isRequired?: boolean;
  readonly description?: string;
}

/**
 * The URL path segment for a project role ID. It rejects all the values that are not a positive
 * decimal integer. Untyped callers can continue to give the ID as a decimal string, as in 4.0.0.
 */
function roleIdSegment(roleId: number): string {
  const id = String(roleId);
  if (!/^[1-9]\d*$/.test(id)) {
    throw new ValidationError(`roleId must be a positive integer, got: ${id}`);
  }
  return encodePathSegment(id);
}

/**
 * A Blob check that works in all realms. A Blob from a different realm or from a polyfill fails
 * `instanceof Blob`. Native fetch sends such an object as the text "[object File]". Because of
 * this, callers must copy it into a native Blob before they send it.
 */
function isBlobLike(value: unknown): value is Pick<Blob, 'arrayBuffer' | 'type'> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Blob).arrayBuffer === 'function' &&
    typeof (value as Blob).type === 'string' &&
    /^\[object (Blob|File)\]$/.test(Object.prototype.toString.call(value))
  );
}

export class ProjectsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of projects, with optional filters. */
  async list(params?: ListProjectsParams): Promise<OffsetPaginatedResponse<Project>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.orderBy) query['orderBy'] = params.orderBy;
      // `expand`/`typeKey`/`action` are `type: string` on /project/search (CSV stays);
      // `status`/`id`/`keys`/`properties` are `type: array` → repeated params baked into path.
      if (params.expand) query['expand'] = params.expand.join(',');
      if (params.typeKey) query['typeKey'] = params.typeKey;
      if (params.action) query['action'] = params.action;
      if (params.query) query['query'] = params.query;
      if (params.categoryId !== undefined) query['categoryId'] = params.categoryId;
      if (params.propertyQuery) query['propertyQuery'] = params.propertyQuery;
    }

    let path = appendRepeatedParams(`${this.baseUrl}/project/search`, 'status', params?.status);
    path = appendRepeatedParams(path, 'id', params?.id?.map(String));
    path = appendRepeatedParams(path, 'keys', params?.keys);
    path = appendRepeatedParams(path, 'properties', params?.properties);
    const response = await this.transport.request<OffsetPaginatedResponse<Project>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the project that has the specified ID or key. The second parameter is the `expand` list
   * (the parameter type that the method had at first) or {@link GetProjectParams}.
   */
  async get(projectIdOrKey: string, params?: string[] | GetProjectParams): Promise<Project> {
    const opts: GetProjectParams | undefined = Array.isArray(params) ? { expand: params } : params;
    const query: Record<string, string | undefined> = {};
    if (opts?.expand) query['expand'] = opts.expand.join(',');

    const response = await this.transport.request<Project>({
      method: 'GET',
      // `properties` is `type: array` → repeated params baked into the path.
      path: appendRepeatedParams(
        `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}`,
        'properties',
        opts?.properties,
      ),
      query,
    });
    return response.data;
  }

  /** Gets each project from all the pages. */
  async *listAll(params?: Omit<ListProjectsParams, 'startAt'>): AsyncGenerator<Project> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.orderBy) query['orderBy'] = params.orderBy;
      // `expand`/`typeKey`/`action` are `type: string` (CSV stays);
      // `status`/`id`/`keys`/`properties` are `type: array` → repeated params
      // baked into the path (B1049).
      if (params.expand) query['expand'] = params.expand.join(',');
      if (params.typeKey) query['typeKey'] = params.typeKey;
      if (params.action) query['action'] = params.action;
      if (params.query) query['query'] = params.query;
      if (params.categoryId !== undefined) query['categoryId'] = params.categoryId;
      if (params.propertyQuery) query['propertyQuery'] = params.propertyQuery;
    }

    let path = appendRepeatedParams(`${this.baseUrl}/project/search`, 'status', params?.status);
    path = appendRepeatedParams(path, 'id', params?.id?.map(String));
    path = appendRepeatedParams(path, 'keys', params?.keys);
    path = appendRepeatedParams(path, 'properties', params?.properties);
    yield* paginateOffset<Project>(this.transport, path, query, params?.maxResults);
  }

  /**
   * Gets projects from the legacy endpoint (B929).
   * @deprecated Atlassian marks GET `/rest/api/3/project` as deprecated. Use {@link list}.
   */
  async listLegacy(params?: ListLegacyProjectsParams): Promise<Project[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.recent !== undefined) {
      if (!Number.isInteger(params.recent) || params.recent < 0 || params.recent > 20) {
        throw new ValidationError(
          `recent must be an integer between 0 and 20, got: ${params.recent}`,
        );
      }
      query['recent'] = params.recent;
    }

    const path = appendRepeatedParams(`${this.baseUrl}/project`, 'properties', params?.properties);

    const response = await this.transport.request<Project[]>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Creates a new project (B652).
   *
   * Returns the project identifiers (`id`, `key`, `self`), as in the spec. It does **not**
   * return the full {@link Project} object. To get the full project, use {@link get} with the
   * returned `key`.
   */
  async create(data: CreateProjectData): Promise<ProjectIdentifiers> {
    const body: Record<string, unknown> = {
      key: data.key,
      name: data.name,
    };
    if (data.projectTypeKey !== undefined) body['projectTypeKey'] = data.projectTypeKey;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.leadAccountId !== undefined) body['leadAccountId'] = data.leadAccountId;
    if (data.url !== undefined) body['url'] = data.url;
    if (data.assigneeType !== undefined) body['assigneeType'] = data.assigneeType;
    if (data.avatarId !== undefined) body['avatarId'] = data.avatarId;
    if (data.issueSecurityScheme !== undefined)
      body['issueSecurityScheme'] = data.issueSecurityScheme;
    if (data.permissionScheme !== undefined) body['permissionScheme'] = data.permissionScheme;
    if (data.notificationScheme !== undefined) body['notificationScheme'] = data.notificationScheme;
    if (data.categoryId !== undefined) body['categoryId'] = data.categoryId;
    if (data.workflowScheme !== undefined) body['workflowScheme'] = data.workflowScheme;
    if (data.issueTypeScheme !== undefined) body['issueTypeScheme'] = data.issueTypeScheme;
    if (data.issueTypeScreenScheme !== undefined)
      body['issueTypeScreenScheme'] = data.issueTypeScreenScheme;
    if (data.fieldScheme !== undefined) body['fieldScheme'] = data.fieldScheme;
    if (data.fieldConfigurationScheme !== undefined)
      body['fieldConfigurationScheme'] = data.fieldConfigurationScheme;
    if (data.projectTemplateKey !== undefined) body['projectTemplateKey'] = data.projectTemplateKey;

    const response = await this.transport.request<ProjectIdentifiers>({
      method: 'POST',
      path: `${this.baseUrl}/project`,
      body,
    });
    return response.data;
  }

  /** Deletes a project (B661). */
  async delete(projectIdOrKey: string, params?: DeleteProjectParams): Promise<void> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.enableUndo !== undefined) query['enableUndo'] = params.enableUndo;

    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}`,
      query,
    });
  }

  /**
   * Updates a project (B662). `params.expand` gives the expand keys for the returned project. The
   * SDK sends it as CSV.
   */
  async update(
    projectIdOrKey: string,
    data: UpdateProjectData,
    params?: { readonly expand?: string[] },
  ): Promise<Project> {
    const body: Record<string, unknown> = {};
    if (data.key !== undefined) body['key'] = data.key;
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.leadAccountId !== undefined) body['leadAccountId'] = data.leadAccountId;
    if (data.url !== undefined) body['url'] = data.url;
    if (data.assigneeType !== undefined) body['assigneeType'] = data.assigneeType;
    if (data.avatarId !== undefined) body['avatarId'] = data.avatarId;
    if (data.issueSecurityScheme !== undefined)
      body['issueSecurityScheme'] = data.issueSecurityScheme;
    if (data.permissionScheme !== undefined) body['permissionScheme'] = data.permissionScheme;
    if (data.notificationScheme !== undefined) body['notificationScheme'] = data.notificationScheme;
    if (data.categoryId !== undefined) body['categoryId'] = data.categoryId;
    if (data.releasedProjectKeys !== undefined)
      body['releasedProjectKeys'] = data.releasedProjectKeys;

    const query: Record<string, string | undefined> = {};
    if (params?.expand) query['expand'] = params.expand.join(',');

    const response = await this.transport.request<Project>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}`,
      body,
      query,
    });
    return response.data;
  }

  /**
   * Gets the recently viewed projects (B696). Jira returns up to 20.
   * GET /rest/api/3/project/recent
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async recent(params?: RecentProjectsParams): Promise<Project[]> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand) query['expand'] = params.expand.join(',');

    const response = await this.transport.request<Project[]>({
      method: 'GET',
      // `properties` is `type: array` → repeated params baked into the path.
      path: appendRepeatedParams(
        `${this.baseUrl}/project/recent`,
        'properties',
        params?.properties,
      ),
      query,
    });
    return response.data;
  }

  /** Gets all the project types (B697). */
  async listTypes(): Promise<ProjectType[]> {
    const response = await this.transport.request<ProjectType[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/type`,
    });
    return response.data;
  }

  /** Gets the project type that has the specified key (B698). */
  async getType(typeKey: string): Promise<ProjectType> {
    const response = await this.transport.request<ProjectType>({
      method: 'GET',
      path: `${this.baseUrl}/project/type/${encodePathSegment(typeKey)}`,
    });
    return response.data;
  }

  /** Gets the accessible project type that has the specified key (B699). */
  async getAccessibleType(typeKey: string): Promise<ProjectType> {
    const response = await this.transport.request<ProjectType>({
      method: 'GET',
      path: `${this.baseUrl}/project/type/${encodePathSegment(typeKey)}/accessible`,
    });
    return response.data;
  }

  /** Gets the accessible project types (B700). */
  async listAccessibleTypes(): Promise<ProjectType[]> {
    const response = await this.transport.request<ProjectType[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/type/accessible`,
    });
    return response.data;
  }

  /** Gets the sender email address of a project (B658). */
  async getEmail(projectId: string): Promise<ProjectEmail> {
    const response = await this.transport.request<ProjectEmail>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectId)}/email`,
    });
    return response.data;
  }

  /** Sets the sender email address of a project (B659). */
  async setEmail(projectId: string, data: { emailAddress?: string }): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.emailAddress !== undefined) body['emailAddress'] = data.emailAddress;
    await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectId)}/email`,
      body,
    });
  }

  /** Gets the hierarchy of a project (B660). */
  async getHierarchy(projectId: string): Promise<ProjectHierarchy> {
    const response = await this.transport.request<ProjectHierarchy>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectId)}/hierarchy`,
    });
    return response.data;
  }

  /** Archives a project (B663). */
  async archive(projectIdOrKey: string): Promise<void> {
    await this.transport.request<unknown>({
      method: 'POST',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/archive`,
    });
  }

  /** Sets the avatar of a project (B664). */
  async setAvatar(projectIdOrKey: string, data: { id: string }): Promise<void> {
    await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/avatar`,
      body: { id: data.id },
    });
  }

  /** Deletes a project avatar (B665). */
  async deleteAvatar(projectIdOrKey: string, avatarId: string): Promise<void> {
    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/avatar/${encodePathSegment(avatarId)}`,
    });
  }

  // The Blob form is declared first: the deprecated `body: unknown` form also
  // accepts a Blob, so declared first it would mark every Blob call deprecated.
  // `Parameters<>` therefore keeps the 4.0.0 `(string, unknown, …)` shape.
  /**
   * Uploads a custom project avatar (B666).
   *
   * `content` is the raw JPEG, GIF, or PNG image. Its Blob `type` (for example `image/png`) is the
   * `Content-Type` of the request. Set it to `image/jpeg`, `image/gif`, or `image/png`. This method
   * does not check it, and Jira rejects an upload that has a different type or no type. Jira also
   * makes `X-Atlassian-Token: no-check` necessary, and this method sends it. The `x`, `y`, and
   * `size` query parameters give the crop region.
   */
  loadAvatar(
    projectIdOrKey: string,
    content: Blob,
    params?: LoadProjectAvatarParams,
  ): Promise<ProjectAvatar>;
  /**
   * @deprecated The raw image bytes are necessary for Jira. Give a `Blob`. For all other bodies,
   * the method throws a {@link ValidationError} and does not send a request.
   */
  loadAvatar(
    projectIdOrKey: string,
    // oxlint-disable-next-line typescript/unified-signatures -- only the legacy body overload is deprecated.
    body: unknown,
    params?: LoadProjectAvatarParams,
  ): Promise<ProjectAvatar>;
  async loadAvatar(
    projectIdOrKey: string,
    content: unknown,
    params?: LoadProjectAvatarParams,
  ): Promise<ProjectAvatar> {
    if (!isBlobLike(content)) {
      throw new ValidationError('loadAvatar needs the image (JPEG, GIF or PNG) as a Blob');
    }
    const image =
      content instanceof Blob
        ? content
        : new Blob([await content.arrayBuffer()], { type: content.type });
    const query: Record<string, number | undefined> = {};
    if (params?.x !== undefined) query['x'] = params.x;
    if (params?.y !== undefined) query['y'] = params.y;
    if (params?.size !== undefined) query['size'] = params.size;
    const response = await this.transport.request<ProjectAvatar>({
      method: 'POST',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/avatar2`,
      query,
      binaryBody: image,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
    return response.data;
  }

  /** Gets all the project avatars (B667). */
  async getAvatars(projectIdOrKey: string): Promise<ProjectAvatars> {
    const response = await this.transport.request<ProjectAvatars>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/avatars`,
    });
    return response.data;
  }

  // ── B681-B695: roles, statuses, versions, schemes ────────────────────────

  /**
   * Restores a deleted project (B681). Returns the restored project (200 Project), as in the
   * spec.
   * POST /rest/api/3/project/{projectIdOrKey}/restore
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async restore(projectIdOrKey: string): Promise<Project> {
    const response = await this.transport.request<Project>({
      method: 'POST',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/restore`,
    });
    return response.data;
  }

  /** Gets all the project roles of a project as a map of names to URLs (B682). */
  async listRoles(projectIdOrKey: string): Promise<Record<string, string>> {
    const response = await this.transport.request<Record<string, string>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/role`,
    });
    return response.data;
  }

  /**
   * Gets the classification configuration of a project (B668).
   * GET /rest/api/3/project/{projectIdOrKey}/classification-config
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getClassificationConfig(projectIdOrKey: string): Promise<ProjectClassificationConfig> {
    const response = await this.transport.request<ProjectClassificationConfig>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/classification-config`,
    });
    return response.data;
  }

  /**
   * Deletes the default classification level of a project (B669).
   * DELETE /rest/api/3/project/{projectIdOrKey}/classification-level/default
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async deleteClassificationLevel(projectIdOrKey: string): Promise<void> {
    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/classification-level/default`,
    });
  }

  /**
   * Gets the default classification level of a project (B670).
   * GET /rest/api/3/project/{projectIdOrKey}/classification-level/default
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getClassificationLevel(projectIdOrKey: string): Promise<ProjectClassificationLevel> {
    const response = await this.transport.request<ProjectClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/classification-level/default`,
    });
    return response.data;
  }

  /**
   * Sets the default classification level of a project (B671).
   * PUT /rest/api/3/project/{projectIdOrKey}/classification-level/default
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async setClassificationLevel(projectIdOrKey: string, data: { id?: string }): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.id !== undefined) body['id'] = data.id;
    await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/classification-level/default`,
      body,
    });
  }

  /** Gets one page of the components of a project (B672). */
  async listComponents(
    projectIdOrKey: string,
    params?: ListComponentsParams,
  ): Promise<OffsetPaginatedResponse<ProjectComponent>> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.orderBy) query['orderBy'] = params.orderBy;
    if (params?.componentSource) query['componentSource'] = params.componentSource;
    if (params?.query) query['query'] = params.query;

    const response = await this.transport.request<OffsetPaginatedResponse<ProjectComponent>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/component`,
      query,
    });
    return response.data;
  }

  /** Deletes actors from a project role (B683). */
  async deleteRoleActors(
    projectIdOrKey: string,
    roleId: number,
    params: { user?: string; groupId?: string; group?: string },
  ): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (params.user !== undefined) query['user'] = params.user;
    if (params.groupId !== undefined) query['groupId'] = params.groupId;
    if (params.group !== undefined) query['group'] = params.group;

    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/role/${roleIdSegment(roleId)}`,
      query,
    });
  }

  /** Gets a project role of a project (B684). */
  async getRole(
    projectIdOrKey: string,
    roleId: number,
    params?: { excludeInactiveUsers?: boolean },
  ): Promise<ProjectRole> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.excludeInactiveUsers !== undefined)
      query['excludeInactiveUsers'] = params.excludeInactiveUsers;

    const response = await this.transport.request<ProjectRole>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/role/${roleIdSegment(roleId)}`,
      query,
    });
    return response.data;
  }

  /**
   * Gets all the components of a project, without pagination (B673). `componentSource` can be
   * `jira` (the default of Jira), `compass`, or `auto` (Compass components if the project uses
   * Compass, and Jira components if it does not).
   */
  async listAllComponents(
    projectIdOrKey: string,
    params?: { readonly componentSource?: 'jira' | 'compass' | 'auto' },
  ): Promise<ProjectComponent[]> {
    const query: Record<string, string | undefined> = {};
    if (params?.componentSource !== undefined) query['componentSource'] = params.componentSource;
    const response = await this.transport.request<ProjectComponent[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/components`,
      query,
    });
    return response.data;
  }

  /**
   * Deletes a project (B674). The server does the delete asynchronously. Returns the task
   * progress, as in the spec (303 TaskProgressBeanObject).
   * POST /rest/api/3/project/{projectIdOrKey}/delete
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async deleteAsync(projectIdOrKey: string): Promise<TaskProgressBeanObject> {
    const response = await this.transport.request<TaskProgressBeanObject>({
      method: 'POST',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/delete`,
    });
    return response.data;
  }

  /** Gets the features of a project (B675). */
  async getFeatures(projectIdOrKey: string): Promise<ProjectFeatures> {
    const response = await this.transport.request<ProjectFeatures>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/features`,
    });
    return response.data;
  }

  /** Sets the state of a project feature (B676). */
  async setFeatureState(
    projectIdOrKey: string,
    featureKey: string,
    state: 'ENABLED' | 'DISABLED' | 'COMING_SOON',
  ): Promise<ProjectFeatures> {
    const response = await this.transport.request<ProjectFeatures>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/features/${encodePathSegment(featureKey)}`,
      body: { state },
    });
    return response.data;
  }

  /**
   * Adds actors to a project role (B685). The request body is a flat ActorsMap, as in the spec for
   * addActorUsers.
   */
  async addRoleActors(
    projectIdOrKey: string,
    roleId: number,
    data: ActorsMap,
  ): Promise<ProjectRole> {
    const body: Record<string, unknown> = {};
    if (data.user !== undefined && data.user.length > 0) body['user'] = data.user;
    if (data.group !== undefined && data.group.length > 0) body['group'] = data.group;
    if (data.groupId !== undefined && data.groupId.length > 0) body['groupId'] = data.groupId;
    const response = await this.transport.request<ProjectRole>({
      method: 'POST',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/role/${roleIdSegment(roleId)}`,
      body,
    });
    return response.data;
  }

  /**
   * Sets the actors for a project role (B686). The new actors replace the previous actors of the
   * role.
   */
  async setRoleActors(
    projectIdOrKey: string,
    roleId: number,
    data: UpdateProjectRoleData,
  ): Promise<ProjectRole> {
    const response = await this.transport.request<ProjectRole>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/role/${roleIdSegment(roleId)}`,
      body: data as unknown as Record<string, unknown>,
    });
    return response.data;
  }

  /** Gets the property keys of a project (B677). */
  async listProperties(projectIdOrKey: string): Promise<{ keys: { self: string; key: string }[] }> {
    const response = await this.transport.request<{ keys: { self: string; key: string }[] }>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/properties`,
    });
    return response.data;
  }

  /** Gets the project role details of a project (B687). */
  async getRoleDetails(
    projectIdOrKey: string,
    params?: {
      currentMember?: boolean;
      excludeConnectAddons?: boolean;
      /**
       * If true, Jira does not return the default JSM company-managed space from CSM spaces, or
       * the default CSM roles from JSM spaces.
       */
      excludeOtherServiceRoles?: boolean;
    },
  ): Promise<ProjectRoleDetails[]> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.currentMember !== undefined) query['currentMember'] = params.currentMember;
    if (params?.excludeConnectAddons !== undefined)
      query['excludeConnectAddons'] = params.excludeConnectAddons;
    if (params?.excludeOtherServiceRoles !== undefined)
      query['excludeOtherServiceRoles'] = params.excludeOtherServiceRoles;

    const response = await this.transport.request<ProjectRoleDetails[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/roledetails`,
      query,
    });
    return response.data;
  }

  /** Deletes a project property (B678). */
  async deleteProperty(projectIdOrKey: string, propertyKey: string): Promise<void> {
    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /** Gets a project property (B679). */
  async getProperty(
    projectIdOrKey: string,
    propertyKey: string,
  ): Promise<{ key: string; value: unknown }> {
    const response = await this.transport.request<{ key: string; value: unknown }>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /** Gets the issue types and statuses of a project (B688). */
  async getStatuses(projectIdOrKey: string): Promise<ProjectIssueTypeWithStatuses[]> {
    const response = await this.transport.request<ProjectIssueTypeWithStatuses[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/statuses`,
    });
    return response.data;
  }

  /** Gets one page of the versions of a project (B689). */
  async listVersions(
    projectIdOrKey: string,
    params?: ListProjectVersionsParams,
  ): Promise<OffsetPaginatedResponse<ProjectVersion>> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
    if (params?.query !== undefined) query['query'] = params.query;
    if (params?.status !== undefined) query['status'] = params.status;
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<OffsetPaginatedResponse<ProjectVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/version`,
      query,
    });
    return response.data;
  }

  /** Gets all the versions of a project as a flat array (B690). */
  async listAllVersions(
    projectIdOrKey: string,
    params?: ListAllProjectVersionsParams,
  ): Promise<ProjectVersion[]> {
    const query: Record<string, string | number | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<ProjectVersion[]>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/versions`,
      query,
    });
    return response.data;
  }

  /** Gets the issue security level scheme of a project (B691). */
  async getIssueSecurityScheme(projectKeyOrId: string): Promise<Record<string, unknown>> {
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectKeyOrId)}/issuesecuritylevelscheme`,
    });
    return response.data;
  }

  /** Gets the notification scheme of a project (B692). */
  async getNotificationScheme(
    projectKeyOrId: string,
    params?: { expand?: string },
  ): Promise<Record<string, unknown>> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectKeyOrId)}/notificationscheme`,
      query,
    });
    return response.data;
  }

  /** Gets the permission scheme of a project (B693). */
  async getPermissionScheme(
    projectKeyOrId: string,
    params?: { expand?: string },
  ): Promise<Record<string, unknown>> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<Record<string, unknown>>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectKeyOrId)}/permissionscheme`,
      query,
    });
    return response.data;
  }

  /**
   * Assigns a permission scheme to a project (B694). `params.expand` (CSV) gives the expand keys
   * for the returned scheme.
   */
  async setPermissionScheme(
    projectKeyOrId: string,
    data: { id: number },
    params?: { readonly expand?: string },
  ): Promise<Record<string, unknown>> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Record<string, unknown>>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectKeyOrId)}/permissionscheme`,
      body: { id: data.id },
      query,
    });
    return response.data;
  }

  /** Gets the security levels of a project (B695). */
  async getSecurityLevels(projectKeyOrId: string): Promise<{ levels: ProjectSecurityLevel[] }> {
    const response = await this.transport.request<{ levels: ProjectSecurityLevel[] }>({
      method: 'GET',
      path: `${this.baseUrl}/project/${encodePathSegment(projectKeyOrId)}/securitylevel`,
    });
    return response.data;
  }

  // ── B701-B705: project categories ─────────────────────────────────────────

  /** Gets all the project categories (B701). */
  async listCategories(): Promise<ProjectCategory[]> {
    const response = await this.transport.request<ProjectCategory[]>({
      method: 'GET',
      path: `${this.baseUrl}/projectCategory`,
    });
    return response.data;
  }

  /** Creates a project category (B702). */
  async createCategory(data: CreateProjectCategoryData): Promise<ProjectCategory> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;

    const response = await this.transport.request<ProjectCategory>({
      method: 'POST',
      path: `${this.baseUrl}/projectCategory`,
      body,
    });
    return response.data;
  }

  /** Deletes a project category (B703). */
  async deleteCategory(categoryId: string): Promise<void> {
    await this.transport.request<unknown>({
      method: 'DELETE',
      path: `${this.baseUrl}/projectCategory/${encodePathSegment(categoryId)}`,
    });
  }

  /** Gets a project category (B704). */
  async getCategory(categoryId: string): Promise<ProjectCategory> {
    const response = await this.transport.request<ProjectCategory>({
      method: 'GET',
      path: `${this.baseUrl}/projectCategory/${encodePathSegment(categoryId)}`,
    });
    return response.data;
  }

  /** Sets a project property (B680). */
  async setProperty(projectIdOrKey: string, propertyKey: string, value: unknown): Promise<void> {
    await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/project/${encodePathSegment(projectIdOrKey)}/properties/${encodePathSegment(propertyKey)}`,
      body: value as Record<string, unknown>,
    });
  }

  /** Updates a project category (B705). */
  async updateCategory(
    categoryId: string,
    data: UpdateProjectCategoryData,
  ): Promise<ProjectCategory> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;

    const response = await this.transport.request<ProjectCategory>({
      method: 'PUT',
      path: `${this.baseUrl}/projectCategory/${encodePathSegment(categoryId)}`,
      body,
    });
    return response.data;
  }

  // ── B706: projects fields ──────────────────────────────────────────────────

  // The supported form is declared last so ReturnType/Parameters infer it.
  /**
   * @deprecated Jira makes `projectId` and `workTypeId` necessary. This overload throws a
   * {@link ValidationError} and does not send a request.
   * @experimental Atlassian marks this operation as experimental.
   */
  getProjectsFields(): Promise<unknown[]>;
  /**
   * Gets one page of the fields of the specified work types (issue types) in the specified
   * projects (B706).
   * GET /rest/api/3/projects/fields
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  getProjectsFields(
    params: GetProjectsFieldsParams,
  ): Promise<OffsetPaginatedResponse<ProjectFieldBean>>;
  async getProjectsFields(
    params?: GetProjectsFieldsParams,
  ): Promise<OffsetPaginatedResponse<ProjectFieldBean> | unknown[]> {
    if (!params?.projectId?.length || !params.workTypeId?.length) {
      throw new ValidationError('getProjectsFields requires at least one projectId and workTypeId');
    }
    const query: Record<string, number | undefined> = {};
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    // `projectId`/`workTypeId`/`fieldId` are `type: array` → repeated params baked into the path.
    let path = appendRepeatedParams(
      `${this.baseUrl}/projects/fields`,
      'projectId',
      params.projectId,
    );
    path = appendRepeatedParams(path, 'workTypeId', params.workTypeId);
    path = appendRepeatedParams(path, 'fieldId', params.fieldId);
    const response = await this.transport.request<OffsetPaginatedResponse<ProjectFieldBean>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  // ── B707-B709: project validation ─────────────────────────────────────────

  /**
   * Validates a project key (B707).
   *
   * Returns an `ErrorCollection`, as in the spec. The key is correct if `errorMessages` is empty
   * (and `errors` has no entries). If the key is not correct, the messages give the cause for
   * which Jira rejected it.
   */
  async validateProjectKey(key: string): Promise<ProjectKeyValidation> {
    const response = await this.transport.request<ProjectKeyValidation>({
      method: 'GET',
      path: `${this.baseUrl}/projectvalidate/key`,
      query: { key },
    });
    return response.data;
  }

  /**
   * Gets a correct project key from a key that the caller gives (B708).
   *
   * The spec returns a bare string (the validated or adjusted key), not an object.
   */
  async getValidProjectKey(key: string): Promise<string> {
    const response = await this.transport.request<string>({
      method: 'GET',
      path: `${this.baseUrl}/projectvalidate/validProjectKey`,
      query: { key },
    });
    return response.data;
  }

  /**
   * Gets a correct project name from a name that the caller gives (B709).
   *
   * The spec returns a bare string (the validated or adjusted name), not an object.
   */
  async getValidProjectName(name: string): Promise<string> {
    const response = await this.transport.request<string>({
      method: 'GET',
      path: `${this.baseUrl}/projectvalidate/validProjectName`,
      query: { name },
    });
    return response.data;
  }
}
