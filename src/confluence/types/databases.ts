import type { ContentSortOrder, ConfluenceVersion } from './common.js';

/**
 * A Confluence database, which is a content item of the v2 API.
 *
 * A database is in a space. A database can have a page, a database, an embed, a folder, or a
 * whiteboard as its parent. The shape is almost the same as the shape of other hierarchical v2
 * content (`Page`, `BlogPost`). Most properties are optional, because the API does not always
 * return them. The permissions of the caller and the context of the response have an effect on
 * this.
 */
export interface Database {
  readonly id: string;
  readonly type?: string;
  readonly status?: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly parentType?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
  readonly position?: number;
  readonly authorId?: string;
  readonly ownerId?: string;
  readonly createdAt?: string;
  readonly spaceId?: string;
  readonly version?: ConfluenceVersion;
  readonly _links?: Record<string, string>;
}

/**
 * The request body of `POST /databases`, which creates a database.
 *
 * The OpenAPI spec makes only `spaceId` necessary. The properties `title` and `parentId` are
 * optional. If the caller does not give a title, the server selects a default title. If the caller
 * does not give a parent, the server puts the database below the root of the space.
 */
export interface CreateDatabaseData {
  readonly spaceId: string;
  readonly title?: string;
  readonly parentId?: string;
}

/** The query parameters of `POST /databases`, which creates a database. */
export interface CreateDatabaseParams {
  /** If true, the server creates a private database. Only the creator can see the database. */
  readonly private?: boolean;
}

/** One ancestor entry that `GET /databases/{id}/ancestors` returns. */
export interface DatabaseAncestor {
  readonly id: string;
  readonly type?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
}

/** The parameters of the request that gets the ancestors of a database. */
export interface ListDatabaseAncestorsParams {
  readonly limit?: number;
}

/**
 * The response shape for `GET /databases/{id}/ancestors`.
 *
 * The endpoint returns a `{ results }` object that contains the ancestors, **without** the
 * `_links.next` cursor. To get more ancestors, the caller sends a request to the endpoint again
 * with the ID of the highest ancestor. The caller does not use a cursor.
 */
export interface DatabaseAncestorsResponse {
  readonly results: readonly DatabaseAncestor[];
}

/** A descendant entry that `GET /databases/{id}/descendants` returns. */
export interface DatabaseDescendant {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly parentId?: string;
  readonly depth?: number;
  readonly childPosition?: number;
}

/** The parameters of the request that gets the descendants of a database. */
export interface ListDatabaseDescendantsParams {
  readonly limit?: number;
  readonly depth?: number;
  readonly cursor?: string;
}

/** A direct child entry that `GET /databases/{id}/direct-children` returns. */
export interface DatabaseChild {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
  readonly childPosition?: number;
}

/** The parameters of the request that gets the direct children of a database. */
export interface ListDatabaseChildrenParams {
  readonly limit?: number;
  readonly cursor?: string;
  readonly sort?: ContentSortOrder;
}

/** An entry for a permitted operation. `GET /databases/{id}/operations` returns it. */
export interface DatabaseOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /databases/{id}/operations`. */
export interface DatabaseOperationsResponse {
  readonly operations?: readonly DatabaseOperation[];
}

/**
 * The parameters for `GET /databases/{id}`. Each Boolean property tells the server to put one more
 * group of data in the response. If the caller does not set the properties, the response body is
 * the smallest possible.
 */
export interface GetDatabaseParams {
  readonly 'include-collaborators'?: boolean;
  readonly 'include-direct-children'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-properties'?: boolean;
}

/** The parameters of the request that gets the content properties of a database. */
export interface ListDatabasePropertiesParams {
  readonly key?: string;
  readonly sort?: 'key' | '-key';
  readonly cursor?: string;
  readonly limit?: number;
}

/**
 * The request body of `PUT /databases/{database-id}/properties/{property-id}`.
 *
 * The shape is the same as the shape of the update of a content property of a page. The caller
 * must send the same `key` that the property has and set the new `value`. For optimistic
 * concurrency, the caller must increase `version.number` by one.
 */
export interface UpdateDatabasePropertyData {
  readonly key: string;
  readonly value: unknown;
  readonly version: { readonly number: number; readonly message?: string };
}

/**
 * The request body of `PUT /databases/{id}/classification-level`.
 *
 * The endpoint uses the live-edit classification-level update shape. The `id` property is the
 * classification level that the request applies. The `status` property must always be
 * `"current"`. The server accepts only this value.
 */
export interface UpdateDatabaseClassificationLevelData {
  readonly id: string;
  readonly status: 'current';
}

/**
 * The request body of `POST /databases/{id}/classification-level/reset`.
 *
 * The server makes only `status: "current"` necessary. The request tells the server to use the
 * space-level default classification for the database.
 */
export interface ResetDatabaseClassificationLevelData {
  readonly status: 'current';
}
