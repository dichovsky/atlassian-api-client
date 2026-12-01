import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * The read shape that Jira returns for a share permission of a filter
 * (`SharePermission` schema — `GET /rest/api/3/filter/{id}/permission`).
 *
 * This shape is different from the write shape {@link AddFilterSharePermissionData}. The
 * difference is correct, because Jira normalizes the permission data in the requests that it
 * receives. Jira accepts the values `projectRole` and `authenticated` on a write request. The
 * responses have these values as `project` / `loggedin`, and the applicable nested object has a
 * value.
 *
 * `id` is a readOnly int64 value. It is only in responses.
 * Jira returns `project-unknown` when the filter is shared with a project that the user cannot
 * access.
 */
export interface FilterSharePermission {
  readonly type:
    | 'global'
    | 'loggedin'
    | 'project'
    | 'group'
    | 'user'
    | 'projectRole'
    | 'authenticated'
    | 'project-unknown';
  /** The unique identifier of the share permission (readOnly, int64). */
  readonly id?: number;
  readonly project?: { readonly id: string };
  readonly role?: { readonly id: number };
  readonly group?: { readonly name?: string; readonly groupId?: string };
  readonly user?: { readonly accountId: string };
}

/**
 * A Jira saved filter that has a JQL query and share permissions
 * (`Filter` schema from `GET /filter/{id}` and `Filter` schema from spec).
 *
 * This type has the `Filter` fields and the `FilterDetails` fields that the API returns.
 */
export interface Filter {
  readonly id: string;
  readonly self?: string;
  readonly name: string;
  readonly description?: string;
  readonly owner?: { readonly accountId: string; readonly displayName?: string };
  readonly jql?: string;
  readonly viewUrl?: string;
  readonly searchUrl?: string;
  readonly favourite?: boolean;
  readonly favouritedCount?: number;
  readonly sharePermissions?: FilterSharePermission[];
  /** The groups and projects that can edit the filter (readOnly). */
  readonly editPermissions?: FilterSharePermission[];
  /**
   * [Experimental] The approximate time when the filter was last used (readOnly, date-time).
   * The value is `null` if the filter was not used since tracking was enabled.
   */
  readonly approximateLastUsed?: string | null;
  /** A paginated list of the users that are subscribed to the filter (readOnly). */
  readonly subscriptions?: unknown;
  /** A paginated list of the users that the filter is shared with (readOnly). */
  readonly sharedUsers?: unknown;
}

/**
 * The query parameters of the request that gets one page of Jira saved filters
 * (`GET /filter/search`, `getFiltersPaginated`).
 *
 * All the parameters are optional. `id` is a `type: array` query parameter (one query parameter
 * for each value, not CSV). The spec accepts 13 parameters in total.
 */
export interface ListFiltersParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly expand?: string;
  /**
   * The filter IDs to filter the results by. The SDK sends one query parameter for each ID:
   * `id=10000&id=10001`.
   */
  readonly id?: number[];
  readonly orderBy?: string;
  /** The filter name to filter the results by (partial match). */
  readonly filterName?: string;
  /** The account ID of the owner to filter the results by. */
  readonly accountId?: string;
  /** The owner to filter the results by. */
  readonly owner?: string;
  /** The name of the group to filter the results by. The filter is shared with this group. */
  readonly groupname?: string;
  /** The ID of the group to filter the results by. The filter is shared with this group. */
  readonly groupId?: string;
  /** The ID of the project to filter the results by. The filter is shared with this project. */
  readonly projectId?: number;
  /** If true, the server overrides the share permissions and returns all the filters. */
  readonly overrideSharePermissions?: boolean;
  /** If true, the server uses a substring match for `filterName`. */
  readonly isSubstringMatch?: boolean;
}

/**
 * One `sharePermissions` / `editPermissions` entry of the request body that creates or updates a
 * filter. The spec shape is the nested `SharePermission`
 * ({@link FilterSharePermission}): `{ type: 'group', group: { groupId } }`,
 * `{ type: 'project', project: { id } }`,
 * `{ type: 'projectRole', project: { id }, role: { id } }`,
 * `{ type: 'user', user: { accountId } }`, `{ type: 'global' }` or
 * `{ type: 'authenticated' }`. This type accepts the flat {@link AddFilterSharePermissionData}
 * shape for 4.x compatibility only. This shape is the `add-permission` shape. It is not part of
 * the `Filter` schema.
 */
export type FilterSharePermissionWrite = FilterSharePermission | AddFilterSharePermissionData;

/** The request body to create a new Jira saved filter. */
export interface CreateFilterData {
  readonly name: string;
  readonly description?: string;
  readonly jql?: string;
  readonly favourite?: boolean;
  readonly sharePermissions?: FilterSharePermissionWrite[];
  readonly editPermissions?: FilterSharePermissionWrite[];
}

/** The request body to update a Jira saved filter. */
export interface UpdateFilterData {
  readonly name?: string;
  readonly description?: string;
  readonly jql?: string;
  readonly favourite?: boolean;
  readonly sharePermissions?: FilterSharePermissionWrite[];
  readonly editPermissions?: FilterSharePermissionWrite[];
}

