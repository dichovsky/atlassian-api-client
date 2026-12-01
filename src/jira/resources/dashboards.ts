import type { Transport, Logger } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * A share permission entry on a Jira dashboard. This is the read shape: the `SharePermission`
 * schema.
 *
 * The spec enum includes these values:
 * - `projectRole` is write-only. In a read, the server changes it to `project`.
 * - `authenticated` is write-only. In a read, it shows as `loggedin`.
 * - `project-unknown` is a value that the server returns if the user cannot get access to the
 *   project.
 *
 * The `id` property is readOnly int64. Responses have it and write requests do not have it.
 */
export interface DashboardSharePermission {
  readonly type:
    | 'global'
    | 'loggedin'
    | 'project'
    | 'group'
    | 'user'
    | 'projectRole'
    | 'authenticated'
    | 'project-unknown';
  /** The ID of the share permission (readOnly, int64). */
  readonly id?: number;
  readonly project?: { readonly id: string };
  readonly role?: { readonly id: number };
  readonly group?: { readonly name?: string; readonly groupId?: string };
  readonly user?: { readonly accountId: string };
}

/** A Jira dashboard that has gadgets and share permissions (`Dashboard` schema). */
export interface Dashboard {
  readonly id: string;
  readonly self?: string;
  readonly name: string;
  readonly description?: string;
  readonly owner?: { readonly accountId: string; readonly displayName?: string };
  readonly popularity?: number;
  readonly rank?: number;
  readonly isFavourite?: boolean;
  /** If true, the current user has permission to edit the dashboard (readOnly). */
  readonly isWritable?: boolean;
  /** If true, this dashboard is the system dashboard (readOnly). */
  readonly systemDashboard?: boolean;
  /** The automatic refresh interval in milliseconds (readOnly). */
  readonly automaticRefreshMs?: number;
  readonly sharePermissions?: DashboardSharePermission[];
  readonly editPermissions?: DashboardSharePermission[];
  readonly view?: string;
}

/**
 * The query parameters for the list of Jira dashboards (`GET /dashboard`, `getAllDashboards`).
 *
 * The endpoint accepts only `filter`, `startAt`, and `maxResults`. To sort or to expand the
 * results, use {@link SearchDashboardsParams} with `search()`.
 */
export interface ListDashboardsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly filter?: 'my' | 'favourite';
}

/**
 * The request body to create a new Jira dashboard (`DashboardDetails` schema).
 *
 * The spec makes `name`, `sharePermissions`, and `editPermissions` necessary. Jira rejects a body
 * that does not have `editPermissions`. This property is optional here only so that the compiler
 * finds no type errors in the code of 4.x callers. Always send it (`[]` for editing by the owner
 * only).
 */
export interface CreateDashboardData {
  readonly name: string;
  readonly description?: string;
  readonly sharePermissions: DashboardSharePermission[];
  /**
   * The spec makes this property necessary (`DashboardDetails.required`). It is optional only so
   * that the compiler finds no type errors in the code of 4.x callers.
   */
  readonly editPermissions?: DashboardSharePermission[];
}

/**
 * The request body to update a Jira dashboard (`DashboardDetails` schema). The contract is the
 * same as for {@link CreateDashboardData}: always send `editPermissions`.
 */
export interface UpdateDashboardData {
  readonly name: string;
  readonly description?: string;
  readonly sharePermissions: DashboardSharePermission[];
  /**
   * The spec makes this property necessary (`DashboardDetails.required`). It is optional only so
   * that the compiler finds no type errors in the code of 4.x callers.
   */
  readonly editPermissions?: DashboardSharePermission[];
}

/**
 * The query parameters for `POST /dashboard`, `PUT /dashboard/{id}` and
 * `POST /dashboard/{id}/copy`.
 */
export interface DashboardWriteParams {
  /**
   * If true, the request uses admin-level permissions. For example, use it to edit a dashboard
   * that a different user owns. The default is `false`. This is only for users who have the
   * *Administer Jira* global permission.
   */
  readonly extendAdminPermissions?: boolean;
}

/** The position of a gadget on its dashboard. */
export interface DashboardGadgetPosition {
  readonly row: number;
  readonly column: number;
}

