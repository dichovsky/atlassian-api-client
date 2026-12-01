import { validatePageSize } from '../../core/pagination.js';
import type {
  ContentPermissionWriteParams,
  DeleteContentPermissionsParams,
  ListContentPermissionsParams,
} from '../types/content-permissions.js';

/**
 * The query builders that the five content types use: pages, blog posts, databases, whiteboards,
 * and folders. These content types have the same `/{id}/restriction-state` and
 * `/{id}/permissions` operations, byte for byte.
 *
 * These builders are internal. They are not part of the public API. Each resource has its own call
 * that sends the request, so that the static API gap analyzer can see the route. Only the code for
 * the parameters is in this file.
 */

type Query = Record<string, string | number | boolean | undefined>;

/**
 * Returns the query for the write requests. The `allow-self-lockout` parameter lets a request
 * remove the access of the caller. The function adds it to the query only if the caller gives a
 * value for it.
 */
export function permissionWriteQuery(params?: ContentPermissionWriteParams): Query {
  const query: Query = {};
  if (params?.['allow-self-lockout'] !== undefined) {
    query['allow-self-lockout'] = params['allow-self-lockout'];
  }
  return query;
}

/**
 * Returns the query for the `operation`, `principal-type`, and `principal-id` filters. The list
 * request and the delete request use these filters.
 */
function filterQuery(
  params?: Pick<ListContentPermissionsParams, 'operation' | 'principal-type' | 'principal-id'>,
): Query {
  const query: Query = {};
  if (params?.operation !== undefined) query['operation'] = params.operation;
  if (params?.['principal-type'] !== undefined) query['principal-type'] = params['principal-type'];
  if (params?.['principal-id'] !== undefined) query['principal-id'] = params['principal-id'];
  return query;
}

/**
 * Returns the query for `GET /{id}/permissions`. The function validates `limit` before the SDK
 * sends a request.
 */
export function permissionListQuery(params?: ListContentPermissionsParams): Query {
  if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
  const query = filterQuery(params);
  if (params?.cursor !== undefined) query['cursor'] = params.cursor;
  if (params?.limit !== undefined) query['limit'] = params.limit;
  return query;
}

/**
 * Returns the query for `DELETE /{id}/permissions`. The query has the filters, and it has
 * `allow-self-lockout` if the caller sets it.
 */
export function permissionDeleteQuery(params?: DeleteContentPermissionsParams): Query {
  return { ...filterQuery(params), ...permissionWriteQuery(params) };
}
