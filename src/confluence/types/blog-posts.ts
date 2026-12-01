import type {
  AttachmentSortOrder,
  AttachmentStatus,
  BlogPostSortOrder,
  CommentSortOrder,
  CommentStatus,
  CustomContentSortOrder,
  InlineCommentResolutionStatus,
  LabelSortOrder,
  VersionSortOrder,
  ConfluenceVersion,
  ContentBody,
} from './common.js';

/**
 * The content status enum of a Confluence blog post. The type has the same values as the OpenAPI
 * `BlogPostContentStatus` schema.
 */
export type BlogPostContentStatus =
  | 'current'
  | 'draft'
  | 'historical'
  | 'trashed'
  | 'deleted'
  | 'any';

/**
 * The representation of the request body that `POST /blogposts` and `PUT /blogposts/{id}` accept.
 * The type has the same values as the OpenAPI `BlogPostBodyWrite.representation` enum.
 */
export type BlogPostBodyWriteRepresentation = 'storage' | 'atlas_doc_format' | 'wiki';

/**
 * A Confluence blog post. The type has the properties of the `BlogPostBulk` schema and of the
 * `BlogPostSingle` schema.
 */
export interface BlogPost {
  readonly id: string;
  readonly status: BlogPostContentStatus;
  readonly title: string;
  readonly spaceId: string;
  readonly authorId?: string;
  readonly createdAt?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  /**
   * If true, the current user has favorited this blog post.
   * Only `BlogPostSingle` has this property.
   */
  readonly isFavoritedByCurrentUser?: boolean;
  readonly _links?: Record<string, string>;
}

