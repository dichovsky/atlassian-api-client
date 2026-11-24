import type {
  CommentSortOrder,
  ConfluenceVersion,
  ContentBody,
  InlineCommentResolutionStatus,
  UpdateCommentData,
  VersionSortOrder,
} from './common.js';

/**
 * The status values that the Confluence comment endpoints accept and return.
 * The type has the same values as the OpenAPI `ContentStatus` enum.
 */
export type ContentStatus =
  | 'current'
  | 'draft'
  | 'archived'
  | 'historical'
  | 'trashed'
  | 'deleted'
  | 'any';

/**
 * The representation formats that the endpoints for one comment accept
 * (`GET /footer-comments/{id}`, `GET /inline-comments/{id}`).
 * The type has the same values as the OpenAPI `PrimaryBodyRepresentationSingle` enum (7 values).
 */
export type PrimaryBodyRepresentationSingle =
  | 'storage'
  | 'atlas_doc_format'
  | 'view'
  | 'export_view'
  | 'anonymous_export_view'
  | 'styled_view'
  | 'editor';

/**
 * The representation formats that the comment list endpoints accept.
 * The type has the same values as the OpenAPI `PrimaryBodyRepresentation` enum.
 * Only `storage` and `atlas_doc_format` are accepted. `view` and `raw` are not accepted.
 */
export type PrimaryBodyRepresentation = 'storage' | 'atlas_doc_format';

/**
 * The `properties` sub-object that the server returns in `InlineCommentModel`.
 * The type has the same shape as the OpenAPI `InlineCommentProperties` schema.
 */
export interface InlineCommentProperties {
  /** The property value that refers to the highlighted element in the DOM. */
  readonly inlineMarkerRef?: string;
  /** The text that the user highlighted. */
  readonly inlineOriginalSelection?: string;
}

/** A Confluence footer comment. It has the same shape as `FooterCommentModel`. */
export interface FooterComment {
  readonly id: string;
  readonly status?: ContentStatus;
  readonly title?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly attachmentId?: string;
  readonly customContentId?: string;
  readonly parentCommentId?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  readonly _links?: Record<string, string>;
}

/** A Confluence inline comment. It has the same shape as `InlineCommentModel`. */
export interface InlineComment {
  readonly id: string;
  readonly status?: ContentStatus;
  readonly title?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly parentCommentId?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  readonly resolutionLastModifierId?: string;
  readonly resolutionLastModifiedAt?: string;
  readonly resolutionStatus?: InlineCommentResolutionStatus;
  readonly properties?: InlineCommentProperties;
  readonly _links?: Record<string, string>;
}

/**
 * A child inline comment that `GET /inline-comments/{id}/children` returns.
 * The type has the same shape as the OpenAPI `InlineCommentChildrenModel` schema.
 * The `body` property uses `BodyBulk` (only `storage` and `atlas_doc_format`, no `view`).
 */
export interface InlineCommentChild {
  readonly id?: string;
  readonly status?: ContentStatus;
  readonly title?: string;
  readonly parentCommentId?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: {
    readonly storage?: { readonly value: string; readonly representation: 'storage' };
    readonly atlas_doc_format?: {
      readonly value: string;
      readonly representation: 'atlas_doc_format';
    };
  };
  readonly resolutionStatus?: InlineCommentResolutionStatus;
  readonly properties?: InlineCommentProperties;
  readonly _links?: Record<string, string>;
}

/**
 * A version entry that `GET /inline-comments/{id}/versions` returns.
 * The type has the same shape as the OpenAPI `CommentVersion` schema.
 * It has a `comment` property, which the generic `ContentVersion` does not have.
 */
export interface CommentVersion {
  readonly number?: number;
  readonly authorId?: string;
  readonly message?: string;
  readonly createdAt?: string;
  readonly minorEdit?: boolean;
  /** The versioned comment entity that this version entry refers to. */
  readonly comment?: {
    readonly id?: string;
    readonly title?: string;
    readonly body?: {
      readonly storage?: { readonly value: string; readonly representation: 'storage' };
      readonly atlas_doc_format?: {
        readonly value: string;
        readonly representation: 'atlas_doc_format';
      };
    };
  };
}

/**
 * The detailed version response of `GET /inline-comments/{id}/versions/{version-number}`
 * and `GET /footer-comments/{id}/versions/{version-number}`.
 * The type has the same shape as the OpenAPI `DetailedVersion` schema.
 */
export interface DetailedVersion {
  readonly number?: number;
  readonly authorId?: string;
  readonly message?: string;
  readonly createdAt?: string;
  readonly minorEdit?: boolean;
  readonly contentTypeModified?: boolean;
  readonly collaborators?: readonly string[];
  readonly prevVersion?: number;
  readonly nextVersion?: number;
}

/**
 * The parameters of the request that gets one page of the footer comments on a Confluence page
 * or a blog post.
 */
export interface ListFooterCommentsParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly status?: readonly ContentStatus[];
  readonly sort?: CommentSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * The request body of a request that creates a footer comment. The type has the same shape as
 * `CreateFooterCommentModel`.
 */
export interface CreateFooterCommentData {
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly parentCommentId?: string;
  readonly attachmentId?: string;
  readonly customContentId?: string;
  readonly body: {
    readonly representation: 'storage' | 'atlas_doc_format' | 'wiki';
    readonly value: string;
  };
}

/**
 * The parameters of the request that gets one page of the inline comments on a Confluence page
 * or a blog post.
 */
export interface ListInlineCommentsParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly status?: readonly ContentStatus[];
  readonly 'resolution-status'?: readonly InlineCommentResolutionStatus[];
  readonly sort?: CommentSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * The request body of a request that creates an inline comment. The type has the same shape as
 * `CreateInlineCommentModel`.
 */