/**
 * A gadget instance that is attached to a dashboard (`DashboardGadget` schema).
 *
 * The spec makes `color`, `position`, and `title` necessary. `moduleKey` and `uri` are optional.
 */
export interface DashboardGadget {
  readonly id: number;
  readonly moduleKey?: string;
  readonly uri?: string;
  /**
   * The spec makes this property necessary. The value is one of the colors in the spec enum.
   */
  readonly color: string;
  /** The spec makes this property necessary. The value is the grid position of the gadget. */
  readonly position: DashboardGadgetPosition;
  /** The spec makes this property necessary. The value is the display title of the gadget. */
  readonly title: string;
}

export interface DashboardGadgetsResponse {
  readonly gadgets: DashboardGadget[];
}

export interface AddDashboardGadgetData {
  readonly moduleKey?: string;
  readonly uri?: string;
  readonly color?: string;
  readonly position?: DashboardGadgetPosition;
  readonly title?: string;
  readonly ignoreUriAndModuleKeyValidation?: boolean;
}

export interface UpdateDashboardGadgetData {
  readonly title?: string;
  readonly color?: string;
  readonly position?: DashboardGadgetPosition;
}

/**
 * One property key entry (`PropertyKey` schema).
 * The two properties are readOnly and optional in the spec.
 */
export interface DashboardItemPropertyKey {
  readonly self?: string;
  readonly key?: string;
}

/**
 * The response body of `GET /dashboard/{dashboardId}/items/{itemId}/properties`
 * (`PropertyKeys` schema).
 */
export interface DashboardItemPropertyKeys {
  readonly keys?: readonly DashboardItemPropertyKey[];
}

export interface DashboardItemProperty {
  readonly key: string;
  readonly value: unknown;
}

/**
 * The request body for POST /dashboard/{id}/copy (`copyDashboard`).
 * The spec makes `name`, `sharePermissions`, and `editPermissions` necessary
 * (`DashboardDetails` schema `required` array). `description` is optional.
 */
export interface CopyDashboardData {
  readonly name: string;
  readonly description?: string;
  readonly sharePermissions: DashboardSharePermission[];
  readonly editPermissions: DashboardSharePermission[];
}

/**
 * The action that `PUT /dashboard/bulk/edit` accepts
 * (`BulkEditShareableEntityRequest.action` enum).
 *
 * Spec enum: `changeOwner`, `changePermission`, `addPermission`, `removePermission`.
 * `changePermissionAndAddPermission` and `delete` are NOT in the spec.
 */
export type BulkEditDashboardAction =
  | 'changeOwner'
  | 'changePermission'
  | 'addPermission'
  | 'removePermission';

export interface BulkEditDashboardsData {
  /** The IDs of the dashboards to edit in bulk. Spec schema: `integer[]` (format: int64). */
  readonly entityIds: readonly number[];
  readonly action: BulkEditDashboardAction;
  /**
   * This property is necessary if the action is `changeOwner` (`BulkChangeOwnerDetails` schema).
   * The spec makes `newOwner` and `autofixName` necessary.
   */
  readonly changeOwnerDetails?: {
    readonly newOwner: string;
    /**
     * The spec makes this property necessary
     * (`BulkChangeOwnerDetails.required: [autofixName, newOwner]`).
     */
    readonly autofixName: boolean;
  };
  readonly extendAdminPermissions?: boolean;
  /**
   * This property is necessary if the action changes permissions (`PermissionDetails` schema).
   * The spec makes `sharePermissions` and `editPermissions` necessary.
   */
  readonly permissionDetails?: {
    readonly sharePermissions: DashboardSharePermission[];
    readonly editPermissions: DashboardSharePermission[];
  };
}

/**
 * The response of `PUT /dashboard/bulk/edit` (`BulkEditShareableEntityResponse` schema).
 *
 * The spec makes `action` necessary. `entityErrors` is an object. Each key is a dashboard ID and
 * each value has the error details. The previous `taskId`/`status` shape was not in the API.
 */
export interface BulkEditDashboardsResponse {
  readonly action: BulkEditDashboardAction;
  readonly entityErrors?: Record<
    string,
    { readonly errorMessages?: string[]; readonly errors?: Record<string, string> }
  >;
}

