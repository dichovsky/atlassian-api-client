import type {
  AttachmentSortOrder,
  AttachmentStatus,
  CommentSortOrder,
  ConfluenceVersion,
  ContentBody,
  ContentProperty,
  Label,
  LabelPrefix,
  LabelSortOrder,
  VersionSortOrder,
} from './common.js';

/**
 * A Confluence attachment. The list endpoints return the `AttachmentBulk` schema.
 * `GET /attachments/{id}` returns the `AttachmentSingle` schema. This type models these two
 * schemas. If the request sets the `include-*` query parameters, the response contains the
 * nested envelopes.
 */
export interface Attachment {
  readonly id: string;
  readonly status: string;
  readonly title: string;
  readonly createdAt?: string;
  readonly mediaType?: string;
  readonly mediaTypeDescription?: string;
  readonly comment?: string;
  readonly fileId?: string;
  readonly fileSize?: number;
  readonly webuiLink?: string;
  readonly downloadLink?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly customContentId?: string;
  readonly version?: ConfluenceVersion;
  /** The response includes this property if the request has `include-labels=true`. */
  readonly labels?: AttachmentNestedEnvelope<Label>;
  /** The response includes this property if the request has `include-properties=true`. */
  readonly properties?: AttachmentNestedEnvelope<ContentProperty>;
  /** The response includes this property if the request has `include-operations=true`. */
  readonly operations?: AttachmentNestedEnvelope<AttachmentOperation>;
  /** The response includes this property if the request has `include-versions=true`. */
  readonly versions?: AttachmentNestedEnvelope<ConfluenceVersion>;
  readonly _links?: Record<string, string>;
}

/**
 * The envelope for the nested sub-resources on `AttachmentSingle` (`labels`, `properties`,
 * `operations`, `versions`). It has the same shape as the combination of the OpenAPI
 * `OptionalFieldMeta` and `OptionalFieldLinks` schemas.
 */
export interface AttachmentNestedEnvelope<T> {
  readonly results?: readonly T[];
  readonly meta?: { readonly hasMore?: boolean; readonly cursor?: string };
  readonly _links?: { readonly self?: string };
}

/** An operation entry that the nested `operations` envelope contains. */
export interface AttachmentOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/**
 * The parameters of the request that gets one page of the attachments of a Confluence page or a
 * blog post.
 */
export interface ListAttachmentsParams {
  readonly sort?: AttachmentSortOrder;
  readonly status?: AttachmentStatus | readonly AttachmentStatus[];
  readonly limit?: number;
  readonly cursor?: string;
  readonly mediaType?: string;
  readonly filename?: string;
}

/**
 * The query parameters for `GET /attachments/{id}`. Each `include-*` parameter tells the server
 * to put the sub-resource that the parameter names in the `AttachmentSingle` response. Thus the
 * caller gets the attachment and its sub-resources with one request. The `version` parameter
 * specifies the attachment version of the response. The default is the newest version.
 */
export interface GetAttachmentParams {
  readonly version?: number;
  readonly 'include-labels'?: boolean;
  readonly 'include-properties'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-versions'?: boolean;
  /**
   * The server default is `true`. If you set this to `false`, the server does not put the
   * `version` property in the response.
   */
  readonly 'include-version'?: boolean;
  readonly 'include-collaborators'?: boolean;
}

/**
 * The query parameters for `DELETE /attachments/{id}`. If the request has `purge=true`, the
 * server deletes a trashed attachment permanently. The default is a soft delete, which only marks
 * the attachment as trashed.
 */
export interface DeleteAttachmentParams {
  readonly purge?: boolean;
}

/**
 * The parameters for `GET /attachments` (the tenant-wide attachment list).
 *
 * The `status` parameter accepts one value or a non-empty array. The type of this parameter in
 * the OpenAPI spec is `array`. Thus the SDK sends one query parameter for each value, and does not
 * put commas between the values in one parameter. The other filters (`mediaType`, `filename`)
 * are scalar. The `sort` parameter accepts only values of the `AttachmentSortOrder` enum.
 */
