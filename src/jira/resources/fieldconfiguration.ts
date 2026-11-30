import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/** A Jira field configuration. */
export interface FieldConfiguration {
  readonly id: number;
  readonly name: string;
  /** The API responses always have this property. In the spec schema, it is `required`. */
  readonly description: string;
  readonly isDefault?: boolean;
}

/** One field entry in a field configuration. */
export interface FieldConfigurationItem {
  readonly id: string;
  readonly description?: string;
  readonly isHidden?: boolean;
  readonly isRequired?: boolean;
  readonly renderer?: string;
}

/** The query parameters of GET /rest/api/3/fieldconfiguration. */
export interface ListFieldConfigurationsParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of items on each page. The default is 50. */
  readonly maxResults?: number;
  /** The field configuration IDs to filter by. */
  readonly id?: number[];
  /** If true, the server filters for the default configuration. */
  readonly isDefault?: boolean;
  /** The substring to find in the name or in the description. */
  readonly query?: string;
}

/** The query parameters of GET /rest/api/3/fieldconfiguration/{id}/fields. */
export interface ListFieldConfigurationItemsParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of items on each page. The default is 50. */
  readonly maxResults?: number;
}

/** The request body of POST /rest/api/3/fieldconfiguration. */
export interface CreateFieldConfigurationData {
  readonly name: string;
  readonly description?: string;
}

/** The request body of PUT /rest/api/3/fieldconfiguration/{id}. */
export interface UpdateFieldConfigurationData {
  readonly name: string;
  readonly description?: string;
}

/** The request body of PUT /rest/api/3/fieldconfiguration/{id}/fields. */
export interface UpdateFieldConfigurationItemsData {
  readonly fieldConfigurationItems: FieldConfigurationItem[];
}

/**
 * The Jira Issue Field Configurations resource (B908-B913).
 *
 * The resource has methods for the flat `/rest/api/3/fieldconfiguration` group of endpoints. The
 * methods get pages of configurations, and create, update, and delete configurations. They also
 * get pages of the field items in a configuration, and update these items. Atlassian deprecates
 * each endpoint, but the endpoints are available on Jira Cloud. The alternative is the newer
 * "Field schemes" API.
 */
export class FieldConfigurationResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B908: Gets one page of the field configurations. The method uses offset pagination.
   * GET /rest/api/3/fieldconfiguration
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async list(
    params?: ListFieldConfigurationsParams,
  ): Promise<OffsetPaginatedResponse<FieldConfiguration>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<FieldConfiguration>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/fieldconfiguration`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  /**
   * B908: Gets each field configuration from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async *listAll(
    params?: Omit<ListFieldConfigurationsParams, 'startAt'>,
  ): AsyncGenerator<FieldConfiguration> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<FieldConfiguration>(
      this.transport,
      appendRepeatedParams(`${this.baseUrl}/fieldconfiguration`, 'id', params?.id),
      query,
      params?.maxResults,
    );
  }

  /**
   * B909: Creates a field configuration.
   * POST /rest/api/3/fieldconfiguration
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async create(data: CreateFieldConfigurationData): Promise<FieldConfiguration> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<FieldConfiguration>({
      method: 'POST',
      path: `${this.baseUrl}/fieldconfiguration`,
      body,
    });
    return response.data;
  }

  /**
   * B910: Deletes a field configuration. The method returns void (204 No Content).
   * DELETE /rest/api/3/fieldconfiguration/{id}
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async delete(id: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/fieldconfiguration/${encodePathSegment(String(id))}`,
    });
  }

  /**
   * B911: Updates a field configuration. The method returns void (204 No Content).
   * PUT /rest/api/3/fieldconfiguration/{id}
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async update(id: number, data: UpdateFieldConfigurationData): Promise<void> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/fieldconfiguration/${encodePathSegment(String(id))}`,
      body,
    });
  }

  /**
   * B912: Gets one page of the fields in a field configuration. The method uses offset
   * pagination.
   * GET /rest/api/3/fieldconfiguration/{id}/fields
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async listFields(
    id: number,
    params?: ListFieldConfigurationItemsParams,
  ): Promise<OffsetPaginatedResponse<FieldConfigurationItem>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildFieldsQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<FieldConfigurationItem>>({
      method: 'GET',
      path: `${this.baseUrl}/fieldconfiguration/${encodePathSegment(String(id))}/fields`,
      query,
    });
    return response.data;
  }

  /**
   * B912: Gets each field item in a configuration from all the pages. The method calls
   * {@link paginateOffset}.
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async *listAllFields(
    id: number,
    params?: Omit<ListFieldConfigurationItemsParams, 'startAt'>,
  ): AsyncGenerator<FieldConfigurationItem> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildFieldsQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<FieldConfigurationItem>(
      this.transport,
      `${this.baseUrl}/fieldconfiguration/${encodePathSegment(String(id))}/fields`,
      query,
      params?.maxResults,
    );
  }

  /**
   * B913: Updates the fields in a field configuration. The method returns void (204 No Content).
   * PUT /rest/api/3/fieldconfiguration/{id}/fields
   *
   * @deprecated Atlassian deprecates this operation. Use field schemes (`JiraClient.config`,
   * `/rest/api/3/config/fieldschemes`) as the alternative.
   */
  async updateFields(id: number, data: UpdateFieldConfigurationItemsData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/fieldconfiguration/${encodePathSegment(String(id))}/fields`,
      body: { fieldConfigurationItems: data.fieldConfigurationItems },
    });
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListFieldConfigurationsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` is a `type: array` query parameter (repeated `id=a&id=b`), built into
  // the path via `appendRepeatedParams` at each call site — not CSV-joined.
  if (params?.isDefault !== undefined) query['isDefault'] = params.isDefault;
  if (params?.query !== undefined) query['query'] = params.query;
  return query;
}

function buildFieldsQuery(
  params: ListFieldConfigurationItemsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  return query;
}
