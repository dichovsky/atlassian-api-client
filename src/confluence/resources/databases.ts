import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { ValidationError } from '../../core/errors.js';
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
import type { ContentProperty, CreateContentPropertyData } from '../types/common.js';
import type {
  DatabaseConditionalParams,
  DatabaseEntry,
  DatabaseEntryFilter,
  DatabaseEntryListResponse,
  DatabaseEntrySingleResponse,
  DatabaseField,
  DatabaseFieldListResponse,
  DatabaseView,
  DatabaseViewListResponse,
  ListDatabaseEntriesParams,
  ListDatabasePageParams,
} from '../types/database-entries.js';
import type {
  CreateDatabaseData,
  CreateDatabaseParams,
  Database,
  DatabaseAncestorsResponse,
  DatabaseChild,
  DatabaseDescendant,
  DatabaseOperationsResponse,
  GetDatabaseParams,
  ListDatabaseAncestorsParams,
  ListDatabaseChildrenParams,
  ListDatabaseDescendantsParams,
  ListDatabasePropertiesParams,
  ResetDatabaseClassificationLevelData,
  UpdateDatabaseClassificationLevelData,
  UpdateDatabasePropertyData,
} from '../types/databases.js';

const FILTER_RANGE_OPERATORS: ReadonlySet<string> = new Set(['gte', 'lte', 'gt', 'lt']);

type Query = Record<string, string | number | boolean | undefined>;

/**
 * Converts an entry filter into the query keys that have brackets and that the API expects
 * (`filter[fieldId]=v`, `filter[fieldId][gte]=v`). The query object cannot hold a deepObject, so
 * the function makes the keys. The function validates the field IDs and the operators, because
 * they become part of the structure of the query keys.
 */
function filterQuery(filter: DatabaseEntryFilter): Query {
  const query: Query = {};
  for (const [fieldId, condition] of Object.entries(filter)) {
    if (fieldId === '' || fieldId.includes('[') || fieldId.includes(']')) {
      throw new ValidationError(
        `filter field ID must be non-empty and must not contain "[" or "]", got: "${fieldId}"`,
      );
    }
    if (typeof condition === 'object' && condition !== null && !Array.isArray(condition)) {
      const range = Object.entries(condition);
      // An empty range would add no key and silently widen the query to every row.
      if (range.length === 0) {
        throw new ValidationError(
          `filter range for "${fieldId}" must set at least one of gte, lte, gt, lt`,
        );
      }
      for (const [operator, value] of range) {
        if (!FILTER_RANGE_OPERATORS.has(operator)) {
          throw new ValidationError(
            `filter range operator must be one of gte, lte, gt, lt, got: "${operator}"`,
          );
        }
        if (typeof value !== 'string' && typeof value !== 'number') {
          throw new ValidationError(
            `filter range value for "${fieldId}" ${operator} must be a string or number`,
          );
        }
        query[`filter[${fieldId}][${operator}]`] = value;
      }
    } else if (
      typeof condition === 'string' ||
      typeof condition === 'number' ||
      typeof condition === 'boolean'
    ) {
      query[`filter[${fieldId}]`] = condition;
    } else {
      throw new ValidationError(
        `filter for field "${fieldId}" must be a string, number, boolean, or range object`,
      );
    }
  }
  return query;
}

/**
 * Returns the query that the database list endpoints use. The function validates `limit` before
 * the SDK sends a request.
 */
function databasePageQuery(params?: ListDatabaseEntriesParams): Query {
  if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
  const query: Query = {};
  if (params?.limit !== undefined) query['limit'] = params.limit;
  if (params?.cursor !== undefined) query['cursor'] = params.cursor;
  if (params?.sort !== undefined) query['sort'] = params.sort;
  if (params?.filter !== undefined) Object.assign(query, filterQuery(params.filter));
  return query;
}

/** Returns the `If-None-Match` request header, or `undefined` if the caller did not set it. */
function ifNoneMatchHeaders(
  params?: DatabaseConditionalParams,
): Readonly<Record<string, string>> | undefined {
  return params?.ifNoneMatch !== undefined ? { 'If-None-Match': params.ifNoneMatch } : undefined;
}

