import type { Transport } from '../../core/types.js';

/**
 * One Jira permission entry in the response of GET /permissions.
 * It is the TypeScript type of the UserPermission spec schema.
 */
export interface Permission {
  readonly id?: string;
  readonly key?: string;
  readonly name?: string;
  readonly type?: 'GLOBAL' | 'PROJECT';
  readonly description?: string;
  readonly havePermission?: boolean;
  readonly deprecatedKey?: boolean;
}

/** The response body of GET /rest/api/3/permissions (B613). */
export interface Permissions {
  readonly permissions?: Record<string, Permission>;
}

/** An item of BulkPermissionsRequestBean.projectPermissions. */
export interface BulkProjectPermissions {
  /** A list of issue IDs. */
  readonly issues?: number[];
  /** A list of project permissions. This property is necessary. */
  readonly permissions: string[];
  /** A list of project IDs. */
  readonly projects?: number[];
}

/** The request body of POST /rest/api/3/permissions/check (B614). */
export interface BulkPermissionsRequestBean {
  readonly accountId?: string;
  readonly globalPermissions?: string[];
  readonly projectPermissions?: BulkProjectPermissions[];
}

/** An item of BulkPermissionGrants.projectPermissions. */
export interface BulkProjectPermissionGrants {
  readonly issues: number[];
  readonly permission: string;
  readonly projects: number[];
}

/** The response of POST /rest/api/3/permissions/check (B614). */
export interface BulkPermissionGrants {
  readonly globalPermissions: string[];
  readonly projectPermissions: BulkProjectPermissionGrants[];
}

/** The request body of POST /rest/api/3/permissions/project (B615). */
export interface PermissionsKeysBean {
  readonly permissions: string[];
}

/** A project identifier that the server returns in PermittedProjects. */
export interface ProjectIdentifierBean {
  readonly id?: number;
  readonly key?: string;
}

/** The response of POST /rest/api/3/permissions/project (B615). */
export interface PermittedProjects {
  readonly projects?: ProjectIdentifierBean[];
}

/**
 * The Jira Permissions resource for the global `/rest/api/3/permissions` endpoints (B613-B615).
 *
 * This resource is different from these resources:
 * - `MyPermissionsResource` (the user-scoped `/rest/api/3/mypermissions`)
 * - `PermissionSchemeResource` (the scheme management `/rest/api/3/permissionscheme`)
 */
export class PermissionsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B613: Gets all the permissions.
   * GET /rest/api/3/permissions
   *
   * The method returns all global and project permissions. The result also has the permissions that
   * plugins supply.
   */
  async getAll(): Promise<Permissions> {
    const response = await this.transport.request<Permissions>({
      method: 'GET',
      path: `${this.baseUrl}/permissions`,
    });
    return response.data;
  }

  /**
   * B614: Gets the bulk permissions (check).
   * POST /rest/api/3/permissions/check
   *
   * The method returns the granted global permissions and the project and issue permissions of a
   * user.
   * If the caller does not give an accountId, the method returns the permissions of the current
   * user.
   */
  async check(body: BulkPermissionsRequestBean): Promise<BulkPermissionGrants> {
    const requestBody: Record<string, unknown> = {};
    if (body.accountId !== undefined) requestBody['accountId'] = body.accountId;
    if (body.globalPermissions !== undefined)
      requestBody['globalPermissions'] = body.globalPermissions;
    if (body.projectPermissions !== undefined)
      requestBody['projectPermissions'] = body.projectPermissions;

    const response = await this.transport.request<BulkPermissionGrants>({
      method: 'POST',
      path: `${this.baseUrl}/permissions/check`,
      body: requestBody,
    });
    return response.data;
  }

  /**
   * B615: Gets the permitted projects.
   * POST /rest/api/3/permissions/project
   *
   * The method returns all projects in which the user has the specified project permissions.
   */
  async getPermittedProjects(body: PermissionsKeysBean): Promise<PermittedProjects> {
    const response = await this.transport.request<PermittedProjects>({
      method: 'POST',
      path: `${this.baseUrl}/permissions/project`,
      body: { permissions: body.permissions },
    });
    return response.data;
  }
}
