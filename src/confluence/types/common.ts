/**
 * The version information of Confluence content. The type has the same shape as the OpenAPI
 * `Version` schema.
 */
export interface ConfluenceVersion {
  /**
   * The version number. The spec makes this property optional. The server does not always
   * return it in a draft response or in a response that is not full.
   */
  readonly number?: number;
  readonly message?: string;
  readonly createdAt?: string;
  /**
   * If true, this version is a minor version. A minor version does not cause email or
   * activity-stream notifications.
   */
  readonly minorEdit?: boolean;
  /** The account ID of the user who created this version. */
  readonly authorId?: string;
}

/** The format of a body representation. */
export type BodyFormat = 'storage' | 'atlas_doc_format' | 'view' | 'raw';

/**
 * A Confluence content body. The type extends the OpenAPI `BodySingle` schema with `raw` for
 * custom content.
 */
export interface ContentBody {
  readonly storage?: { readonly value: string; readonly representation: 'storage' };
  readonly atlas_doc_format?: {
    readonly value: string;
    readonly representation: 'atlas_doc_format';
  };
  /**
   * The rendered view representation. `GET /footer-comments/{id}` and
   * `GET /inline-comments/{id}` return it if the request asks for it.
   */
  readonly view?: { readonly value: string; readonly representation: 'view' };
  /**
   * The raw body of custom content. `GET /custom-content/{id}` returns it if the request has
   * `body-format=raw`.
   */
  readonly raw?: { readonly value: string; readonly representation: 'raw' };
}

/** A Confluence label. */
export interface Label {
  readonly id: string;
  readonly name: string;
  readonly prefix?: string;
}

/**
 * A Confluence content property. The type has the same shape as the OpenAPI `ContentProperty`
 * schema. The spec has no required properties.
 */
export interface ContentProperty {
  readonly id?: string;
  readonly key?: string;
  readonly value?: unknown;
  readonly version?: ConfluenceVersion;
}

/**
 * A space property. The type has the same shape as the OpenAPI `SpaceProperty` schema. Compared
 * with the generic `ContentProperty`, the schema adds `createdAt` and `createdBy`. The schema
 * also has a `version` with more properties, for example `createdAt` and `createdBy`.
 *
 * `GET /spaces/{id}/properties` and `GET /spaces/{id}/properties/{id}` return it.
 */
export interface SpaceProperty {
  readonly id?: string;
  readonly key?: string;
  readonly value?: unknown;
  /** The RFC 3339 timestamp at which the property was created. */
  readonly createdAt?: string;
  /** The account ID of the user who created the property. */
  readonly createdBy?: string;
  readonly version?: {
    readonly number?: number;
    readonly message?: string;
    /** The RFC 3339 timestamp at which this version of the property was created. */
    readonly createdAt?: string;
    /** The account ID of the user who created this version. */
    readonly createdBy?: string;
  };
}

/**
 * The sort values that the footer comment and inline comment list endpoints accept. The default
 * direction is ascending. For a descending sort, put `-` before the value. The type has the same
 * values as the OpenAPI `CommentSortOrder` enum.
 */
export type CommentSortOrder =
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date';

/**
 * The sort values that the version list endpoints accept. The type has the same values as the
 * OpenAPI `VersionSortOrder` enum. You can sort only by `modified-date`.
 */
export type VersionSortOrder = 'modified-date' | '-modified-date';

/**
 * The sort values that the attachment list endpoints accept. The type has the same values as the
 * OpenAPI `AttachmentSortOrder` enum.
 */
export type AttachmentSortOrder =
  | 'modified-date'
  | '-modified-date'
  | 'created-date'
  | '-created-date';

/**
 * The status filter that `GET /attachments` accepts. The type has the same values as a subset of
 * the OpenAPI `ContentStatus` enum (`current`, `archived`, `trashed`).
 */
export type AttachmentStatus = 'current' | 'archived' | 'trashed';

/**
 * The prefix filter that `GET /attachments/{id}/labels` accepts. Some other label list
 * endpoints also accept it. The type has the same values as the OpenAPI `LabelPrefix` enum.
 */
export type LabelPrefix = 'my' | 'team' | 'global' | 'system';

/**
 * The sort values that `GET /labels` accepts. The default direction is ascending. For a
 * descending sort, put `-` before the value. The type has the same values as the OpenAPI
 * `LabelSortOrder` enum.
 */
export type LabelSortOrder = 'created-date' | '-created-date' | 'id' | '-id' | 'name' | '-name';

/**
 * The sort values that `GET /blogposts/{id}/custom-content` accepts. The type has the same
 * values as the OpenAPI `CustomContentSortOrder` enum.
 */
export type CustomContentSortOrder =
  | 'id'
  | '-id'
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date'
  | 'title'
  | '-title';

/**
 * The sort values that `/databases/{id}/direct-children` accepts. The OpenAPI
 * `ContentSortOrder` schema documents the same values.
 */
export type ContentSortOrder =
  | 'created-date'
  | '-created-date'
  | 'id'
  | '-id'
  | 'modified-date'
  | '-modified-date'
  | 'child-position'
  | '-child-position'
  | 'title'
  | '-title';

/**
 * The status filter that the comment list endpoints for Confluence pages and blog posts accept.
 * The type has the same values as the subset of the OpenAPI `ContentStatus` enum that the
 * comment collections use (`current`, `deleted`, `trashed`, `historical`, `draft`).
 */
export type CommentStatus = 'current' | 'archived' | 'deleted' | 'trashed' | 'historical' | 'draft';

/**
 * The resolution status filter that `GET /blogposts/{id}/inline-comments` accepts. The
 * equivalent endpoint for Confluence pages also accepts it. The spec enum is
 * {resolved, open, dangling, reopened}.
 */
