import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';

// ─── Response types ────────────────────────────────────────────────────────

/** The Jira and JSM views that a UI modification context can use. */
export type UiModificationViewType =
  | 'GIC'
  | 'IssueView'
  | 'IssueTransition'
  | 'JSMRequestCreate'
  | 'GICAgentView'
  | 'IssueViewAgentView'
  | 'IssueTransitionAgentView';

/** The context in which Jira applies a UI modification (the response shape). */
export interface UiModificationContextDetails {
  /**
   * The ID of the UI modification context.
   * Spec: `readOnly`. The response has this property. Do not send it in a request body.
   */
  readonly id?: string;
  /**
   * If true, the context is available.
   * Spec: `readOnly`. The response has this property. Do not send it in a request body.
   */
  readonly isAvailable?: boolean;
  /** The issue type ID of the context. A null value is a wildcard. */
  readonly issueTypeId?: string | null;
  /** The portal ID of the context (JSM only). */
  readonly portalId?: string;
  /** The project ID of the context. A null value is a wildcard. */
  readonly projectId?: string | null;
  /** The request type ID of the context (JSM only). */
  readonly requestTypeId?: string;
  /** The view type of the context. */
  readonly viewType?: UiModificationViewType | null;
}

/**
 * The shape of the request body for a UI modification context.
 *
 * This type is the same as `UiModificationContextDetails`, but it does not have the `readOnly`
 * properties (`id`, `isAvailable`). The caller must not send these properties to the server.
 * Spec: The `UiModificationContextDetails` schema is `writeOnly: true`. In this schema, `id` and
 * `isAvailable` are `readOnly: true`.
 */
export interface UiModificationContextInput {
  /** The issue type ID of the context. A null value is a wildcard. */
  readonly issueTypeId?: string | null;
  /** The portal ID of the context (JSM only). */
  readonly portalId?: string;
  /** The project ID of the context. A null value is a wildcard. */
  readonly projectId?: string | null;
  /** The request type ID of the context (JSM only). */
  readonly requestTypeId?: string;
  /** The view type of the context. */
  readonly viewType?: UiModificationViewType | null;
}

/** A Jira UI modification. */
export interface UiModificationDetails {
  /** The ID of the UI modification. */
  readonly id: string;
  /** The name of the UI modification. */
  readonly name: string;
  /** The URL of the UI modification. */
  readonly self: string;
  /** The description of the UI modification. */
  readonly description?: string;
  /** The data of the UI modification. */
  readonly data?: string;
  /** The list of the contexts of the UI modification. */
  readonly contexts?: readonly UiModificationContextDetails[];
}

/** The response from POST /rest/api/3/uiModifications. It has only {id, self}. */
export interface UiModificationIdentifiers {
  /** The ID of the UI modification. */
  readonly id: string;
  /** The URL of the UI modification. */
  readonly self: string;
}

// ─── Request body types ───────────────────────────────────────────────────

/**
 * The request body for POST /rest/api/3/uiModifications (create UI modification).
 * `name` is necessary. All other properties are optional.
 *
 * IMPORTANT: This schema is DIFFERENT from UpdateUiModificationDetails.
 * `name` is necessary for the create request. No property is necessary for the update request.
 */
export interface CreateUiModificationDetails {
  /** The name. This property is necessary. The maximum length is 255 characters. */
  readonly name: string;
  /** The data. This property is optional. The maximum length is 50000 characters. */
  readonly data?: string;
  /** The description. This property is optional. The maximum length is 255 characters. */
  readonly description?: string;
  /**
   * The list of contexts. This property is optional. The maximum is 1000 contexts. The items do not
   * have the readOnly properties.
   */
  readonly contexts?: readonly UiModificationContextInput[];
}

/**
 * The request body for PUT /rest/api/3/uiModifications/{uiModificationId} (update UI modification).
 * All properties are optional. The server updates only the properties that the caller gives.
 *
 * IMPORTANT: This schema is DIFFERENT from CreateUiModificationDetails.
 * No property is necessary for the update request. `name` is necessary for the create request.
 */
export interface UpdateUiModificationDetails {
  /** The name. This property is optional. The maximum length is 255 characters. */
  readonly name?: string;
  /** The data. This property is optional. The maximum length is 50000 characters. */
  readonly data?: string;
  /** The description. This property is optional. The maximum length is 255 characters. */
  readonly description?: string;
  /**
   * The list of contexts. This property is optional. The maximum is 1000 contexts. If the caller
   * gives this property, it replaces all the contexts that the UI modification has. The items do
   * not have the readOnly properties.
   */
  readonly contexts?: readonly UiModificationContextInput[];
}

// ─── Query param interfaces ───────────────────────────────────────────────

/** The query parameters for GET /rest/api/3/uiModifications. */
export interface ListUiModificationsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /**
   * A CSV list of expand options.
   * `data`: returns the UI modification data.
   * `contexts`: returns the UI modification contexts.
   */
  readonly expand?: string;
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The Jira UI modifications resource (B787-B790).
 *
 * The resource has methods for the `/rest/api/3/uiModifications` endpoints: the paginated list,
 * create, update, and delete.
 *
 * Only Forge apps can create or change UI modifications.
 */
export class UiModificationsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B787: Gets one page of the UI modifications. The method uses offset pagination.
   * GET /rest/api/3/uiModifications
   */
  async list(
    params?: ListUiModificationsParams,
  ): Promise<OffsetPaginatedResponse<UiModificationDetails>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<UiModificationDetails>>({
      method: 'GET',
      path: `${this.baseUrl}/uiModifications`,
      query,
    });
    return response.data;
  }

  /**
   * B787: Gets each UI modification from all the pages. It uses {@link paginateOffset}.
   */
  async *listAll(
    params?: Omit<ListUiModificationsParams, 'startAt'>,
  ): AsyncGenerator<UiModificationDetails> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<UiModificationDetails>(
      this.transport,
      `${this.baseUrl}/uiModifications`,
      query,
      params?.maxResults,
    );
  }

  /**
   * B788: Creates a UI modification.
   * POST /rest/api/3/uiModifications
   * The method returns `UiModificationIdentifiers` ({id, self}). It does NOT return the full
   * object.
   */
  async create(data: CreateUiModificationDetails): Promise<UiModificationIdentifiers> {
    const body: Record<string, unknown> = {
      name: data.name,
    };
    if (data.data !== undefined) body['data'] = data.data;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.contexts !== undefined) body['contexts'] = data.contexts;

    const response = await this.transport.request<UiModificationIdentifiers>({
      method: 'POST',
      path: `${this.baseUrl}/uiModifications`,
      body,
    });
    return response.data;
  }

  /**
   * B790: Updates a UI modification. The method returns void (204 No Content).
   * PUT /rest/api/3/uiModifications/{uiModificationId}
   */
  async update(uiModificationId: string, data: UpdateUiModificationDetails): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.data !== undefined) body['data'] = data.data;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.contexts !== undefined) body['contexts'] = data.contexts;

    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/uiModifications/${encodePathSegment(uiModificationId)}`,
      body,
    });
  }

  /**
   * B789: Deletes a UI modification. The method returns void (204 No Content).
   * DELETE /rest/api/3/uiModifications/{uiModificationId}
   */
  async delete(uiModificationId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/uiModifications/${encodePathSegment(uiModificationId)}`,
    });
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListUiModificationsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  if (params?.expand !== undefined) query['expand'] = params.expand;
  return query;
}
