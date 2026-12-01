import type {
  AttachmentSortOrder,
  BlogPostSortOrder,
  LabelPrefix,
  LabelSortOrder,
  PageSortOrder,
} from './common.js';

/** The parameters of the request that gets the labels of a Confluence page or a blog post. */
export interface ListLabelsParams {
  readonly prefix?: LabelPrefix;
  readonly sort?: LabelSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * The parameters for `GET /labels`. The request gets labels from all of the tenant. It can filter
 * the labels by label ID and by prefix. The spec type of the two filters is `type: array`, so the
 * request sends one parameter for each value. A caller can give one string or an array. The
 * resource uses `appendScalarOrArrayParam` to serialize the value (one value or `?id=a&id=b`).
 */
export interface ListAllLabelsParams {
  readonly 'label-id'?: string | readonly (string | number)[];
  readonly prefix?: string | readonly string[];
  readonly sort?: LabelSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /labels/{id}/attachments`. */
export interface ListAttachmentsByLabelParams {
  readonly sort?: AttachmentSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /labels/{id}/blogposts`. */
export interface ListBlogPostsByLabelParams {
  /**
   * A filter by one or more space IDs. The spec type of this parameter is `type: array`, so the
   * request sends one parameter for each value. The resource uses `appendScalarOrArrayParam` to
   * send one value or more values (for example `?space-id=a&space-id=b`). The property accepts
   * one string or an array. The CLI parses `--space-id a,b` as an array.
   */
  readonly 'space-id'?: string | readonly (string | number)[];
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly sort?: BlogPostSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}

/** The parameters for `GET /labels/{id}/pages`. */
export interface ListPagesByLabelParams {
  /**
   * A filter by one or more space IDs. The spec type of this parameter is `type: array`, so the
   * request sends one parameter for each value. The resource uses `appendScalarOrArrayParam` to
   * send one value or more values (for example `?space-id=a&space-id=b`). The property accepts
   * one string or an array. The CLI parses `--space-id a,b` as an array.
   */
  readonly 'space-id'?: string | readonly (string | number)[];
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  readonly sort?: PageSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}
