import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * An object that identifies a user in the lists of project-role actors.
 *
 * No name in `src/jira/types.ts` is the same as `Actor`.
 * The SDK uses the unprefixed name.
 */
export interface Actor {
  readonly id?: number;
  readonly displayName?: string;
  readonly type?: 'atlassian-user-role-actor' | 'atlassian-group-role-actor';
  readonly name?: string;
  /** The avatar of the role actor. */
  readonly avatarUrl?: string;
  readonly actorUser?: {
    readonly accountId: string;
  };
  readonly actorGroup?: {
    readonly displayName?: string;
    readonly groupId?: string;
    readonly name?: string;
  };
}

/**
 * A Jira global project role definition (`/rest/api/3/role`).
 *
 * No name in `src/jira/types.ts` is the same as `Role`.
 * The SDK uses the unprefixed name.
 */
export interface Role {
  readonly self?: string;
  readonly name: string;
  readonly id?: number;
  readonly description?: string;
  readonly actors?: readonly Actor[];
  readonly scope?: {
    readonly type?: 'PROJECT' | 'TEMPLATE';
    readonly project?: {
      readonly id?: string;
      readonly key?: string;
      readonly name?: string;
      readonly self?: string;
      readonly simplified?: boolean;
      readonly projectTypeKey?: 'software' | 'service_desk' | 'business' | 'product_discovery';
    };
  };
  readonly translatedName?: string;
  readonly currentUserRole?: boolean;
  /** If true, the role can be configured. */
  readonly roleConfigurable?: boolean;
  /**
   * If true, this role is the default role for new projects.
   * In the spec, the name of this property is `default`.
   */
  readonly default?: boolean;
  /**
   * If true, this role is the admin role.
   * In the spec, the name of this property is `admin`.
   */
  readonly admin?: boolean;
}

/** Request body for `POST /rest/api/3/role` (create). */
export interface CreateRoleData {
  readonly name: string;
  readonly description?: string;
}

/** Request body for `PUT /rest/api/3/role/{id}` (full update). */
export interface UpdateRoleData {
  readonly name?: string;
  readonly description?: string;
}

/** Request body for `POST /rest/api/3/role/{id}` (partial update / set actors). */
export interface PartialUpdateRoleData {
  readonly name?: string;
  readonly description?: string;
}

/** Query parameters for `DELETE /rest/api/3/role/{id}`. */
export interface DeleteRoleParams {
  /**
   * The ID of a different role.
   * When the server deletes this role, it moves the permissions to that role.
   */
  readonly swap?: number;
}

/** Request body for `POST /rest/api/3/role/{id}/actors` (add actors). */
export interface AddActorsData {
  /** The account IDs of the users to add as actors. */
  readonly user?: readonly string[];
  /**
   * The names of the groups to add as actors.
   * This property is deprecated. Atlassian recommends that you use groupId.
   */
  readonly group?: readonly string[];
  /**
   * The IDs of the groups to add as actors.
   * Atlassian recommends that you use this property and not group.
   */
  readonly groupId?: readonly string[];
}

/** Query parameters for `DELETE /rest/api/3/role/{id}/actors` (remove actors). */
export interface DeleteActorsParams {
  /** The account ID of a user to remove from the role. */
  readonly user?: string;
  /**
   * The name of a group to remove from the role.
   * This property is deprecated. Atlassian recommends that you use groupId.
   */
  readonly group?: string;
  /**
   * The ID of a group to remove from the role.
   * Atlassian recommends that you use this property and not group.
   */
  readonly groupId?: string;
}

/**
 * The Jira global project-role definitions resource for the endpoints of the top-level
 * `/rest/api/3/role` URL path.
 *
 * This resource has the methods for B737–B745: list, create, get, update (PUT),
 * partialUpdate (POST), delete, getWithActors, addActors, deleteActors.
 *
 * This resource has methods for only **global** role definitions. The projects resource has the
 * methods for the role assignments of each project, at
 * `/rest/api/3/project/{projectKeyOrId}/role/*` (B682–B687).
 */
