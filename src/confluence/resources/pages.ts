import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import {
  permissionDeleteQuery,
  permissionListQuery,
  permissionWriteQuery,
} from './content-permissions.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import { withSpaceIdParam } from './query.js';
import type {
  ContentPermissionOutput,
  ContentPermissionsRequest,
  ContentPermissionsResponse,
  ContentPermissionWriteParams,
  DeleteContentPermissionsParams,
  ListContentPermissionsParams,
  RestrictionStateResponse,
  SetRestrictionStateData,
} from '../types/content-permissions.js';
import type { ClassificationLevel } from '../types/classification-levels.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type { CustomContent } from '../types/custom-content.js';
import type { FooterComment, InlineComment } from '../types/comments.js';
import type {
  ChildPage,
  CreatePageData,
  CreatePageParams,
  CreatePageRequest,
  DeletePageParams,
  GetPageClassificationLevelParams,
  GetPageParams,
  ListChildPagesParams,
  ListPageAncestorsParams,
  ListPageCustomContentParams,
  ListPageDescendantsParams,
  ListPageDirectChildrenParams,
  ListPageFooterCommentsParams,
  ListPageInlineCommentsParams,
  ListPageLikeUsersParams,
  ListPagesParams,
  Page,
  PageAncestorsResponse,
  PageChild,
  PageDescendant,
  PageLikeUser,
  PageLikesCount,
  PageOperationsResponse,
  RedactPageData,
  RedactPageResponse,
  ResetPageClassificationLevelData,
  UpdatePageClassificationLevelData,
  UpdatePageData,
  UpdatePageTitleData,
} from '../types/pages.js';

/**
 * The resource methods for Confluence v2 pages.
 *
 * They include all of the `/pages` API:
 *  - The basic methods: `list` / `get` / `create` / `update` / `delete`.
 *  - The page hierarchy: `ancestors`, `descendants`, `direct-children`, `children`.
 *  - The classification level (read, write, and reset).
 *  - The custom content children.
 *  - The lists of footer comments and inline comments.
 *  - The likes (count and users).
 *  - The permitted operations.
 *  - The request that redacts content.
 *  - The method that updates only the title.
 *
 * Pagination uses the standard Confluence cursor pagination. Each `list*` method returns a
 * `CursorPaginatedResponse`. The `_links.next` URL of this response contains the `cursor`
 * parameter. The `listAll*` async generators use `paginateCursor`. For each page, the helper puts
 * the cursor in the next request. Only `ancestors` is different. It returns a bare `{ results }`
 * object that has no cursor. This follows the convention of the ancestors of folders and
 * databases.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/
 */