export interface ListAllAttachmentsParams {
  readonly sort?: AttachmentSortOrder;
  readonly cursor?: string;
  readonly status?: AttachmentStatus | readonly AttachmentStatus[];
  readonly mediaType?: string;
  readonly filename?: string;
  readonly limit?: number;
}

/** The parameters of the request that gets one page of the versions of an attachment. */
export interface ListAttachmentVersionsParams {
  readonly sort?: VersionSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The OpenAPI `AttachmentVersion` schema. All properties are optional, because the v2 list
 * endpoint does not always return the properties that the endpoint for one version returns.
 */
export interface AttachmentVersion {
  readonly number?: number;
  readonly message?: string;
  readonly minorEdit?: boolean;
  readonly authorId?: string;
  readonly createdAt?: string;
  /** The attachment that has this version, as a summary of its title, ID, and body. */
  readonly attachment?: AttachmentVersionedEntity;
}

/** The OpenAPI `VersionedEntity` schema: a short summary of the attachment that has the version. */
export interface AttachmentVersionedEntity {
  readonly id?: string;
  readonly title?: string;
  readonly body?: ContentBody;
}

/**
 * The detailed version of an attachment.
 * `GET /attachments/{id}/versions/{version-number}` returns it.
 */
export interface AttachmentDetailedVersion extends AttachmentVersion {
  readonly contentTypeModified?: boolean;
  readonly collaborators?: readonly string[];
  readonly prevVersion?: number;
  readonly nextVersion?: number;
}

/** The parameters of the request that gets one page of the footer comments on an attachment. */
export interface ListAttachmentFooterCommentsParams {
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly sort?: CommentSortOrder;
  readonly version?: number;
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * A footer comment on an attachment.
 * This is the OpenAPI `AttachmentCommentModel` schema. It is like {@link FooterComment}, but the
 * comment is on an attachment and not on a Confluence page or a blog post.
 */
export interface AttachmentFooterComment {
  readonly id?: string;
  readonly status?: string;
  readonly title?: string;
  readonly body?: ContentBody;
  readonly version?: ConfluenceVersion;
  readonly _links?: Record<string, string>;
}

/** The parameters of the request that gets one page of the labels on an attachment. */
export interface ListAttachmentLabelsParams {
  readonly prefix?: LabelPrefix;
  readonly sort?: LabelSortOrder;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The response shape for `GET /attachments/{id}/operations`. */
export interface AttachmentOperationsResponse {
  readonly operations?: readonly { readonly operation?: string; readonly targetType?: string }[];
}

/** The parameters of the request that downloads an attachment thumbnail. */
export interface GetAttachmentThumbnailParams {
  readonly width?: number;
  readonly height?: number;
  readonly version?: number;
}

/**
 * One attachment entry from the Confluence REST v1 upload endpoint
 * (`POST /wiki/rest/api/content/{pageId}/child/attachment`).
 *
 * The v1 response has more properties than the v2 `Attachment` shape. This interface has only
 * the minimum properties that are necessary to identify the created attachment.
 * B1067 tracks the follow-up task for the full response model.
 */
export interface UploadAttachmentResultItem {
  readonly id: string;
  readonly title?: string;
  readonly type?: string;
  readonly status?: string;
  readonly metadata?: {
    readonly mediaType?: string;
    readonly comment?: string;
    readonly labels?: { readonly results?: readonly { readonly name?: string }[] };
  };
  readonly extensions?: {
    readonly mediaType?: string;
    readonly fileSize?: number;
    readonly comment?: string;
    readonly mediaTypeDescription?: string;
    readonly fileId?: string;
    readonly collectionName?: string;
  };
  readonly _links?: Record<string, string>;
}

/**
 * The response that {@link AttachmentsResource.upload} returns. It has the same shape as the v1
 * `POST /wiki/rest/api/content/{id}/child/attachment` response envelope.
 * The `results` array contains one entry for each uploaded file (usually one).
 */
export interface UploadAttachmentResult {
  readonly results: readonly UploadAttachmentResultItem[];
  readonly start?: number;
  readonly limit?: number;
  readonly size?: number;
  readonly _links?: Record<string, string>;
}
