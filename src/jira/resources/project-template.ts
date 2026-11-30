import type { Transport } from '../../core/types.js';

// ─── Shared sub-types ────────────────────────────────────────────────────────

/** A pair of a key and a UUID that identifies a custom project template. */
export interface ProjectTemplateKey {
  readonly key?: string;
  readonly uuid?: string;
}

/** The archetype (type and style) of a project template. */
export interface ProjectArchetype {
  readonly realType?:
    | 'BUSINESS'
    | 'SOFTWARE'
    | 'PRODUCT_DISCOVERY'
    | 'SERVICE_DESK'
    | 'CUSTOMER_SERVICE'
    | 'OPS';
  readonly style?: 'classic' | 'next-gen';
  readonly type?:
    | 'BUSINESS'
    | 'SOFTWARE'
    | 'PRODUCT_DISCOVERY'
    | 'SERVICE_DESK'
    | 'CUSTOMER_SERVICE'
    | 'OPS';
}

/**
 * The options that enable or disable delegated admin for screens and workflows when Jira generates
 * a template.
 * The edit-template and save-template request bodies and the live-template response use them.
 */
export interface CustomTemplateOptions {
  readonly enableScreenDelegatedAdminSupport?: boolean;
  readonly enableWorkflowDelegatedAdminSupport?: boolean;
}

// ─── Create (B653) ───────────────────────────────────────────────────────────

/** The access level for a team-managed project. */
export type ProjectAccessLevel = 'open' | 'limited' | 'private' | 'free';

/** The default assignee mode for a project. */
export type ProjectAssigneeType =
  | 'PROJECT_DEFAULT'
  | 'COMPONENT_LEAD'
  | 'PROJECT_LEAD'
  | 'UNASSIGNED';

/** The scalar project data that the caller gives in the create-with-custom-template body. */
export interface CustomTemplatesProjectDetails {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly accessLevel?: ProjectAccessLevel;
  readonly assigneeType?: ProjectAssigneeType;
  /** int64 */
  readonly avatarId?: number;
  /** int64 */
  readonly categoryId?: number;
  readonly language?: string;
  readonly leadAccountId?: string;
  readonly url?: string;
  readonly enableComponents?: boolean;
  /** More project properties (a map of strings to strings). */
  readonly additionalProperties?: Record<string, string>;
}

/** An identifier or a reference in the capability payloads of a custom project template. */
export interface ProjectCreateResourceIdentifier {
  readonly anID?: boolean;
  readonly areference?: boolean;
  readonly entityId?: string;
  readonly entityType?: string;
  readonly id?: string;
  readonly type?: 'id' | 'ref';
}

/** A project role that Jira creates as part of a custom project template. */
export interface RolePayload {
  readonly defaultActors?: readonly ProjectCreateResourceIdentifier[];
  readonly description?: string;
  readonly name?: string;
  readonly onConflict?: 'FAIL' | 'USE' | 'NEW';
  readonly pcri?: ProjectCreateResourceIdentifier;
  readonly type?: 'HIDDEN' | 'VIEWABLE' | 'AI_AGENT' | 'EDITABLE' | 'GUEST';
}

/** The role capability section of a custom project-template request. */
export interface RolesCapabilityPayload {
  readonly roleToProjectActors?: Readonly<
    Record<string, readonly ProjectCreateResourceIdentifier[]>
  >;
  readonly roles?: readonly RolePayload[];
}

/**
 * The deeply-nested capability object of the request that creates a project with a custom
 * template. Each field is for one project capability (board, workflow, permissions, and so on).
 * The `role` capability has an explicit type. The other ten nested payload references stay
 * `Record<string, unknown>` pass-through values. This avoids a large number of nested types that
 * the callers rarely use.
 */
export interface CustomTemplateRequestDTO {
  readonly boardFeatures?: Record<string, unknown>;
  readonly boards?: Record<string, unknown>;
  readonly field?: Record<string, unknown>;
  readonly issueType?: Record<string, unknown>;
  readonly notification?: Record<string, unknown>;
  readonly permissionScheme?: Record<string, unknown>;
  readonly project?: Record<string, unknown>;
  readonly role?: RolesCapabilityPayload | null;
  readonly scope?: Record<string, unknown>;
  readonly security?: Record<string, unknown>;
  readonly workflow?: Record<string, unknown>;
}

/** The full request body of B653 POST /rest/api/3/project-template. */
export interface ProjectCustomTemplateCreateRequestDTO {
  readonly details?: CustomTemplatesProjectDetails;
  readonly template?: CustomTemplateRequestDTO;
}

// ─── Edit (B654) ─────────────────────────────────────────────────────────────