export type InlineCommentResolutionStatus = 'resolved' | 'open' | 'dangling' | 'reopened';

/**
 * The body of a request that updates an existing comment. The type has the same shape as the
 * OpenAPI `UpdateFooterCommentModel` and `CommentBodyWrite` schemas.
 */
export interface UpdateCommentData {
  readonly version: { readonly number: number; readonly message?: string };
  readonly body: {
    /**
     * The representation format. The footer comment update endpoint and the inline comment
     * update endpoint accept `wiki`.
     */
    readonly representation: 'storage' | 'atlas_doc_format' | 'wiki';
    readonly value: string;
  };
}

/**
 * The parameters of the request that gets one page of the content properties of comments,
 * attachments, or databases. The request accepts the optional `sort` parameter. Pagination uses
 * the `cursor` and `limit` parameters.
 */
export interface ListSharedContentPropertiesParams {
  readonly key?: string;
  readonly sort?: 'key' | '-key';
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The body of a request that updates a content property of comments, attachments, or databases.
 * The type has the same shape as the OpenAPI `ContentPropertyUpdateRequest` schema. The spec has
 * no required properties.
 *
 * Callers must send the existing `key` again, set the new `value`, and increase
 * `version.number` by one for optimistic concurrency. Confluence returns 409 if the versions do
 * not agree.
 */
export interface UpdateSharedContentPropertyData {
  readonly key?: string;
  readonly value?: unknown;
  readonly version?: { readonly number?: number; readonly message?: string };
}

/**
 * The body of a request that creates a content property. The type has the same shape as the OpenAPI
 * `ContentPropertyCreateRequest` schema. The spec has no required properties.
 */
export interface CreateContentPropertyData {
  readonly key?: string;
  readonly value?: unknown;
}

/**
 * The sort values that `GET /labels/{id}/blogposts` accepts. The default direction is
 * ascending. For a descending sort, put `-` before the value. The type has the same values as
 * the OpenAPI `BlogPostSortOrder` enum.
 */
export type BlogPostSortOrder =
  | 'id'
  | '-id'
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date';

/**
 * The sort values that `GET /labels/{id}/pages` accepts. The default direction is ascending.
 * For a descending sort, put `-` before the value. The type has the same values as the OpenAPI
 * `PageSortOrder` enum.
 */
export type PageSortOrder =
  | 'id'
  | '-id'
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date'
  | 'title'
  | '-title';

/**
 * The role type of a {@link SpaceRole}. The platform defines `SYSTEM` roles, and users cannot
 * edit them. The tenant creates and manages `CUSTOM` roles.
 */
export type SpaceRoleType = 'SYSTEM' | 'CUSTOM';

/**
 * The principal type filter that `GET /space-roles` accepts. The filter limits the list of
 * available roles to the roles that are compatible with the named principal class.
 */
export type SpaceRolePrincipalType = 'USER' | 'GROUP' | 'ACCESS_CLASS';

/**
 * A `(principal, roleId)` grant. It is in the request body of `POST /spaces` that creates a
 * space, and it is the entry shape in the arrays of `POST /spaces/{id}/role-assignments`. The
 * type has the same shape as the `SpaceRoleAssignment` schema and the `Principal` subobject in
 * the spec.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-role-assignments-get
 */
export interface SpaceRoleAssignment {
  readonly principal: {
    readonly principalType?: SpaceRolePrincipalType;
    readonly principalId?: string;
  };
  readonly roleId?: string;
}

/** One redaction target. The type has the same shape as the OpenAPI `RedactionPointer` schema. */
export interface RedactionPointer {
  /** A JSON pointer to the text node that contains the content to redact. */
  readonly pointer: string;
  /** The start character index (zero-based, inclusive). */
  readonly from?: number;
  /** The end character index (zero-based, exclusive). It must be ≥ `from`. */
  readonly to?: number;
  /** An optional text for the audit trail or for compliance. */
  readonly reason?: string | null;
}

/**
 * The response entry for an applied redaction. The server returns the same pointer and a UUID.
 * The caller can use the UUID to restore the redaction at a later time. The spec says that a
 * redaction in a code block cannot be restored.
 */
export interface RedactionPointerResponse extends RedactionPointer {
  /**
   * The UUID that the server assigns. The property is missing for redactions that cannot be
   * restored.
   */
  readonly id?: string;
}

/**
 * The request body of `POST /blogposts/{id}/redact`. The page variant of the request shares this
 * type. The type has the same shape as the OpenAPI `RedactionRequest` schema. The `createdAt`
 * property is required. With this property, the server can find a client that sends redactions
 * for an outdated version of the content.
 *
 * The target tenant must have Atlassian Guard Premium.
 */
export interface RedactBlogPostData {
  /**
   * The timestamp at which the content was last updated. The server uses the value for its
   * freshness check.
   */
  readonly createdAt: string;
  /** If `true`, the server squashes the historical versions that contain the redacted text. */
  readonly cleanHistory?: boolean;
  /**
   * An optional historical version that the redactions apply to. The default is the current
   * version.
   */
  readonly versionNumber?: number;
  /** The redactions for the content body. They are ranges that JSON pointers target. */
  readonly body?: { readonly redactions?: readonly RedactionPointer[] };
  /** The redactions for the title. They use the same pointer format as the body redactions. */
  readonly title?: { readonly redactions?: readonly RedactionPointer[] };
}

/** The response of `POST /blogposts/{id}/redact`. It has the same shape as `RedactionResponse`. */
export interface RedactBlogPostResponse {
  readonly body?: { readonly redactions?: readonly RedactionPointerResponse[] };
  readonly title?: { readonly redactions?: readonly RedactionPointerResponse[] };
}
