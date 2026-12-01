import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

// ─── Response types ────────────────────────────────────────────────────────

/** The links in a field association scheme response. */
export interface FieldAssociationSchemeLinks {
  readonly associations?: string;
  readonly projects?: string;
}

/** The details of the filters that selected an item in a list response. */
export interface FieldAssociationSchemeMatchedFilters {
  readonly projectIds?: number[];
  readonly query?: string;
}

/** A summary of a field association scheme. The list endpoint returns it. */
export interface FieldAssociationSchemeResponse {
  readonly description?: string;
  readonly fieldsCount?: number;
  readonly id?: number;
  readonly isDefault?: boolean;
  readonly links?: FieldAssociationSchemeLinks;
  readonly matchedFilters?: FieldAssociationSchemeMatchedFilters;
  readonly name?: string;
}

/** The response of GET /rest/api/3/config/fieldschemes/{id}. */
export interface FieldAssociationSchemeById {
  readonly description?: string;
  readonly fieldsCount?: number;
  readonly id?: string;
  readonly isDefault?: boolean;
  readonly links?: FieldAssociationSchemeLinks;
  readonly name?: string;
}

/** The response of POST /rest/api/3/config/fieldschemes (create or clone). */
export interface CreatedFieldAssociationScheme {
  readonly description?: string;
  readonly id?: number;
  readonly links?: FieldAssociationSchemeLinks;
  readonly name?: string;
}

/** The response of PUT /rest/api/3/config/fieldschemes/{id}. */
export interface UpdatedFieldAssociationScheme {
  readonly description?: string;
  readonly id?: number;
  readonly links?: FieldAssociationSchemeLinks;
  readonly name?: string;
}

/** The response of DELETE /rest/api/3/config/fieldschemes/{id}. */
export interface DeletedFieldAssociationScheme {
  readonly deleted?: boolean;
  readonly id?: string;
}

/** The field association parameters that GET …/{id}/fields/{fieldId}/parameters returns. */
export interface FieldAssociationParameters {
  readonly description?: string;
  readonly isRequired: boolean;
  readonly rendererType?: string;
}

/**
 * A parameter override for one work type.
 * Spec: `WorkTypeParameters`. The `getFieldParameters` response uses it. `workTypeId` is
 * integer/int64.
 */
export interface WorkTypeParameters {
  readonly description?: string;
  readonly isRequired: boolean;
  readonly rendererType?: string;
  readonly workTypeId: number;
}

/**
 * The default parameters in a field search result.
 * Spec: `SearchResultFieldParameters`. Unlike `FieldAssociationParameters`,
 * all the properties are optional in this response shape.
 */
export interface SearchResultFieldParameters {
  readonly description?: string;
  readonly isRequired?: boolean;
  readonly rendererType?: string;
}

/**
 * A parameter for one work type in a field search result.
 * Spec: `SearchResultWorkTypeParameters`. `workTypeId` is a string. This is different from
 * `WorkTypeParameters`.
 */
export interface SearchResultWorkTypeParameters {
  readonly description?: string;
  readonly isRequired?: boolean;
  readonly rendererType?: string;
  readonly workTypeId?: string;
}

/** The response of GET /rest/api/3/config/fieldschemes/{id}/fields/{fieldId}/parameters. */
export interface FieldAssociationSchemeItemParameters {
  readonly fieldId: string;
  readonly parameters?: FieldAssociationParameters;
  readonly workTypeParameters?: WorkTypeParameters[];
}

/**
 * One field search result in a scheme.
 * Spec: `FieldAssociationSchemeFieldSearchResult`. `workTypeParameters` uses
 * `SearchResultWorkTypeParameters` (workTypeId is a string, not a number).
 */
export interface FieldAssociationSchemeFieldResult {
  readonly allowedOperations?: string[];
  readonly fieldId?: string;
  readonly parameters?: SearchResultFieldParameters;
  readonly restrictedToWorkTypes?: string[];
  readonly workTypeParameters?: SearchResultWorkTypeParameters[];
}

/** One project of a field association scheme. */
export interface FieldAssociationSchemeProjectResult {
  readonly avatarUrls?: Record<string, string>;
  readonly deleted?: boolean;
  readonly id?: string;
  readonly key?: string;
  readonly name?: string;
}

/** A mapping of a project to a scheme. GET /rest/api/3/config/fieldschemes/projects returns it. */
export interface ProjectFieldSchemeMapping {
  readonly projectId?: number;
  readonly schemeId?: number;
}

