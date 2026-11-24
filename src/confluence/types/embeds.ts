import type { ContentSortOrder, ConfluenceVersion } from './common.js';

/**
 * A Confluence v2 embed (a Smart Link in the content tree). The interface has the same shape as the
 * `SmartLinkSingle` schema in the Confluence v2 OpenAPI spec.
 *
 * An embed is a hierarchy node that puts an external URL in the Confluence content tree. It has
 * the same identity, status, position, author, owner, and parent properties as `Page`,
 * `Whiteboard`, `Database`, and `Folder`.
 */
export interface Embed {
  readonly id: string;
  readonly type?: string;
  readonly status?: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly parentType?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
  readonly position?: number | null;
  readonly authorId?: string;
  readonly ownerId?: string;
  readonly createdAt?: string;
  /**
   * The embedded URL of the Smart Link. The property is not in the response if the embed has no
   * URL.
   */
  readonly embedUrl?: string;
  readonly spaceId?: string;
  readonly version?: ConfluenceVersion;
  readonly _links?: Record<string, string>;
}

/**
 * The request body of `POST /embeds`, which creates an embed.
 *
 * The OpenAPI spec makes only `spaceId` necessary. The properties `title`, `parentId`, and
 * `embedUrl` are optional. If the caller does not give a title, the server selects a default
 * title. If the caller does not give a parent, the server puts the embed below the root of the
 * space. If the caller does not give `embedUrl`, the embed has no URL at first.
 */
export interface CreateEmbedData {
  readonly spaceId: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly embedUrl?: string;
}

/**
 * The parameters for `GET /embeds/{id}`. Each Boolean property tells the server to put one more
 * group of data in the response. If the caller does not set the properties, the response body is
 * the smallest possible.
 */
export interface GetEmbedParams {
  readonly 'include-collaborators'?: boolean;
  readonly 'include-direct-children'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-properties'?: boolean;
}

/** One ancestor entry that `GET /embeds/{id}/ancestors` returns. */
export interface EmbedAncestor {
  readonly id: string;
  readonly type?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
}

/** The parameters of the request that gets the ancestors of an embed. */
export interface ListEmbedAncestorsParams {
  readonly limit?: number;
}

/**
 * The response shape for `GET /embeds/{id}/ancestors`.
 *
 * The endpoint returns a `{ results }` object that contains the ancestors, **without** the
 * `_links.next` cursor. To get more ancestors, the caller sends a request to the endpoint again
 * with the ID of the highest ancestor. The caller does not use a cursor. The endpoints
 * `/databases/{id}/ancestors` and `/folders/{id}/ancestors` have the same behavior.
 */
export interface EmbedAncestorsResponse {
  readonly results: readonly EmbedAncestor[];
}

/** A descendant entry that `GET /embeds/{id}/descendants` returns. */
export interface EmbedDescendant {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly parentId?: string;
  readonly depth?: number;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the descendants of an embed. The request uses cursor
 * pagination.
 */
export interface ListEmbedDescendantsParams {
  readonly limit?: number;
  readonly depth?: number;
  readonly cursor?: string;
}

/** A direct child entry that `GET /embeds/{id}/direct-children` returns. */
export interface EmbedChild {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
  readonly childPosition?: number;
}

/**
 * The parameters of the request that gets the direct children of an embed.
 *
 * The sort values come from the shared `ContentSortOrder` enum. The package also uses this enum
 * for `/databases/{id}/direct-children`, `/folders/{id}/direct-children`, and
 * `/whiteboards/{id}/direct-children`. The OpenAPI spec refers to the same `ContentSortOrder`
 * schema for all four endpoints.
 */
export interface ListEmbedChildrenParams {
  readonly limit?: number;
  readonly cursor?: string;
  readonly sort?: ContentSortOrder;
}

/** An entry for a permitted operation. `GET /embeds/{id}/operations` returns it. */
export interface EmbedOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response shape for `GET /embeds/{id}/operations`. */
export interface EmbedOperationsResponse {
  readonly operations?: readonly EmbedOperation[];
}