export class PagesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /** Gets one page of Confluence pages. The caller can give optional filters. */
  async list(params?: ListPagesParams): Promise<CursorPaginatedResponse<Page>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    // `id` and `status` are `type: array` → repeated path params (B1059).
    const id = params?.id;
    const status = params?.status;
    const rest = params !== undefined ? (({ id: _i, status: _s, ...r }) => r)(params) : undefined;
    let path = `${this.baseUrl}/pages`;
    path = appendScalarOrArrayParam(path, 'id', id);
    path = appendScalarOrArrayParam(path, 'status', status);
    const response = await this.transport.request<CursorPaginatedResponse<Page>>({
      method: 'GET',
      path,
      query: withSpaceIdParam(rest),
    });
    return response.data;
  }

  /** Gets the page that has the specified ID. */
  async get(id: string, params?: GetPageParams): Promise<Page> {
    const status = params?.status;
    const query =
      params === undefined ? undefined : (({ status: _status, ...rest }) => rest)(params);
    const response = await this.transport.request<Page>({
      method: 'GET',
      path: appendScalarOrArrayParam(
        `${this.baseUrl}/pages/${encodePathSegment(id)}`,
        'status',
        status,
      ),
      query: query as Record<string, string | number | boolean | undefined> | undefined,
    });
    return response.data;
  }

  /** Creates a new page. */
  async create(data: CreatePageData | CreatePageRequest, params?: CreatePageParams): Promise<Page> {
    const response = await this.transport.request<Page>({
      method: 'POST',
      path: `${this.baseUrl}/pages`,
      query: params as Record<string, string | number | boolean | undefined> | undefined,
      body: data,
    });
    return response.data;
  }

  /** Updates a page. The value of version.number must be the current version + 1. */
  async update(id: string, data: UpdatePageData): Promise<Page> {
    const response = await this.transport.request<Page>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a page. If you set the purge parameter to true for a page that is in the trash, the
   * server deletes the page. You cannot restore it.
   */
  async delete(id: string, params?: DeletePageParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}`,
      query: params as Record<string, string | number | boolean | undefined>,
    });
  }

  /** Gets each Confluence page from all the pages. */
  async *listAll(params?: Omit<ListPagesParams, 'cursor'>): AsyncGenerator<Page> {
    // `id` and `status` are `type: array` → repeated path params (B1059).
    const id = params?.id;
    const status = params?.status;
    const rest = params !== undefined ? (({ id: _i, status: _s, ...r }) => r)(params) : undefined;
    let basePath = `${this.baseUrl}/pages`;
    basePath = appendScalarOrArrayParam(basePath, 'id', id);
    basePath = appendScalarOrArrayParam(basePath, 'status', status);
    yield* paginateCursor<Page>(this.transport, basePath, withSpaceIdParam(rest));
  }

  // ── hierarchy ─────────────────────────────────────────────────────────────

  /**
   * Gets the ancestors of a page, from the top to the bottom. The highest ancestor is first.
   *
   * The endpoint returns a bare `{ results }` object that has no `_links.next`. To get more
   * ancestors, call this method again with the ID of the highest ancestor. The method does not use
   * a cursor. It follows the same convention as `folders ancestors`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-ancestors-get
   */
  async listAncestors(
    id: string,
    params?: ListPageAncestorsParams,
  ): Promise<PageAncestorsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<PageAncestorsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/ancestors`,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the descendants of a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-descendants-get
   */
  async listDescendants(
    id: string,
    params?: ListPageDescendantsParams,
  ): Promise<CursorPaginatedResponse<PageDescendant>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<PageDescendant>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/descendants`,
      query,
    });
    return response.data;
  }

  /** Gets each descendant from all the pages. */
  async *listDescendantsAll(
    id: string,
    params?: Omit<ListPageDescendantsParams, 'cursor'>,
  ): AsyncGenerator<PageDescendant> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.depth !== undefined) query['depth'] = params.depth;
    yield* paginateCursor<PageDescendant>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/descendants`,
      query,
    );
  }

  /**
   * Gets one page of the direct children of a page.
   *
   * The sort values come from the shared `ContentSortOrder` enum, for example
   * `created-date`, `-created-date`, `id`, `-id`, and `modified-date`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-direct-children-get
   */
  async listDirectChildren(
    id: string,
    params?: ListPageDirectChildrenParams,
  ): Promise<CursorPaginatedResponse<PageChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<PageChild>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/direct-children`,
      query,
    });
    return response.data;
  }

  /** Gets each direct child from all the pages. */
  async *listDirectChildrenAll(
    id: string,
    params?: Omit<ListPageDirectChildrenParams, 'cursor'>,
  ): AsyncGenerator<PageChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<PageChild>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/direct-children`,
      query,
    );
  }

  /**
   * Gets one page of the child pages of a page.
   *
   * This method is different from `listDirectChildren`. The `/children` endpoint returns only
   * child pages, and not generic content children. It accepts the narrower `ChildPageSortOrder`
   * enum, which has no `title` sort.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-children/#api-pages-id-children-get
   * @deprecated Atlassian marks this endpoint as deprecated. Use {@link listDirectChildren} for the
   * direct children of mixed content types. Use {@link listDescendants} for a recursive
   * traversal.
   */
  async listChildren(
    id: string,
    params?: ListChildPagesParams,
  ): Promise<CursorPaginatedResponse<ChildPage>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;

    const response = await this.transport.request<CursorPaginatedResponse<ChildPage>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/children`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each child page from all the pages.
   * @deprecated Atlassian marks the `/children` endpoint of this method as deprecated.
   * Use {@link listDirectChildrenAll} or {@link listDescendantsAll}.
   */
  async *listChildrenAll(
    id: string,
    params?: Omit<ListChildPagesParams, 'cursor'>,
  ): AsyncGenerator<ChildPage> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<ChildPage>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/children`,
      query,
    );
  }

  // ── classification level (B171-B173) ──────────────────────────────────────

  /**
   * Gets the classification level of a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-pages-id-classification-level-get
   */
  async getClassificationLevel(
    id: string,
    params?: GetPageClassificationLevelParams,
  ): Promise<ClassificationLevel> {
    const query: Record<string, string | undefined> = {};
    if (params?.status !== undefined) query['status'] = params.status;
    const response = await this.transport.request<ClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/classification-level`,
      query,
    });
    return response.data;
  }

  /**
   * Updates the classification level of a page.
   *
   * The server returns 204 with no response body, and the resource method ignores the empty
   * response. `status` accepts `current` or `draft`, so you can update the classification of the
   * draft independently of the published page. The blog post endpoint accepts the same values.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-pages-id-classification-level-put
   */
  async updateClassificationLevel(
    id: string,
    data: UpdatePageClassificationLevelData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/classification-level`,
      body: data,
    });
  }

  /**
   * Resets the classification level of a page to the default of the space.
   *
   * The request body is `{ status }`, and the server returns 204. If you do not give a request
   * body, the method sends `status: 'current'`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-pages-id-classification-level-reset-post
   */
  async resetClassificationLevel(
    id: string,
    data: ResetPageClassificationLevelData = { status: 'current' },
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/classification-level/reset`,
      body: data,
    });
  }

  // ── custom content (B174) ─────────────────────────────────────────────────

  /**
   * Gets one page of the custom content children of a page. The server requires `type`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-custom-content-get
   */
  async listCustomContent(
    id: string,
    params: ListPageCustomContentParams,
  ): Promise<CursorPaginatedResponse<CustomContent>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<CustomContent>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/custom-content`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each custom content child of a page from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-custom-content-get
   */
  async *listCustomContentAll(
    id: string,
    params: Omit<ListPageCustomContentParams, 'cursor'>,
  ): AsyncGenerator<CustomContent> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    yield* paginateCursor<CustomContent>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/custom-content`,
      query,
    );
  }

  // ── footer / inline comments (re-exposed for callsite locality) ──────────
  //
  // The SDK already exposes per-page footer / inline comment listings via
  // `CommentsResource.listFooter` / `listInline`. We re-expose them here so
  // the page handle stays self-contained for callers walking the full
  // sub-resource graph — same approach as `BlogPostsResource`.

  /**
   * Gets one page of the footer comments on a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-footer-comments-get
   */
  async listFooterComments(
    id: string,
    params?: ListPageFooterCommentsParams,
  ): Promise<CursorPaginatedResponse<FooterComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildFooterComments(
      `${this.baseUrl}/pages/${encodePathSegment(id)}/footer-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<FooterComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets each footer comment on a page from all the pages. */
  async *listFooterCommentsAll(
    id: string,
    params?: Omit<ListPageFooterCommentsParams, 'cursor'>,
  ): AsyncGenerator<FooterComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildFooterComments(
      `${this.baseUrl}/pages/${encodePathSegment(id)}/footer-comments`,
      params,
    );
    yield* paginateCursor<FooterComment>(this.transport, path, query);
  }

  /**
   * Gets one page of the inline comments on a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-inline-comments-get
   */
  async listInlineComments(
    id: string,
    params?: ListPageInlineCommentsParams,
  ): Promise<CursorPaginatedResponse<InlineComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildInlineComments(
      `${this.baseUrl}/pages/${encodePathSegment(id)}/inline-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<InlineComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets each inline comment on a page from all the pages. */
  async *listInlineCommentsAll(
    id: string,
    params?: Omit<ListPageInlineCommentsParams, 'cursor'>,
  ): AsyncGenerator<InlineComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildInlineComments(
      `${this.baseUrl}/pages/${encodePathSegment(id)}/inline-comments`,
      params,
    );
    yield* paginateCursor<InlineComment>(this.transport, path, query);
  }

  // ── likes (B177-B178) ─────────────────────────────────────────────────────

  /**
   * Gets the like count for a page.
   *
   * Returns the bare `{ count }` envelope. This endpoint is not paginated, and it does not accept
   * query parameters.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-likes-count-get
   */
  async getLikeCount(id: string): Promise<PageLikesCount> {
    const response = await this.transport.request<PageLikesCount>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/likes/count`,
    });
    return response.data;
  }

  /**
   * Gets one page of the users who liked a page.
   *
   * The spec allows `limit=0` for this endpoint (minimum=0), so this method does not use the
   * `validatePageSize` helper (minimum=1).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-likes-users-get
   */
  async listLikeUsers(
    id: string,
    params?: ListPageLikeUsersParams,
  ): Promise<CursorPaginatedResponse<PageLikeUser>> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit < 0)) {
      throw new ValidationError(`limit must be a non-negative integer, got: ${params.limit}`);
    }
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<PageLikeUser>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/likes/users`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each like author from all the pages.
   *
   * Unlike {@link listLikeUsers}, `limit` must be 1 or more. If the limit is 0, a page has no
   * users, so the generator cannot use that value for the iteration.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-likes-users-get
   */
  async *listLikeUsersAll(
    id: string,
    params?: Omit<ListPageLikeUsersParams, 'cursor'>,
  ): AsyncGenerator<PageLikeUser> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<PageLikeUser>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/likes/users`,
      query,
    );
  }

  // ── operations (B179) ─────────────────────────────────────────────────────

  /**
   * Gets the operations that the user who sends the request can do on the page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-operations-get
   */
  async getOperations(id: string): Promise<PageOperationsResponse> {
    const response = await this.transport.request<PageOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/operations`,
    });
    return response.data;
  }

  // ── redact (B180) ─────────────────────────────────────────────────────────

  /**
   * Redacts sensitive content from a page.
   *
   * This method needs Atlassian Guard Premium on the target tenant. The server returns 202 with
   * the list of the redactions that it applied. Each entry includes a UUID. After this request, you
   * can use the UUID to restore the redaction, but not for code-block redactions. The documentation
   * of Atlassian says that code-block redactions are not restorable.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-redactions/#api-pages-id-redact-post
   */
  async redact(id: string, data: RedactPageData): Promise<RedactPageResponse> {
    const response = await this.transport.request<RedactPageResponse>({
      method: 'POST',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/redact`,
      body: data,
    });
    return response.data;
  }

  // ── title (B181) ──────────────────────────────────────────────────────────

  /**
   * Updates only the title of a page.
   *
   * This method is different from the full {@link update}. This endpoint accepts
   * `{ status, title }` and does not use optimistic concurrency, so the request has no
   * `version.number` property. `status` selects the revision that the title update applies to: the
   * published revision (`current`) or the `draft` revision.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-title-put
   */
  async updateTitle(id: string, data: UpdatePageTitleData): Promise<Page> {
    const response = await this.transport.request<Page>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/title`,
      body: data,
    });
    return response.data;
  }

  // ── content properties (B182-B187) ────────────────────────────────────────
  //
  // Same shape used by blog-posts / databases / folders — Confluence
  // resolves the property collection by content id, so the request/response
  // types are the shared `ContentProperty` / `CreateContentPropertyData` /
  // `UpdateSharedContentPropertyData` triple. The update path enforces
  // optimistic concurrency: `data.version.number` must be exactly one
  // greater than the current value, otherwise the server returns 409.

  /**
   * Gets one page of the content properties of a Confluence page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-get
   */
  async listProperties(
    pageId: string,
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
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each content property of a Confluence page from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-get
   */
  async *listPropertiesAll(
    pageId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties`,
      query,
    );
  }

  /**
   * Creates a content property on a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-post
   */
  async createProperty(pageId: string, data: CreateContentPropertyData): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the content property that has the specified property ID on a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-property-id-get
   */
  async getProperty(pageId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a page.
   *
   * Confluence uses optimistic concurrency. `data.version.number` must be the current version of
   * the property plus one. If it is not, the server returns 409.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-property-id-put
   */
  async updateProperty(
    pageId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes the content property that has the specified property ID on a page.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-pages-page-id-properties-property-id-delete
   */
  async deleteProperty(pageId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── restriction state & direct permissions ────────────────────────────────

  /**
   * Gets the direct restriction state of a page (spec `getPageRestrictionState`).
   * The response does not include the inherited restrictions.
   */
  async getRestrictionState(id: string): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/restriction-state`,
    });
    return response.data;
  }

  /**
   * Sets the direct restriction state of a page (spec `setPageRestrictionState`).
   *
   * The client sends `params['allow-self-lockout']` only if the caller sets it. If the caller does
   * not set it, the server rejects a change that removes the edit access of the caller.
   */
  async setRestrictionState(
    id: string,
    data: SetRestrictionStateData,
    params?: ContentPermissionWriteParams,
  ): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/restriction-state`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the direct permissions on a page (spec `getPagePermissions`).
   * If you give `params['principal-id']`, you must also give `params['principal-type']`.
   */
  async listPermissions(
    id: string,
    params?: ListContentPermissionsParams,
  ): Promise<CursorPaginatedResponse<ContentPermissionOutput>> {
    const response = await this.transport.request<CursorPaginatedResponse<ContentPermissionOutput>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/pages/${encodePathSegment(id)}/permissions`,
        query: permissionListQuery(params),
      },
    );
    return response.data;
  }

  /** Gets each direct permission on a page from all the pages. */
  async *listPermissionsAll(
    id: string,
    params?: Omit<ListContentPermissionsParams, 'cursor'>,
  ): AsyncGenerator<ContentPermissionOutput> {
    yield* paginateCursor<ContentPermissionOutput>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(id)}/permissions`,
      permissionListQuery(params),
    );
  }

  /**
   * Adds or replaces the direct permissions of the specified principals on a page (spec
   * `addPagePermissions`). The other principals keep their permissions. A principal has one `read`
   * or `update` permission. In one request, `update` has priority.
   */
  async addPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Replaces ALL the direct permissions on a page with the set that you give (spec
   * `setPagePermissions`). The server removes the permissions that are not in `data`.
   */
  async setPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes direct permissions from a page (spec `deletePagePermissions`).
   *
   * This method is destructive. If you give no filters, the server deletes ALL the direct
   * permissions. To limit the scope, give `principal-type` and `principal-id`. You can also give
   * `operation`. The server rejects other combinations of filters with a 400 response.
   */
  async deletePermissions(id: string, params?: DeleteContentPermissionsParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/pages/${encodePathSegment(id)}/permissions`,
      query: permissionDeleteQuery(params),
    });
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /** Builds the query object for `GET /pages/{id}/custom-content`. */
  private buildCustomContentQuery(
    params: ListPageCustomContentParams,
  ): Record<string, string | number | boolean | undefined> {
    const query: Record<string, string | number | boolean | undefined> = {};
    query['type'] = params.type;
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    return query;
  }

  /**
   * Builds the URL path and query object for `GET /pages/{id}/footer-comments`. `status` has
   * `type: array`. The client puts it in the URL path with one query parameter for each value and
   * not as CSV (B1049).
   */
  private buildFooterComments(
    basePath: string,
    params: ListPageFooterCommentsParams | undefined,
  ): { path: string; query: Record<string, string | number | boolean | undefined> } {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params === undefined) return { path: basePath, query };
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    const path = appendScalarOrArrayParam(basePath, 'status', params.status);
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /**
   * Builds the URL path and query object for `GET /pages/{id}/inline-comments`. `status` and
   * `resolution-status` have `type: array`. The client puts them in the URL path with one query
   * parameter for each value and not as CSV (B1049).
   */
  private buildInlineComments(
    basePath: string,
    params: ListPageInlineCommentsParams | undefined,
  ): { path: string; query: Record<string, string | number | boolean | undefined> } {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params === undefined) return { path: basePath, query };
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    let path = appendScalarOrArrayParam(basePath, 'status', params.status);
    path = appendScalarOrArrayParam(path, 'resolution-status', params['resolution-status']);
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }
}
