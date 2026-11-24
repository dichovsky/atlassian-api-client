import type {
  CommentSortOrder,
  CommentStatus,
  ContentSortOrder,
  CustomContentSortOrder,
  InlineCommentResolutionStatus,
  ConfluenceVersion,
  ContentBody,
  RedactBlogPostData,
  RedactBlogPostResponse,
} from './common.js';

/**
 * The content status enum of a Confluence page. The type has the same values as the OpenAPI
 * `ContentStatus` schema. The `status` property of `Page` uses this type. The `status` filter of
 * the endpoints that get a list of pages or one page also uses it.
 */
export type PageContentStatus =
  | 'current'
  | 'draft'
  | 'archived'
  | 'historical'
  | 'trashed'
  | 'deleted'
  | 'any';

/** The status filters that `GET /pages/{id}` accepts. They are for this endpoint only. */
export type PageLookupStatus =
  | 'current'
  | 'archived'
  | 'trashed'
  | 'deleted'
  | 'historical'
  | 'draft';

/**
 * The sort values that `GET /pages` accepts. The type has the same values as the OpenAPI
 * `PageSortOrder` enum. The default direction is ascending. For descending, put `-` before the
 * value.
 */
export type ListPagesSortOrder =
  | 'id'
  | '-id'
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date'
  | 'title'
  | '-title';

/**
 * The representation of the request body that `POST /pages` and `PUT /pages/{id}` accept. The
 * type has the same values as the OpenAPI `PageBodyWrite.representation` enum.
 */
export type PageBodyWriteRepresentation = 'storage' | 'atlas_doc_format' | 'wiki';

/** The flat body shape that the current `PageCreateRequest` contract accepts. */
export interface PageBodyWrite {
  readonly representation: PageBodyWriteRepresentation;
  readonly value: string;
  readonly storage?: never;
  readonly atlas_doc_format?: never;
  readonly wiki?: never;
}

/**
 * The nested body shape of the request that creates a Confluence page. The shape accepts one
 * representation key, and only one. This rule agrees with the OpenAPI `PageNestedBodyWrite`
 * description.
 */
export type PageNestedBodyWrite =
  | {
      readonly storage: PageBodyWrite;
      readonly atlas_doc_format?: never;
      readonly wiki?: never;
      readonly representation?: never;
      readonly value?: never;
    }
  | {
      readonly storage?: never;
      readonly atlas_doc_format: PageBodyWrite;
      readonly wiki?: never;
      readonly representation?: never;
      readonly value?: never;
    }
  | {
      readonly storage?: never;
      readonly atlas_doc_format?: never;
      readonly wiki: PageBodyWrite;
      readonly representation?: never;
      readonly value?: never;
    };

/**
 * A Confluence page. The interface has the properties of the `PageBulk` schema and of the
 * `PageSingle` schema.
 */
export interface Page {
  readonly id: string;
  readonly status: PageContentStatus;
  readonly title: string;
  readonly spaceId: string;
  readonly parentId?: string;
  readonly parentType?: string;
  readonly position?: number | null;
  readonly authorId?: string;
  readonly ownerId?: string | null;
  /** The account ID of the previous owner. The value is null if there is no previous owner. */
  readonly lastOwnerId?: string | null;
  /** The subtype of the page, for example `'live'` for live docs. */
  readonly subtype?: string | null;
  readonly createdAt?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  /**
   * If true, the current user has favorited this page.
   * Only `PageSingle` has this property.
   */
  readonly isFavoritedByCurrentUser?: boolean;
  readonly _links?: Record<string, string>;
}

