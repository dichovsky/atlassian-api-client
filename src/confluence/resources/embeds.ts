import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type {
  CreateEmbedData,
  Embed,
  EmbedAncestorsResponse,
  EmbedChild,
  EmbedDescendant,
  EmbedOperationsResponse,
  GetEmbedParams,
  ListEmbedAncestorsParams,
  ListEmbedChildrenParams,
  ListEmbedDescendantsParams,
} from '../types/embeds.js';

/**
 * The resource methods for Confluence v2 embeds (Smart Links in the content tree).
 *
 * The methods work with all the `/wiki/api/v2/embeds` endpoints. The first group is the lifecycle
 * of one embed (`POST /embeds` and `GET|DELETE /embeds/{id}`). The other groups are navigation in
 * the hierarchy (`ancestors`, `descendants`, `direct-children`), the operations that the user can
 * do, and the content properties (`GET|POST /embeds/{id}/properties` and
 * `GET|PUT|DELETE /embeds/{embed-id}/properties/{property-id}`). The content properties use cursor
 * pagination.
 *
 * Pagination uses the standard cursor pagination of Confluence v2. The `_links.next` URL of the
 * response has the `cursor` query parameter. The `paginateCursor` function gets this parameter from
 * the URL and sends it again in the next request.
 *
 * `ancestors` is different. It returns an object that has only `{ results }` and no cursor. Because
 * of this, the resource has no generator for the ancestors. It has only a method that sends one
 * request. To get more pages, a caller calls the method again with the ID of the highest ancestor.
 * This is the same convention as in `DatabasesResource.listAncestors` and
 * `FoldersResource.listAncestors`.
 *
 * The OpenAPI spec has no classification-level endpoints for embeds. The `/embeds` endpoints do not
 * read or write `classification-level`, which is different from `databases` and `whiteboards`. This
 * is the same as for `folders`.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/
 */
export class EmbedsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Creates an embed (Smart Link in the content tree) in a space.
   *
   * The OpenAPI spec makes only `spaceId` necessary. If you give no `title`, the server selects a
   * default title. If you give no `parentId`, the embed is at the root of the space. If you give
   * no `embedUrl`, the server creates the embed without a URL.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-post
   */
  async create(data: CreateEmbedData): Promise<Embed> {
    const response = await this.transport.request<Embed>({
      method: 'POST',
      path: `${this.baseUrl}/embeds`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the embed that has the specified ID.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-get
   */
  async get(id: string, params?: GetEmbedParams): Promise<Embed> {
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

    const response = await this.transport.request<Embed>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}`,
      query,
    });
    return response.data;
  }

  /**
   * Deletes the embed that has the specified ID.
   *
   * Confluence v2 returns 204, and the resource discards the empty response. The OpenAPI spec has
   * no `--purge` flag for this endpoint. The deletion follows the standard recovery procedure of
   * the space trash.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-delete
   */
  async delete(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}`,
    });
  }

  // ── hierarchy ─────────────────────────────────────────────────────────────

  /**
   * Gets the ancestors of an embed, from the top to the bottom. The highest ancestor is first.
   *
   * The endpoint returns a response that has only `{ results }` and no `_links.next`. To get more
   * pages, call this method again with the ID of the highest ancestor. The method does not use a
   * cursor. This behavior is the same as for `databases ancestors` and `folders ancestors`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-ancestors-get
   */
  async listAncestors(
    id: string,
    params?: ListEmbedAncestorsParams,
  ): Promise<EmbedAncestorsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<EmbedAncestorsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/ancestors`,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the descendants of an embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-descendants-get
   */
  async listDescendants(
    id: string,
    params?: ListEmbedDescendantsParams,
  ): Promise<CursorPaginatedResponse<EmbedDescendant>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<EmbedDescendant>>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/descendants`,
      query,
    });
    return response.data;
  }

  /** Gets each descendant of an embed from all the pages. */
  async *listDescendantsAll(
    id: string,
    params?: Omit<ListEmbedDescendantsParams, 'cursor'>,
  ): AsyncGenerator<EmbedDescendant> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    yield* paginateCursor<EmbedDescendant>(
      this.transport,
      `${this.baseUrl}/embeds/${encodePathSegment(id)}/descendants`,
      query,
    );
  }

  /**
   * Gets one page of the direct children of an embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-direct-children-get
   */
  async listDirectChildren(
    id: string,
    params?: ListEmbedChildrenParams,
  ): Promise<CursorPaginatedResponse<EmbedChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<EmbedChild>>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/direct-children`,
      query,
    });
    return response.data;
  }

  /** Gets each direct child of an embed from all the pages. */
  async *listDirectChildrenAll(
    id: string,
    params?: Omit<ListEmbedChildrenParams, 'cursor'>,
  ): AsyncGenerator<EmbedChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<EmbedChild>(
      this.transport,
      `${this.baseUrl}/embeds/${encodePathSegment(id)}/direct-children`,
      query,
    );
  }

  // ── operations ────────────────────────────────────────────────────────────

  /**
   * Gets the set of operations that the user who sends the request can do on the embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-operations-get
   */
  async getOperations(id: string): Promise<EmbedOperationsResponse> {
    const response = await this.transport.request<EmbedOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/operations`,
    });
    return response.data;
  }

  // ── content properties ────────────────────────────────────────────────────

  /**
   * Gets one page of the content properties of an embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-properties-get
   */
  async listProperties(
    id: string,
    params?: ListSharedContentPropertiesParams,
  ): Promise<CursorPaginatedResponse<ContentProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<ContentProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/properties`,
      query,
    });
    return response.data;
  }

  /** Gets each content property of an embed from all the pages. */
  async *listPropertiesAll(
    id: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/embeds/${encodePathSegment(id)}/properties`,
      query,
    );
  }

  /**
   * Creates a content property on an embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-id-properties-post
   */
  async createProperty(id: string, data: CreateContentPropertyData): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/embeds/${encodePathSegment(id)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the content property of an embed that has the specified property ID.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-embed-id-properties-property-id-get
   */
  async getProperty(embedId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/embeds/${encodePathSegment(embedId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on an embed.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-embed-id-properties-property-id-put
   */
  async updateProperty(
    embedId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/embeds/${encodePathSegment(embedId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a content property on an embed.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-embed/#api-embeds-embed-id-properties-property-id-delete
   */
  async deleteProperty(embedId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/embeds/${encodePathSegment(embedId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }
}
