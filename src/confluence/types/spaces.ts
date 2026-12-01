import type {
  BlogPostSortOrder,
  Label,
  LabelSortOrder,
  SpaceProperty,
  PageSortOrder,
  SpaceRoleAssignment,
  SpaceRolePrincipalType,
  SpaceRoleType,
} from './common.js';
import type {
  DataPolicyBodyType,
  DataPolicySpaceDescription,
  DataPolicySpaceIcon,
  DataPolicySpaceLinks,
} from './data-policies.js';

/** The space types that the current Confluence v2 API returns. */
export type SpaceType =
  | 'global'
  | 'collaboration'
  | 'knowledge_base'
  | 'personal'
  | 'system'
  | 'onboarding'
  | 'xflow_sample_space';

/** The lifecycle status of a Confluence space. */
export type SpaceStatus = 'current' | 'archived' | 'trashed';

/** The sort values that `GET /spaces` accepts. */
export type SpaceSortOrder = 'id' | '-id' | 'key' | '-key' | 'name' | '-name';

/** The representations that the server accepts for the description of a returned space. */
export type SpaceDescriptionFormat = 'plain' | 'view';

/** A plain or rendered representation of the description that the server returns for a space. */
export type SpaceDescriptionBody = DataPolicyBodyType;

/**
 * The description representations that the server returns. The `description-format` parameter
 * selects them.
 */
export type SpaceDescription = DataPolicySpaceDescription;

/** The download paths of the icon of a space. */
export type SpaceIcon = DataPolicySpaceIcon;

/** The links that the bulk list responses and the single-space responses contain. */
export interface SpaceLinks extends DataPolicySpaceLinks {
  /**
   * The base URL. The schemas of the single-space response and of the create response add this
   * property.
   */
  readonly base?: string;
}

/** The envelope for the optional expansions of `SpaceSingle`. */
export interface SpaceNestedEnvelope<T> {
  readonly results?: readonly T[];
  readonly meta?: { readonly hasMore?: boolean; readonly cursor?: string };
  readonly _links?: { readonly self?: string };
}

/** A Confluence space. */
export interface Space {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly type: SpaceType;
  readonly status: SpaceStatus;
  /** The account ID of the user who first created the space. */
  readonly authorId?: string;
  /** The account ID of the user who owns the space. */
  readonly spaceOwnerId?: string;
  /** The alias that is active at this time. The bulk list responses contain it. */
  readonly currentActiveAlias?: string;
  readonly description?: SpaceDescription;
  readonly icon?: SpaceIcon;
  readonly homepageId?: string;
  readonly createdAt?: string;
  /** The server includes this property in the response if the request has `include-labels=true`. */
  readonly labels?: SpaceNestedEnvelope<Label>;
  /**
   * The server includes this property in the response if the request has
   * `include-properties=true`.
   */
  readonly properties?: SpaceNestedEnvelope<SpaceProperty>;
  /**
   * The server includes this property in the response if the request has
   * `include-operations=true`.
   */
  readonly operations?: SpaceNestedEnvelope<SpaceOperation>;
  /**
   * The server includes this property in the response if the request has
   * `include-permissions=true`.
   */
  readonly permissions?: SpaceNestedEnvelope<SpacePermissionAssignment>;
  readonly _links?: SpaceLinks;
}

