import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import type { BlogPost } from '../types/blog-posts.js';
import type { ClassificationLevel } from '../types/classification-levels.js';
import type {
  CreateContentPropertyData,
  Label,
  ListSharedContentPropertiesParams,
  SpaceProperty,
  SpaceRoleAssignment,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type { CustomContent } from '../types/custom-content.js';
import type { Page } from '../types/pages.js';
import type {
  CreateSpaceData,
  GetSpaceParams,
  ListSpaceBlogPostsParams,
  ListSpaceContentLabelsParams,
  ListSpaceCustomContentParams,
  ListSpaceLabelsParams,
  ListSpacePagesParams,
  ListSpacePermissionAssignmentsParams,
  ListSpaceRoleAssignmentsParams,
  ListSpacesParams,
  SetSpaceRoleAssignmentsData,
  SetSpaceRoleAssignmentsResponse,
  Space,
  SpaceOperationsResponse,
  SpacePermissionAssignment,
  UpdateSpaceDefaultClassificationLevelData,
} from '../types/spaces.js';

/** The query object that the transport accepts. Each value is a scalar. */
type Query = Record<string, string | number | boolean | undefined>;

/**
 * A request target in two parts: the URL path and the scalar query object. The client puts the
 * `type: array` filters in `path`, with one query parameter for each value (B1049).
 */
interface PathAndQuery {
  readonly path: string;
  readonly query: Query;
}

/**
 * The resource methods for Confluence v2 spaces.
 *
 * They include all of the `/spaces` API:
 *  - The basic methods: `list`, `get`, `create`.
 *  - The sub-collections: `listBlogPosts`, `listPages`, `listCustomContent`,
 *    `listContentLabels`, `listLabels`, `listPermissions`,
 *    `listRoleAssignments`, `listProperties`.
 *  - The permitted operations, with no pagination: `getOperations`.
 *  - The default classification level (`get` / `update` / `delete`).
 *  - The write request for role assignments: `setRoleAssignments`.
 *  - The create, get, update, and delete requests for space properties: `createProperty` /
 *    `getProperty` / `updateProperty` / `deleteProperty`.
 *
 * Pagination uses the standard Confluence cursor pagination. Each `list*` method returns a
 * `CursorPaginatedResponse`. The `_links.next` URL of this response contains the `cursor`
 * parameter. The `listAll*` async generators use `paginateCursor`. For each page, the helper puts
 * the cursor in the next request.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/
 */
export class SpacesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Gets one page of spaces. The caller can give optional filters.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-get
   */
  async list(params?: ListSpacesParams): Promise<CursorPaginatedResponse<Space>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildSpaces(`${this.baseUrl}/spaces`, params);
    if (params?.cursor) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<Space>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the space that has the specified ID.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-get
   */
  async get(id: string, params?: GetSpaceParams): Promise<Space> {
    const response = await this.transport.request<Space>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(id)}`,
      query: params as Query | undefined,
    });
    return response.data;
  }

  /** Gets each space from all the pages. */
  async *listAll(params?: Omit<ListSpacesParams, 'cursor'>): AsyncGenerator<Space> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildSpaces(`${this.baseUrl}/spaces`, params);
    yield* paginateCursor<Space>(this.transport, path, query);
  }

  /**
   * Creates a space (B196).
   *
   * Only `name` is required. Give `key` or `alias` for the URL identifier. This method is
   * available on tenants that have Role-Based Access Control. To create the space with an explicit
   * set of grants, give `roleAssignments`. To create a private space, give a single admin entry for
   * the user who sends the request.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-post
   */
  async create(data: CreateSpaceData): Promise<Space> {
    const response = await this.transport.request<Space>({
      method: 'POST',
      path: `${this.baseUrl}/spaces`,
      body: data,
    });
    return response.data;
  }

  // ── blog posts in space (B197) ────────────────────────────────────────────

  /**
   * Gets one page of the blog posts in a space.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-blogposts-get
   */
  async listBlogPosts(
    spaceId: string,
    params?: ListSpaceBlogPostsParams,
  ): Promise<CursorPaginatedResponse<BlogPost>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildBlogPosts(
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/blogposts`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<BlogPost>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each blog post in a space from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-blogposts-get
   */
  async *listBlogPostsAll(
    spaceId: string,
    params?: Omit<ListSpaceBlogPostsParams, 'cursor'>,
  ): AsyncGenerator<BlogPost> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildBlogPosts(
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/blogposts`,
      params,
    );
    yield* paginateCursor<BlogPost>(this.transport, path, query);
  }

  // ── default classification level (B198-B200) ──────────────────────────────

  /**
   * Gets the default classification level of a space (B199).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-spaces-id-classification-level-default-get
   */
  async getDefaultClassificationLevel(spaceId: string): Promise<ClassificationLevel> {
    const response = await this.transport.request<ClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/classification-level/default`,
    });
    return response.data;
  }

  /**
   * Updates the default classification level of a space (B200).
   *
   * The server returns 204 with no response body, and the resource method ignores the empty
   * response. Give `{ id: '<classification-level-id>' }`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-spaces-id-classification-level-default-put
   */
  async updateDefaultClassificationLevel(
    spaceId: string,
    data: UpdateSpaceDefaultClassificationLevelData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/classification-level/default`,
      body: data,
    });
  }

  /**
   * Deletes (clears) the default classification level of a space (B198).
   *
   * Returns 204 with no response body. After you delete the level, the content in the space uses
   * the default classification of the tenant.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-spaces-id-classification-level-default-delete
   */
  async deleteDefaultClassificationLevel(spaceId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/classification-level/default`,
    });
  }

  // ── content labels (B201) ─────────────────────────────────────────────────

  /**
   * Gets one page of the labels on the content in a space (B201).
   *
   * This method is different from `listLabels` (B203, `/spaces/{id}/labels`). The
   * `/content/labels` endpoint returns the labels that are on the pages, blog posts, attachments,
   * and other content of the space. The `/labels` endpoint returns the labels on the space itself.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-spaces-id-content-labels-get
   */
  async listContentLabels(
    spaceId: string,
    params?: ListSpaceContentLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildLabelsQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/content/labels`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each content label in a space from all the pages (B201).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-spaces-id-content-labels-get
   */
  async *listContentLabelsAll(
    spaceId: string,
    params?: Omit<ListSpaceContentLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildLabelsQuery(params);
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/content/labels`,
      query,
    );
  }

  // ── custom content (B202) ─────────────────────────────────────────────────

  /**
   * Gets one page of the custom content of a specified type in a space (B202).
   * The server requires `type`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-custom-content-get
   */
  async listCustomContent(
    spaceId: string,
    params: ListSpaceCustomContentParams,
  ): Promise<CursorPaginatedResponse<CustomContent>> {
    if (params.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<CustomContent>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/custom-content`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each custom content entry in a space from all the pages (B202).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-custom-content-get
   */
  async *listCustomContentAll(
    spaceId: string,
    params: Omit<ListSpaceCustomContentParams, 'cursor'>,
  ): AsyncGenerator<CustomContent> {
    if (params.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    yield* paginateCursor<CustomContent>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/custom-content`,
      query,
    );
  }

  // ── labels on space entity (B203) ─────────────────────────────────────────
  //
  // The SDK already exposes this collection on `LabelsResource.listForSpace`.
  // We re-expose richer (sort / prefix) variants here so the space handle
  // stays self-contained for callers walking the full sub-resource graph.

  /**
   * Gets one page of the labels that are directly on the space itself (B203).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-spaces-id-labels-get
   */
  async listLabels(
    spaceId: string,
    params?: ListSpaceLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildLabelsQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/labels`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each label on the space itself from all the pages (B203).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-spaces-id-labels-get
   */
  async *listLabelsAll(
    spaceId: string,
    params?: Omit<ListSpaceLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildLabelsQuery(params);
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/labels`,
      query,
    );
  }

  // ── operations (B204) ─────────────────────────────────────────────────────

  /**
   * Gets the operations that the user who sends the request can do on the space (B204).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-operations-get
   */
  async getOperations(spaceId: string): Promise<SpaceOperationsResponse> {
    const response = await this.transport.request<SpaceOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/operations`,
    });
    return response.data;
  }

  // ── pages in space (B205) ─────────────────────────────────────────────────

  /**
   * Gets one page of the Confluence pages in a space (B205).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-pages-get
   */
  async listPages(
    spaceId: string,
    params?: ListSpacePagesParams,
  ): Promise<CursorPaginatedResponse<Page>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildPages(
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/pages`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<Page>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each Confluence page in a space from all the pages (B205).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-pages-get
   */
  async *listPagesAll(
    spaceId: string,
    params?: Omit<ListSpacePagesParams, 'cursor'>,
  ): AsyncGenerator<Page> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildPages(
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/pages`,
      params,
    );
    yield* paginateCursor<Page>(this.transport, path, query);
  }

  // ── permission assignments (B206) ─────────────────────────────────────────

  /**
   * Gets one page of the permission assignments of a space (B206).
   *
   * This endpoint is different from `/space-permissions`, which lists the *available* permission
   * definitions. This endpoint returns the (principal, operation) grants that the named space
   * has.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-permissions-get
   */
  async listPermissions(
    spaceId: string,
    params?: ListSpacePermissionAssignmentsParams,
  ): Promise<CursorPaginatedResponse<SpacePermissionAssignment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildPermissionsQuery(params);
    const response = await this.transport.request<
      CursorPaginatedResponse<SpacePermissionAssignment>
    >({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/permissions`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each permission assignment of a space from all the pages (B206).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-permissions-get
   */
  async *listPermissionsAll(
    spaceId: string,
    params?: Omit<ListSpacePermissionAssignmentsParams, 'cursor'>,
  ): AsyncGenerator<SpacePermissionAssignment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildPermissionsQuery(params);
    yield* paginateCursor<SpacePermissionAssignment>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/permissions`,
      query,
    );
  }

  // ── role assignments (B207-B208) ──────────────────────────────────────────

  /**
   * Gets one page of the role assignments of a space (B207).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-role-assignments-get
   */
  async listRoleAssignments(
    spaceId: string,
    params?: ListSpaceRoleAssignmentsParams,
  ): Promise<CursorPaginatedResponse<SpaceRoleAssignment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildRoleAssignmentsQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<SpaceRoleAssignment>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/role-assignments`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each role assignment of a space from all the pages (B207).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-role-assignments-get
   */
  async *listRoleAssignmentsAll(
    spaceId: string,
    params?: Omit<ListSpaceRoleAssignmentsParams, 'cursor'>,
  ): AsyncGenerator<SpaceRoleAssignment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildRoleAssignmentsQuery(params);
    yield* paginateCursor<SpaceRoleAssignment>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/role-assignments`,
      query,
    );
  }

  /**
   * Sets (overwrites) the role assignments on a space (B208).
   *
   * The request body is a JSON array of `{ principal, roleId }` entries. The server replaces all
   * the assignments of the space with the list that you give. The server returns 200 with a
   * `MultiEntityResult<SpaceRoleAssignment>` envelope. `results` is the set of assignments that
   * the server confirms after the replacement. In this set, the server resolves the principals and
   * canonicalizes the role IDs. Callers should use the returned `results` as the authoritative
   * set of assignments after the write request. They should not use the data that they sent.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-id-role-assignments-post
   */
  async setRoleAssignments(
    spaceId: string,
    data: SetSpaceRoleAssignmentsData,
  ): Promise<SetSpaceRoleAssignmentsResponse> {
    const response = await this.transport.request<SetSpaceRoleAssignmentsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/role-assignments`,
      body: data,
    });
    return response.data;
  }

  // ── space properties (B209-B213) ──────────────────────────────────────────
  //
  // Same shared shape used by folders / databases / blog-posts: the property
  // entity is `ContentProperty`, the create body is
  // `CreateContentPropertyData`, and the update body is
  // `UpdateSharedContentPropertyData` (with optimistic-concurrency
  // enforcement — `version.number` must be exactly one greater than the
  // current value, otherwise the server returns 409).

  /**
   * Gets one page of space properties (B209).
   *
   * `GET /spaces/{space-id}/properties` has no `sort` parameter. The shared TypeScript type for the
   * parameters accepts `params.sort`, but the client does not send it.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-get
   */
  async listProperties(
    spaceId: string,
    params?: ListSharedContentPropertiesParams,
  ): Promise<CursorPaginatedResponse<SpaceProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Query = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<SpaceProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each space property from all the pages (B209).
   *
   * `GET /spaces/{space-id}/properties` has no `sort` parameter. The shared TypeScript type for the
   * parameters accepts `params.sort`, but the client does not send it.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-get
   */
  async *listPropertiesAll(
    spaceId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<SpaceProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Query = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<SpaceProperty>(
      this.transport,
      `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties`,
      query,
    );
  }

  /**
   * Creates a space property (B210).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-post
   */
  async createProperty(spaceId: string, data: CreateContentPropertyData): Promise<SpaceProperty> {
    const response = await this.transport.request<SpaceProperty>({
      method: 'POST',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the space property that has the specified property ID (B212).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-property-id-get
   */
  async getProperty(spaceId: string, propertyId: string): Promise<SpaceProperty> {
    const response = await this.transport.request<SpaceProperty>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a space property (B213).
   *
   * Confluence uses optimistic concurrency. `data.version.number` must be the current version of
   * the property plus one. If it is not, the server returns 409.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-property-id-put
   */
  async updateProperty(
    spaceId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<SpaceProperty> {
    const response = await this.transport.request<SpaceProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes the space property that has the specified property ID (B211).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-properties/#api-spaces-space-id-properties-property-id-delete
   */
  async deleteProperty(spaceId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * Builds the shared URL path and query object for `GET /spaces` (B196). `list` and `listAll` use
   * it, so one helper has the rules for the parameters that the client does not send. This helper
   * leaves out the `cursor` parameter. `listAll` follows the cursors itself, and `list` adds the
   * cursor of the caller after this helper returns. `ids`, `keys`, and `labels` are array
   * parameters. The client sends each of them as one query parameter for each value. The scalar
   * filters stay in the query object.
   */
  private buildSpaces(
    basePath: string,
    params: Omit<ListSpacesParams, 'cursor'> | undefined,
  ): PathAndQuery {
    const query: Query = {};
    if (params === undefined) return { path: basePath, query };
    let path = appendScalarOrArrayParam(basePath, 'ids', params.ids);
    path = appendScalarOrArrayParam(path, 'keys', params.keys);
    path = appendScalarOrArrayParam(path, 'labels', params.labels);
    if (params.type !== undefined) query['type'] = params.type;
    if (params.status !== undefined) query['status'] = params.status;
    if (params['favorited-by'] !== undefined) query['favorited-by'] = params['favorited-by'];
    if (params['not-favorited-by'] !== undefined) {
      query['not-favorited-by'] = params['not-favorited-by'];
    }
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params['description-format'] !== undefined) {
      query['description-format'] = params['description-format'];
    }
    if (params['include-icon'] !== undefined) query['include-icon'] = params['include-icon'];
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /**
   * Builds the URL path and query object for `GET /spaces/{id}/blogposts` (B197). `status` has
   * `type: array`. The client puts it in the URL path with one query parameter for each value and
   * not as CSV (B1049).
   */
  private buildBlogPosts(
    basePath: string,
    params: ListSpaceBlogPostsParams | undefined,
  ): PathAndQuery {
    const query: Query = {};
    if (params === undefined) return { path: basePath, query };
    if (params.sort !== undefined) query['sort'] = params.sort;
    const path = appendScalarOrArrayParam(basePath, 'status', params.status);
    if (params.title !== undefined) query['title'] = params.title;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /** Builds the query object for the label collections (B201, B203). */
  private buildLabelsQuery(
    params: ListSpaceContentLabelsParams | ListSpaceLabelsParams | undefined,
  ): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.prefix !== undefined) query['prefix'] = params.prefix;
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return query;
  }

  /** Builds the query object for `GET /spaces/{id}/custom-content` (B202). */
  private buildCustomContentQuery(params: ListSpaceCustomContentParams): Query {
    const query: Query = {};
    query['type'] = params.type;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    return query;
  }

  /**
   * Builds the URL path and query object for `GET /spaces/{id}/pages` (B205). `status` has
   * `type: array`. The client puts it in the URL path with one query parameter for each value and
   * not as CSV (B1049).
   */
  private buildPages(basePath: string, params: ListSpacePagesParams | undefined): PathAndQuery {
    const query: Query = {};
    if (params === undefined) return { path: basePath, query };
    if (params.depth !== undefined) query['depth'] = params.depth;
    if (params.sort !== undefined) query['sort'] = params.sort;
    const path = appendScalarOrArrayParam(basePath, 'status', params.status);
    if (params.title !== undefined) query['title'] = params.title;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /** Builds the query object for `GET /spaces/{id}/permissions` (B206). */
  private buildPermissionsQuery(params: ListSpacePermissionAssignmentsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return query;
  }

  /** Builds the query object for `GET /spaces/{id}/role-assignments` (B207). */
  private buildRoleAssignmentsQuery(params: ListSpaceRoleAssignmentsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params['role-id'] !== undefined) query['role-id'] = params['role-id'];
    if (params['role-type'] !== undefined) query['role-type'] = params['role-type'];
    if (params['principal-id'] !== undefined) query['principal-id'] = params['principal-id'];
    if (params['principal-type'] !== undefined) query['principal-type'] = params['principal-type'];
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return query;
  }
}
