/**
 * The direct restriction state of a content item. The type has the same values as the OpenAPI
 * `ContentRestrictionState` enum. The type does not show inherited restrictions.
 *
 * - `OPEN` - the item has no direct restrictions, but a parent item can restrict access.
 * - `EDIT_RESTRICTED` - the item has no direct view restriction. Only granted principals can edit
 *   the item.
 * - `VIEW_RESTRICTED` - only granted principals can view and edit the item.
 */
export type ContentRestrictionState = 'OPEN' | 'EDIT_RESTRICTED' | 'VIEW_RESTRICTED';

/**
 * The operation that a direct content permission grants. The type has the same values as the
 * `read` / `update` enum of the spec.
 */
export type ContentPermissionOperation = 'read' | 'update';

/**
 * The type of principal that a direct content permission applies to. The type has the same values
 * as the `user` / `group` enum of the spec.
 */
export type ContentPermissionPrincipalType = 'user' | 'group';

/**
 * The response of `GET|PUT /{content}/{id}/restriction-state`. The interface has the same shape as
 * the OpenAPI `RestrictionStateResponse` schema. The response does not have `createdAt` /
 * `createdBy` if the state is `OPEN`.
 */
export interface RestrictionStateResponse {
  readonly state: ContentRestrictionState;
  /** The ISO-8601 timestamp of the time when the restriction was set. */
  readonly createdAt?: string;
  /** The Atlassian Account ID of the user who set the restriction. */
  readonly createdBy?: string;
  /** @deprecated Use `createdBy`. */
  readonly createdByAaid?: string;
}

/** The request body of `PUT /{content}/{id}/restriction-state`. */
export interface SetRestrictionStateData {
  readonly state: ContentRestrictionState;
}

/**
 * A user or group on a content permission. The interface has the same shape as
 * `ContentPermissionPrincipal` / `ContentPrincipalInput`.
 */
export interface ContentPermissionPrincipal {
  readonly principalType: ContentPermissionPrincipalType;
  /** The Atlassian Account ID for users and the group ID for groups. */
  readonly principalId: string;
}

/**
 * One direct permission entry on a content item. The interface has the same shape as the OpenAPI
 * `ContentPermissionOutput` schema.
 */
export interface ContentPermissionOutput {
  readonly operation: ContentPermissionOperation;
  readonly principal: ContentPermissionPrincipal;
  /** The ISO-8601 timestamp of the time when the permission was created. */
  readonly createdAt?: string;
  /** The Atlassian Account ID of the user who created the permission. */
  readonly createdBy?: string;
  /** @deprecated Use `createdBy`. */
  readonly createdByAaid?: string;
}

/**
 * The principals that receive one operation. The interface has the same shape as the OpenAPI
 * `OperationPermissionsInput` schema.
 */
export interface OperationPermissionsInput {
  readonly operation: ContentPermissionOperation;
  readonly principals: readonly ContentPermissionPrincipal[];
}

/**
 * The request body of `POST|PUT /{content}/{id}/permissions`. After the request, the set of direct
 * permissions cannot have more than 500 entries.
 */
export interface ContentPermissionsRequest {
  readonly permissions: readonly OperationPermissionsInput[];
}

/**
 * The response of `POST|PUT /{content}/{id}/permissions`. The response has the first 250 direct
 * permissions of the set after the request. To get the other direct permissions, use
 * `listPermissions`.
 */
export interface ContentPermissionsResponse {
  readonly results: readonly ContentPermissionOutput[];
  readonly _links: { readonly next?: string; readonly base?: string };
}

/**
 * The query parameters of the write requests for content permissions
 * (`PUT /{content}/{id}/restriction-state`, `POST|PUT /{content}/{id}/permissions`).
 */
export interface ContentPermissionWriteParams {
  /**
   * If true, the server accepts a request that removes the edit access of the user who sends the
   * request. The SDK sends this parameter only if the caller sets it. The server default is
   * `false`. The server rejects such a request with this default.
   */
  readonly 'allow-self-lockout'?: boolean;
}

/** The query parameters for `GET /{content}/{id}/permissions`. */
export interface ListContentPermissionsParams {
  readonly operation?: ContentPermissionOperation;
  readonly 'principal-type'?: ContentPermissionPrincipalType;
  /** If you give this parameter, you must also give `principal-type`. */
  readonly 'principal-id'?: string;
  readonly cursor?: string;
  /** The page size, from 1 to 250. The server default is 100. */
  readonly limit?: number;
}

/**
 * The query parameters for `DELETE /{content}/{id}/permissions`. If you give no filters, the server
 * deletes ALL direct permissions. Use only these combinations of filters: no filter,
 * `principal-type` + `principal-id`, or all three of `operation`, `principal-type` and
 * `principal-id`.
 */
export interface DeleteContentPermissionsParams extends ContentPermissionWriteParams {
  readonly operation?: ContentPermissionOperation;
  readonly 'principal-type'?: ContentPermissionPrincipalType;
  readonly 'principal-id'?: string;
}