/** The parameters of `GET /blogposts`, which gets one page of Confluence blog posts. */
export interface ListBlogPostsParams {
  /**
   * A filter by one or more blog post IDs. The type of this parameter in the spec is type:array.
   * The SDK sends one `id` query parameter for each value.
   */
  readonly id?: readonly string[];
  readonly spaceId?: string;
  readonly title?: string;
  /**
   * A status filter. The type of this parameter in the spec is `type:array`.
   * The SDK sends one query parameter for each value.
   * The value can be `'current'`, `'deleted'`, or `'trashed'`.
   */
  readonly status?:
    | 'current'
    | 'deleted'
    | 'trashed'
    | readonly ('current' | 'deleted' | 'trashed')[];
  /** The primary body representation that the response contains. */
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly sort?: BlogPostSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The query parameters of `POST /blogposts`, which creates a Confluence blog post. */
export interface CreateBlogPostParams {
  /**
   * If `true`, the blog post is private. Only the user who creates the blog post can see and
   * edit it. The server default is `false`.
   */
  readonly private?: boolean;
}

/** The query parameters of `DELETE /blogposts/{id}`, which deletes a Confluence blog post. */
export interface DeleteBlogPostParams {
  /**
   * If `true`, the server deletes the blog post permanently. The blog post must be in the trash. If
   * not set, the server moves a blog post that is not a draft to the trash. The server deletes a
   * draft permanently.
   */
  readonly purge?: boolean;
  /** If `true`, the server deletes the draft version and not the published version. */
  readonly draft?: boolean;
}

/** The request body of `POST /blogposts`, which creates a Confluence blog post. */
export interface CreateBlogPostData {
  readonly spaceId: string;
  readonly title: string;
  readonly status?: 'current' | 'draft';
  readonly body?: {
    readonly representation: BlogPostBodyWriteRepresentation;
    readonly value: string;
  };
  /** The date on which the blog post was created, in the format `"yyyy-MM-ddTHH:mm:ss.SSSZ"`. */
  readonly createdAt?: string;
}

/**
 * The request body of `PUT /blogposts/{id}`, which updates a Confluence blog post.
 * The spec makes the `body` property necessary. The `required` array of the
 * `BlogPostUpdateRequest` schema lists `id`, `status`, `title`, `body`, `version`.
 */
export interface UpdateBlogPostData {
  readonly id: string;
  readonly title: string;
  readonly status: 'current' | 'draft';
  readonly version: { readonly number: number; readonly message?: string };
  readonly body: {
    readonly representation: BlogPostBodyWriteRepresentation;
    readonly value: string;
  };
  /**
   * The ID of the space that contains the blog post.
   * At this time, you cannot move a blog post to a different space.
   */
  readonly spaceId?: string;
  /**
   * A date that replaces the date on which the blog post was created.
   * The format is `"yyyy-MM-ddTHH:mm:ss.SSSZ"`.
   */
  readonly createdAt?: string;
}

/**
 * The primary body representation that `GET /blogposts/{id}` accepts. The type has the same
 * values as the `PrimaryBodyRepresentationSingle` enum in the spec.
 */
export type BlogPostBodyRepresentation =
  | 'storage'
  | 'atlas_doc_format'
  | 'view'
  | 'export_view'
  | 'anonymous_export_view'
  | 'styled_view'
  | 'editor';

/**
 * The status filter that `GET /blogposts/{id}` accepts. The type has the same values as the
 * `ContentStatus` array values in the spec for the requests that get one blog post.
 */
export type BlogPostLookupStatus = 'current' | 'trashed' | 'deleted' | 'historical' | 'draft';

/**
 * The parameters for `GET /blogposts/{id}`. They agree with `getBlogPostById` in the v2 OpenAPI
 * spec. Each `include-*` query parameter tells the server to put one more sub-resource in the
 * response. For a parameter that adds a list, the server returns at most 50 entries, with a
 * `_links.next` pointer for the full collection. If you do not set these parameters, the response
 * has the current version and no other sub-resource. The server includes the current version by
 * default.
 */
export interface GetBlogPostParams {
  readonly 'body-format'?: BlogPostBodyRepresentation;
  readonly 'get-draft'?: boolean;
  readonly status?: BlogPostLookupStatus | readonly BlogPostLookupStatus[];
  readonly version?: number;
  readonly 'include-labels'?: boolean;
  readonly 'include-properties'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-likes'?: boolean;
  readonly 'include-versions'?: boolean;
  readonly 'include-version'?: boolean;
  readonly 'include-favorited-by-current-user-status'?: boolean;
  readonly 'include-webresources'?: boolean;
  readonly 'include-collaborators'?: boolean;
}

/** The parameters for `GET /blogposts/{id}/attachments`. */
export interface ListBlogPostAttachmentsParams {
  readonly sort?: AttachmentSortOrder;
  readonly cursor?: string;
  readonly status?: AttachmentStatus | readonly AttachmentStatus[];
  readonly mediaType?: string;
  readonly filename?: string;
  readonly limit?: number;
}

/** The parameters for `GET /blogposts/{id}/footer-comments`. */
export interface ListBlogPostFooterCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly status?: CommentStatus | readonly CommentStatus[];
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /blogposts/{id}/inline-comments`. */
export interface ListBlogPostInlineCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly status?: CommentStatus | readonly CommentStatus[];
  readonly 'resolution-status'?:
    | InlineCommentResolutionStatus
    | readonly InlineCommentResolutionStatus[];
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /blogposts/{id}/labels`. */
export interface ListBlogPostLabelsParams {
  readonly prefix?: 'my' | 'team' | 'global' | 'system';
  readonly sort?: LabelSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The parameters for `GET /blogposts/{id}/custom-content`. The server makes the `type` filter
 * necessary.
 */
export interface ListBlogPostCustomContentParams {
  readonly type: string;
  readonly sort?: CustomContentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
  readonly 'body-format'?: 'raw' | 'storage' | 'atlas_doc_format';
}

/** The parameters for `GET /blogposts/{id}/likes/users`. */
export interface ListBlogPostLikeUsersParams {
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /blogposts/{id}/versions`. */
export interface ListBlogPostVersionsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly sort?: VersionSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /blogposts/{id}/classification-level`. */
export interface GetBlogPostClassificationLevelParams {
  readonly status?: 'current' | 'draft' | 'archived';
}

/** The response shape for `GET /blogposts/{id}/likes/count`. */
export interface BlogPostLikesCount {
  readonly count?: number;
}

/** An entry that `GET /blogposts/{id}/likes/users` returns (Atlassian `Like` schema). */
export interface BlogPostLikeUser {
  readonly accountId?: string;
}

/** An entry for a permitted operation. `GET /blogposts/{id}/operations` returns it. */
export interface BlogPostOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /blogposts/{id}/operations`. */
export interface BlogPostOperationsResponse {
  readonly operations?: readonly BlogPostOperation[];
}

/**
 * The request body of `PUT /blogposts/{id}/classification-level`.
 *
 * The `id` property is the classification level to apply. The `status` property must be
 * `"current"` or `"draft"`, as specified in the `ContentClassificationLevelUpdateRequest` spec
 * schema.
 */
export interface UpdateBlogPostClassificationLevelData {
  readonly id: string;
  readonly status: 'current' | 'draft';
}

/**
 * The request body of `POST /blogposts/{id}/classification-level/reset`.
 * The `status` property accepts `"current"` or `"draft"`, as specified in the
 * `ContentClassificationLevelDeleteRequest` spec schema.
 */
export interface ResetBlogPostClassificationLevelData {
  readonly status: 'current' | 'draft';
}
