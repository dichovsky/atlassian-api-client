import type {
  AttachmentSortOrder,
  AttachmentStatus,
  CommentSortOrder,
  ConfluenceVersion,
  ContentBody,
  ContentProperty,
  CustomContentSortOrder,
  Label,
  LabelPrefix,
  LabelSortOrder,
  VersionSortOrder,
} from './common.js';

/**
 * The body formats for `GET /custom-content` and `GET /custom-content/{id}/versions`. The type is
 * the `CustomContentBodyRepresentation` enum of the spec.
 */
export type CustomContentBodyRepresentation = 'raw' | 'storage' | 'atlas_doc_format';

/**
 * The extended set of body formats. Only `GET /custom-content/{id}` accepts this full set. The type
 * is the `CustomContentBodyRepresentationSingle` enum of the spec. It adds the read-only `view`,
 * `export_view`, and `anonymous_export_view` projections.
 */
export type CustomContentBodyRepresentationSingle =
  | CustomContentBodyRepresentation
  | 'view'
  | 'export_view'
  | 'anonymous_export_view';

/**
 * The envelope for the sub-resources of `CustomContent` (`labels`, `properties`, `operations`,
 * `versions`). The server includes a sub-resource in the item if its `include-*` query flag is set
 * on `GET /custom-content/{id}`. The interface has the same shape as the OpenAPI
 * `OptionalFieldMeta` + `OptionalFieldLinks` pair.
 */
export interface CustomContentNestedEnvelope<T> {
  readonly results?: readonly T[];
  readonly meta?: { readonly hasMore?: boolean; readonly cursor?: string };
  readonly _links?: { readonly self?: string };
}

/**
 * A Confluence Custom Content item. The interface has the same shape as `CustomContentSingle` in
 * the v2 spec.
 */
export interface CustomContent {
  readonly id: string;
  readonly type: string;
  readonly status: string;
  readonly title?: string;
  readonly spaceId?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  /** The server sets this property if the containing entity is a different custom content item. */
  readonly customContentId?: string;
  readonly authorId?: string;
  readonly createdAt?: string;
  readonly version?: ConfluenceVersion;
  readonly body?: ContentBody;
  /** The server includes this property if `include-labels=true`. */
  readonly labels?: CustomContentNestedEnvelope<Label>;
  /** The server includes this property if `include-properties=true`. */
  readonly properties?: CustomContentNestedEnvelope<ContentProperty>;
  /** The server includes this property if `include-operations=true`. */
  readonly operations?: CustomContentNestedEnvelope<CustomContentOperation>;
  /** The server includes this property if `include-versions=true`. */
  readonly versions?: CustomContentNestedEnvelope<ConfluenceVersion>;
  readonly _links?: Record<string, string>;
}

/**
 * The parameters for `GET /custom-content`.
 *
 * The keys in the request are in kebab-case where the spec uses kebab-case (`space-id`). The SDK
 * sends each key as the spec gives it and does not change it to camel case. The Confluence server
 * ignores unknown keys and gives no error. Because of this, a key that is different from the spec
 * gives empty results and no error.
 */
