import type { SpaceRolePrincipalType, SpaceRoleType } from './common.js';

/**
 * The site-wide role mode for Confluence space permissions. `GET /space-role-mode` returns it.
 *
 * - `PRE_ROLES`: the site uses the previous per-permission model.
 * - `ROLES_TRANSITION`: the site is changing to role-based access control.
 * - `ROLES`: the site uses the new role-based model fully.
 *
 * The OpenAPI spec defines all properties as optional. If `mode` is missing, callers should use
 * "unknown" as the mode. Then they should use feature detection.
 */
export interface SpaceRoleMode {
  readonly mode?: 'PRE_ROLES' | 'ROLES_TRANSITION' | 'ROLES';
}

/**
 * A Confluence space role. The v2 `/space-roles` endpoints return it. The OpenAPI spec documents
 * all properties as optional. Callers should use "not surfaced for this caller" as the meaning of
 * a missing property.
 */
export interface SpaceRole {
  /** The ID of the space role. */
  readonly id?: string;
  /**
   * The type of the role. `SYSTEM` is for platform roles. `CUSTOM` is for roles that a tenant
   * creates.
   */
  readonly type?: SpaceRoleType;
  /** The name of the role, in text that a person can read. */
  readonly name?: string;
  /** The description of what the role is for. */
  readonly description?: string;
  /** The IDs of the space permissions that the role gives. */
  readonly spacePermissions?: readonly string[];
}

/**
 * The query parameters of `GET /space-roles`. All filters are optional. The server applies them.
 * The response has the standard cursor envelope `{ results, _links }`.
 */
export interface ListSpaceRolesParams {
  /**
   * A filter for one space. The parameter accepts nonblank strings or safe integers. Use a string
   * for larger IDs.
   */
  readonly 'space-id'?: string | number;
  /**
   * A filter for the roles of one type. The OpenAPI spec declares this parameter as an open
   * `string` (not a fixed enum). Use `'SYSTEM'` or `'CUSTOM'` for the two categories that the
   * platform defines, or use a value that the tenant defines.
   */
  readonly 'role-type'?: string;
  /** A filter for the roles that are available to the principal that has this ID. */
  readonly 'principal-id'?: string;
  /** A filter for the roles that are available to principals of this type. */
  readonly 'principal-type'?: SpaceRolePrincipalType;
  /** The maximum number of roles to return, from 1 to 250. The server default is 25. */
  readonly limit?: number;
  /** An opaque cursor from `_links.next` of a previous page. */
  readonly cursor?: string;
}

/**
 * The response of `GET /space-roles/{id}`. The type has the same properties as {@link SpaceRole}.
 * It has one more optional property, `_links.base`, the URL of the Confluence site. The server
 * adds it to the response for one role. The OpenAPI spec models this response as an `allOf`
 * composition. This type flattens the composition for callers that use only the `id`, `type`,
 * and `name` properties and ignore the links object.
 */
export interface SpaceRoleDetail extends SpaceRole {
  readonly _links?: {
    /** The base URL of the Confluence site. */
    readonly base?: string;
  };
}

/**
 * The request body of `POST /space-roles`. The server requires all three properties. This request
 * has no optional inputs. `spacePermissions` is a list of space permission IDs, for example
 * `"read/space"`. You can get the IDs from `GET /space-permissions`.
 */
export interface CreateSpaceRoleData {
  /** The name of the new space role. */
  readonly name: string;
  /** The description of what the role is for. */
  readonly description: string;
  /**
   * The IDs of the space permissions that the role gives. You can get the IDs from
   * `/space-permissions`.
   */
  readonly spacePermissions: readonly string[];
}

/**
 * The request body of `PUT /space-roles/{id}`. It has the same three required properties as
 * {@link CreateSpaceRoleData}. It also has two optional reassignment properties. The caller uses
 * them if the role to change has anonymous-access assignments or guest assignments that must
 * move to a different role.
 */
export interface UpdateSpaceRoleData {
  /** The new name of the space role. */
  readonly name: string;
  /** The new description of the space role. */
  readonly description: string;
  /** The new IDs of the space permissions that the role gives. */
  readonly spacePermissions: readonly string[];
  /**
   * The ID of a role. If anonymous access is assigned to the role that this request updates, that
   * assignment moves to the role that has this ID. If the property is not set, the assignment does
   * not move.
   */
  readonly anonymousReassignmentRoleId?: string;
  /**
   * The ID of a role. If guests are assigned to the role that this request updates, those
   * assignments move to the role that has this ID. If the property is not set, the guest
   * assignments do not move.
   */
  readonly guestReassignmentRoleId?: string;
}

/**
 * The response of `PUT /space-roles/{id}`. The server returns 202 with the metadata of the updated
 * role and a `taskId`. A caller can use that ID to monitor the progress of the asynchronous
 * rewrite of permissions.
 */
export interface UpdateSpaceRoleResponse {
  readonly id?: string;
  readonly type?: SpaceRoleType;
  readonly name?: string;
  readonly description?: string;
  /** The ID of the asynchronous task that rewrites the permissions of the role. */
  readonly taskId?: string;
}

/**
 * The response of `DELETE /space-roles/{id}`. The server returns 202 with one `taskId`. The server
 * removes the permission assignments of the role asynchronously. Callers can monitor the task to
 * make sure that the server has removed the assignments.
 */
export interface DeleteSpaceRoleResponse {
  /** The ID of the asynchronous task that removes the permission assignments of the role. */
  readonly taskId?: string;
}