/**
 * The resource methods for Confluence v2 databases.
 *
 * The methods work with all the `/wiki/api/v2/databases` endpoints. The first group is the
 * lifecycle of one database (`POST /databases` and `GET|DELETE /databases/{id}`). The other groups
 * are navigation in the hierarchy (`ancestors`, `descendants`, `direct-children`), the operations
 * that the user can do, and the classification level (read, write, and reset). The last group is
 * the content properties (`GET|POST /databases/{id}/properties` and
 * `GET|PUT|DELETE /databases/{database-id}/properties/{property-id}`). The content properties use
 * cursor pagination.
 *
 * Pagination uses the standard cursor pagination of Confluence v2. The `_links.next` URL of the
 * response has the `cursor` query parameter. The `paginateCursor` function gets this parameter from
 * the URL and sends it again in the next request.
 *
 * `ancestors` is different. It returns an object that has only `{ results }` and no cursor. Because
 * of this, the resource has no generator for the ancestors. It has only a method that sends one
 * request.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-database/
 */
export class DatabasesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Creates a database in a space.
   *
   * `params.private` is the only query flag that this method accepts. If you give `true`, only the
   * creator can see the database. The CLI has the flag `--private` for this parameter. An SDK
   * caller does not have to give it. The default is that users in the workspace can see the
   * database.
   */
  async create(data: CreateDatabaseData, params?: CreateDatabaseParams): Promise<Database> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.private !== undefined) query['private'] = params.private;

    const response = await this.transport.request<Database>({
      method: 'POST',
      path: `${this.baseUrl}/databases`,
      query,
      body: data,
    });
    return response.data;
  }

  /** Gets the database that has the specified ID. */
  async get(id: string, params?: GetDatabaseParams): Promise<Database> {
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

    const response = await this.transport.request<Database>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * Deletes the database that has the specified ID. This moves the database to the trash.
   *
   * Confluence v2 returns 204, and the resource discards the empty response. The move to the trash
   * is reversible. This endpoint has no `--purge` flag, unlike the endpoints for pages and blog
   * posts. Because of this, a deleted database stays in the space trash, and you can restore it
   * from there.
   */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}`,
    });
  }

  // ── hierarchy ─────────────────────────────────────────────────────────────

  /**
   * Gets the ancestors of a database, from the top to the bottom. The highest ancestor is first.
   *
   * The endpoint returns a response that has only `{ results }` and no `_links.next`. To get more
   * pages, call this method again with the ID of the highest ancestor. The method does not use a
   * cursor. This is different from all the other v2 lists on the database endpoints.
   */
  async listAncestors(
    id: string,
    params?: ListDatabaseAncestorsParams,
  ): Promise<DatabaseAncestorsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<DatabaseAncestorsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/ancestors`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the descendants of a database. */
  async listDescendants(
    id: string,
    params?: ListDatabaseDescendantsParams,
  ): Promise<CursorPaginatedResponse<DatabaseDescendant>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<DatabaseDescendant>>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/descendants`,
      query,
    });
    return response.data;
  }

  /** Gets each descendant of a database from all the pages. */
  async *listDescendantsAll(
    id: string,
    params?: Omit<ListDatabaseDescendantsParams, 'cursor'>,
  ): AsyncGenerator<DatabaseDescendant> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    yield* paginateCursor<DatabaseDescendant>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/descendants`,
      query,
    );
  }

  /** Gets one page of the direct children of a database. */
  async listDirectChildren(
    id: string,
    params?: ListDatabaseChildrenParams,
  ): Promise<CursorPaginatedResponse<DatabaseChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<DatabaseChild>>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/direct-children`,
      query,
    });
    return response.data;
  }

  /** Gets each direct child of a database from all the pages. */
  async *listDirectChildrenAll(
    id: string,
    params?: Omit<ListDatabaseChildrenParams, 'cursor'>,
  ): AsyncGenerator<DatabaseChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<DatabaseChild>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/direct-children`,
      query,
    );
  }

  // ── data: fields, views, entries (experimental) ──────────────────────────
  //
  // These four endpoints are tagged `x-experimental` in the OpenAPI spec and may
  // change in backwards-incompatible ways without notice. Each accepts an
  // `If-None-Match` header (`ifNoneMatch`); a matching tag yields `304`, which
  // the transport raises as an `HttpError` (the SDK returns response bodies only,
  // so entity tags are not exposed on the return value).

  /**
   * Gets one page of the field definitions of a database. The fields are in the sequence of the
   * columns that the user defined. **Experimental.** Spec `getDatabaseFields`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listFields(
    id: string,
    params?: ListDatabasePageParams,
  ): Promise<DatabaseFieldListResponse> {
    const response = await this.transport.request<DatabaseFieldListResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/fields`,
      query: databasePageQuery(params),
      headers: ifNoneMatchHeaders(params),
    });
    return response.data;
  }

  /**
   * Gets each field definition of a database from all the pages. **Experimental.**
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listFieldsAll(
    id: string,
    params?: Omit<ListDatabasePageParams, 'cursor' | 'ifNoneMatch'>,
  ): AsyncGenerator<DatabaseField> {
    yield* paginateCursor<DatabaseField>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/fields`,
      databasePageQuery(params),
    );
  }

  /**
   * Gets one page of the views of a database. Each view has only an ID, a name, and a type.
   * **Experimental.** Spec `getDatabaseViews`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listViews(id: string, params?: ListDatabasePageParams): Promise<DatabaseViewListResponse> {
    const response = await this.transport.request<DatabaseViewListResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/views`,
      query: databasePageQuery(params),
      headers: ifNoneMatchHeaders(params),
    });
    return response.data;
  }

  /**
   * Gets each view of a database from all the pages. **Experimental.**
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listViewsAll(
    id: string,
    params?: Omit<ListDatabasePageParams, 'cursor' | 'ifNoneMatch'>,
  ): AsyncGenerator<DatabaseView> {
    yield* paginateCursor<DatabaseView>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/views`,
      databasePageQuery(params),
    );
  }

  /**
   * Gets one page of the entries (rows) of a database. Entry values use field IDs as keys. To map
   * the field IDs to field names, use {@link DatabasesResource.listFields}. `params.filter` maps
   * field IDs to conditions (see `DatabaseEntryFilter`). `params.sort` is one field ID. For a
   * descending sequence, put `-` before the field ID. **Experimental.** Spec `getDatabaseEntries`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listEntries(
    id: string,
    params?: ListDatabaseEntriesParams,
  ): Promise<DatabaseEntryListResponse> {
    const response = await this.transport.request<DatabaseEntryListResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/entries`,
      query: databasePageQuery(params),
      headers: ifNoneMatchHeaders(params),
    });
    return response.data;
  }

  /**
   * Gets each entry of a database from all the pages. Pagination is not always accurate while the
   * database changes. If there is a concurrent write, the generator can return a row two times, or
   * it can omit a row. **Experimental.**
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listEntriesAll(
    id: string,
    params?: Omit<ListDatabaseEntriesParams, 'cursor' | 'ifNoneMatch'>,
  ): AsyncGenerator<DatabaseEntry> {
    yield* paginateCursor<DatabaseEntry>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/entries`,
      databasePageQuery(params),
    );
  }

  /**
   * Gets the database entry that has the specified ID. **Experimental.** Spec
   * `getDatabaseEntryById`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getEntry(
    id: string,
    entryId: string,
    params?: DatabaseConditionalParams,
  ): Promise<DatabaseEntrySingleResponse> {
    const response = await this.transport.request<DatabaseEntrySingleResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/entries/${encodePathSegment(entryId)}`,
      headers: ifNoneMatchHeaders(params),
    });
    return response.data;
  }

  // ── operations ────────────────────────────────────────────────────────────

  /** Gets the set of operations that the user who sends the request can do on the database. */
  async getOperations(id: string): Promise<DatabaseOperationsResponse> {
    const response = await this.transport.request<DatabaseOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/operations`,
    });
    return response.data;
  }

  // ── classification level ──────────────────────────────────────────────────

  /** Gets the classification level of a database. */
  async getClassificationLevel(id: string): Promise<ClassificationLevel> {
    const response = await this.transport.request<ClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/classification-level`,
    });
    return response.data;
  }

  /**
   * Updates the classification level of a database.
   *
   * The server returns 204 with no response body, and the resource discards the empty response.
   * Give `status: 'current'`. It is the only permitted value.
   */
  async updateClassificationLevel(
    id: string,
    data: UpdateDatabaseClassificationLevelData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/classification-level`,
      body: data,
    });
  }

  /**
   * Resets the classification level of a database to the default of the space.
   *
   * The request body is `{ status: 'current' }`. The server returns 204.
   */
  async resetClassificationLevel(
    id: string,
    data: ResetDatabaseClassificationLevelData = { status: 'current' },
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/classification-level/reset`,
      body: data,
    });
  }

  // ── content properties ────────────────────────────────────────────────────

  /** Gets one page of the content properties of a database. */
  async listProperties(
    id: string,
    params?: ListDatabasePropertiesParams,
  ): Promise<CursorPaginatedResponse<ContentProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<ContentProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/properties`,
      query,
    });
    return response.data;
  }

  /** Gets each content property of a database from all the pages. */
  async *listPropertiesAll(
    id: string,
    params?: Omit<ListDatabasePropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/properties`,
      query,
    );
  }

  /** Creates a content property on a database. */
  async createProperty(id: string, data: CreateContentPropertyData): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/properties`,
      body: data,
    });
    return response.data;
  }

  /** Gets the content property of a database that has the specified property ID. */
  async getProperty(databaseId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(databaseId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a database.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   */
  async updateProperty(
    databaseId: string,
    propertyId: string,
    data: UpdateDatabasePropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/databases/${encodePathSegment(databaseId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes a content property on a database. */
  async deleteProperty(databaseId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/databases/${encodePathSegment(databaseId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── restriction state & direct permissions ────────────────────────────────

  /**
   * Gets the direct restriction state of a database (spec `getDatabaseRestrictionState`).
   * The result does not include inherited restrictions.
   */
  async getRestrictionState(id: string): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'GET',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/restriction-state`,
    });
    return response.data;
  }

  /**
   * Sets the direct restriction state of a database (spec `setDatabaseRestrictionState`).
   *
   * The method sends `params['allow-self-lockout']` only if the caller gives a value for it. If the
   * caller gives no value, the server rejects a change that removes the edit access that the caller
   * has.
   */
  async setRestrictionState(
    id: string,
    data: SetRestrictionStateData,
    params?: ContentPermissionWriteParams,
  ): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/restriction-state`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the direct permissions on a database (spec `getDatabasePermissions`).
   * `params['principal-id']` must be used with `params['principal-type']`.
   */
  async listPermissions(
    id: string,
    params?: ListContentPermissionsParams,
  ): Promise<CursorPaginatedResponse<ContentPermissionOutput>> {
    const response = await this.transport.request<CursorPaginatedResponse<ContentPermissionOutput>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/databases/${encodePathSegment(id)}/permissions`,
        query: permissionListQuery(params),
      },
    );
    return response.data;
  }

  /** Gets each direct permission on a database from all the pages. */
  async *listPermissionsAll(
    id: string,
    params?: Omit<ListContentPermissionsParams, 'cursor'>,
  ): AsyncGenerator<ContentPermissionOutput> {
    yield* paginateCursor<ContentPermissionOutput>(
      this.transport,
      `${this.baseUrl}/databases/${encodePathSegment(id)}/permissions`,
      permissionListQuery(params),
    );
  }

  /**
   * Adds or replaces direct permissions for the specified principals on a database (spec
   * `addDatabasePermissions`). The other principals keep their permissions. A principal holds one
   * `read` permission or one `update` permission. In one request, `update` has priority.
   */
  async addPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Replaces ALL direct permissions on a database with the specified set (spec
   * `setDatabasePermissions`). The server removes the permissions that are not in `data`.
   */
  async setPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes direct permissions from a database (spec `deleteDatabasePermissions`).
   *
   * This method is destructive. If you give no filters, the server deletes ALL direct permissions.
   * To make the scope smaller, give `principal-type` and `principal-id`. You can also give
   * `operation`. The server rejects other combinations of filters with a 400 response.
   */
  async deletePermissions(id: string, params?: DeleteContentPermissionsParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/databases/${encodePathSegment(id)}/permissions`,
      query: permissionDeleteQuery(params),
    });
  }
}