export class RoleResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** B737: Gets all the global project roles. GET /rest/api/3/role */
  async list(): Promise<Role[]> {
    const response = await this.transport.request<Role[]>({
      method: 'GET',
      path: `${this.baseUrl}/role`,
    });
    return response.data;
  }

  /** B738: Creates a new global project role. POST /rest/api/3/role */
  async create(data: CreateRoleData): Promise<Role> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<Role>({
      method: 'POST',
      path: `${this.baseUrl}/role`,
      body,
    });
    return response.data;
  }

  /** B740: Gets the global project role that has the specified ID. GET /rest/api/3/role/{id} */
  async get(roleId: number): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const response = await this.transport.request<Role>({
      method: 'GET',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}`,
    });
    return response.data;
  }

  /**
   * B742: Does a full update of a global project role. The update changes the name and the
   * description. The spec makes a name and a description necessary in the request.
   * PUT /rest/api/3/role/{id}
   */
  async update(roleId: number, data: UpdateRoleData): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<Role>({
      method: 'PUT',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}`,
      body,
    });
    return response.data;
  }

  /**
   * B741: Does a partial update of a global project role. The update changes the name or the
   * description. If the request has a name and a description, the server updates only the name.
   * POST /rest/api/3/role/{id}
   *
   * In Jira, POST and PUT are different. POST can update some of the fields. PUT must have
   * the full representation. POST and PUT return the updated Role.
   */
  async partialUpdate(roleId: number, data: PartialUpdateRoleData): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<Role>({
      method: 'POST',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}`,
      body,
    });
    return response.data;
  }

  /**
   * B739: Deletes a global project role.
   * DELETE /rest/api/3/role/{id}
   *
   * @param swap - The optional ID of a different role. The server moves the permissions to
   *   that role before it deletes this role.
   */
  async delete(roleId: number, params?: DeleteRoleParams): Promise<void> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.swap !== undefined) query['swap'] = params.swap;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}`,
      ...(Object.keys(query).length > 0 && { query }),
    });
  }

  /**
   * B744: Gets the actors (users and groups) of a global project role.
   * GET /rest/api/3/role/{id}/actors
   *
   * Returns the full role object with its `actors` array, as the Jira spec shows.
   */
  async getWithActors(roleId: number): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const response = await this.transport.request<Role>({
      method: 'GET',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}/actors`,
    });
    return response.data;
  }

  /**
   * B745: Adds default actors to a global project role.
   * POST /rest/api/3/role/{id}/actors
   *
   * Returns the updated role with its full list of actors.
   */
  async addActors(roleId: number, data: AddActorsData): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const body: Record<string, unknown> = {};
    if (data.user !== undefined && data.user.length > 0) body['user'] = data.user;
    if (data.group !== undefined && data.group.length > 0) body['group'] = data.group;
    if (data.groupId !== undefined && data.groupId.length > 0) body['groupId'] = data.groupId;
    const response = await this.transport.request<Role>({
      method: 'POST',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}/actors`,
      body,
    });
    return response.data;
  }

  /**
   * B743: Deletes default actors from a global project role.
   * DELETE /rest/api/3/role/{id}/actors
   *
   * Returns the updated role with the remaining actors, as the Jira spec shows for the 200
   * response.
   */
  async deleteActors(roleId: number, params?: DeleteActorsParams): Promise<Role> {
    if (!Number.isInteger(roleId) || roleId <= 0) {
      throw new ValidationError('roleId must be a positive integer');
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.user !== undefined) query['user'] = params.user;
    if (params?.group !== undefined) query['group'] = params.group;
    if (params?.groupId !== undefined) query['groupId'] = params.groupId;
    const response = await this.transport.request<Role>({
      method: 'DELETE',
      path: `${this.baseUrl}/role/${encodePathSegment(String(roleId))}/actors`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }
}
