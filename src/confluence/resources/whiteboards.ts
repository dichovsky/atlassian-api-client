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
import type { ClassificationLevel } from '../types/classification-levels.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type {
  CreateWhiteboardData,
  CreateWhiteboardParams,
  GetWhiteboardParams,
  ListWhiteboardAncestorsParams,
  ListWhiteboardChildrenParams,
  ListWhiteboardDescendantsParams,
  ResetWhiteboardClassificationLevelData,
  UpdateWhiteboardClassificationLevelData,
  Whiteboard,
  WhiteboardAncestorsResponse,
  WhiteboardChild,
  WhiteboardDescendant,
  WhiteboardOperationsResponse,
} from '../types/whiteboards.js';

/**
 * The resource for Confluence v2 whiteboards.
 *
 * Its resource methods include the full `/wiki/api/v2/whiteboards` API:
 *  - The requests for one whiteboard (`POST /whiteboards`, `GET|DELETE /whiteboards/{id}`).
 *  - The whiteboard hierarchy (`ancestors`, `descendants`, `direct-children`).
 *  - The permitted operations.
 *  - The classification level: read, write, and reset.
 *  - The content properties of a whiteboard, which use cursor pagination:
 *    `GET|POST /whiteboards/{id}/properties` and
 *    `GET|PUT|DELETE /whiteboards/{whiteboard-id}/properties/{property-id}`.
 *
 * Pagination uses the standard Confluence v2 cursor pagination. The `_links.next` URL in the
 * response contains the `cursor` query parameter. The `paginateCursor` helper reads this cursor and
 * sends it in the next request. Only `ancestors` is different. It returns a bare `{ results }`
 * object that has no cursor, so the resource has only a method that sends one request.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-whiteboard/
 */
