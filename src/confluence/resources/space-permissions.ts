import type { Transport } from '../../core/types.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { encodePathSegment } from '../../core/path.js';
import type {
  BulkAssignRolesRequest,
  BulkRemoveAccessRequest,
  BulkTransitionTaskResponse,
  BulkTransitionTaskStatusResponse,
  ListSpacePermissionCombinationsParams,
  ListSpacePermissionCombinationsResponse,
  ListSpacePermissionsParams,
  SpacePermission,
  SpacePermissionCombinationEntry,
} from '../types/space-permissions.js';

/**
 * The resource methods for the Confluence v2 `space-permissions` API.
 *
 * Endpoints:
 *  - `GET /space-permissions` — gets the available space permissions that the organization
 *    defines. These are the permission *definitions* (id / displayName / description /
 *    requiredPermissionIds). They are not the assignments for each space, which are in
 *    `/spaces/{id}/permissions`.
 *
 *  - `POST /space-permissions/transition/access-removals` — removes access in bulk.
 *  - `GET  /space-permissions/transition/combinations` — gets the combinations.
 *  - `POST /space-permissions/transition/combinations` — generates the combinations.
 *  - `POST /space-permissions/transition/role-assignments` — assigns roles in bulk.
 *  - `GET  /space-permissions/transition/tasks/{taskId}` — gets the status of a task.
 *
 * This API is available on tenants that have Role-Based Access Control. `list`/`listAll` return
 * the standard `{ results, _links }` cursor object. The combinations endpoints use a `cursor`
 * field in the response body and have no `_links`. `paginateCursor` does NOT apply to them.
 * `listAllCombinations` has its own loop for the body cursor.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-permissions/
 */
export class SpacePermissionsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the available space permissions. */
  async list(
    params?: ListSpacePermissionsParams,
  ): Promise<CursorPaginatedResponse<SpacePermission>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<SpacePermission>>({
      method: 'GET',
      path: `${this.baseUrl}/space-permissions`,
      query,
    });
    return response.data;
  }

  /** Gets each available space permission from all the pages. */
  async *listAll(
    params?: Omit<ListSpacePermissionsParams, 'cursor'>,
  ): AsyncGenerator<SpacePermission> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<SpacePermission>(
      this.transport,
      `${this.baseUrl}/space-permissions`,
      query,
    );
  }

  // ── Transition API (B1031–B1035) ──────────────────────────────────────────

  /**
   * Removes space permission access in bulk for a selection of spaces (B1031).
   *
   * @experimental Atlassian marks the transition API as experimental.
   *
   * Starts an asynchronous task (`POST /space-permissions/transition/access-removals`,
   * operationId: `bulkRemoveSpacePermissionAccess`). To make sure that the task is complete,
   * monitor it with {@link getTransitionTaskStatus} and the returned `taskId`.
   *
   * @returns The 202 task envelope that has `taskId`, `status`, and `statusUrl`.
   */
  async bulkRemoveAccess(data: BulkRemoveAccessRequest): Promise<BulkTransitionTaskResponse> {
    const response = await this.transport.request<BulkTransitionTaskResponse>({
      method: 'POST',
      path: `${this.baseUrl}/space-permissions/transition/access-removals`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the unassigned permission combinations (B1032).
   *
   * @experimental Atlassian marks the transition API as experimental.
   *
   * `GET /space-permissions/transition/combinations`,
   * operationId: `listSpacePermissionCombinations`.
   *
   * This endpoint uses cursor pagination. You can request 1-250 items for each page, and the server
   * default is 25. To get all the pages, use {@link listAllCombinations}.
   * {@link generateCombinations} fills the combinations table. Before the first run, `results` can
   * be empty.
   */
  async listCombinations(
    params?: ListSpacePermissionCombinationsParams,
  ): Promise<ListSpacePermissionCombinationsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<ListSpacePermissionCombinationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/space-permissions/transition/combinations`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each permission combination from all the pages (B1032).
   *
   * @experimental This method uses the experimental transition API of Atlassian.
   *
   * This async generator gets the pages of `GET /space-permissions/transition/combinations` with
   * cursor pagination.
   */
  async *listAllCombinations(
    params?: Omit<ListSpacePermissionCombinationsParams, 'cursor'>,
  ): AsyncGenerator<SpacePermissionCombinationEntry> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    let cursor: string | null | undefined;
    for (;;) {
      if (cursor) query['cursor'] = cursor;
      const response = await this.transport.request<ListSpacePermissionCombinationsResponse>({
        method: 'GET',
        path: `${this.baseUrl}/space-permissions/transition/combinations`,
        query: { ...query },
      });
      const page = response.data;
      for (const item of page.results) {
        yield item;
      }
      if (!page.cursor || page.results.length === 0) break;
      const nextCursor = page.cursor;
      if (nextCursor === cursor) break;
      cursor = nextCursor;
    }
  }

  /**
   * Starts the task that generates the permission-combinations table (B1033).
   *
   * @experimental Atlassian marks the transition API as experimental.
   *
   * The task is asynchronous (`POST /space-permissions/transition/combinations`,
   * operationId: `generateSpacePermissionCombinations`). This request needs no request body. To
   * monitor the task, use {@link getTransitionTaskStatus} with the returned `taskId`.
   *
   * @returns The 202 task envelope that has `taskId`, `status`, and `statusUrl`.
   */
  async generateCombinations(): Promise<BulkTransitionTaskResponse> {
    const response = await this.transport.request<BulkTransitionTaskResponse>({
      method: 'POST',
      path: `${this.baseUrl}/space-permissions/transition/combinations`,
    });
    return response.data;
  }

  /**
   * Assigns space permission roles in bulk for a selection of spaces (B1034).
   *
   * @experimental Atlassian marks the transition API as experimental.
   *
   * Starts an asynchronous task (`POST /space-permissions/transition/role-assignments`,
   * operationId: `bulkAssignSpacePermissionRoles`). To make sure that the task is complete,
   * monitor it with {@link getTransitionTaskStatus} and the returned `taskId`.
   *
   * @returns The 202 task envelope that has `taskId`, `status`, and `statusUrl`.
   */
  async bulkAssignRoles(data: BulkAssignRolesRequest): Promise<BulkTransitionTaskResponse> {
    const response = await this.transport.request<BulkTransitionTaskResponse>({
      method: 'POST',
      path: `${this.baseUrl}/space-permissions/transition/role-assignments`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the status of an asynchronous space-permission transition task (B1035).
   *
   * @experimental Atlassian marks the transition API as experimental.
   *
   * `GET /space-permissions/transition/tasks/{taskId}`,
   * operationId: `getSpacePermissionTransitionTaskStatus`.
   *
   * @param taskId - The task ID that `bulkRemoveAccess`, `generateCombinations`, or
   *   `bulkAssignRoles` returns.
   */
  async getTransitionTaskStatus(taskId: string): Promise<BulkTransitionTaskStatusResponse> {
    const response = await this.transport.request<BulkTransitionTaskStatusResponse>({
      method: 'GET',
      path: `${this.baseUrl}/space-permissions/transition/tasks/${encodePathSegment(taskId, 'taskId')}`,
    });
    return response.data;
  }
}