// ─── Mutation response types ──────────────────────────────────────────────

/**
 * One result entry that DELETE /rest/api/3/config/fieldschemes/fields returns.
 * Spec: `MinimalFieldSchemeToFieldsPartialFailure`.
 */
export interface MinimalFieldSchemeToFieldsPartialFailure {
  readonly fieldId: string;
  readonly schemeId: number;
  readonly success: boolean;
  readonly error?: string;
}

/**
 * The response of DELETE /rest/api/3/config/fieldschemes/fields.
 * Spec: `MinimalFieldSchemeToFieldsResponse`.
 * The status code is 200 if no entry fails and 207 if some entries fail.
 */
export interface MinimalFieldSchemeToFieldsResponse {
  readonly results: MinimalFieldSchemeToFieldsPartialFailure[];
}

/**
 * One result entry that PUT /rest/api/3/config/fieldschemes/fields returns.
 * Spec: `FieldSchemeToFieldsPartialFailure`.
 */
export interface FieldSchemeToFieldsPartialFailure {
  readonly fieldId: string;
  readonly schemeId: number;
  readonly success: boolean;
  readonly workTypeIds: number[];
  readonly error?: string;
}

/**
 * The response of PUT /rest/api/3/config/fieldschemes/fields.
 * Spec: `FieldSchemeToFieldsResponse`.
 * The status code is 200 if no entry fails and 207 if some entries fail.
 */
export interface FieldSchemeToFieldsResponse {
  readonly results: FieldSchemeToFieldsPartialFailure[];
}

/**
 * One result entry that PUT /rest/api/3/config/fieldschemes/fields/parameters returns.
 * Spec: `UpdateFieldSchemeParametersPartialFailure`.
 */
export interface UpdateFieldSchemeParametersPartialFailure {
  readonly fieldId: string;
  readonly schemeId: number;
  readonly success: boolean;
  readonly workTypeId?: number;
  readonly error?: string;
}

/**
 * The response of PUT /rest/api/3/config/fieldschemes/fields/parameters.
 * Spec: `UpdateFieldSchemeParametersResponse`.
 * The status code is 200 if no entry fails and 207 if some entries fail.
 */
export interface UpdateFieldSchemeParametersResponse {
  readonly results: UpdateFieldSchemeParametersPartialFailure[];
}

/**
 * One result entry that PUT /rest/api/3/config/fieldschemes/projects returns.
 * Spec: `FieldSchemeToProjectsPartialFailure`.
 */
export interface FieldSchemeToProjectsPartialFailure {
  readonly projectId: number;
  readonly schemeId: number;
  readonly success: boolean;
  readonly error?: string;
}

/**
 * The response of PUT /rest/api/3/config/fieldschemes/projects.
 * Spec: `FieldSchemeToProjectsResponse`.
 * The status code is 200 if no entry fails and 207 if some entries fail.
 */
export interface FieldSchemeToProjectsResponse {
  readonly results: FieldSchemeToProjectsPartialFailure[];
}

/**
 * One result entry that DELETE /rest/api/3/config/fieldschemes/fields/parameters returns.
 * Spec: `SuccessOrErrorResults`.
 */
export interface RemoveFieldParametersResultEntry {
  readonly fieldId?: string;
  readonly schemeId?: number;
  readonly success?: boolean;
  readonly workTypeIds?: number[];
  readonly error?: { readonly code?: string; readonly message?: string };
}

/**
 * The response of DELETE /rest/api/3/config/fieldschemes/fields/parameters.
 * Spec: `RemoveFieldParametersResult`. The server returns it with the status code 207, if some
 * entries fail.
 */
export interface RemoveFieldParametersResult {
  readonly results?: RemoveFieldParametersResultEntry[];
}

// ─── Request body types ───────────────────────────────────────────────────

/** The request body for POST /rest/api/3/config/fieldschemes and for clone. */
export interface CreateFieldAssociationSchemeData {
  /** The name of the scheme. This property is necessary. */
  readonly name: string;
  readonly description?: string;
}

/** The request body for PUT /rest/api/3/config/fieldschemes/{id}. */
export interface UpdateFieldAssociationSchemeData {
  readonly name?: string;
  readonly description?: string;
}

/**
 * The request body for DELETE /rest/api/3/config/fieldschemes/fields.
 * Map of fieldId → { schemeIds: number[] }.
 */
