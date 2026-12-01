import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

// ─── Response types ────────────────────────────────────────────────────────

/**
 * The scope of a screen or permission scheme.
 * The spec `Scope` schema has this shape. The `type` property is a closed enum.
 * The `project` property has the shape of `ProjectDetails`.
 */
export interface ScreenScope {
  readonly type?: 'PROJECT' | 'TEMPLATE';
  readonly project?: {
    readonly id?: string;
    readonly key?: string;
    readonly name?: string;
    readonly self?: string;
    readonly simplified?: boolean;
    readonly projectTypeKey?: 'software' | 'service_desk' | 'business' | 'product_discovery';
  };
}

/** A Jira screen. */
export interface Screen {
  readonly description?: string;
  readonly id?: number;
  readonly name?: string;
  /** The scope of the screen. In the spec, this is a `Scope` object. */
  readonly scope?: ScreenScope;
}

/** A screen tab. */
export interface ScreenableTab {
  readonly id?: number;
  readonly name?: string;
}

/** A screen field. */
export interface ScreenableField {
  readonly id?: string;
  readonly name?: string;
}

/** A pair of a screen and a tab, as GET /screens/tabs returns it. */
export interface ScreenTabRef {
  readonly screenId?: number;
  readonly tabId?: number;
  readonly tabName?: string;
}

// ─── Request body types ───────────────────────────────────────────────────

/** Request body for POST /rest/api/3/screens (create screen). */
export interface CreateScreenData {
  /** The name of the screen. This property is necessary. */
  readonly name: string;
  readonly description?: string;
}

/** Request body for PUT /rest/api/3/screens/{screenId} (update screen). */
export interface UpdateScreenData {
  readonly name?: string;
  readonly description?: string;
}

/** Request body for POST /rest/api/3/screens/{screenId}/tabs (create tab). */
export interface CreateScreenTabData {
  /** The name of the tab. This property is necessary. */
  readonly name: string;
}

/** Request body for PUT /rest/api/3/screens/{screenId}/tabs/{tabId} (change tab name). */
export interface UpdateScreenTabData {
  /** The new name of the tab. This property is necessary. */
  readonly name: string;
}

/** Request body for POST /rest/api/3/screens/{screenId}/tabs/{tabId}/fields (add field). */
export interface AddFieldToTabData {
  /** The ID of the field. This property is necessary. */
  readonly fieldId: string;
}

/** Request body for POST /rest/api/3/screens/{screenId}/tabs/{tabId}/fields/{id}/move. */
export interface MoveFieldData {
  readonly after?: string;
  readonly position?: 'Earlier' | 'Later' | 'First' | 'Last';
}

// ─── Query param interfaces ───────────────────────────────────────────────

/** The values that sort the results of GET /rest/api/3/screens are a closed enum in the v3 spec. */
export type ScreensOrderBy = 'name' | '-name' | '+name' | 'id' | '-id' | '+id';

/** Query parameters for GET /rest/api/3/screens. */
export interface ListScreensParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The screen IDs to filter by. */
  readonly id?: number[];
  readonly queryString?: string;
  /** The scopes to filter by. The spec has a closed enum: `GLOBAL`, `TEMPLATE`, `PROJECT`. */
  readonly scope?: ('GLOBAL' | 'TEMPLATE' | 'PROJECT')[];
  readonly orderBy?: ScreensOrderBy;
}

/** Query parameters for GET /rest/api/3/screens/{screenId}/tabs/{tabId}/fields. */
export interface ListTabFieldsParams {
  readonly projectKey?: string;
}

