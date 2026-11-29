import type { Transport, Logger } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import { appendRepeatedParams } from '../../core/query.js';

/** The type of assignee for the component. */
export type ComponentAssigneeType =
  | 'PROJECT_DEFAULT'
  | 'COMPONENT_LEAD'
  | 'PROJECT_LEAD'
  | 'UNASSIGNED';

/** A user object with only some of the user properties. Component responses contain it. */
export interface ComponentUserRef {
  readonly accountId: string;
  readonly displayName?: string;
  readonly active?: boolean;
  readonly self?: string;
}

/** A Jira project component. */
export interface Component {
  readonly id: string;
  readonly self?: string;
  readonly name: string;
  readonly description?: string;
  readonly lead?: ComponentUserRef;
  readonly leadAccountId?: string;
  /** @deprecated Jira Cloud removed this property. Use leadAccountId. */
  readonly leadUserName?: string;
  readonly assigneeType?: ComponentAssigneeType;
  readonly assignee?: ComponentUserRef;
  readonly realAssigneeType?: ComponentAssigneeType;
  readonly realAssignee?: ComponentUserRef;
  readonly isAssigneeTypeValid?: boolean;
  readonly project?: string;
  readonly projectId?: number;
  readonly ari?: string;
  readonly metadata?: Readonly<Record<string, string>>;
}

/**
 * The values that tell the server how to sort the results of `GET /rest/api/3/component`.
 * Spec: enum description | -description | +description | name | -name | +name
 */
export type ComponentOrderBy =
  | 'description'
  | '-description'
  | '+description'
  | 'name'
  | '-name'
  | '+name';

/** The query parameters for `GET /rest/api/3/component`. */
export interface ListComponentsParams {
  readonly projectIdsOrKeys?: readonly string[];
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?: ComponentOrderBy;
  readonly query?: string;
}

/** The request body for `POST /rest/api/3/component`. */
export interface CreateComponentData {
  readonly name: string;
  readonly description?: string;
  readonly leadAccountId?: string;
  /** @deprecated Jira Cloud removed this property. Use leadAccountId. */
  readonly leadUserName?: string;
  readonly assigneeType?: ComponentAssigneeType;
  readonly project?: string;
}

/** The request body for `PUT /rest/api/3/component/{id}`. */
export interface UpdateComponentData {
  readonly name?: string;
  readonly description?: string;
  readonly leadAccountId?: string;
  /** @deprecated Jira Cloud removed this property. Use leadAccountId. */
  readonly leadUserName?: string;
  readonly assigneeType?: ComponentAssigneeType;
}

/** The query parameters for `DELETE /rest/api/3/component/{id}`. */
export interface DeleteComponentParams {
  /**
   * The ID of a component. The server moves the issues that use the deleted component to this
   * component.
   */
  readonly moveIssuesTo?: string;
}

/** The shape of the response of `GET /rest/api/3/component/{id}/relatedIssueCounts`. */
export interface ComponentRelatedIssueCounts {
  readonly self?: string;
  readonly issueCount: number;
}

/**
 * The Jira Project Components resource. It includes the flat `/rest/api/3/component` endpoints:
 * the paginated list, create, get, update, delete, and relatedIssueCounts.
 *
 * This resource does not include the endpoints for one project
 * (`/rest/api/3/project/{id}/component[s]`). This is on purpose. If the SDK adds these endpoints,
 * they go in the `projects` resource.
 */
