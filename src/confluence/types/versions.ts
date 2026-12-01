import type { VersionSortOrder } from './common.js';
export type { DetailedVersion } from './comments.js';

/**
 * A versioned entity that a Confluence page version item or a blog post version item references.
 * The type has the same shape as the OpenAPI `VersionedEntity` schema.
 */
export interface VersionedEntity {
  readonly title?: string;
  readonly id?: string;
  readonly body?: {
    readonly storage?: { readonly representation?: string; readonly value?: string };
    readonly atlas_doc_format?: { readonly representation?: string; readonly value?: string };
  };
}

/**
 * One Confluence page version item. It is an item in the `results` array that
 * `GET /pages/{id}/versions` returns. The type has the same shape as the OpenAPI `PageVersion`
 * schema. It adds a `page` sub-object to the properties of the base `Version`. The sub-object has
 * the title and the ID of the Confluence page, and the optional body in the requested format.
 */
export interface PageVersion {
  readonly number: number;
  readonly message?: string;
  readonly minorEdit?: boolean;
  readonly authorId?: string;
  readonly createdAt?: string;
  /** The entity of the Confluence page in this version. */
  readonly page?: VersionedEntity;
}

/**
 * One blog post version item. It is an item in the `results` array that
 * `GET /blogposts/{id}/versions` returns. The type has the same shape as the OpenAPI
 * `BlogPostVersion` schema. It adds a `blogpost` sub-object to the properties of the base
 * `Version`.
 */
export interface BlogPostVersionItem {
  readonly number: number;
  readonly message?: string;
  readonly minorEdit?: boolean;
  readonly authorId?: string;
  readonly createdAt?: string;
  /** The entity of the blog post in this version. */
  readonly blogpost?: VersionedEntity;
}

/**
 * An alias of {@link PageVersion}. The package keeps it for backwards compatibility.
 * @deprecated Use {@link PageVersion} for the responses of `listForPage` and `listAllForPage`.
 * Use {@link DetailedVersion} for the responses of `getForPage` and `getForBlogPost`.
 */
export type ContentVersion = PageVersion;

/**
 * The parameters for the requests that get the versions of a Confluence page
 * (`GET /pages/{id}/versions`).
 */
export interface ListVersionsParams {
  /**
   * The format of the body that the server includes in the `page.body` property of each version
   * item.
   * The type has the same values as `PrimaryBodyRepresentation` (`storage` or
   * `atlas_doc_format`).
   */
  readonly 'body-format'?: 'storage' | 'atlas_doc_format';
  /** The sort order of the versions. The default is ascending order by modified date. */
  readonly sort?: VersionSortOrder;
  readonly limit?: number;
  readonly cursor?: string;
}