/** The parameters of `GET /pages`, which gets one page of Confluence pages. */
export interface ListPagesParams {
  /**
   * A filter by one or more Confluence page IDs. The type of this parameter in the spec is
   * type:array. The request sends one `id` parameter for each value.
   */
  readonly id?: readonly string[];
  readonly spaceId?: string;
  readonly title?: string;
  /**
   * A status filter. The type of this parameter in the spec is `type:array`. The client puts the
   * values in the URL path, with one query parameter for each value. The property accepts one value
   * or an array.
   */
  readonly status?: PageContentStatus | readonly PageContentStatus[];
  /**
   * A subtype filter. The value `'live'` gets only live docs. The value `'page'` gets standard
   * pages. If the caller gives no value, the request gets all subtypes.
   */
  readonly subtype?: 'live' | 'page';
  readonly sort?: ListPagesSortOrder;
  /** The primary body representation that the response contains. */
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters of `GET /pages/{id}`, which gets one Confluence page. */
export interface GetPageParams {
  /** The primary body representation that the server returns. */
  readonly 'body-format'?:
    | 'storage'
    | 'atlas_doc_format'
    | 'view'
    | 'export_view'
    | 'anonymous_export_view'
    | 'styled_view'
    | 'editor';
  /** If true, the server returns the draft version of the page and not the current version. */
  readonly 'get-draft'?: boolean;
  /**
   * A status filter for the page. The type of this parameter in the spec is `type:array`. The
   * client puts the values in the URL path, with one query parameter for each value. The property
   * accepts one value or an array.
   */
  readonly status?: PageLookupStatus | readonly PageLookupStatus[];
  readonly version?: number;
  /** If true, the server puts at most 50 labels in the response. */
  readonly 'include-labels'?: boolean;
  /** If true, the server puts at most 50 content properties in the response. */
  readonly 'include-properties'?: boolean;
  /** If true, the server puts the permitted operations in the response. */
  readonly 'include-operations'?: boolean;
  /** If true, the server puts at most 50 likes in the response. */
  readonly 'include-likes'?: boolean;
  /** If true, the server puts at most 50 versions in the response. */
  readonly 'include-versions'?: boolean;
  /**
   * If true, the server puts the current version object in the response. The server default is
   * true.
   */
  readonly 'include-version'?: boolean;
  /** If true, the response shows if the current user has favorited the page. */
  readonly 'include-favorited-by-current-user-status'?: boolean;
  /** If true, the server puts the web resources (CSS/JS) in the response. */
  readonly 'include-webresources'?: boolean;
  /** If true, the server puts the collaborators in the response. */
  readonly 'include-collaborators'?: boolean;
  /** If true, the server puts at most 50 direct children in the response. */
  readonly 'include-direct-children'?: boolean;
}

/** The query parameters of `POST /pages`, which creates a Confluence page. */
export interface CreatePageParams {
  /** If true, the server tags the page as embedded and creates it in NCS. */
  readonly embedded?: boolean;
  /** If true, only the creator can access the new page. */
  readonly private?: boolean;
  /**
   * If true, the server creates the page outside the homepage tree of the space. This property
   * and `parentId` cannot be in the same request.
   */
  readonly 'root-level'?: boolean;
}

/**
 * A backward-compatible shape of the request that creates a page. The shape makes the title
 * necessary. The type stays an interface, so that extension and declaration merging in the code
 * of a caller continue to work.
 */
export interface CreatePageData {
  readonly spaceId: string;
  readonly title: string;
  readonly parentId?: string;
  readonly status?: 'current' | 'draft';
  /**
   * The value `'live'` creates a live doc. If the caller gives no value, the server creates a
   * standard page. The spec allows only `'live'` as a value.
   */
  readonly subtype?: 'live';
  readonly body?: {
    readonly representation: PageBodyWriteRepresentation;
    readonly value: string;
  };
}

interface CreatePageRequestBase {
  readonly spaceId: string;
  readonly parentId?: string;
  readonly subtype?: 'live';
  readonly body?: PageBodyWrite | PageNestedBodyWrite;
}

/**
 * The accurate current request union for `POST /pages`. A title is necessary for the default
 * status or the current status. A title is optional if the request creates a draft. Values of
 * `CreatePageData` continue to be assignable to this wider input of the resource method.
 */
export type CreatePageRequest =
  | (CreatePageRequestBase & { readonly status: 'draft'; readonly title?: string })
  | (CreatePageRequestBase & { readonly status?: 'current'; readonly title: string });

/**
 * The request body of `PUT /pages/{id}`, which updates a Confluence page.
 * The spec makes the `body` property necessary. The `required` array of the
 * `PageUpdateRequest` schema lists `id`, `status`, `title`, `body`, `version`.
 */
export interface UpdatePageData {
  readonly id: string;
  readonly title: string;
  readonly status: 'current' | 'draft';
  readonly version: { readonly number: number; readonly message?: string };
  readonly body: {
    readonly representation: PageBodyWriteRepresentation;
    readonly value: string;
  };
  /**
   * The ID of the space that contains the page.
   * At this time, you cannot move a page to a different space.
   */
  readonly spaceId?: string;
  /**
   * The ID of the parent content.
   * A caller can use this property to move the page to a different parent in the same space.
   */
  readonly parentId?: string;
  /**
   * The account ID of the page owner.
   * A caller can use this property to change the owner of the page to a different user.
   */
  readonly ownerId?: string;
}

/** The parameters of the request that deletes a Confluence page. */
export interface DeletePageParams {
  readonly purge?: boolean;
  readonly draft?: boolean;
}

/** An ancestor entry that `GET /pages/{id}/ancestors` returns. */
export interface PageAncestor {
  readonly id: string;
  readonly type?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
}

/**
 * The response shape for `GET /pages/{id}/ancestors`.
 *
 * The spec puts the result in `MultiEntityResult<Ancestor>`, which includes a `_links` object.
 * Ancestor pagination uses a cursor. The cursor is in `_links.next`.
 */
export interface PageAncestorsResponse {
  readonly results: readonly PageAncestor[];
  readonly _links?: Record<string, string>;
}

/** The parameters of the request that gets the ancestors of a Confluence page. */
export interface ListPageAncestorsParams {
  readonly limit?: number;
}

/** A descendant entry that `GET /pages/{id}/descendants` returns. */
export interface PageDescendant {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly parentId?: string;
  readonly depth?: number;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the descendants of a Confluence page. The request uses
 * cursor pagination.
 */
export interface ListPageDescendantsParams {
  readonly limit?: number;
  readonly depth?: number;
  readonly cursor?: string;
}

/** A direct child entry that `GET /pages/{id}/direct-children` returns. */
export interface PageChild {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the direct children of a Confluence page.
 *
 * The sort values come from the shared `ContentSortOrder` enum. The package also uses this enum
 * for `/databases/{id}/direct-children` and `/folders/{id}/direct-children`.
 */
export interface ListPageDirectChildrenParams {
  readonly limit?: number;
  readonly cursor?: string;
  readonly sort?: ContentSortOrder;
}

/**
 * The sort values that `GET /pages/{id}/children` accepts. The type has the same values as the
 * OpenAPI `ChildPageSortOrder` enum. The type has fewer values than `ContentSortOrder`. It has no
 * `title` value.
 */
export type ChildPageSortOrder =
  | 'created-date'
  | '-created-date'
  | 'id'
  | '-id'
  | 'child-position'
  | '-child-position'
  | 'modified-date'
  | '-modified-date';

/** A child-page entry that `GET /pages/{id}/children` returns. */
export interface ChildPage {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly spaceId?: string;
  readonly childPosition?: number | null;
}

/**
 * The parameters of the request that gets the child pages of a Confluence page. The request uses
 * cursor pagination.
 */
export interface ListChildPagesParams {
  readonly cursor?: string;
  readonly limit?: number;
  readonly sort?: ChildPageSortOrder;
}

/**
 * The parameters for `GET /pages/{id}/custom-content`. The server makes the `type` filter
 * necessary.
 */
export interface ListPageCustomContentParams {
  readonly type: string;
  readonly sort?: CustomContentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
  readonly 'body-format'?: 'raw' | 'storage' | 'atlas_doc_format';
}

/** The parameters for `GET /pages/{id}/classification-level`. */
export interface GetPageClassificationLevelParams {
  readonly status?: 'current' | 'draft' | 'archived';
}

/**
 * The request body of `PUT /pages/{id}/classification-level`.
 *
 * The shape is the same as the shape of the blog post variant. Unlike the database variant,
 * `status` accepts `current` and `draft`. The endpoint for a page can update the classification
 * of the draft independently of the published page.
 */
export interface UpdatePageClassificationLevelData {
  readonly id: string;
  readonly status: 'current' | 'draft';
}

/**
 * The request body of `POST /pages/{id}/classification-level/reset`.
 * The `status` property accepts `current` or `draft`. The request sets the classification to the
 * space-level default for the revision that the caller selects.
 */
export interface ResetPageClassificationLevelData {
  readonly status: 'current' | 'draft';
}

/** The response shape for `GET /pages/{id}/likes/count`. */
export interface PageLikesCount {
  readonly count?: number;
}

/** An entry that `GET /pages/{id}/likes/users` returns (Atlassian `Like` schema). */
export interface PageLikeUser {
  readonly accountId?: string;
}

/** The parameters for `GET /pages/{id}/likes/users`. */
export interface ListPageLikeUsersParams {
  readonly cursor?: string;
  readonly limit?: number;
}

/** An entry for a permitted operation. `GET /pages/{id}/operations` returns it. */
export interface PageOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /pages/{id}/operations`. */
export interface PageOperationsResponse {
  readonly operations?: readonly PageOperation[];
}

/**
 * The request body of `POST /pages/{id}/redact`. The type is an alias for the shared redaction
 * type.
 */
export type RedactPageData = RedactBlogPostData;

/**
 * The response of `POST /pages/{id}/redact`. The type is an alias for the shared redaction
 * response type.
 */
export type RedactPageResponse = RedactBlogPostResponse;

/**
 * The request body of `PUT /pages/{id}/title`.
 *
 * The server makes the two properties necessary. The `status` property selects the revision that
 * the title update applies to: the `current` (published) revision or the `draft` revision.
 * Optimistic concurrency is **not** necessary for the title PUT request. The request has no
 * `version.number` property, unlike the full page `update`.
 */
export interface UpdatePageTitleData {
  readonly status: 'current' | 'draft';
  readonly title: string;
}

/** The parameters for `GET /pages/{id}/footer-comments`. */
export interface ListPageFooterCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly status?: CommentStatus | readonly CommentStatus[];
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /pages/{id}/inline-comments`. */
export interface ListPageInlineCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly status?: CommentStatus | readonly CommentStatus[];
  readonly 'resolution-status'?:
    | InlineCommentResolutionStatus
    | readonly InlineCommentResolutionStatus[];
  readonly sort?: CommentSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}
