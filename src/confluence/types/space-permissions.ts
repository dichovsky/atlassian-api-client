/**
 * A definition of an available space permission. `GET /space-permissions` returns it. These
 * definitions give the permissions that the platform has. The permission assignments for each
 * space are at `/spaces/{id}/permissions`.
 */
export interface SpacePermission {
  /** The ID of the space permission. */
  readonly id?: string;
  /** The display name of the space permission. */
  readonly displayName?: string;
  /** A description of how the space permission is used. */
  readonly description?: string;
  /**
   * The IDs of other space permissions. If these permissions are not granted, this space
   * permission has no effect.
   */
  readonly requiredPermissionIds?: readonly string[];
}

/** The query parameters of `GET /space-permissions`. */
export interface ListSpacePermissionsParams {
  /**
   * The maximum number of permissions that the server returns. The range is 1-250. The server
   * default is 25.
   */
  readonly limit?: number;
  /** A cursor from `_links.next` of a previous page. The value has no meaning for the caller. */
  readonly cursor?: string;
}

// ── Space Permission Transition API (B1031–B1035) ────────────────────────────

/**
 * The scope of the space selection for bulk transition operations.
 * `BulkRemoveAccessRequest` and `BulkAssignRolesRequest` use this type.
 */
export interface BulkTransitionSpaceSelection {
  /**
   * The type of the space selection.
   * - `ALL`: all spaces.
   * - `ALL_EXCEPT_PERSONAL`: all spaces that are not personal spaces.
   * - `ALL_EXCEPT_SPECIFIC`: all spaces that are not in `selectedSpaces`.
   * - `PERSONAL`: only personal spaces.
   * - `SPECIFIC`: only the spaces that are in `selectedSpaces`.
   */
  readonly spaceType:
    | 'ALL'
    | 'ALL_EXCEPT_PERSONAL'
    | 'ALL_EXCEPT_SPECIFIC'
    | 'PERSONAL'
    | 'SPECIFIC';
  /** This property is necessary if `spaceType` is `SPECIFIC` or `ALL_EXCEPT_SPECIFIC`. */
  readonly selectedSpaces?: readonly BulkTransitionSpaceTarget[];
}

/** Identifies one Confluence space by its ID and its key. */
export interface BulkTransitionSpaceTarget {
  /** The space ID. */
  readonly id: string;
  /** The space key. */
  readonly key: string;
}

/**
 * The request body of `POST /space-permissions/transition/access-removals` (B1031,
 * `bulkRemoveSpacePermissionAccess`). The request starts an asynchronous task. The task removes
 * the specified permission combinations in the selected spaces.
 */
export interface BulkRemoveAccessRequest {
  /** The list of IDs of the permission combinations. The task removes access for these. */
  readonly permissionCombinationIds: readonly string[];
  /** The scope of the spaces that the request applies to. */
  readonly spaceSelection: BulkTransitionSpaceSelection;
}

/**
 * One principal-type assignment in a `BulkAssignRolesRequest`. The assignment does one of two
 * things. It gives a role (`removeAccess: false`, and `roleId` is necessary) or it removes access
 * (`removeAccess: true`).
 */
export interface BulkTransitionPrincipalTypeAssignment {
  /**
   * The type of the principal for this assignment.
   */
  readonly principalType:
    | 'USER'
    | 'GROUP'
    | 'GUEST'
    | 'ANONYMOUS'
    | 'ALL_LICENSED_USERS_USER_CLASS'
    | 'ALL_PRODUCT_ADMINS_USER_CLASS'
    | 'APP';
  /** If `true`, the assignment removes access and does not give a role. */
  readonly removeAccess: boolean;
  /**
   * The UUID of the space role that the assignment gives. This property is necessary if
   * `removeAccess` is `false`.
   */
  readonly roleId?: string | null;
}

/** One role-assignment entry in a `BulkAssignRolesRequest`. */
export interface BulkTransitionRoleAssignment {
  /** The ID of the permission combination that this role assignment is for. */
  readonly permissionCombinationId: string;
  /** The role assignments of this combination, for each principal type. */
  readonly principalTypeAssignments: readonly BulkTransitionPrincipalTypeAssignment[];
}