/** A description of an available gadget in the catalog (`GET /dashboard/gadgets`). */
export interface AvailableDashboardGadget {
  readonly moduleKey?: string;
  readonly uri?: string;
  readonly title: string;
}

export interface AvailableDashboardGadgetsResponse {
  readonly gadgets: AvailableDashboardGadget[];
}

/**
 * The optional filter parameters for `GET /dashboard/{dashboardId}/gadget`.
 * All three are `type: array` query parameters. The SDK sends one query parameter for each value,
 * not a CSV list.
 */
export interface ListGadgetsParams {
  /**
   * The module keys to use as a filter. The SDK sends one query parameter for each value:
   * `moduleKey=key:one&moduleKey=key:two`.
   */
  readonly moduleKey?: string[];
  /**
   * The URIs to use as a filter. The SDK sends one query parameter for each value:
   * `uri=/rest/...&uri=/rest/...`.
   */
  readonly uri?: string[];
  /**
   * The gadget IDs (int64) to use as a filter. The SDK sends one query parameter for each value:
   * `gadgetId=10000&gadgetId=10001`.
   */
  readonly gadgetId?: number[];
}

/**
 * @deprecated `GET /dashboard/gadgets` (`getAllAvailableDashboardGadgets`) accepts NO query
 * parameters. The catalog endpoint on the server does not filter by moduleKey, uri, gadgetId, or
 * dashboardId. The SDK keeps these properties only for callers that gave them before this fact was
 * found. A value for them has no effect on the response.
 *
 * To filter the gadgets of one dashboard, use {@link DashboardsResource.listGadgets}.
 */
export interface ListAvailableGadgetsParams {
  readonly moduleKey?: string[];
  readonly uri?: string[];
  readonly gadgetId?: number[];
  readonly dashboardId?: string[];
}

/** The sort values that `GET /dashboard/search` accepts. */
export type SearchDashboardsOrderBy =
  | 'description'
  | '-description'
  | '+description'
  | 'favorite_count'
  | '-favorite_count'
  | '+favorite_count'
  | 'id'
  | '-id'
  | '+id'
  | 'is_favorite'
  | '-is_favorite'
  | '+is_favorite'
  | 'name'
  | '-name'
  | '+name'
  | 'owner'
  | '-owner'
  | '+owner';

/** The status filter for `GET /dashboard/search`. */
export type SearchDashboardsStatus = 'active' | 'archived' | 'deleted';

export interface SearchDashboardsParams {
  readonly dashboardName?: string;
  readonly accountId?: string;
  readonly owner?: string;
  readonly groupname?: string;
  readonly groupId?: string;
  readonly projectId?: number;
  readonly orderBy?: SearchDashboardsOrderBy;
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly status?: SearchDashboardsStatus;
  readonly expand?: string;
}

