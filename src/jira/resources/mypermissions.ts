import type { Transport } from '../../core/types.js';

/** The set of permissions that the server returns for the current user. */
export interface MyPermissions {
  readonly permissions: Record<string, Permission>;
}

/** One permission entry. */
export interface Permission {
  readonly id?: string;
  readonly key?: string;
  readonly name?: string;
  readonly type?: 'GLOBAL' | 'PROJECT';
  readonly description?: string;
  readonly havePermission?: boolean;
  readonly deprecatedKey?: boolean;
}

/** The parameters that get the permissions of the current user. */
export interface GetMyPermissionsParams {
  /** A comma-separated list of project IDs. The permissions are for these projects. */
  readonly projectId?: string;
  /** A comma-separated list of project keys. The permissions are for these projects. */
  readonly projectKey?: string;
  /** A comma-separated list of issue IDs. The permissions are for these issues. */
  readonly issueId?: string;
  /** A comma-separated list of issue keys. The permissions are for these issues. */
  readonly issueKey?: string;
  /** A comma-separated list of the permission keys to return (for example BROWSE_PROJECTS). */
  readonly permissions?: string;
  /** The project UUID, for Next-gen projects. */
  readonly projectUuid?: string;
  /** The config context UUID. */
  readonly projectConfigurationUuid?: string;
  /** The comment ID. The permissions are for this comment. */
  readonly commentId?: string;
}

/** The Jira My Permissions resource. It uses GET /rest/api/3/mypermissions. */
export class MyPermissionsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the permissions of the current user. */
  async get(params?: GetMyPermissionsParams): Promise<MyPermissions> {
    const query: Record<string, string | undefined> = {};
    if (params?.projectId !== undefined) query['projectId'] = params.projectId;
    if (params?.projectKey !== undefined) query['projectKey'] = params.projectKey;
    if (params?.issueId !== undefined) query['issueId'] = params.issueId;
    if (params?.issueKey !== undefined) query['issueKey'] = params.issueKey;
    if (params?.permissions !== undefined) query['permissions'] = params.permissions;
    if (params?.projectUuid !== undefined) query['projectUuid'] = params.projectUuid;
    if (params?.projectConfigurationUuid !== undefined)
      query['projectConfigurationUuid'] = params.projectConfigurationUuid;
    if (params?.commentId !== undefined) query['commentId'] = params.commentId;

    const response = await this.transport.request<MyPermissions>({
      method: 'GET',
      path: `${this.baseUrl}/mypermissions`,
      query,
    });
    return response.data;
  }
}