export interface CreateInlineCommentData {
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly parentCommentId?: string;
  readonly body: {
    readonly representation: 'storage' | 'atlas_doc_format' | 'wiki';
    readonly value: string;
  };
  readonly inlineCommentProperties?: {
    readonly textSelection?: string;
    readonly textSelectionMatchCount?: number;
    readonly textSelectionMatchIndex?: number;
  };
}

/** The query parameters for `GET /footer-comments` (the tenant-wide list). */
export interface ListFooterCommentsTenantParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The query parameters for `GET /footer-comments/{comment-id}`. Each `include-*` parameter tells
 * the server to put the sub-resource that the parameter names in the response. Thus the caller
 * gets the comment and its sub-resources with one request.
 */
export interface GetFooterCommentParams {
  readonly 'body-format'?: PrimaryBodyRepresentationSingle;
  readonly version?: number;
  readonly 'include-properties'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-likes'?: boolean;
  readonly 'include-versions'?: boolean;
  readonly 'include-version'?: boolean;
}

/**
 * The query parameters for `GET /inline-comments/{comment-id}`. Each `include-*` parameter tells
 * the server to put the sub-resource that the parameter names in the response. Thus the caller
 * gets the comment and its sub-resources with one request.
 */
export interface GetInlineCommentParams {
  readonly 'body-format'?: PrimaryBodyRepresentationSingle;
  readonly version?: number;
  readonly 'include-properties'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-likes'?: boolean;
  readonly 'include-versions'?: boolean;
  readonly 'include-version'?: boolean;
}

/** The query parameters for `GET /footer-comments/{id}/children`. */
export interface ListFooterCommentChildrenParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** A child (reply) entry that `GET /footer-comments/{id}/children` returns. */
export interface FooterCommentChild {
  readonly id: string;
  readonly status?: string;
  readonly title?: string;
  readonly parentCommentId?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  readonly _links?: Record<string, string>;
}

/** The response shape for `GET /footer-comments/{id}/likes/count`. */
export interface FooterCommentLikeCount {
  readonly count: number;
}

/** A like entry that `GET /footer-comments/{id}/likes/users` returns. */
export interface FooterCommentLike {
  readonly accountId?: string;
}

/** The query parameters for `GET /footer-comments/{id}/likes/users`. */
export interface ListFooterCommentLikeUsersParams {
  readonly cursor?: string;
  readonly limit?: number;
}

/** An entry for a permitted operation. `GET /footer-comments/{id}/operations` returns it. */
export interface FooterCommentOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /footer-comments/{id}/operations`. */
export interface FooterCommentOperationsResponse {
  readonly operations?: readonly FooterCommentOperation[];
}

/** The query parameters for `GET /footer-comments/{id}/versions`. */
export interface ListFooterCommentVersionsParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: VersionSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** A version summary that `GET /footer-comments/{id}/versions` returns. */
export interface FooterCommentVersionSummary {
  readonly number?: number;
  readonly message?: string;
  readonly minorEdit?: boolean;
  readonly authorId?: string;
  readonly createdAt?: string;
}

/**
 * The detailed version response shape of
 * `GET /footer-comments/{id}/versions/{version-number}`.
 *
 * The response in the OpenAPI spec is `DetailedVersion`. This module exports it again as this
 * type, for the detailed version of a footer comment. See {@link DetailedVersion}.
 */
export type FooterCommentVersionDetail = DetailedVersion;

/**
 * The sort values that the inline comment list endpoints accept (the tenant-wide list and the
 * `/children` collection of each comment). The type has the same values as the `CommentSortOrder`
 * enum in the OpenAPI spec. The default direction is ascending. For a descending sort, put `-`
 * before the value.
 */
export type InlineCommentSortOrder =
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date';

/** The parameters for tenant-wide `GET /inline-comments`. */
export interface ListInlineCommentsAllParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: InlineCommentSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /inline-comments/{id}/children`. */
export interface ListInlineCommentChildrenParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: InlineCommentSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /inline-comments/{id}/likes/users`. */
export interface ListInlineCommentLikeUsersParams {
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /inline-comments/{id}/versions`. */
export interface ListInlineCommentVersionsParams {
  readonly 'body-format'?: PrimaryBodyRepresentation;
  readonly sort?: VersionSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * The request body of `PUT /inline-comments/{id}`. It extends the shared
 * {@link UpdateCommentData} shape with an optional `resolved` property. The inline comment
 * endpoint resolves or unresolves an inline thread (spec: `UpdateInlineCommentModel`).
 * Footer comments do not have this property and continue to use {@link UpdateCommentData}.
 */
export interface UpdateInlineCommentData extends UpdateCommentData {
  readonly resolved?: boolean;
}

/**
 * The response shape for `GET /inline-comments/{id}/likes/count`. The endpoint returns a
 * `{ count }` object with no wrapper. The SDK does not change this shape.
 */
export interface InlineCommentLikesCount {
  readonly count?: number;
}

/**
 * An entry that `GET /inline-comments/{id}/likes/users` returns. The endpoint returns Atlassian
 * account IDs. The OpenAPI spec shows only the `accountId` property. Callers should think of the
 * shape as forward-compatible.
 */
export interface InlineCommentLikeUser {
  readonly accountId?: string;
}

/** An entry for a permitted operation. `GET /inline-comments/{id}/operations` returns it. */
export interface InlineCommentOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /inline-comments/{id}/operations`. */
export interface InlineCommentOperationsResponse {
  readonly operations?: readonly InlineCommentOperation[];
}
