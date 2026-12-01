import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type {
  CreateSpaceRoleData,
  DeleteSpaceRoleResponse,
  ListSpaceRolesParams,
  SpaceRole,
  SpaceRoleDetail,
  UpdateSpaceRoleData,
  UpdateSpaceRoleResponse,
} from '../types/space-roles.js';

function buildRoleFilters(params?: ListSpaceRolesParams): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  if (params?.limit !== undefined) {
    validatePageSize(params.limit, 'limit');
    query['limit'] = params.limit;
  }
  const spaceId = params?.['space-id'];
  if (spaceId !== undefined) {
    if (typeof spaceId !== 'string' && !Number.isSafeInteger(spaceId)) {
      throw new ValidationError('space-id must be a nonblank string or a safe integer');
    }
    const id = String(spaceId).trim();
    if (id === '') throw new ValidationError('space-id must not be empty');
    query['space-id'] = id;
  }
  if (params?.['role-type'] !== undefined) query['role-type'] = params['role-type'];
  if (params?.['principal-id'] !== undefined) query['principal-id'] = params['principal-id'];
  if (params?.['principal-type'] !== undefined) query['principal-type'] = params['principal-type'];
  return query;
}

/**
 * The resource methods for the Confluence v2 `space-roles` API.
 *
 * They include all of the `/wiki/api/v2/space-roles` API:
 *  - `GET /space-roles` — gets the available space roles. You can give optional filters.
 *  - `POST /space-roles` — creates a custom space role.
 *  - `GET /space-roles/{id}` — gets one role with its `_links.base` site URL.
 *  - `PUT /space-roles/{id}` — updates a role. It returns 202 with a `taskId` for the
 *    asynchronous job that rewrites the permissions.
 *  - `DELETE /space-roles/{id}` — deletes a role. It returns 202 with a `taskId` for the
 *    asynchronous job that removes the permission assignments.
 *
 * This API is available on tenants that have Role-Based Access Control. The list endpoint returns
 * the standard `{ results, _links }` cursor-paginated wrapper. The update endpoint and the delete
 * endpoint return 202 (not 200/204), because the server moves the heavy permission rewrites to a
 * background task.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-roles/
 */
export class SpaceRolesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the available space roles. */
  async list(params?: ListSpaceRolesParams): Promise<CursorPaginatedResponse<SpaceRole>> {
    const query = buildRoleFilters(params);
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<SpaceRole>>({
      method: 'GET',
      path: `${this.baseUrl}/space-roles`,
      query,
    });
    return response.data;
  }

  /** Gets each available space role from all the pages. */
  async *listAll(params?: Omit<ListSpaceRolesParams, 'cursor'>): AsyncGenerator<SpaceRole> {
    const query = buildRoleFilters(params);
    yield* paginateCursor<SpaceRole>(this.transport, `${this.baseUrl}/space-roles`, query);
  }

  /**
   * Creates a custom space role.
   *
   * `spacePermissions` is a list of space-permission IDs, for example `"read/space"`. You get the
   * IDs from `GET /space-permissions`. The v2 spec says that the server returns 201 and the
   * `SpaceRole` that it created.
   */
  async create(data: CreateSpaceRoleData): Promise<SpaceRole> {
    const response = await this.transport.request<SpaceRole>({
      method: 'POST',
      path: `${this.baseUrl}/space-roles`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the space role that has the specified ID.
   *
   * The response has the standard {@link SpaceRole} properties. It also has an optional
   * `_links.base` with the Confluence site URL.
   */
  async get(id: string): Promise<SpaceRoleDetail> {
    const response = await this.transport.request<SpaceRoleDetail>({
      method: 'GET',
      path: `${this.baseUrl}/space-roles/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /**
   * Updates the space role that has the specified ID.
   *
   * Returns 202 with `{ id, type, name, description, taskId }`. The `taskId` is the ID of the
   * asynchronous job. The job rewrites the assignments of each space to use the new permission
   * set. To move the anonymous-access assignments away from this role, give
   * `anonymousReassignmentRoleId`. To move the guest assignments away from this role, give
   * `guestReassignmentRoleId`. If you do not set them, the assignments do not change.
   */
  async update(id: string, data: UpdateSpaceRoleData): Promise<UpdateSpaceRoleResponse> {
    const response = await this.transport.request<UpdateSpaceRoleResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/space-roles/${encodePathSegment(id)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes the space role that has the specified ID.
   *
   * Returns 202 with `{ taskId }`. The `taskId` is the ID of the asynchronous job that removes the
   * assignments of each space that use this role.
   */
  async delete(id: string): Promise<DeleteSpaceRoleResponse> {
    const response = await this.transport.request<DeleteSpaceRoleResponse>({
      method: 'DELETE',
      path: `${this.baseUrl}/space-roles/${encodePathSegment(id)}`,
    });
    return response.data;
  }
}