export interface ListCustomContentParams {
  /**
   * The custom-content type key. The spec makes this property necessary. If it is missing,
   * `list`/`listAll` throw an error.
   */
  readonly type?: string;
  /**
   * A filter for one or more IDs. The spec has `type: array`. The SDK sends one `id` parameter for
   * each value.
   */
  readonly id?: string | readonly (string | number)[];
  /**
   * A filter for one or more space IDs. The spec has `type: array`. The SDK sends one `space-id`
   * parameter for each value.
   */
  readonly 'space-id'?: string | readonly (string | number)[];
  readonly sort?: CustomContentSortOrder;
  readonly 'body-format'?: CustomContentBodyRepresentation;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The parameters for `GET /custom-content/{id}`. Each `include-*` flag adds its sub-resource to the
 * response envelope. By default, the request does not contain these flags. The `include-version`
 * flag (singular) includes the current version object. The server includes it by default. It is
 * different from `include-versions`, which includes at most 50 versions.
 */
export interface GetCustomContentParams {
  readonly 'body-format'?: CustomContentBodyRepresentationSingle;
  readonly version?: number;
  readonly 'include-labels'?: boolean;
  readonly 'include-properties'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-versions'?: boolean;
  readonly 'include-version'?: boolean;
  readonly 'include-collaborators'?: boolean;
}

/**
 * The parameters for `DELETE /custom-content/{id}`. `purge=true` permanently deletes an item that
 * is in the trash. The server returns 400 if the item is not in `trashed` status.
 */
export interface DeleteCustomContentParams {
  readonly purge?: boolean;
}

/**
 * The request body for `POST /custom-content`. The v2 spec makes `body`, `title`, and `type`
 * necessary. The server does not accept more than one of the containers (`spaceId`, `pageId`,
 * `blogPostId`, `customContentId`) in a request. Give the container that is for the parent entity.
 */
export interface CreateCustomContentData {
  readonly type: string;
  readonly title: string;
  readonly body: CustomContentBodyWrite | CustomContentNestedBodyWrite;
  readonly status?: 'current' | 'draft';
  readonly spaceId?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly customContentId?: string;
}

/**
 * The request body for `PUT /custom-content/{id}`. The v2 spec makes `id`, `body`, `status`,
 * `title`, `type`, and `version` necessary. The `status` property can be only the literal
 * `'current'`. This endpoint cannot update drafts.
 */
export interface UpdateCustomContentData {
  readonly id: string;
  readonly type: string;
  readonly status: 'current';
  readonly title: string;
  readonly body: CustomContentBodyWrite | CustomContentNestedBodyWrite;
  readonly version: { readonly number: number; readonly message?: string };
  readonly spaceId?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly customContentId?: string;
}

/**
 * The flat body envelope for create/update. The interface is the `CustomContentBodyWrite` schema
 * of the spec.
 */
export interface CustomContentBodyWrite {
  readonly representation: CustomContentBodyRepresentation;
  readonly value: string;
}

/**
 * The nested body envelope for create/update. The interface is the `CustomContentNestedBodyWrite`
 * schema of the spec. You should set one of `storage`, `atlas_doc_format`, or `raw`, and no other.
 */
export interface CustomContentNestedBodyWrite {
  readonly storage?: CustomContentBodyWrite;
  readonly atlas_doc_format?: CustomContentBodyWrite;
  readonly raw?: CustomContentBodyWrite;
}

/** The parameters for `GET /custom-content/{id}/attachments`. */
export interface ListCustomContentAttachmentsParams {
  readonly sort?: AttachmentSortOrder;
  readonly cursor?: string;
  readonly status?: AttachmentStatus | readonly AttachmentStatus[];
  readonly mediaType?: string;
  readonly filename?: string;
  readonly limit?: number;
}

/** The parameters for `GET /custom-content/{id}/footer-comments`. */
export interface ListCustomContentFooterCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly cursor?: string;
  readonly limit?: number;
  readonly sort?: CommentSortOrder;
}

/** The parameters for `GET /custom-content/{id}/labels`. */
export interface ListCustomContentLabelsParams {
  readonly prefix?: LabelPrefix;
  readonly sort?: LabelSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters for `GET /custom-content/{custom-content-id}/versions`. */
export interface ListCustomContentVersionsParams {
  readonly 'body-format'?: CustomContentBodyRepresentation;
  readonly cursor?: string;
  readonly limit?: number;
  readonly sort?: VersionSortOrder;
}

/**
 * The sort values that `GET /custom-content/{id}/children` accepts. The type has the same values
 * as the closed `ChildCustomContentSortOrder` enum of the spec.
 */
export type ChildCustomContentSortOrder =
  | 'id'
  | '-id'
  | 'created-date'
  | '-created-date'
  | 'modified-date'
  | '-modified-date';

/** The parameters for `GET /custom-content/{id}/children`. */
export interface ListCustomContentChildrenParams {
  readonly cursor?: string;
  readonly limit?: number;
  readonly sort?: ChildCustomContentSortOrder;
}

/**
 * A child custom content entry that `GET /custom-content/{id}/children` returns. The interface has
 * the same shape as the `ChildCustomContent` schema in the v2 OpenAPI spec. The server returns only
 * the subset of properties that this interface lists. The response has no body, version, or
 * authoring metadata.
 */
export interface CustomContentChild {
  readonly id?: string;
  /**
   * The value can be only `current` / `archived`. The spec schema
   * `OnlyArchivedAndCurrentContentStatus` gives this limit.
   */
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
}

/** A permitted operation entry that `GET /custom-content/{id}/operations` returns. */
export interface CustomContentOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The shape of the response for `GET /custom-content/{id}/operations`. */
export interface CustomContentOperationsResponse {
  readonly operations?: readonly CustomContentOperation[];
}