/**
 * The default share scope for new filters.
 *
 * - `GLOBAL` — All logged-in users can see the filter.
 * - `AUTHENTICATED` — An alias of `GLOBAL` on some Cloud sites. The SDK keeps it to match the spec.
 * - `PRIVATE` — Only the owner can see the filter.
 */
export type FilterShareScope = 'GLOBAL' | 'AUTHENTICATED' | 'PRIVATE';

export interface DefaultShareScopeResponse {
  readonly scope: FilterShareScope;
}

/**
 * The flat write shape of `POST /rest/api/3/filter/{id}/permission`
 * (`SharePermissionInputBean` schema). The request bodies that create or update a filter use the
 * nested shape. See {@link FilterSharePermissionWrite}.
 *
 * `type` is necessary. Jira makes the other fields necessary for some permission types. For
 * example, with `project` the field `projectId` is necessary. With `group`, `groupname` or
 * `groupId` is necessary. With `user`, `accountId` is necessary. With `projectRole`,
 * `projectId` + `projectRoleId` are necessary. If you write the values `projectRole` and
 * `authenticated`, Jira returns them as `project` and `loggedin` when you read the filter.
 *
 * The spec write enum has these values: `user`, `project`, `group`, `projectRole`, `global`, and
 * `authenticated`. To create a "logged-in users" permission, use `authenticated`. Jira returns it
 * as `loggedin` in responses.
 *
 * Note: This type accepts `loggedin` for compatibility with the callers that use it at this time.
 * But this value is NOT a correct write value in the Jira v3 spec
 * (`SharePermissionInputBean.type`). You should use `authenticated`.
 */
export interface AddFilterSharePermissionData {
  readonly type:
    | 'user'
    | 'group'
    | 'project'
    | 'projectRole'
    | 'global'
    | 'authenticated'
    /** @deprecated This is not a correct write value in the spec. Use `authenticated`. */
    | 'loggedin';
  readonly projectId?: string;
  readonly groupname?: string;
  readonly groupId?: string;
  readonly projectRoleId?: string;
  readonly accountId?: string;
  readonly rights?: number;
}

/** One column in the saved column configuration of the user for a filter. */
export interface FilterColumn {
  readonly label: string;
  readonly value: string;
}

/**
 * The query parameters that `GET /filter/{id}`, `POST /filter`, and `PUT /filter/{id}` share. The
 * spec has `expand` and `overrideSharePermissions` for all three endpoints.
 */
export interface FilterQueryParams {
  readonly expand?: string;
  readonly overrideSharePermissions?: boolean;
}

/** The parameters of `GET /rest/api/3/filter/favourite`. */
export interface ListFavouriteFiltersParams {
  readonly expand?: string;
}

/** The parameters of `GET /rest/api/3/filter/my`. */
export interface ListMyFiltersParams {
  readonly expand?: string;
  readonly includeFavourites?: boolean;
}

