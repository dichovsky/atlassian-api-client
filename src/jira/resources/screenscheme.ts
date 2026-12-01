import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { IssueTypeScreenScheme } from './issuetypescreenscheme.js';

// ─── Response types ────────────────────────────────────────────────────────

/**
 * The map of screen types for a screen scheme.
 * Each value is the ID of the screen to use for that operation.
 */
export interface ScreenTypes {
  /** The screen that Jira uses when a user views an issue. */
  readonly view?: number;
  /** The screen that Jira uses when a user edits an issue. */
  readonly edit?: number;
  /** The screen that Jira uses when a user creates an issue. */
  readonly create?: number;
  /** The default screen that Jira uses when no screen is set for the operation. */
  readonly default: number;
}

/** A Jira screen scheme. */
export interface ScreenScheme {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly screens?: ScreenTypes;
  /**
   * The details of the issue type screen schemes that are related to the screen scheme.
   * In the spec, this is `PageBeanIssueTypeScreenScheme` (a paginated list of issue type
   * screen schemes).
   */
  readonly issueTypeScreenSchemes?: OffsetPaginatedResponse<IssueTypeScreenScheme>;
}

/** Response from POST /rest/api/3/screenscheme. */
export interface ScreenSchemeId {
  readonly id: number;
}

// ─── Request body types ───────────────────────────────────────────────────

/** Request body for POST /rest/api/3/screenscheme (create screen scheme). */
export interface ScreenSchemeDetails {
  /** The name of the screen scheme. This property is necessary. */
  readonly name: string;
  readonly description?: string;
  /** The map of screen types. This property is necessary. */
  readonly screens: ScreenTypes;
}

/**
 * The map of screen types for PUT /rest/api/3/screenscheme/{id}. Only updates use this map.
 * All properties are optional strings (screen IDs in quotation marks, as the `UpdateScreenTypes`
 * schema of the v3 spec shows them). Use `null` to remove the connection to a screen that is
 * not the default screen.
 */
export interface UpdateScreenTypes {
  /**
   * The default screen ID as a string.
   * If you give a value, it must include a correct screen ID.
   */
  readonly default?: string;
  /**
   * The screen ID string to use when a user creates an issue.
   * Use `null` to remove the connection.
   */
  readonly create?: string | null;
  /**
   * The screen ID string to use when a user edits an issue.
   * Use `null` to remove the connection.
   */
  readonly edit?: string | null;
  /**
   * The screen ID string to use when a user views an issue.
   * Use `null` to remove the connection.
   */
  readonly view?: string | null;
}

/** Request body for PUT /rest/api/3/screenscheme/{screenSchemeId} (update screen scheme). */
export interface UpdateScreenSchemeDetails {
  readonly name?: string;
  readonly description?: string;
  readonly screens?: UpdateScreenTypes;
}

// ─── Query param interfaces ───────────────────────────────────────────────

/**
 * The values that sort the results of GET /rest/api/3/screenscheme are a closed enum in the v3
 * spec.
 */
export type ScreenSchemeOrderBy = 'name' | '-name' | '+name' | 'id' | '-id' | '+id';

/** Query parameters for GET /rest/api/3/screenscheme. */
export interface ListScreenSchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The screen scheme IDs to filter by. */
  readonly id?: number[];
  readonly expand?: string;
  readonly queryString?: string;
  readonly orderBy?: ScreenSchemeOrderBy;
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The Jira Screen Schemes resource for B762-B765.
 *
 * It has the methods for the endpoints of `/rest/api/3/screenscheme`: paginated lists,
 * create, update, and delete.
 */
export class ScreenSchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B762: Gets one page of screen schemes. The method uses offset pagination.
   * GET /rest/api/3/screenscheme
   */
  async list(params?: ListScreenSchemesParams): Promise<OffsetPaginatedResponse<ScreenScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<ScreenScheme>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/screenscheme`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /**
   * B762: Gets each screen scheme from all the pages. It uses {@link paginateOffset} to get the
   * pages.
   */
  async *listAll(params?: Omit<ListScreenSchemesParams, 'startAt'>): AsyncGenerator<ScreenScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<ScreenScheme>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/screenscheme`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }

  /**
   * B763: Creates a screen scheme.
   * POST /rest/api/3/screenscheme
   */
  async create(data: ScreenSchemeDetails): Promise<ScreenSchemeId> {
    const screens: Record<string, number | undefined> = {
      default: data.screens.default,
    };
    if (data.screens.view !== undefined) screens['view'] = data.screens.view;
    if (data.screens.edit !== undefined) screens['edit'] = data.screens.edit;
    if (data.screens.create !== undefined) screens['create'] = data.screens.create;

    const body: Record<string, unknown> = {
      name: data.name,
      screens,
    };
    if (data.description !== undefined) body['description'] = data.description;

    const response = await this.transport.request<ScreenSchemeId>({
      method: 'POST',
      path: `${this.baseUrl}/screenscheme`,
      body,
    });
    return response.data;
  }

  /**
   * B765: Updates a screen scheme. Returns void (204 No Content).
   * PUT /rest/api/3/screenscheme/{screenSchemeId}
   */
  async update(screenSchemeId: string, data: UpdateScreenSchemeDetails): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.screens !== undefined) {
      const screens: Record<string, string | null> = {};
      // default cannot be null (spec: "must include a screen ID as a default screen is required")
      if (data.screens.default !== undefined) screens['default'] = data.screens.default;
      // view/edit/create can be null to remove the association
      if (data.screens.view !== undefined) screens['view'] = data.screens.view;
      if (data.screens.edit !== undefined) screens['edit'] = data.screens.edit;
      if (data.screens.create !== undefined) screens['create'] = data.screens.create;
      body['screens'] = screens;
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/screenscheme/${encodePathSegment(screenSchemeId)}`,
      body,
    });
  }

  /**
   * B764: Deletes a screen scheme.
   * DELETE /rest/api/3/screenscheme/{screenSchemeId}
   */
  async delete(screenSchemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/screenscheme/${encodePathSegment(screenSchemeId)}`,
    });
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListScreenSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` is a `type: array` query parameter (repeated `id=a&id=b`), built into
  // the path via `appendRepeatedParams` at each call site — not CSV-joined.
  if (params?.expand !== undefined) query['expand'] = params.expand;
  if (params?.queryString !== undefined) query['queryString'] = params.queryString;
  if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;
  return query;
}