/** The request body of B654 PUT /rest/api/3/project-template/edit-template. */
export interface EditTemplateRequest {
  readonly templateKey?: string;
  readonly templateName?: string;
  readonly templateDescription?: string;
  readonly templateGenerationOptions?: CustomTemplateOptions;
}

// ─── Live template (B655) ────────────────────────────────────────────────────

/** The query parameters of B655 GET /rest/api/3/project-template/live-template. */
export interface GetLiveTemplateParams {
  readonly projectId?: string;
  readonly templateKey?: string;
}

/** The response model of B655. */
export interface ProjectTemplateModel {
  readonly archetype?: ProjectArchetype;
  readonly defaultBoardView?: string;
  readonly description?: string;
  /** int64 */
  readonly liveTemplateProjectIdReference?: number;
  readonly name?: string;
  readonly projectTemplateKey?: ProjectTemplateKey;
  readonly snapshotTemplate?: Record<string, unknown>;
  readonly templateGenerationOptions?: CustomTemplateOptions;
  readonly type?: 'LIVE' | 'SNAPSHOT';
}

// ─── Save (B657) ─────────────────────────────────────────────────────────────

/** The template type for save-template. */
export type SaveTemplateType = 'LIVE' | 'SNAPSHOT';

/** The data for a template that Jira generates from a project that exists. */
export interface SaveProjectTemplateRequest {
  /** int64 */
  readonly projectId?: number;
  readonly templateGenerationOptions?: CustomTemplateOptions;
  readonly templateType?: SaveTemplateType;
}

/** The request body of B657 POST /rest/api/3/project-template/save-template. */
export interface SaveTemplateRequest {
  readonly templateName?: string;
  readonly templateDescription?: string;
  readonly templateFromProjectRequest?: SaveProjectTemplateRequest;
}

/** The response of B657. */
export interface SaveTemplateResponse {
  readonly projectTemplateKey?: ProjectTemplateKey;
}

// ─── Resource class ──────────────────────────────────────────────────────────

export class ProjectTemplateResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B653 POST /rest/api/3/project-template
   * Creates a project from a custom template (asynchronous: the server returns a 303 redirect).
   *
   * The server sends a 303 response that has a `Location` header. The header points to the task.
   * The promise resolves to the URL of that task. This URL is the `Location` header when the
   * caller gets the 303 response. Or it is the `self` URL of the task after the transport follows
   * the redirect (the default HTTP transport follows it to `GET /rest/api/3/task/{taskId}`).
   * Monitor the task with `GET /rest/api/3/task/{taskId}`. The promise resolves to `undefined` if
   * the response gives no task URL.
   *
   * @throws {HttpError} If Jira sends an HTTP 422 response about a limit, the default transport
   *   puts the data about the limit in `responseBody`.
   */
  async createWithCustomTemplate(
    data: ProjectCustomTemplateCreateRequestDTO,
  ): Promise<string | undefined> {
    const response = await this.transport.request<{ readonly self?: string } | undefined>({
      method: 'POST',
      path: `${this.baseUrl}/project-template`,
      body: data,
    });
    return response.headers.get('location') ?? response.data?.self ?? undefined;
  }

  /**
   * B654 PUT /rest/api/3/project-template/edit-template
   * Edits a custom template that exists. The response has the status 200 and no JSON body.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async editTemplate(data: EditTemplateRequest): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/project-template/edit-template`,
      body: data,
    });
  }

  /**
   * B655 GET /rest/api/3/project-template/live-template
   * Gets the live custom project template that has the specified templateKey or projectId.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getLiveTemplate(params?: GetLiveTemplateParams): Promise<ProjectTemplateModel> {
    const query: Record<string, string | undefined> = {};
    if (params?.projectId !== undefined) query['projectId'] = params.projectId;
    if (params?.templateKey !== undefined) query['templateKey'] = params.templateKey;
    const response = await this.transport.request<ProjectTemplateModel>({
      method: 'GET',
      path: `${this.baseUrl}/project-template/live-template`,
      query,
    });
    return response.data;
  }

  /**
   * B656 DELETE /rest/api/3/project-template/remove-template
   * Removes the custom template that has the specified templateKey. The templateKey is necessary.
   * The response has the status 200 and no response body.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async removeTemplate(templateKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/project-template/remove-template`,
      query: { templateKey },
    });
  }

  /**
   * B657 POST /rest/api/3/project-template/save-template
   * Saves a custom project template. Returns SaveTemplateResponse.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async saveTemplate(data: SaveTemplateRequest): Promise<SaveTemplateResponse> {
    const response = await this.transport.request<SaveTemplateResponse>({
      method: 'POST',
      path: `${this.baseUrl}/project-template/save-template`,
      body: data,
    });
    return response.data;
  }
}