export class DashboardsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of dashboards, with an optional filter. */
  async list(params?: ListDashboardsParams): Promise<OffsetPaginatedResponse<Dashboard>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.filter !== undefined) query['filter'] = params.filter;
    }

    const response = await this.transport.request<{
      dashboards: Dashboard[];
      startAt: number;
      maxResults: number;
      total: number;
    }>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard`,
      query,
    });

    return {
      values: response.data.dashboards,
      startAt: response.data.startAt,
      maxResults: response.data.maxResults,
      total: response.data.total,
    };
  }

  /** Gets the dashboard that has the specified ID. */
  async get(id: string): Promise<Dashboard> {
    const response = await this.transport.request<Dashboard>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /**
   * Creates a new dashboard.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateDashboardData, params?: DashboardWriteParams): Promise<Dashboard> {
    const query = dashboardWriteQuery(params);
    const response = await this.transport.request<Dashboard>({
      method: 'POST',
      path: `${this.baseUrl}/dashboard`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * Updates a dashboard.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(
    id: string,
    data: UpdateDashboardData,
    params?: DashboardWriteParams,
  ): Promise<Dashboard> {
    const query = dashboardWriteQuery(params);
    const response = await this.transport.request<Dashboard>({
      method: 'PUT',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(id)}`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * Deletes a dashboard.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(id)}`,
    });
  }

  /**
   * B391: Gets all the gadgets on a dashboard.
   *
   * You can filter by `moduleKey`, `uri`, and `gadgetId`. All three are `type: array` query
   * parameters. The SDK sends one query parameter for each value, not a CSV list. Refer to
   * {@link ListGadgetsParams}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listGadgets(
    dashboardId: string,
    params?: ListGadgetsParams,
  ): Promise<DashboardGadgetsResponse> {
    let path = `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/gadget`;
    if (params?.moduleKey !== undefined && params.moduleKey.length > 0) {
      path = appendRepeatedParams(path, 'moduleKey', params.moduleKey);
    }
    if (params?.uri !== undefined && params.uri.length > 0) {
      path = appendRepeatedParams(path, 'uri', params.uri);
    }
    if (params?.gadgetId !== undefined && params.gadgetId.length > 0) {
      path = appendRepeatedParams(path, 'gadgetId', params.gadgetId);
    }
    const response = await this.transport.request<DashboardGadgetsResponse>({
      method: 'GET',
      path,
    });
    return response.data;
  }

  /**
   * B392: Adds a gadget to a dashboard.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async addGadget(dashboardId: string, data: AddDashboardGadgetData): Promise<DashboardGadget> {
    const body: Record<string, unknown> = {};
    if (data.moduleKey !== undefined) body['moduleKey'] = data.moduleKey;
    if (data.uri !== undefined) body['uri'] = data.uri;
    if (data.color !== undefined) body['color'] = data.color;
    if (data.position !== undefined) body['position'] = data.position;
    if (data.title !== undefined) body['title'] = data.title;
    if (data.ignoreUriAndModuleKeyValidation !== undefined) {
      body['ignoreUriAndModuleKeyValidation'] = data.ignoreUriAndModuleKeyValidation;
    }
    const response = await this.transport.request<DashboardGadget>({
      method: 'POST',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/gadget`,
      body,
    });
    return response.data;
  }

  /**
   * B394: Updates a gadget on a dashboard. The server returns 204 for the PUT request.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updateGadget(
    dashboardId: string,
    gadgetId: number,
    data: UpdateDashboardGadgetData,
  ): Promise<void> {
    if (!Number.isInteger(gadgetId) || gadgetId < 0) {
      throw new ValidationError('gadgetId must be a non-negative integer');
    }
    const body: Record<string, unknown> = {};
    if (data.title !== undefined) body['title'] = data.title;
    if (data.color !== undefined) body['color'] = data.color;
    if (data.position !== undefined) body['position'] = data.position;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/gadget/${gadgetId}`,
      body,
    });
  }

  /**
   * B393: Removes a gadget from a dashboard.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async removeGadget(dashboardId: string, gadgetId: number): Promise<void> {
    if (!Number.isInteger(gadgetId) || gadgetId < 0) {
      throw new ValidationError('gadgetId must be a non-negative integer');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/gadget/${gadgetId}`,
    });
  }

  /** B395: Gets the property keys of a dashboard item. */
  async listItemProperties(
    dashboardId: string,
    itemId: string,
  ): Promise<DashboardItemPropertyKeys> {
    const response = await this.transport.request<DashboardItemPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/items/${encodePathSegment(
        itemId,
      )}/properties`,
    });
    return response.data;
  }

  /** B397: Gets a dashboard item property. */
  async getItemProperty(
    dashboardId: string,
    itemId: string,
    propertyKey: string,
  ): Promise<DashboardItemProperty> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    const response = await this.transport.request<DashboardItemProperty>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/items/${encodePathSegment(
        itemId,
      )}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * B398: Sets a dashboard item property or replaces its value. The request body is a JSON value
   * with no fixed structure.
   */
  async setItemProperty(
    dashboardId: string,
    itemId: string,
    propertyKey: string,
    value: unknown,
  ): Promise<void> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/items/${encodePathSegment(
        itemId,
      )}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /** B396: Deletes a dashboard item property. */
  async deleteItemProperty(
    dashboardId: string,
    itemId: string,
    propertyKey: string,
  ): Promise<void> {
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(dashboardId)}/items/${encodePathSegment(
        itemId,
      )}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * B402: Copies a dashboard. `data` is necessary. The spec makes `name`, `sharePermissions`, and
   * `editPermissions` necessary in the `DashboardDetails` body.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async copy(
    id: string,
    data: CopyDashboardData,
    params?: DashboardWriteParams,
  ): Promise<Dashboard> {
    const body: Record<string, unknown> = {
      name: data.name,
      sharePermissions: data.sharePermissions,
      editPermissions: data.editPermissions,
    };
    if (data.description !== undefined) body['description'] = data.description;
    const query = dashboardWriteQuery(params);
    const response = await this.transport.request<Dashboard>({
      method: 'POST',
      path: `${this.baseUrl}/dashboard/${encodePathSegment(id)}/copy`,
      body,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B403: Applies a bulk edit action to many dashboards.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async bulkEdit(data: BulkEditDashboardsData): Promise<BulkEditDashboardsResponse> {
    if (!Array.isArray(data.entityIds) || data.entityIds.length === 0) {
      throw new ValidationError('entityIds must be a non-empty array');
    }
    for (const entry of data.entityIds) {
      if (!Number.isInteger(entry) || (entry as number) <= 0) {
        throw new ValidationError('entityIds entries must be positive integers');
      }
    }
    const body: Record<string, unknown> = {
      entityIds: data.entityIds,
      action: data.action,
    };
    if (data.changeOwnerDetails !== undefined) body['changeOwnerDetails'] = data.changeOwnerDetails;
    if (data.extendAdminPermissions !== undefined) {
      body['extendAdminPermissions'] = data.extendAdminPermissions;
    }
    if (data.permissionDetails !== undefined) body['permissionDetails'] = data.permissionDetails;
    const response = await this.transport.request<BulkEditDashboardsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/dashboard/bulk/edit`,
      body,
    });
    return response.data;
  }

  /**
   * B404: Gets the gadgets that you can add to a dashboard (`GET /dashboard/gadgets`).
   * This is the global catalog endpoint. It accepts NO query parameters.
   *
   * @param params - @deprecated The SDK ignores this parameter. `GET /dashboard/gadgets` accepts
   *   no query parameters. The SDK keeps the parameter only for compatibility with callers that
   *   gave it before. A value for it has no effect on the request that the SDK sends. To filter
   *   the gadgets of one dashboard, use {@link listGadgets}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listAvailableGadgets(
    // params is @deprecated and intentionally ignored — endpoint takes no query params
    params?: ListAvailableGadgetsParams,
  ): Promise<AvailableDashboardGadgetsResponse> {
    void params; // @deprecated — intentionally ignored; endpoint accepts no query params
    const response = await this.transport.request<AvailableDashboardGadgetsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard/gadgets`,
    });
    return response.data;
  }

  /** B405: Gets one page of dashboard search results. The method uses offset pagination. */
  async search(params?: SearchDashboardsParams): Promise<OffsetPaginatedResponse<Dashboard>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.dashboardName !== undefined) query['dashboardName'] = params.dashboardName;
      if (params.accountId !== undefined) query['accountId'] = params.accountId;
      if (params.owner !== undefined) query['owner'] = params.owner;
      if (params.groupname !== undefined) query['groupname'] = params.groupname;
      if (params.groupId !== undefined) query['groupId'] = params.groupId;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.status !== undefined) query['status'] = params.status;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }
    const response = await this.transport.request<{
      values: Dashboard[];
      startAt: number;
      maxResults: number;
      total?: number;
      isLast?: boolean;
    }>({
      method: 'GET',
      path: `${this.baseUrl}/dashboard/search`,
      query,
    });
    return {
      values: response.data.values,
      startAt: response.data.startAt,
      maxResults: response.data.maxResults,
      total: response.data.total,
      isLast: response.data.isLast,
    };
  }

  /**
   * Gets each dashboard from all the pages of `/dashboard/search`. It uses {@link paginateOffset}.
   * Thus the generator moves forward by `values.length`, and never by the `maxResults` that the
   * server sends back (PR review [[B037]]). The standard safety guards of `maxPages` apply: a limit
   * on the number of pages and a warning at 80% of the limit.
   */
  async *searchAll(
    params?: Omit<SearchDashboardsParams, 'startAt'>,
    options?: { readonly maxPages?: number; readonly logger?: Logger },
  ): AsyncGenerator<Dashboard> {
    const maxResults = params?.maxResults ?? 50;
    validatePageSize(maxResults, 'maxResults');

    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.dashboardName !== undefined) query['dashboardName'] = params.dashboardName;
      if (params.accountId !== undefined) query['accountId'] = params.accountId;
      if (params.owner !== undefined) query['owner'] = params.owner;
      if (params.groupname !== undefined) query['groupname'] = params.groupname;
      if (params.groupId !== undefined) query['groupId'] = params.groupId;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.status !== undefined) query['status'] = params.status;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }

    const paginateOptions: { maxPages?: number; logger?: Logger } = {};
    if (options?.maxPages !== undefined) paginateOptions.maxPages = options.maxPages;
    if (options?.logger !== undefined) paginateOptions.logger = options.logger;

    yield* paginateOffset<Dashboard>(
      this.transport,
      `${this.baseUrl}/dashboard/search`,
      query,
      maxResults,
      paginateOptions,
    );
  }

  /**
   * Gets each dashboard from all the pages.
   *
   * Safety guards (B033): `maxPages` (the default is {@link DEFAULT_MAX_PAGES}) limits the
   * iteration. Thus a hostile server cannot keep the client in a loop without end if it returns
   * full pages with `total: undefined`. If the limit is 3 or more, the generator calls
   * `logger.warn` one time when the page count gets to 80% of the limit. The iteration also stops
   * at an empty page, at a page that is not full, or when it gets to the total.
   */
  async *listAll(
    params?: Omit<ListDashboardsParams, 'startAt'>,
    options?: { readonly maxPages?: number; readonly logger?: Logger },
  ): AsyncGenerator<Dashboard> {
    let startAt = 0;
    const maxResults = params?.maxResults ?? 50;
    validatePageSize(maxResults, 'maxResults');

    const maxPages = options?.maxPages ?? DEFAULT_MAX_PAGES;
    if (!Number.isFinite(maxPages) || !Number.isInteger(maxPages) || maxPages <= 0) {
      throw new ValidationError(`maxPages must be a positive integer, got: ${maxPages}`);
    }
    // PR review: when `maxPages` is intentionally tiny (1 or 2), the 80%
    // threshold collapses to "first page", which produces a noisy warning on
    // every normal call. Disable the warning entirely below maxPages=3 so it
    // remains useful only for the "you're approaching a real cap" case.
    const warnThreshold = maxPages < 3 ? Number.POSITIVE_INFINITY : Math.ceil(maxPages * 0.8);
    const logger = options?.logger;

    let pageCount = 0;
    let warned = false;

    while (true) {
      const page = await this.list({ ...params, startAt, maxResults });
      for (const item of page.values) yield item;

      pageCount += 1;
      if (!warned && pageCount >= warnThreshold) {
        logger?.warn('DashboardsResource.listAll: nearing maxPages limit', {
          pageCount,
          maxPages,
        });
        warned = true;
      }
      if (pageCount >= maxPages) return;

      if (page.values.length === 0) return;
      if (page.total !== undefined && startAt + maxResults >= page.total) return;
      // PR review: short-page termination. When the server returns fewer
      // dashboards than the caller-supplied `maxResults` AND omits `total`,
      // the existing `total` check above never fires and we'd keep paging
      // until `maxPages` (up to 10,000 wasted requests). Compare against the
      // caller's `maxResults` — NOT `page.maxResults` (see [[B037]]) — so a
      // hostile or buggy server cannot drive a short-page false-positive by
      // echoing back a `maxResults` value that doesn't match what was sent.
      if (page.values.length < maxResults) return;

      startAt += maxResults;
    }
  }
}

const DEFAULT_MAX_PAGES = 10_000;

/** The `extendAdminPermissions` query parameter that dashboard create, update, and copy share. */
function dashboardWriteQuery(params: DashboardWriteParams | undefined): Record<string, boolean> {
  return params?.extendAdminPermissions === undefined
    ? {}
    : { extendAdminPermissions: params.extendAdminPermissions };
}