export type RemoveFieldAssociationsBody = Record<string, { schemeIds: number[] }>;

/**
 * The request body for PUT /rest/api/3/config/fieldschemes/fields.
 * Map of fieldId → [{ schemeIds: number[], restrictedToWorkTypes?: number[] }].
 */
export type UpdateFieldAssociationsBody = Record<
  string,
  { schemeIds: number[]; restrictedToWorkTypes?: number[] }[]
>;

/** One entry that identifies the parameters to remove. */
export interface ParameterRemovalDetails {
  readonly parameters?: string[];
  readonly schemeId?: number;
  readonly workTypeIds?: number[];
}

/**
 * The request body for DELETE /rest/api/3/config/fieldschemes/fields/parameters.
 * Map of fieldId → [ParameterRemovalDetails].
 */
export type RemoveFieldParametersBody = Record<string, ParameterRemovalDetails[]>;

/** The parameters to update for one scheme entry. */
export interface FieldSchemeParametersUpdate {
  readonly parameters?: {
    description?: string;
    isRequired?: boolean;
    rendererType?: 'jira-text-renderer' | 'atlassian-wiki-renderer';
  };
  readonly schemeIds?: number[];
  readonly workTypeParameters?: {
    description?: string;
    isRequired?: boolean;
    rendererType?: 'jira-text-renderer' | 'atlassian-wiki-renderer';
    workTypeId?: number;
  }[];
}

/**
 * The request body for PUT /rest/api/3/config/fieldschemes/fields/parameters.
 * Map of fieldId → [FieldSchemeParametersUpdate].
 */
export type UpdateFieldParametersBody = Record<string, FieldSchemeParametersUpdate[]>;

/**
 * The request body for PUT /rest/api/3/config/fieldschemes/projects.
 * Map of schemeId → { projectIds: number[] }.
 */
export type AssociateProjectsBody = Record<string, { projectIds: number[] }>;

// ─── Query param interfaces ───────────────────────────────────────────────

/** The query parameters for GET /rest/api/3/config/fieldschemes. */
export interface ListFieldAssociationSchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The project IDs to use as a filter. */
  readonly projectId?: number[];
  /**
   * A text filter for the name or the description of the scheme. The filter ignores the
   * difference between uppercase and lowercase letters.
   */
  readonly query?: string;
}

/** The query parameters for GET /rest/api/3/config/fieldschemes/{id}/fields. */
export interface ListSchemeFieldsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The field IDs to use as a filter. */
  readonly fieldId?: string[];
}

/** The query parameters for GET /rest/api/3/config/fieldschemes/{id}/projects. */
export interface ListSchemeProjectsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The project IDs to use as a filter. */
  readonly projectId?: number[];
  /**
   * A text filter. The results have only the projects that contain this text in the name, the
   * key, or the ID. The filter ignores the difference between uppercase and lowercase letters.
   */
  readonly query?: string;
}

/** The query parameters for GET /rest/api/3/config/fieldschemes/projects. */
export interface GetProjectsWithFieldSchemesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The project IDs to use as a filter. This property is necessary. */
  readonly projectId: number[];
}

// ─── Resource class ───────────────────────────────────────────────────────

/**
 * The Jira Config Field Association Schemes resource. It includes B367-B381.
 *
 * It includes the `/rest/api/3/config/fieldschemes` endpoints: the paginated list, create, get,
 * update, delete, clone, field associations, the parameters of each field, and the project
 * associations.
 */
