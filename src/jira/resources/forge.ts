import type { Transport } from '../../core/types.js';

/**
 * One action that pins or unpins a Forge issue panel for one project.
 *
 * @remarks
 * Each entry pins the panel that the `moduleId` of the request identifies to one project, or
 * unpins the panel from one project.
 */
export interface ForgeProjectPinAction {
  /** The action to do on the project. */
  readonly action: 'PIN' | 'UNPIN';
  /**
   * The ID or key of the project. The action pins the panel to this project or unpins the panel
   * from this project.
   */
  readonly projectIdOrKey: string;
}

/**
 * The request body to pin or unpin a Forge panel for many projects in bulk. The processing is
 * asynchronous.
 */
export interface BulkForgePanelPinData {
  /**
   * The moduleId of the Forge panel. The format is
   * `ari:cloud:ecosystem::extension/{app-id}/{environment-id}/static/{module-key}`.
   */
  readonly moduleId: string;
  /** The list of projects, with the action (pin or unpin) for each project. */
  readonly projectList: ForgeProjectPinAction[];
}

/**
 * The response of POST /rest/api/3/forge/panel/action/bulk/async.
 * The response contains a task ID. The caller can monitor the status of the task with this ID until
 * the task is complete.
 */
export interface BulkForgeActionResponse {
  readonly taskId: string;
}

/**
 * The request body of POST /rest/api/3/forge/panel/action/bulk/status.
 * Spec: `ForgePanelProjectPinStatusRequest`.
 */
export interface BulkForgePanelPinStatusData {
  /**
   * The moduleId of the Forge panel. The format is
   * `ari:cloud:ecosystem::extension/{app-id}/{environment-id}/static/{module-key}`.
   */
  readonly moduleId: string;
  /** The IDs or keys of the projects to check. The list cannot have more than 1000 entries. */
  readonly projectList: readonly string[];
}

/** The pin status of a Forge issue panel for one project. Spec: `ForgePanelProjectPinStatus`. */
export interface ForgePanelProjectPinStatus {
  /**
   * If Jira cannot read the status for the project, this property gives the cause. If Jira can
   * read the status, this property is not in the response, or it is null.
   */
  readonly error?: string | null;
  /** If true, the panel is pinned to the project at this time. */
  readonly pinned?: boolean;
  /** The time when the panel was pinned, in epoch milliseconds. */
  readonly pinnedAt?: number;
  /** The project ID or key that the request gives. */
  readonly projectIdOrKey?: string;
}

/**
 * The response of POST /rest/api/3/forge/panel/action/bulk/status.
 * Spec: `ForgePanelProjectPinStatusResponse`.
 */
export interface BulkForgePanelPinStatusResponse {
  /** The moduleId that the request gives. */
  readonly moduleId?: string;
  /** One entry for each project in the request. */
  readonly statuses?: readonly ForgePanelProjectPinStatus[];
}

/**
 * The resource for Jira Forge. Its methods send requests to
 * `/rest/api/3/forge/panel/action/bulk/{async,status}`.
 *
 * @remarks
 * **Auth note:** To use these endpoints, you must use one of two authentication methods. The first
 * is OAuth 2.0 (3LO) with the `manage:jira-project` scope. The second is basic authentication with
 * the API token of an administrator.
 * Use `--auth-type bearer --token <OAUTH_TOKEN>` with a token that you get from the Atlassian
 * OAuth 2.0 flow.
 *
 * **URL paths:** The URL paths of the resource start with the standard `/rest/api/3`. The resource
 * does not use a different Forge tunnel URL. The Forge app must be installed on the site before you
 * use the resource.
 */
export class ForgeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Pins or unpins a Forge issue panel in a group of projects. The operation is asynchronous.
   *
   * @remarks
   * This is a project-level operation. The panel that `moduleId` identifies is pinned to or
   * unpinned from each project in `projectList`. The method returns a task ID. You can use the
   * task ID to monitor the task until it is complete.
   */
  async bulkPanelAction(data: BulkForgePanelPinData): Promise<BulkForgeActionResponse> {
    const response = await this.transport.request<BulkForgeActionResponse>({
      method: 'POST',
      path: `${this.baseUrl}/forge/panel/action/bulk/async`,
      body: { moduleId: data.moduleId, projectList: data.projectList },
    });
    return response.data;
  }

  /**
   * Gets the pin status of a Forge issue panel for a list of projects.
   * POST /rest/api/3/forge/panel/action/bulk/status (`getBulkPinStatus`).
   *
   * @remarks
   * The method is read-only and synchronous. The user must have the *Administer Jira* permission.
   * The response has an entry for an unknown project or for a project that the user cannot access.
   * The entry has `pinned: false` and the cause in `error`. The request does not fail.
   */
  async getBulkPinStatus(
    data: BulkForgePanelPinStatusData,
  ): Promise<BulkForgePanelPinStatusResponse> {
    const response = await this.transport.request<BulkForgePanelPinStatusResponse>({
      method: 'POST',
      path: `${this.baseUrl}/forge/panel/action/bulk/status`,
      body: { moduleId: data.moduleId, projectList: data.projectList },
    });
    return response.data;
  }
}