/**
 * The request body of `POST /space-permissions/transition/role-assignments` (B1034,
 * `bulkAssignSpacePermissionRoles`). The request starts an asynchronous task. The task gives
 * roles to principals in the selected spaces.
 */
export interface BulkAssignRolesRequest {
  /** The list of role assignments that the task applies. */
  readonly assignments: readonly BulkTransitionRoleAssignment[];
  /** The scope of the spaces that the request applies to. */
  readonly spaceSelection: BulkTransitionSpaceSelection;
}

/**
 * The response body of the asynchronous POST transition endpoints (B1031, B1033, B1034).
 * The task runs asynchronously. To monitor the task, call `getTransitionTaskStatus` with `taskId`
 * again and again.
 */
export interface BulkTransitionTaskResponse {
  /** The ID of the asynchronous task. Use `getTransitionTaskStatus` to monitor the task. */
  readonly taskId: string;
  /** The status of the task at the time of the request. The status is usually `IN_PROGRESS`. */
  readonly status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  /** The URL to monitor for the progress of the task. */
  readonly statusUrl: string;
}

/**
 * The response body of `GET /space-permissions/transition/tasks/{taskId}` (B1035,
 * `getSpacePermissionTransitionTaskStatus`).
 */
export interface BulkTransitionTaskStatusResponse {
  /** The ID of the task. */
  readonly taskId: string;
  /** The current status of the task. */
  readonly status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  /**
   * An error message that a person can read. The property is in the response only if `status` is
   * `FAILED`.
   */
  readonly errorMessage?: string | null;
}

/**
 * A decoded space permission in a `SpacePermissionCombinationEntry`. It identifies one platform
 * permission with its platform ID and with a display name that a person can read.
 */
export interface BulkTransitionDecodedPermission {
  /** The platform ID of the permission (for example `VIEW_CONTENT`). */
  readonly id: string;
  /** A name of the permission that a person can read. */
  readonly displayName: string;
}

/**
 * One entry in the page of combinations that `listCombinations` returns (B1032).
 */
export interface SpacePermissionCombinationEntry {
  /**
   * An ID that identifies this unique combination. The value has no meaning for the caller. Give
   * the ID as it is to `bulkAssignRoles` or `bulkRemoveAccess`.
   */
  readonly combinationId: string;
  /** The number of spaces that have this combination at this time. */
  readonly spaceCount: number;
  /** The number of principals (users, groups, and other types) that have this combination. */
  readonly principalCount: number;
  /** The decoded space permissions that are in this combination. */
  readonly permissions: readonly BulkTransitionDecodedPermission[];
  /** The principal types that have this combination at this time. */
  readonly principalTypes: readonly (
    | 'USER'
    | 'GROUP'
    | 'GUEST'
    | 'ANONYMOUS'
    | 'ALL_LICENSED_USERS_USER_CLASS'
    | 'ALL_PRODUCT_ADMINS_USER_CLASS'
    | 'APP'
    | 'TEAM'
  )[];
}

/**
 * The response body of `GET /space-permissions/transition/combinations` (B1032,
 * `listSpacePermissionCombinations`). The endpoint uses cursor pagination. Use `cursor` to get
 * the next page. Use `listAllCombinations()` to get each combination from all the pages.
 */
export interface ListSpacePermissionCombinationsResponse {
  /**
   * One page of permission combinations. The combinations are sorted by `principalCount`, with
   * the highest value first.
   */
  readonly results: readonly SpacePermissionCombinationEntry[];
  /**
   * An ISO-8601 timestamp of the last audit run that filled the combinations table. If no audit
   * ran on this tenant, the property has no value.
   */
  readonly generatedAt?: string | null;
  /**
   * A cursor for the next page. The value has no meaning for the caller. If there are no more
   * results, the property has no value.
   */
  readonly cursor?: string | null;
}

/** The query parameters of `GET /space-permissions/transition/combinations`. */
export interface ListSpacePermissionCombinationsParams {
  /**
   * The maximum number of combinations that the server returns. The range is 1-250. The server
   * default is 25.
   */
  readonly limit?: number;
  /**
   * A cursor from the `cursor` property of a previous page. The value has no meaning for the
   * caller.
   */
  readonly cursor?: string;
}