export class ConfigResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B367: Gets one page of field association schemes. The method uses offset pagination.
   * GET /rest/api/3/config/fieldschemes
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(
    params?: ListFieldAssociationSchemesParams,
  ): Promise<OffsetPaginatedResponse<FieldAssociationSchemeResponse>> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    // `projectId` is `type:array` — emitted as repeated params in the path
    const path = buildListPath(`${this.baseUrl}/config/fieldschemes`, params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<FieldAssociationSchemeResponse>
    >({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * B367: Gets each field association scheme from all the pages. It uses {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAll(
    params?: Omit<ListFieldAssociationSchemesParams, 'startAt'>,
  ): AsyncGenerator<FieldAssociationSchemeResponse> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    // `projectId` is `type:array` — emitted as repeated params in the path
    const path = buildListPath(`${this.baseUrl}/config/fieldschemes`, params);
    yield* paginateOffset<FieldAssociationSchemeResponse>(
      this.transport,
      path,
      query,
      params?.maxResults,
    );
  }

  /**
   * B368: Creates a field association scheme.
   * POST /rest/api/3/config/fieldschemes
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateFieldAssociationSchemeData): Promise<CreatedFieldAssociationScheme> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<CreatedFieldAssociationScheme>({
      method: 'POST',
      path: `${this.baseUrl}/config/fieldschemes`,
      body,
    });
    return response.data;
  }

  /**
   * B369: Deletes the field association scheme that has the specified ID.
   * DELETE /rest/api/3/config/fieldschemes/{id}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(id: number): Promise<DeletedFieldAssociationScheme> {
    const response = await this.transport.request<DeletedFieldAssociationScheme>({
      method: 'DELETE',
      path: `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}`,
    });
    return response.data;
  }

  /**
   * B370: Gets the field association scheme that has the specified ID.
   * GET /rest/api/3/config/fieldschemes/{id}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async get(id: number): Promise<FieldAssociationSchemeById> {
    const response = await this.transport.request<FieldAssociationSchemeById>({
      method: 'GET',
      path: `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}`,
    });
    return response.data;
  }

  /**
   * B371: Updates a field association scheme.
   * PUT /rest/api/3/config/fieldschemes/{id}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(
    id: number,
    data: UpdateFieldAssociationSchemeData,
  ): Promise<UpdatedFieldAssociationScheme> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<UpdatedFieldAssociationScheme>({
      method: 'PUT',
      path: `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}`,
      body,
    });
    return response.data;
  }

  /**
   * B372: Clones a field association scheme.
   * POST /rest/api/3/config/fieldschemes/{id}/clone
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async clone(
    id: number,
    data: CreateFieldAssociationSchemeData,
  ): Promise<CreatedFieldAssociationScheme> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    const response = await this.transport.request<CreatedFieldAssociationScheme>({
      method: 'POST',
      path: `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/clone`,
      body,
    });
    return response.data;
  }

  /**
   * B373: Gets one page of the fields of a scheme.
   * GET /rest/api/3/config/fieldschemes/{id}/fields
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listFields(
    id: number,
    params?: ListSchemeFieldsParams,
  ): Promise<OffsetPaginatedResponse<FieldAssociationSchemeFieldResult>> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildSchemeFieldsQuery(params);
    // `fieldId` is `type:array` — emitted as repeated params in the path
    const basePath = `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/fields`;
    const path = buildSchemeFieldsPath(basePath, params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<FieldAssociationSchemeFieldResult>
    >({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * B373: Gets each field of a scheme from all the pages. It uses {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listFieldsAll(
    id: number,
    params?: Omit<ListSchemeFieldsParams, 'startAt'>,
  ): AsyncGenerator<FieldAssociationSchemeFieldResult> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildSchemeFieldsQuery({ ...params, startAt: undefined, maxResults: undefined });
    // `fieldId` is `type:array` — emitted as repeated params in the path
    const basePath = `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/fields`;
    const path = buildSchemeFieldsPath(basePath, params);
    yield* paginateOffset<FieldAssociationSchemeFieldResult>(
      this.transport,
      path,
      query,
      params?.maxResults,
    );
  }

  /**
   * B374: Gets the parameters of the specified field in a scheme.
   * GET /rest/api/3/config/fieldschemes/{id}/fields/{fieldId}/parameters
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getFieldParameters(
    id: number,
    fieldId: string,
  ): Promise<FieldAssociationSchemeItemParameters> {
    const response = await this.transport.request<FieldAssociationSchemeItemParameters>({
      method: 'GET',
      path: `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/fields/${encodePathSegment(fieldId)}/parameters`,
    });
    return response.data;
  }

  /**
   * B375: Gets one page of the projects of a scheme.
   * GET /rest/api/3/config/fieldschemes/{id}/projects
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listProjects(
    id: number,
    params?: ListSchemeProjectsParams,
  ): Promise<OffsetPaginatedResponse<FieldAssociationSchemeProjectResult>> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildSchemeProjectsQuery(params);
    // `projectId` is `type:array` — emitted as repeated params in the path
    const basePath = `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/projects`;
    const path = buildSchemeProjectsPath(basePath, params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<FieldAssociationSchemeProjectResult>
    >({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * B375: Gets each project of a scheme from all the pages. It uses {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listProjectsAll(
    id: number,
    params?: Omit<ListSchemeProjectsParams, 'startAt'>,
  ): AsyncGenerator<FieldAssociationSchemeProjectResult> {
    if (params?.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildSchemeProjectsQuery({
      ...params,
      startAt: undefined,
      maxResults: undefined,
    });
    // `projectId` is `type:array` — emitted as repeated params in the path
    const basePath = `${this.baseUrl}/config/fieldschemes/${encodePathSegment(String(id))}/projects`;
    const path = buildSchemeProjectsPath(basePath, params);
    yield* paginateOffset<FieldAssociationSchemeProjectResult>(
      this.transport,
      path,
      query,
      params?.maxResults,
    );
  }

  /**
   * B376: Removes field associations from schemes.
   * DELETE /rest/api/3/config/fieldschemes/fields
   * Body: Record<fieldId, { schemeIds: number[] }>
   *
   * Returns the results. The status code is 200 if no entry fails and 207 if some entries fail.
   * Spec: `MinimalFieldSchemeToFieldsResponse`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async removeFieldAssociations(
    body: RemoveFieldAssociationsBody,
  ): Promise<MinimalFieldSchemeToFieldsResponse> {
    const response = await this.transport.request<MinimalFieldSchemeToFieldsResponse>({
      method: 'DELETE',
      path: `${this.baseUrl}/config/fieldschemes/fields`,
      body,
    });
    return response.data;
  }

  /**
   * B377: Updates field associations on schemes.
   * PUT /rest/api/3/config/fieldschemes/fields
   * Body: Record<fieldId, [{ schemeIds: number[], restrictedToWorkTypes?: number[] }]>
   *
   * Returns the results. The status code is 200 if no entry fails and 207 if some entries fail.
   * Spec: `FieldSchemeToFieldsResponse`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updateFieldAssociations(
    body: UpdateFieldAssociationsBody,
  ): Promise<FieldSchemeToFieldsResponse> {
    const response = await this.transport.request<FieldSchemeToFieldsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/config/fieldschemes/fields`,
      body,
    });
    return response.data;
  }

  /**
   * B378: Removes field parameters from schemes. The promise resolves to the results for each
   * entry that Jira sends with a 207 (some entries fail). It resolves to `undefined` for a 200 or
   * 204 response that has no body.
   * DELETE /rest/api/3/config/fieldschemes/fields/parameters
   * Body: Record<fieldId, [ParameterRemovalDetails]>
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  removeFieldParameters(
    body: RemoveFieldParametersBody,
    options: { readonly returnResults: true },
  ): Promise<RemoveFieldParametersResult | undefined>;
  /**
   * B378: Removes field parameters from schemes. To get the results for each entry, pass
   * `{ returnResults: true }`.
   * DELETE /rest/api/3/config/fieldschemes/fields/parameters
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  removeFieldParameters(body: RemoveFieldParametersBody): Promise<void>;
  async removeFieldParameters(
    body: RemoveFieldParametersBody,
    options?: { readonly returnResults: true },
  ): Promise<RemoveFieldParametersResult | void> {
    const response = await this.transport.request<RemoveFieldParametersResult | undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/config/fieldschemes/fields/parameters`,
      body,
    });
    if (options?.returnResults === true) return response.data;
  }

  /**
   * B379: Updates field parameters on schemes.
   * PUT /rest/api/3/config/fieldschemes/fields/parameters
   * Body: Record<fieldId, [FieldSchemeParametersUpdate]>
   *
   * Returns the results. The status code is 200 if no entry fails and 207 if some entries fail.
   * Spec: `UpdateFieldSchemeParametersResponse`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async updateFieldParameters(
    body: UpdateFieldParametersBody,
  ): Promise<UpdateFieldSchemeParametersResponse> {
    const response = await this.transport.request<UpdateFieldSchemeParametersResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/config/fieldschemes/fields/parameters`,
      body,
    });
    return response.data;
  }

  /**
   * B380: Gets one page of the mappings of projects to field schemes.
   * GET /rest/api/3/config/fieldschemes/projects
   * The projectId parameter is necessary.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getProjectsWithSchemes(
    params: GetProjectsWithFieldSchemesParams,
  ): Promise<OffsetPaginatedResponse<ProjectFieldSchemeMapping>> {
    if (params.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildProjectsQuery(params);
    // `projectId` is `type:array` (required) — emitted as repeated params in the path
    const path = buildProjectsPath(`${this.baseUrl}/config/fieldschemes/projects`, params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<ProjectFieldSchemeMapping>
    >({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * B380: Gets each mapping of a project to a scheme from all the pages. It uses
   * {@link paginateOffset}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *getProjectsWithSchemesAll(
    params: Omit<GetProjectsWithFieldSchemesParams, 'startAt'>,
  ): AsyncGenerator<ProjectFieldSchemeMapping> {
    if (params.maxResults !== undefined) validateConfigPageSize(params.maxResults, 'maxResults');
    const query = buildProjectsQuery({ ...params, startAt: undefined, maxResults: undefined });
    // `projectId` is `type:array` (required) — emitted as repeated params in the path
    const path = buildProjectsPath(`${this.baseUrl}/config/fieldschemes/projects`, params);
    yield* paginateOffset<ProjectFieldSchemeMapping>(
      this.transport,
      path,
      query,
      params.maxResults,
    );
  }

  /**
   * B381: Associates projects with field association schemes.
   * PUT /rest/api/3/config/fieldschemes/projects
   * Body: Record<schemeId, { projectIds: number[] }>
   *
   * Returns the results. The status code is 200 if no entry fails and 207 if some entries fail.
   * Spec: `FieldSchemeToProjectsResponse`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async associateProjects(body: AssociateProjectsBody): Promise<FieldSchemeToProjectsResponse> {
    const response = await this.transport.request<FieldSchemeToProjectsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/config/fieldschemes/projects`,
      body,
    });
    return response.data;
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

/**
 * Validates the number of items in one page for the config/fieldschemes endpoints.
 * The spec maximum is 100 for all four paginated endpoints.
 */
function validateConfigPageSize(value: number, name: string): void {
  validatePageSize(value, name);
  if (value > 100) {
    throw new ValidationError(`${name} must not exceed 100 (spec maximum), got: ${value}`);
  }
}

function buildListQuery(
  params: ListFieldAssociationSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is `type:array` — emitted as repeated params via `buildListPath`,
  // not CSV-joined into the scalar query bag.
  if (params?.query !== undefined) query['query'] = params.query;
  return query;
}

/** Adds one query parameter for each `projectId` value (`type: array`) to the list path. */
function buildListPath(
  basePath: string,
  params: ListFieldAssociationSchemesParams | undefined,
): string {
  return appendRepeatedParams(basePath, 'projectId', params?.projectId);
}

function buildSchemeFieldsQuery(
  params: ListSchemeFieldsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `fieldId` is `type:array` — emitted as repeated params via `buildSchemeFieldsPath`,
  // not CSV-joined into the scalar query bag.
  return query;
}

/**
 * Adds one query parameter for each `fieldId` value (`type: array`) to the scheme fields path.
 */
function buildSchemeFieldsPath(
  basePath: string,
  params: ListSchemeFieldsParams | undefined,
): string {
  return appendRepeatedParams(basePath, 'fieldId', params?.fieldId);
}

function buildSchemeProjectsQuery(
  params: ListSchemeProjectsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is `type:array` — emitted as repeated params via `buildSchemeProjectsPath`,
  // not CSV-joined into the scalar query bag.
  if (params?.query !== undefined) query['query'] = params.query;
  return query;
}

/**
 * Adds one query parameter for each `projectId` value (`type: array`) to the scheme projects
 * path.
 */
function buildSchemeProjectsPath(
  basePath: string,
  params: ListSchemeProjectsParams | undefined,
): string {
  return appendRepeatedParams(basePath, 'projectId', params?.projectId);
}

function buildProjectsQuery(
  params: GetProjectsWithFieldSchemesParams,
): Record<string, string | number | boolean | undefined> {
  if (params.projectId.length === 0) {
    throw new ValidationError('projectId must be a non-empty array of project IDs');
  }
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params.startAt !== undefined) query['startAt'] = params.startAt;
  if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `projectId` is `type:array` — emitted as repeated params via `buildProjectsPath`,
  // not CSV-joined into the scalar query bag.
  return query;
}

/**
 * Adds one query parameter for each `projectId` value (`type: array`, necessary) to the
 * projects path.
 */
function buildProjectsPath(
  basePath: string,
  params: Pick<GetProjectsWithFieldSchemesParams, 'projectId'>,
): string {
  return appendRepeatedParams(basePath, 'projectId', params.projectId);
}
