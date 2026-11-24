import type { ContentSortOrder, ConfluenceVersion } from './common.js';

/**
 * A Confluence v2 folder. `POST /folders` and `GET /folders/{id}` return it.
 *
 * A folder is a hierarchy node in the v2 content tree. It has the same types of properties as
 * `Database` and `Whiteboard`: identity, status, position, author, owner, an optional parent,
 * and optional version information.
 */
export interface Folder {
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
 * The request body of `POST /folders`, which creates a folder.
 *
 * The OpenAPI spec makes only `spaceId` necessary. The properties `title` and `parentId` are
 * optional. If the caller does not give a title, the server selects a default title. If the caller
 * does not give a parent, the server puts the folder below the root of the space.
 */
export interface CreateFolderData {
  readonly spaceId: string;
  readonly title?: string;
  readonly parentId?: string;
}

/**
 * The parameters for `GET /folders/{id}`. Each Boolean property tells the server to put one more
 * group of data in the response. If the caller does not set the properties, the response body is
 * the smallest possible.
 */
export interface GetFolderParams {
  readonly 'include-collaborators'?: boolean;
  readonly 'include-direct-children'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-properties'?: boolean;
}

/** One ancestor entry that `GET /folders/{id}/ancestors` returns. */
export interface FolderAncestor {
  readonly id: string;
  readonly type?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
}

/** The parameters of the request that gets the ancestors of a folder. */
export interface ListFolderAncestorsParams {
  readonly limit?: number;
}

/**
 * The response shape for `GET /folders/{id}/ancestors`.
 *
 * The endpoint returns a `{ results }` object that contains the ancestors, **without** the
 * `_links.next` cursor. To get more ancestors, the caller sends a request to the endpoint again
 * with the ID of the highest ancestor. The caller does not use a cursor. The endpoint
 * `/databases/{id}/ancestors` has the same behavior.
 */
export interface FolderAncestorsResponse {
  readonly results: readonly FolderAncestor[];
}

/** A descendant entry that `GET /folders/{id}/descendants` returns. */
export interface FolderDescendant {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly parentId?: string;
  readonly depth?: number;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the descendants of a folder. The request uses cursor
 * pagination.
 */
export interface ListFolderDescendantsParams {
  readonly limit?: number;
  readonly depth?: number;
  readonly cursor?: string;
}

/** A direct child entry that `GET /folders/{id}/direct-children` returns. */
export interface FolderChild {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the direct children of a folder.
 *
 * The sort values come from the shared `ContentSortOrder` enum. The package also uses this enum
 * for `/databases/{id}/direct-children`. The OpenAPI spec refers to the same `ContentSortOrder`
 * schema for the two endpoints.
 */
export interface ListFolderChildrenParams {
  readonly limit?: number;
  readonly cursor?: string;
  readonly sort?: ContentSortOrder;
}

/** An entry for a permitted operation. `GET /folders/{id}/operations` returns it. */
export interface FolderOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /folders/{id}/operations`. */
export interface FolderOperationsResponse {
  readonly operations?: readonly FolderOperation[];
}