export class ComponentResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B361: Gets one page of components. You can filter the components by project. The SDK sends one
   * query parameter for each project. This method uses offset pagination.
   */
  async list(params?: ListComponentsParams): Promise<OffsetPaginatedResponse<Component>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const path = appendRepeatedParams(
      `${this.baseUrl}/component`,
      'projectIdsOrKeys',
      params?.projectIdsOrKeys,
    );
    const response = await this.transport.request<OffsetPaginatedResponse<Component>>({
      method: 'GET',
      path,
      query,
    });
    return {
      values: response.data.values,
      startAt: response.data.startAt,
      maxResults: response.data.maxResults,
      total: response.data.total,
      ...(response.data.isLast !== undefined && { isLast: response.data.isLast }),
    };
  }

  /**
   * Gets each component from all the pages of `/component`. It uses {@link paginateOffset}. Thus
   * the generator moves forward by `values.length`. The standard safety guards of `maxPages` apply:
   * a limit on the number of pages and a warning at 80% of the limit.
   */
  async *listAll(
    params?: Omit<ListComponentsParams, 'startAt'>,
    options?: { readonly maxPages?: number; readonly logger?: Logger },
  ): AsyncGenerator<Component> {
    const maxResults = params?.maxResults ?? 50;
    validatePageSize(maxResults, 'maxResults');
    const query = buildListQuery(params);
    delete query['startAt'];
    delete query['maxResults'];

    const paginateOptions: { maxPages?: number; logger?: Logger } = {};
    if (options?.maxPages !== undefined) paginateOptions.maxPages = options.maxPages;
    if (options?.logger !== undefined) paginateOptions.logger = options.logger;

    const basePath = appendRepeatedParams(
      `${this.baseUrl}/component`,
      'projectIdsOrKeys',
      params?.projectIdsOrKeys,
    );
    yield* paginateOffset<Component>(this.transport, basePath, query, maxResults, paginateOptions);
  }

  /** B362: Creates a component. */
  async create(data: CreateComponentData): Promise<Component> {
    if (data.project === undefined || data.project === '') {
      throw new ValidationError('component create requires "project"');
    }
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.leadAccountId !== undefined) body['leadAccountId'] = data.leadAccountId;
    if (data.leadUserName !== undefined) body['leadUserName'] = data.leadUserName;
    if (data.assigneeType !== undefined) body['assigneeType'] = data.assigneeType;
    body['project'] = data.project;
    const response = await this.transport.request<Component>({
      method: 'POST',
      path: `${this.baseUrl}/component`,
      body,
    });
    return response.data;
  }

  /** B364: Gets the component that has the specified ID. */
  async get(id: string): Promise<Component> {
    const response = await this.transport.request<Component>({
      method: 'GET',
      path: `${this.baseUrl}/component/${encodePathSegment(id)}`,
    });
    return response.data;
  }

  /** B365: Updates a component. */
  async update(id: string, data: UpdateComponentData): Promise<Component> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    if (data.leadAccountId !== undefined) body['leadAccountId'] = data.leadAccountId;
    if (data.leadUserName !== undefined) body['leadUserName'] = data.leadUserName;
    if (data.assigneeType !== undefined) body['assigneeType'] = data.assigneeType;
    const response = await this.transport.request<Component>({
      method: 'PUT',
      path: `${this.baseUrl}/component/${encodePathSegment(id)}`,
      body,
    });
    return response.data;
  }

  /**
   * B363: Deletes a component. The server can also move the issues of the deleted component to a
   * different component.
   */
  async delete(id: string, params?: DeleteComponentParams): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.moveIssuesTo !== undefined) query['moveIssuesTo'] = params.moveIssuesTo;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/component/${encodePathSegment(id)}`,
      ...(Object.keys(query).length > 0 && { query }),
    });
  }

  /** B366: Gets the number of issues that are assigned to a component at this time. */
  async getRelatedIssueCounts(id: string): Promise<ComponentRelatedIssueCounts> {
    const response = await this.transport.request<ComponentRelatedIssueCounts>({
      method: 'GET',
      path: `${this.baseUrl}/component/${encodePathSegment(id)}/relatedIssueCounts`,
    });
    return response.data;
  }
}

function buildListQuery(
  params?: ListComponentsParams,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (!params) return query;
  if (params.startAt !== undefined) query['startAt'] = params.startAt;
  if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
  if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
  if (params.query !== undefined) query['query'] = params.query;
  return query;
}
