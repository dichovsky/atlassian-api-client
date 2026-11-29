import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import {
  permissionDeleteQuery,
  permissionListQuery,
  permissionWriteQuery,
} from './content-permissions.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type {
  ContentPermissionOutput,
  ContentPermissionsRequest,
  ContentPermissionsResponse,
  ContentPermissionWriteParams,
  DeleteContentPermissionsParams,
  ListContentPermissionsParams,
  RestrictionStateResponse,
  SetRestrictionStateData,
} from '../types/content-permissions.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type {
  CreateFolderData,
  Folder,
  FolderAncestorsResponse,
  FolderChild,
  FolderDescendant,
  FolderOperationsResponse,
  GetFolderParams,
  ListFolderAncestorsParams,
  ListFolderChildrenParams,
  ListFolderDescendantsParams,
} from '../types/folders.js';

/**
 * The resource methods for Confluence v2 folders.
 *
 * They include the full `/wiki/api/v2/folders` API:
 *  - The requests for one folder (`POST /folders`, `GET|DELETE /folders/{id}`).
 *  - The folder hierarchy (`ancestors`, `descendants`, `direct-children`).
 *  - The permitted operations.
 *  - The content properties of a folder, which use cursor pagination:
 *    `GET|POST /folders/{id}/properties` and
 *    `GET|PUT|DELETE /folders/{folder-id}/properties/{property-id}`.
 *
 * Pagination uses the standard Confluence v2 cursor pagination. The `_links.next` URL in the
 * response contains the `cursor` query parameter. The `paginateCursor` helper reads this cursor and
 * sends it in the next request. Only `ancestors` is different. It returns a bare `{ results }`
 * object that has no cursor, so the resource has only a method that sends one request. To get more
 * ancestors, the caller sends a new request with the ID of the highest ancestor.
 * `DatabasesResource.listAncestors` uses the same convention.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-folder/
 */