/** Query parameters for GET /rest/api/3/screens/tabs. */
export interface ListAllTabsParams {
  readonly screenId?: number[];
  readonly tabId?: number[];
  readonly startAt?: number;
  readonly maxResult?: number;
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The Jira Screens resource for B746-B761.
 *
 * It has the methods for the endpoints of `/rest/api/3/screens`: paginated lists,
 * CRUD, tabs, tab fields, field move, and add-to-default.
 */
export class ScreensResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B746: Gets one page of screens. The method uses offset pagination.
   * GET /rest/api/3/screens
   */
  async list(params?: ListScreensParams): Promise<OffsetPaginatedResponse<Screen>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<Screen>>({
      method: 'GET',
      path: buildScreensPath(`${this.baseUrl}/screens`, params),
      query,
    });
    return response.data;
  }

  /**
   * B746: Gets each screen from all the pages. It uses {@link paginateOffset} to get the pages.
   */
  async *listAll(params?: Omit<ListScreensParams, 'startAt'>): AsyncGenerator<Screen> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<Screen>(
      this.transport,
      buildScreensPath(`${this.baseUrl}/screens`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B747: Creates a screen.
   * POST /rest/api/3/screens
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateScreenData): Promise<Screen> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<Screen>({
      method: 'POST',
      path: `${this.baseUrl}/screens`,
      body,
    });
    return response.data;
  }

  /**
   * B748: Deletes a screen.
   * DELETE /rest/api/3/screens/{screenId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(screenId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}`,
    });
  }

  /**
   * B749: Updates a screen.
   * PUT /rest/api/3/screens/{screenId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(screenId: number, data: UpdateScreenData): Promise<Screen> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<Screen>({
      method: 'PUT',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}`,
      body,
    });
    return response.data;
  }

  /**
   * B750: Gets the available fields of a screen.
   * GET /rest/api/3/screens/{screenId}/availableFields
   */
  async listAvailableFields(screenId: number): Promise<ScreenableField[]> {
    const response = await this.transport.request<ScreenableField[]>({
      method: 'GET',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/availableFields`,
    });
    return response.data;
  }

  /**
   * B751: Gets the tabs of a screen.
   * GET /rest/api/3/screens/{screenId}/tabs
   */
  async listTabs(screenId: number, projectKey?: string): Promise<ScreenableTab[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (projectKey !== undefined) query['projectKey'] = projectKey;
    const response = await this.transport.request<ScreenableTab[]>({
      method: 'GET',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs`,
      query,
    });
    return response.data;
  }

  /**
   * B752: Creates a tab on a screen.
   * POST /rest/api/3/screens/{screenId}/tabs
   */
  async createTab(screenId: number, data: CreateScreenTabData): Promise<ScreenableTab> {
    const response = await this.transport.request<ScreenableTab>({
      method: 'POST',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs`,
      body: { name: data.name },
    });
    return response.data;
  }

  /**
   * B753: Deletes a tab from a screen.
   * DELETE /rest/api/3/screens/{screenId}/tabs/{tabId}
   */
  async deleteTab(screenId: number, tabId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}`,
    });
  }

  /**
   * B754: Changes the name of a tab on a screen.
   * PUT /rest/api/3/screens/{screenId}/tabs/{tabId}
   */
  async updateTab(
    screenId: number,
    tabId: number,
    data: UpdateScreenTabData,
  ): Promise<ScreenableTab> {
    const response = await this.transport.request<ScreenableTab>({
      method: 'PUT',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}`,
      body: { name: data.name },
    });
    return response.data;
  }

  /**
   * B755: Gets the fields on a screen tab.
   * GET /rest/api/3/screens/{screenId}/tabs/{tabId}/fields
   */
  async listTabFields(
    screenId: number,
    tabId: number,
    params?: ListTabFieldsParams,
  ): Promise<ScreenableField[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.projectKey !== undefined) query['projectKey'] = params.projectKey;
    const response = await this.transport.request<ScreenableField[]>({
      method: 'GET',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}/fields`,
      query,
    });
    return response.data;
  }

  /**
   * B756: Adds a field to a screen tab.
   * POST /rest/api/3/screens/{screenId}/tabs/{tabId}/fields
   */
  async addFieldToTab(
    screenId: number,
    tabId: number,
    data: AddFieldToTabData,
    skipFieldAssociation?: boolean,
  ): Promise<ScreenableField> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (skipFieldAssociation !== undefined) query['skipFieldAssociation'] = skipFieldAssociation;
    const response = await this.transport.request<ScreenableField>({
      method: 'POST',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}/fields`,
      body: { fieldId: data.fieldId },
      query,
    });
    return response.data;
  }

  /**
   * B757: Removes a field from a screen tab.
   * DELETE /rest/api/3/screens/{screenId}/tabs/{tabId}/fields/{id}
   */
  async removeFieldFromTab(screenId: number, tabId: number, id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}/fields/${encodePathSegment(id)}`,
    });
  }

  /**
   * B758: Moves a field on a screen tab.
   * POST /rest/api/3/screens/{screenId}/tabs/{tabId}/fields/{id}/move
   */
  async moveField(screenId: number, tabId: number, id: string, data: MoveFieldData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.after !== undefined) body['after'] = data.after;
    if (data.position !== undefined) body['position'] = data.position;
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}/fields/${encodePathSegment(id)}/move`,
      body,
    });
  }

  /**
   * B759: Moves a tab on a screen.
   * POST /rest/api/3/screens/{screenId}/tabs/{tabId}/move/{pos}
   */
  async moveTab(screenId: number, tabId: number, pos: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/screens/${encodePathSegment(String(screenId))}/tabs/${encodePathSegment(String(tabId))}/move/${encodePathSegment(String(pos))}`,
    });
  }

  /**
   * B760: Adds a field to the default screen.
   * POST /rest/api/3/screens/addToDefault/{fieldId}
   */
  async addToDefault(fieldId: string): Promise<unknown> {
    const response = await this.transport.request<unknown>({
      method: 'POST',
      path: `${this.baseUrl}/screens/addToDefault/${encodePathSegment(fieldId)}`,
    });
    return response.data;
  }

  /**
   * B761: Gets one page of screen tabs across screens. The method uses offset pagination.
   * GET /rest/api/3/screens/tabs
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listScreenTabs(params?: ListAllTabsParams): Promise<OffsetPaginatedResponse<ScreenTabRef>> {
    if (params?.maxResult !== undefined) validatePageSize(params.maxResult, 'maxResult');
    const query = buildListAllTabsQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<ScreenTabRef>>({
      method: 'GET',
      path: buildScreenTabsPath(`${this.baseUrl}/screens/tabs`, params),
      query,
    });
    return response.data;
  }

  /**
   * B761: Gets each screen tab across screens from all the pages.
   *
   * The `/rest/api/3/screens/tabs` endpoint uses `maxResult` (no trailing
   * 's') as its page-size query parameter. This is different from the standard Jira
   * offset pagination, which uses `maxResults`. Because {@link paginateOffset} always adds
   * `maxResults` to the query, this generator runs its own loop. The loop sends the correct
   * query parameter.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAllScreenTabs(
    params?: Omit<ListAllTabsParams, 'startAt'>,
  ): AsyncGenerator<ScreenTabRef> {
    if (params?.maxResult !== undefined) validatePageSize(params.maxResult, 'maxResult');
    const pageSize = params?.maxResult ?? 100;
    const basePath = buildScreenTabsPath(`${this.baseUrl}/screens/tabs`, params);
    let startAt = 0;

    while (true) {
      const query: Record<string, string | number | boolean | undefined> = {
        startAt,
        maxResult: pageSize,
      };
      const response = await this.transport.request<OffsetPaginatedResponse<ScreenTabRef>>({
        method: 'GET',
        path: basePath,
        query,
      });
      const page = response.data;
      for (const item of page.values) {
        yield item;
      }
      const isLast =
        page.isLast ?? (page.total !== undefined && startAt + page.values.length >= page.total);
      if (isLast || page.values.length === 0) break;
      startAt += page.values.length;
    }
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListScreensParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` and `scope` are `type: array` query params, emitted as repeated
  // params via `buildScreensPath` (not CSV-joined into the scalar bag).
  if (params?.queryString !== undefined) query['queryString'] = params.queryString;
  if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
  return query;
}

/**
 * Adds the `id` and `scope` (`type: array`) query parameters to a screens URL path.
 * It adds one query parameter for each value.
 */
function buildScreensPath(basePath: string, params: ListScreensParams | undefined): string {
  let path = appendRepeatedParams(basePath, 'id', params?.id);
  path = appendRepeatedParams(path, 'scope', params?.scope);
  return path;
}

function buildListAllTabsQuery(
  params: ListAllTabsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  // `screenId` and `tabId` are `type: array` query params, emitted as repeated
  // params via `buildScreenTabsPath` (not CSV-joined into the scalar bag).
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResult !== undefined) query['maxResult'] = params.maxResult;
  return query;
}

/**
 * Adds the `screenId` and `tabId` (`type: array`) query parameters to a tabs URL path.
 * It adds one query parameter for each value.
 */
function buildScreenTabsPath(basePath: string, params: ListAllTabsParams | undefined): string {
  let path = appendRepeatedParams(basePath, 'screenId', params?.screenId);
  path = appendRepeatedParams(path, 'tabId', params?.tabId);
  return path;
}