export class WhiteboardsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Creates a whiteboard in a space.
   *
   * `params.private` is the only query parameter that the method supports. If you give `true`,
   * only the user who creates the whiteboard can see it. If you do not give a value, the
   * whiteboard has the default visibility. With the default visibility, the workspace can see the
   * whiteboard.
   */
  async create(data: CreateWhiteboardData, params?: CreateWhiteboardParams): Promise<Whiteboard> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.private !== undefined) query['private'] = params.private;

    const response = await this.transport.request<Whiteboard>({
      method: 'POST',
      path: `${this.baseUrl}/whiteboards`,
      query,
      body: data,
    });
    return response.data;
  }

  /** Gets the whiteboard that has the specified ID. */
  async get(id: string, params?: GetWhiteboardParams): Promise<Whiteboard> {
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

    const response = await this.transport.request<Whiteboard>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * Deletes the whiteboard that has the specified ID. The server moves the whiteboard to the trash.
   *
   * Confluence v2 returns 204, and the resource method ignores the empty response. The endpoints
   * for pages and blog posts have a `--purge` flag, but this endpoint does not. The deleted
   * whiteboard stays in the space trash, and a user can restore it from there.
   */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}`,
    });
  }

  // ── hierarchy ─────────────────────────────────────────────────────────────

  /**
   * Gets the ancestors of a whiteboard, from the top to the bottom. The highest ancestor is first.
   *
   * The endpoint returns a bare `{ results }` object that has no `_links.next`. To get more
   * ancestors, call this method again with the ID of the highest ancestor. The method does not use
   * a cursor. All the other v2 collections in the whiteboard API use a cursor.
   */
  async listAncestors(
    id: string,
    params?: ListWhiteboardAncestorsParams,
  ): Promise<WhiteboardAncestorsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<WhiteboardAncestorsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/ancestors`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the descendants of a whiteboard. */
  async listDescendants(
    id: string,
    params?: ListWhiteboardDescendantsParams,
  ): Promise<CursorPaginatedResponse<WhiteboardDescendant>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<WhiteboardDescendant>>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/descendants`,
      query,
    });
    return response.data;
  }

  /** Gets each descendant of a whiteboard from all the pages. */
  async *listDescendantsAll(
    id: string,
    params?: Omit<ListWhiteboardDescendantsParams, 'cursor'>,
  ): AsyncGenerator<WhiteboardDescendant> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    yield* paginateCursor<WhiteboardDescendant>(
      this.transport,
      `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/descendants`,
      query,
    );
  }

  /** Gets one page of the direct children of a whiteboard. */
  async listDirectChildren(
    id: string,
    params?: ListWhiteboardChildrenParams,
  ): Promise<CursorPaginatedResponse<WhiteboardChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<WhiteboardChild>>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/direct-children`,
      query,
    });
    return response.data;
  }

  /** Gets each direct child of a whiteboard from all the pages. */
  async *listDirectChildrenAll(
    id: string,
    params?: Omit<ListWhiteboardChildrenParams, 'cursor'>,
  ): AsyncGenerator<WhiteboardChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<WhiteboardChild>(
      this.transport,
      `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/direct-children`,
      query,
    );
  }

  // ── operations ────────────────────────────────────────────────────────────

  /** Gets the operations that the user who sends the request can do on the whiteboard. */
  async getOperations(id: string): Promise<WhiteboardOperationsResponse> {
    const response = await this.transport.request<WhiteboardOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/operations`,
    });
    return response.data;
  }

  // ── classification level ──────────────────────────────────────────────────

  /** Gets the classification level of a whiteboard. */
  async getClassificationLevel(id: string): Promise<ClassificationLevel> {
    const response = await this.transport.request<ClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/classification-level`,
    });
    return response.data;
  }

  /**
   * Updates the classification level of a whiteboard.
   *
   * The server returns 204 and no response body, and the resource method ignores the empty
   * response. Use `status: 'current'`. This is the only value that the server accepts.
   */
  async updateClassificationLevel(
    id: string,
    data: UpdateWhiteboardClassificationLevelData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/classification-level`,
      body: data,
    });
  }

  /**
   * Resets the classification level of a whiteboard to the default of the space.
   *
   * The request body is `{ status: 'current' }`. The server returns 204.
   */
  async resetClassificationLevel(
    id: string,
    data: ResetWhiteboardClassificationLevelData = { status: 'current' },
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/classification-level/reset`,
      body: data,
    });
  }

  // ── content properties ────────────────────────────────────────────────────

  /** Gets one page of the content properties of a whiteboard. */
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
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/properties`,
      query,
    });
    return response.data;
  }

  /** Gets each content property of a whiteboard from all the pages. */
  async *listPropertiesAll(
    id: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/properties`,
      query,
    );
  }

  /** Creates a content property on a whiteboard. */
  async createProperty(id: string, data: CreateContentPropertyData): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/properties`,
      body: data,
    });
    return response.data;
  }

  /** Gets the content property that has the specified property ID on a whiteboard. */
  async getProperty(whiteboardId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(whiteboardId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a whiteboard.
   *
   * Confluence uses optimistic concurrency. `data.version.number` must be the current version of
   * the property plus one. If it is not, the server returns 409.
   */
  async updateProperty(
    whiteboardId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(whiteboardId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes the content property that has the specified property ID on a whiteboard. */
  async deleteProperty(whiteboardId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(whiteboardId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── restriction state & direct permissions ────────────────────────────────

  /**
   * Gets the direct restriction state of a whiteboard (spec `getWhiteboardRestrictionState`).
   * The response does not include the inherited restrictions.
   */
  async getRestrictionState(id: string): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'GET',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/restriction-state`,
    });
    return response.data;
  }

  /**
   * Sets the direct restriction state of a whiteboard (spec `setWhiteboardRestrictionState`).
   *
   * The client sends `params['allow-self-lockout']` only if the caller sets it. If the caller does
   * not set it, the server rejects a change that removes the edit access of the user who sends
   * the request.
   */
  async setRestrictionState(
    id: string,
    data: SetRestrictionStateData,
    params?: ContentPermissionWriteParams,
  ): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/restriction-state`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the direct permissions on a whiteboard (spec `getWhiteboardPermissions`).
   * If you give `params['principal-id']`, you must also give `params['principal-type']`.
   */
  async listPermissions(
    id: string,
    params?: ListContentPermissionsParams,
  ): Promise<CursorPaginatedResponse<ContentPermissionOutput>> {
    const response = await this.transport.request<CursorPaginatedResponse<ContentPermissionOutput>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/permissions`,
        query: permissionListQuery(params),
      },
    );
    return response.data;
  }

  /** Gets each direct permission on a whiteboard from all the pages. */
  async *listPermissionsAll(
    id: string,
    params?: Omit<ListContentPermissionsParams, 'cursor'>,
  ): AsyncGenerator<ContentPermissionOutput> {
    yield* paginateCursor<ContentPermissionOutput>(
      this.transport,
      `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/permissions`,
      permissionListQuery(params),
    );
  }

  /**
   * Adds or replaces the direct permissions of the specified principals on a whiteboard (spec
   * `addWhiteboardPermissions`). The other principals keep their permissions. A principal has one
   * `read` or `update` permission. If one request has the two permissions for a principal, the
   * server uses `update`.
   */
  async addPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Replaces ALL the direct permissions on a whiteboard with the set that you give (spec
   * `setWhiteboardPermissions`). The server removes the permissions that are not in `data`.
   */
  async setPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes direct permissions from a whiteboard (spec `deleteWhiteboardPermissions`).
   *
   * This method is destructive. If you give no filters, the server deletes ALL the direct
   * permissions. To limit the permissions that the server deletes, give `principal-type` and
   * `principal-id`. You can also give `operation`. The server rejects other combinations of filters
   * with a 400 response.
   */
  async deletePermissions(id: string, params?: DeleteContentPermissionsParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/whiteboards/${encodePathSegment(id)}/permissions`,
      query: permissionDeleteQuery(params),
    });
  }
}