export class FoldersResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Creates a folder in a space.
   *
   * The OpenAPI spec marks only `spaceId` as required. If you do not give `title`, the server uses
   * a default title. If you do not give `parentId`, the server puts the folder at the root of the
   * space.
   */
  async create(data: CreateFolderData): Promise<Folder> {
    const response = await this.transport.request<Folder>({
      method: 'POST',
      path: `${this.baseUrl}/folders`,
      body: data,
    });
    return response.data;
  }

  /** Gets the folder that has the specified ID. */
  async get(id: string, params?: GetFolderParams): Promise<Folder> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['include-collaborators'] !== undefined) {
      query['include-collaborators'] = params['include-collaborators'];
    }
    if (params?.['include-direct-children'] !== undefined) {
      query['include-direct-children'] = params['include-direct-children'];
    }
    if (params?.['include-operations'] !== undefined) {
      query['include-operations'] = params['include-operations'];
    }
    if (params?.['include-properties'] !== undefined) {
      query['include-properties'] = params['include-properties'];
    }

    const response = await this.transport.request<Folder>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * Deletes the folder that has the specified ID.
   *
   * Confluence v2 returns 204, and the resource method ignores the empty response. The OpenAPI
   * spec has no `--purge` flag for this endpoint. The server moves the folder to the trash of the
   * space, and you can restore it from the trash.
   */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}`,
    });
  }

  // ── hierarchy ─────────────────────────────────────────────────────────────

  /**
   * Gets the ancestors of a folder, from the top to the bottom. The highest ancestor is first.
   *
   * The endpoint returns a bare `{ results }` object that has no `_links.next`. To get more
   * ancestors, call this method again with the ID of the highest ancestor. The method does not use
   * a cursor. It follows the same convention as `databases ancestors`.
   */
  async listAncestors(
    id: string,
    params?: ListFolderAncestorsParams,
  ): Promise<FolderAncestorsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<FolderAncestorsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/ancestors`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the descendants of a folder. */
  async listDescendants(
    id: string,
    params?: ListFolderDescendantsParams,
  ): Promise<CursorPaginatedResponse<FolderDescendant>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<FolderDescendant>>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/descendants`,
      query,
    });
    return response.data;
  }

  /** Gets each descendant from all the pages. */
  async *listDescendantsAll(
    id: string,
    params?: Omit<ListFolderDescendantsParams, 'cursor'>,
  ): AsyncGenerator<FolderDescendant> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    yield* paginateCursor<FolderDescendant>(
      this.transport,
      `${this.baseUrl}/folders/${encodePathSegment(id)}/descendants`,
      query,
    );
  }

  /** Gets one page of the direct children of a folder. */
  async listDirectChildren(
    id: string,
    params?: ListFolderChildrenParams,
  ): Promise<CursorPaginatedResponse<FolderChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<FolderChild>>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/direct-children`,
      query,
    });
    return response.data;
  }

  /** Gets each direct child from all the pages. */
  async *listDirectChildrenAll(
    id: string,
    params?: Omit<ListFolderChildrenParams, 'cursor'>,
  ): AsyncGenerator<FolderChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<FolderChild>(
      this.transport,
      `${this.baseUrl}/folders/${encodePathSegment(id)}/direct-children`,
      query,
    );
  }

  // ── operations ────────────────────────────────────────────────────────────

  /** Gets the operations that the user who sends the request can do on the folder. */
  async getOperations(id: string): Promise<FolderOperationsResponse> {
    const response = await this.transport.request<FolderOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/operations`,
    });
    return response.data;
  }

  // ── content properties ────────────────────────────────────────────────────

  /** Gets one page of the content properties of a folder. */
  async listProperties(
    id: string,
    params?: ListSharedContentPropertiesParams,
  ): Promise<CursorPaginatedResponse<ContentProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<ContentProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/properties`,
      query,
    });
    return response.data;
  }

  /** Gets each content property of a folder from all the pages. */
  async *listPropertiesAll(
    id: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/folders/${encodePathSegment(id)}/properties`,
      query,
    );
  }

  /** Creates a content property on a folder. */
  async createProperty(id: string, data: CreateContentPropertyData): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/properties`,
      body: data,
    });
    return response.data;
  }

  /** Gets the content property that has the specified property ID on a folder. */
  async getProperty(folderId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(folderId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a folder.
   *
   * Confluence uses optimistic concurrency. `data.version.number` must be the current version of
   * the property plus one. If it is not, the server returns 409.
   */
  async updateProperty(
    folderId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/folders/${encodePathSegment(folderId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes the content property that has the specified property ID on a folder. */
  async deleteProperty(folderId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/folders/${encodePathSegment(folderId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── restriction state & direct permissions ────────────────────────────────

  /**
   * Gets the direct restriction state of a folder (spec `getFolderRestrictionState`).
   * The response does not include the inherited restrictions.
   */
  async getRestrictionState(id: string): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'GET',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/restriction-state`,
    });
    return response.data;
  }

  /**
   * Sets the direct restriction state of a folder (spec `setFolderRestrictionState`).
   *
   * The client sends `params['allow-self-lockout']` only if the caller sets it. If the caller does
   * not set it, the server rejects a change that removes the edit access of the caller.
   */
  async setRestrictionState(
    id: string,
    data: SetRestrictionStateData,
    params?: ContentPermissionWriteParams,
  ): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/restriction-state`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the direct permissions on a folder (spec `getFolderPermissions`).
   * If you give `params['principal-id']`, you must also give `params['principal-type']`.
   */
  async listPermissions(
    id: string,
    params?: ListContentPermissionsParams,
  ): Promise<CursorPaginatedResponse<ContentPermissionOutput>> {
    const response = await this.transport.request<CursorPaginatedResponse<ContentPermissionOutput>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/folders/${encodePathSegment(id)}/permissions`,
        query: permissionListQuery(params),
      },
    );
    return response.data;
  }

  /** Gets each direct permission on a folder from all the pages. */
  async *listPermissionsAll(
    id: string,
    params?: Omit<ListContentPermissionsParams, 'cursor'>,
  ): AsyncGenerator<ContentPermissionOutput> {
    yield* paginateCursor<ContentPermissionOutput>(
      this.transport,
      `${this.baseUrl}/folders/${encodePathSegment(id)}/permissions`,
      permissionListQuery(params),
    );
  }

  /**
   * Adds or replaces the direct permissions of the specified principals on a folder (spec
   * `addFolderPermissions`). The other principals keep their permissions. A principal has one
   * `read` or `update` permission. In one request, `update` has priority.
   */
  async addPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Replaces ALL the direct permissions on a folder with the set that you give (spec
   * `setFolderPermissions`). The server removes the permissions that are not in `data`.
   */
  async setPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes direct permissions from a folder (spec `deleteFolderPermissions`).
   *
   * This method is destructive. If you give no filters, the server deletes ALL the direct
   * permissions. To limit the scope, give `principal-type` and `principal-id`. You can also give
   * `operation`. The server rejects other combinations of filters with a 400 response.
   */
  async deletePermissions(id: string, params?: DeleteContentPermissionsParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/folders/${encodePathSegment(id)}/permissions`,
      query: permissionDeleteQuery(params),
    });
  }
}