/** The parameters for the requests that get Confluence spaces. */
export interface ListSpacesParams {
  /** A filter for space IDs. You can give up to 250 IDs. */
  readonly ids?: readonly (string | number)[];
  /** A filter for space keys. You can give up to 250 keys. */
  readonly keys?: readonly string[];
  readonly type?: SpaceType;
  readonly status?: SpaceStatus;
  /** A filter for the labels that are assigned to each space. */
  readonly labels?: readonly string[];
  /** The account ID of the user. The server returns the favorite spaces of this user. */
  readonly 'favorited-by'?: string;
  /** The account ID of the user. The server excludes the favorite spaces of this user. */
  readonly 'not-favorited-by'?: string;
  readonly sort?: SpaceSortOrder;
  readonly 'description-format'?: SpaceDescriptionFormat;
  readonly 'include-icon'?: boolean;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters of the request that gets one space with optional included resources. */
export interface GetSpaceParams {
  readonly 'description-format'?: SpaceDescriptionFormat;
  readonly 'include-icon'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-properties'?: boolean;
  readonly 'include-permissions'?: boolean;
  /** This parameter is EAP-only in the current Confluence v2 API. */
  readonly 'include-role-assignments'?: boolean;
  readonly 'include-labels'?: boolean;
}

/**
 * The request body of `POST /spaces` (B196). The server requires only `name`. The request must
 * also give `key` or `alias` for the URL identifier. The OpenAPI spec gives this constraint in
 * prose, not in the schema.
 *
 * If the caller does not give `roleAssignments`, the default is the Default Space Roles of the
 * tenant. To create the space with an explicit set of role grants, give a
 * `[{ principal: { principalId, principalType }, roleId }]` array. To create a private space, give
 * one admin entry for the calling user.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-post
 */
export interface CreateSpaceData {
  readonly name: string;
  readonly key?: string;
  readonly alias?: string;
  readonly description?: {
    readonly value?: string;
    readonly representation?: string;
  };
  readonly roleAssignments?: readonly SpaceRoleAssignment[];
  readonly copySpaceAccessConfiguration?: number;
  readonly createPrivateSpace?: boolean;
  readonly templateKey?: string;
}

/**
 * The sort values that `GET /spaces/{id}/blogposts` accepts. These values are the same as the
 * values of the OpenAPI `BlogPostSortOrder` enum. The package exports this enum as
 * `BlogPostSortOrder` for the `/blogposts` collection. This interface uses it again for the
 * per-space variant.
 */
export interface ListSpaceBlogPostsParams {
  readonly sort?: BlogPostSortOrder;
  readonly status?: string | readonly ('current' | 'deleted' | 'trashed')[];
  readonly title?: string;
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The prefix filter that `GET /spaces/{id}/content/labels` accepts (B201). On this endpoint, the
 * server accepts only `my` and `team`. This set is smaller than the set of the tenant-wide
 * `/labels` collection. That collection also accepts `global` and `system`.
 */
export type SpaceContentLabelPrefix = 'my' | 'team';

/** The parameters of `GET /spaces/{id}/content/labels` (B201). */
export interface ListSpaceContentLabelsParams {
  readonly prefix?: SpaceContentLabelPrefix;
  readonly sort?: LabelSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters of `GET /spaces/{id}/labels` (B203). The shape is the same as B201. */
export interface ListSpaceLabelsParams {
  readonly prefix?: SpaceContentLabelPrefix;
  readonly sort?: LabelSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters of `GET /spaces/{id}/custom-content` (B202). The server requires `type`. */
export interface ListSpaceCustomContentParams {
  readonly type: string;
  readonly cursor?: string;
  readonly limit?: number;
  readonly 'body-format'?: 'raw' | 'storage' | 'atlas_doc_format';
}

/** A permitted operation entry that `GET /spaces/{id}/operations` returns (B204). */
export interface SpaceOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response of `GET /spaces/{id}/operations` (B204). */
export interface SpaceOperationsResponse {
  readonly operations?: readonly SpaceOperation[];
}

/**
 * The depth filter that `GET /spaces/{id}/pages` accepts (B205). `all` returns the full tree.
 * This is the default. `root` returns only the top-level pages that have the space root as their
 * parent.
 */
export type SpacePageDepth = 'all' | 'root';

/** The parameters of `GET /spaces/{id}/pages` (B205). */
export interface ListSpacePagesParams {
  readonly depth?: SpacePageDepth;
  readonly sort?: PageSortOrder;
  readonly status?: string | readonly ('current' | 'archived' | 'deleted' | 'trashed')[];
  readonly title?: string;
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * A permission assignment entry of one space. `GET /spaces/{id}/permissions` returns it (B206).
 * The type has the same shape as the `SpacePermissionAssignment` schema of the spec. The
 * `principal` object identifies the grantee (user, group, or role). The `operation` object gives
 * the `(key, targetType)` tuple that the grant applies to.
 *
 * This type is not the same as {@link SpacePermission} (`/space-permissions`). That type
 * describes the available permission *definitions*, not the assignments of one space.
 */
export interface SpacePermissionAssignment {
  readonly id?: string;
  readonly principal?: {
    readonly type?: 'user' | 'group' | 'role';
    readonly id?: string;
  };
  readonly operation?: {
    readonly key?:
      | 'use'
      | 'create'
      | 'read'
      | 'update'
      | 'delete'
      | 'copy'
      | 'move'
      | 'export'
      | 'purge'
      | 'purge_version'
      | 'administer'
      | 'restore'
      | 'create_space'
      | 'restrict_content'
      | 'archive';
    readonly targetType?:
      | 'page'
      | 'blogpost'
      | 'comment'
      | 'attachment'
      | 'whiteboard'
      | 'database'
      | 'embed'
      | 'folder'
      | 'space'
      | 'application'
      | 'userProfile';
  };
}

/** The parameters of `GET /spaces/{id}/permissions` (B206). */
export interface ListSpacePermissionAssignmentsParams {
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters of `GET /spaces/{id}/role-assignments` (B207). */
export interface ListSpaceRoleAssignmentsParams {
  readonly 'role-id'?: string;
  /**
   * A filter for the roles of one type. The OpenAPI spec declares this parameter as an open
   * `string` (not a fixed enum). The values are `'SYSTEM'` or `'CUSTOM'` for the two categories
   * that the platform defines, or a value that the tenant defines.
   */
  readonly 'role-type'?: SpaceRoleType | (string & {});
  readonly 'principal-id'?: string;
  readonly 'principal-type'?: SpaceRolePrincipalType;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The request body of `POST /spaces/{id}/role-assignments` (B208). The request body is a bare JSON
 * array. The resource method accepts the array directly, so the caller does not have to put it in
 * an envelope object. Each entry requires `principal` and has a `roleId` for the role to give.
 */
export type SetSpaceRoleAssignmentsData = readonly SpaceRoleAssignment[];

/**
 * The response body of `POST /spaces/{id}/role-assignments` (B208). The spec says that the server
 * returns 200 with a `MultiEntityResult<SpaceRoleAssignment>` envelope. `results` is the
 * normalized set of assignments that the server confirms after it replaces all the assignments.
 * `_links` has the links of the single-shot wrapper. It has no `next`, because the response is not
 * paginated.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-role-assignments-post
 */
export interface SetSpaceRoleAssignmentsResponse {
  readonly results: readonly SpaceRoleAssignment[];
  readonly _links?: {
    readonly next?: string;
    readonly base?: string;
  };
}

/**
 * The request body of `PUT /spaces/{id}/classification-level/default` (B200). Only `id` is
 * required. It identifies the classification level to set as the default of the space.
 */
export interface UpdateSpaceDefaultClassificationLevelData {
  readonly id: string;
}