export class FiltersResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of filters. The optional parameters filter the results. */
  async list(params?: ListFiltersParams): Promise<OffsetPaginatedResponse<Filter>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.expand !== undefined) query['expand'] = params.expand;
      // `id` is a `type: array` query parameter (repeated `id=a&id=b`), built
      // into the path below — not CSV-joined into the scalar query bag.
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.filterName !== undefined) query['filterName'] = params.filterName;
      if (params.accountId !== undefined) query['accountId'] = params.accountId;
      if (params.owner !== undefined) query['owner'] = params.owner;
      if (params.groupname !== undefined) query['groupname'] = params.groupname;
      if (params.groupId !== undefined) query['groupId'] = params.groupId;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
      if (params.overrideSharePermissions !== undefined) {
        query['overrideSharePermissions'] = params.overrideSharePermissions;
      }
      if (params.isSubstringMatch !== undefined)
        query['isSubstringMatch'] = params.isSubstringMatch;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<Filter>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/filter/search`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /** Gets the filter that has the specified ID. */
  async get(id: string, params?: FilterQueryParams): Promise<Filter> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.overrideSharePermissions !== undefined) {
      query['overrideSharePermissions'] = params.overrideSharePermissions;
    }
    const response = await this.transport.request<Filter>({
      method: 'GET',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Creates a new filter. */
  async create(data: CreateFilterData, params?: FilterQueryParams): Promise<Filter> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.overrideSharePermissions !== undefined) {
      query['overrideSharePermissions'] = params.overrideSharePermissions;
    }
    const response = await this.transport.request<Filter>({
      method: 'POST',
      path: `${this.baseUrl}/filter`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Updates a filter. */
  async update(id: string, data: UpdateFilterData, params?: FilterQueryParams): Promise<Filter> {
    const query: Record<string, string | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.overrideSharePermissions !== undefined) {
      query['overrideSharePermissions'] = params.overrideSharePermissions;
    }
    const response = await this.transport.request<Filter>({
      method: 'PUT',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Deletes a filter. */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}`,
    });
  }

  // ── Columns (B452-B454) ─────────────────────────────────────────────────────

  /** Gets the saved column configuration of a filter. */
  async getColumns(id: string): Promise<FilterColumn[]> {
    const response = await this.transport.request<FilterColumn[]>({
      method: 'GET',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/columns`,
    });
    return response.data;
  }

  /**
   * Replaces the column configuration of a filter.
   *
   * The method sends `{ "columns": ["key1", "key2", ...] }` as JSON. This is the format of the
   * spec. An empty array clears the columns of the filter.
   */
  async setColumns(id: string, columns: string[]): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/columns`,
      body: { columns },
    });
  }

  /** Resets the column configuration of a filter to the system default. */
  async resetColumns(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/columns`,
    });
  }

  // ── Favourites (B455-B456, B464) ────────────────────────────────────────────

  /** Marks a filter as a favorite of the current user. */
  async addFavourite(id: string, params?: { expand?: string }): Promise<Filter> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Filter>({
      method: 'PUT',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/favourite`,
      query,
    });
    return response.data;
  }

  /** Removes a filter from the favorites of the current user. */
  async removeFavourite(id: string, params?: { expand?: string }): Promise<Filter> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Filter>({
      method: 'DELETE',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/favourite`,
      query,
    });
    return response.data;
  }

  /** Gets the favorite filters of the current user. */
  async listFavourites(params?: ListFavouriteFiltersParams): Promise<Filter[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<Filter[]>({
      method: 'GET',
      path: `${this.baseUrl}/filter/favourite`,
      query,
    });
    return response.data;
  }

  // ── My filters (B465) ───────────────────────────────────────────────────────

  /** Gets the filters that the current user owns. */
  async listMy(params?: ListMyFiltersParams): Promise<Filter[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    if (params?.includeFavourites !== undefined) {
      query['includeFavourites'] = params.includeFavourites;
    }
    const response = await this.transport.request<Filter[]>({
      method: 'GET',
      path: `${this.baseUrl}/filter/my`,
      query,
    });
    return response.data;
  }

  // ── Owner (B457) ────────────────────────────────────────────────────────────

  /**
   * Changes the owner of a filter to a new owner.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async changeOwner(id: string, accountId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/owner`,
      body: { accountId },
    });
  }

  // ── Permissions (B458-B461) ─────────────────────────────────────────────────

  /** Gets the share permissions of a filter. */
  async listPermissions(id: string): Promise<FilterSharePermission[]> {
    const response = await this.transport.request<FilterSharePermission[]>({
      method: 'GET',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/permission`,
    });
    return response.data;
  }

  /** Adds a new share permission to a filter. */
  async addPermission(
    id: string,
    data: AddFilterSharePermissionData,
  ): Promise<FilterSharePermission[]> {
    const response = await this.transport.request<FilterSharePermission[]>({
      method: 'POST',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/permission`,
      body: data,
    });
    return response.data;
  }

  /** Gets the share permission that has the specified ID. */
  async getPermission(id: string, permissionId: string): Promise<FilterSharePermission> {
    const response = await this.transport.request<FilterSharePermission>({
      method: 'GET',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/permission/${encodePathSegment(permissionId)}`,
    });
    return response.data;
  }

  /** Deletes one share permission. */
  async deletePermission(id: string, permissionId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/filter/${encodePathSegment(id)}/permission/${encodePathSegment(permissionId)}`,
    });
  }

  // ── Default share scope (B462-B463) ────────────────────────────────────────

  /** Gets the default share scope of the current user for new filters. */
  async getDefaultShareScope(): Promise<DefaultShareScopeResponse> {
    const response = await this.transport.request<DefaultShareScopeResponse>({
      method: 'GET',
      path: `${this.baseUrl}/filter/defaultShareScope`,
    });
    return response.data;
  }

  /** Sets the default share scope of the current user for new filters. */
  async setDefaultShareScope(scope: FilterShareScope): Promise<DefaultShareScopeResponse> {
    const response = await this.transport.request<DefaultShareScopeResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/filter/defaultShareScope`,
      body: { scope },
    });
    return response.data;
  }

  /** Gets each filter from all the pages. */
  async *listAll(params?: Omit<ListFiltersParams, 'startAt'>): AsyncGenerator<Filter> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.expand !== undefined) query['expand'] = params.expand;
      // `id` is a `type: array` query parameter (repeated `id=a&id=b`), built
      // into the path below — not CSV-joined into the scalar query bag.
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.filterName !== undefined) query['filterName'] = params.filterName;
      if (params.accountId !== undefined) query['accountId'] = params.accountId;
      if (params.owner !== undefined) query['owner'] = params.owner;
      if (params.groupname !== undefined) query['groupname'] = params.groupname;
      if (params.groupId !== undefined) query['groupId'] = params.groupId;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
      if (params.overrideSharePermissions !== undefined) {
        query['overrideSharePermissions'] = params.overrideSharePermissions;
      }
      if (params.isSubstringMatch !== undefined)
        query['isSubstringMatch'] = params.isSubstringMatch;
    }

    yield* paginateOffset<Filter>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/filter/search`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }
}
