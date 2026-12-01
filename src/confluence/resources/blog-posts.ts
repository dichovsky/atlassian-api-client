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
import type { Attachment } from '../types/attachments.js';
import type {
  BlogPost,
  BlogPostLikesCount,
  BlogPostLikeUser,
  BlogPostOperationsResponse,
  CreateBlogPostData,
  CreateBlogPostParams,
  DeleteBlogPostParams,
  GetBlogPostClassificationLevelParams,
  GetBlogPostParams,
  ListBlogPostAttachmentsParams,
  ListBlogPostCustomContentParams,
  ListBlogPostFooterCommentsParams,
  ListBlogPostInlineCommentsParams,
  ListBlogPostLabelsParams,
  ListBlogPostLikeUsersParams,
  ListBlogPostVersionsParams,
  ListBlogPostsParams,
  ResetBlogPostClassificationLevelData,
  UpdateBlogPostClassificationLevelData,
  UpdateBlogPostData,
} from '../types/blog-posts.js';
import type { ClassificationLevel } from '../types/classification-levels.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  Label,
  ListSharedContentPropertiesParams,
  RedactBlogPostData,
  RedactBlogPostResponse,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type { FooterComment, InlineComment } from '../types/comments.js';
import type { CustomContent } from '../types/custom-content.js';
import type { ContentVersion } from '../types/versions.js';

/**
 * The resource methods for Confluence v2 blog posts.
 *
 * The methods work with the URL paths `/blogposts` and `/blogposts/{id}/…`. The lifecycle methods
 * are `list`, `get`, `create`, `update`, and `delete`. Other methods work with these items of a
 * blog post: content properties, attachments, custom-content children, footer comments, and
 * inline comments. More methods work with labels, likes (count and users), and the version history.
 * Other methods get the permitted operations and redact content. Some methods read, write, and
 * reset the classification level.
 *
 * Pagination uses the standard cursor pagination of Confluence. Each `list*` method returns a
 * `CursorPaginatedResponse`. The `_links.next` URL of this response has the `cursor` parameter. The
 * `listAll*` async generators call `paginateCursor`. This function puts the cursor in the request
 * for each page.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/
 */
export class BlogPostsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /** Gets one page of blog posts. The filter parameters are optional. */
  async list(params?: ListBlogPostsParams): Promise<CursorPaginatedResponse<BlogPost>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    // `id` and `status` are `type: array` → repeated path params (B1059).
    const id = params?.id;
    const status = params?.status;
    const rest = params !== undefined ? (({ id: _i, status: _s, ...r }) => r)(params) : undefined;
    let path = `${this.baseUrl}/blogposts`;
    path = appendScalarOrArrayParam(path, 'id', id);
    path = appendScalarOrArrayParam(path, 'status', status);
    const response = await this.transport.request<CursorPaginatedResponse<BlogPost>>({
      method: 'GET',
      path,
      query: withSpaceIdParam(rest),
    });
    return response.data;
  }

  /**
   * Gets the blog post that has the specified ID.
   *
   * Each `include-*` flag in `params` tells the server to put the items of one more sub-resource in
   * the response. For a flag that adds a list, the server returns at most 50 items and a
   * `_links.next` pointer to the full list. If you do not set the flags, the response has the
   * current version and no other sub-resource. The server includes the current version by default.
   * To set the primary body representation that the server returns, give `body-format`.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-get
   */
  async get(id: string, params?: GetBlogPostParams): Promise<BlogPost> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.['get-draft'] !== undefined) query['get-draft'] = params['get-draft'];
    // `status` is `type: array` on /blogposts/{id} → repeated params baked into
    // the path; a comma-joined value drops the filter server-side (B1049).
    if (params?.version !== undefined) query['version'] = params.version;
    if (params?.['include-labels'] !== undefined)
      query['include-labels'] = params['include-labels'];
    if (params?.['include-properties'] !== undefined) {
      query['include-properties'] = params['include-properties'];
    }
    if (params?.['include-operations'] !== undefined) {
      query['include-operations'] = params['include-operations'];
    }
    if (params?.['include-likes'] !== undefined) query['include-likes'] = params['include-likes'];
    if (params?.['include-versions'] !== undefined) {
      query['include-versions'] = params['include-versions'];
    }
    if (params?.['include-version'] !== undefined) {
      query['include-version'] = params['include-version'];
    }
    if (params?.['include-favorited-by-current-user-status'] !== undefined) {
      query['include-favorited-by-current-user-status'] =
        params['include-favorited-by-current-user-status'];
    }
    if (params?.['include-webresources'] !== undefined) {
      query['include-webresources'] = params['include-webresources'];
    }
    if (params?.['include-collaborators'] !== undefined) {
      query['include-collaborators'] = params['include-collaborators'];
    }

    const response = await this.transport.request<BlogPost>({
      method: 'GET',
      path: appendScalarOrArrayParam(
        `${this.baseUrl}/blogposts/${encodePathSegment(id)}`,
        'status',
        params?.status,
      ),
      query,
    });
    return response.data;
  }

  /**
   * Creates a blog post. A current blog post must have a title. The spec makes the title optional
   * for `status: 'draft'`, so a draft can have no title.
   */
  async create(
    data:
      | CreateBlogPostData
      | (Omit<CreateBlogPostData, 'title' | 'status'> & {
          readonly status: 'draft';
          readonly title?: string;
        }),
    params?: CreateBlogPostParams,
  ): Promise<BlogPost> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.private !== undefined) query['private'] = params.private;
    const response = await this.transport.request<BlogPost>({
      method: 'POST',
      path: `${this.baseUrl}/blogposts`,
      query: Object.keys(query).length > 0 ? query : undefined,
      body: data,
    });
    return response.data;
  }

  /** Updates a blog post. */
  async update(id: string, data: UpdateBlogPostData): Promise<BlogPost> {
    const response = await this.transport.request<BlogPost>({
      method: 'PUT',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes a blog post. */
  async delete(id: string, params?: DeleteBlogPostParams): Promise<void> {
    const query: Record<string, boolean | undefined> = {};
    if (params?.purge !== undefined) query['purge'] = params.purge;
    if (params?.draft !== undefined) query['draft'] = params.draft;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}`,
      query: Object.keys(query).length > 0 ? query : undefined,
    });
  }

  /** Gets each blog post from all the pages. */
  async *listAll(params?: Omit<ListBlogPostsParams, 'cursor'>): AsyncGenerator<BlogPost> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    // `id` and `status` are `type: array` → repeated path params (B1059).
    const id = params?.id;
    const status = params?.status;
    const rest = params !== undefined ? (({ id: _i, status: _s, ...r }) => r)(params) : undefined;
    let basePath = `${this.baseUrl}/blogposts`;
    basePath = appendScalarOrArrayParam(basePath, 'id', id);
    basePath = appendScalarOrArrayParam(basePath, 'status', status);
    yield* paginateCursor<BlogPost>(this.transport, basePath, withSpaceIdParam(rest));
  }

  // ── content properties (B066-B070) ────────────────────────────────────────
  //
  // Same shape used by pages / comments / databases — Confluence resolves
  // the property collection by content id, so the request/response types
  // are the shared `ContentProperty` / `CreateContentPropertyData` /
  // `UpdateSharedContentPropertyData` triple. Properties are
  // cursor-paginated and the update path enforces optimistic concurrency:
  // `data.version.number` must be exactly one greater than the current
  // value, otherwise the server returns 409.

  /**
   * Gets one page of the content properties of a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-get
   */
  async listProperties(
    blogPostId: string,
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
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each content property of a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-get
   */
  async *listPropertiesAll(
    blogPostId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties`,
      query,
    );
  }

  /**
   * Creates a content property on a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-post
   */
  async createProperty(
    blogPostId: string,
    data: CreateContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the content property of a blog post that has the specified property ID.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-property-id-get
   */
  async getProperty(blogPostId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a blog post.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-property-id-put
   */
  async updateProperty(
    blogPostId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a content property on a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-blogpost-id-properties-property-id-delete
   */
  async deleteProperty(blogPostId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── attachments (B072) ────────────────────────────────────────────────────

  /**
   * Gets one page of the attachments on a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-attachments-get
   */
  async listAttachments(
    blogPostId: string,
    params?: ListBlogPostAttachmentsParams,
  ): Promise<CursorPaginatedResponse<Attachment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildAttachments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/attachments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<Attachment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each attachment on a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-attachments-get
   */
  async *listAttachmentsAll(
    blogPostId: string,
    params?: Omit<ListBlogPostAttachmentsParams, 'cursor'>,
  ): AsyncGenerator<Attachment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildAttachments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/attachments`,
      params,
    );
    yield* paginateCursor<Attachment>(this.transport, path, query);
  }

  // ── classification level (B073-B075) ──────────────────────────────────────

  /**
   * Gets the classification level of a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-blogposts-id-classification-level-get
   */
  async getClassificationLevel(
    blogPostId: string,
    params?: GetBlogPostClassificationLevelParams,
  ): Promise<ClassificationLevel> {
    const query: Record<string, string | undefined> = {};
    if (params?.status !== undefined) query['status'] = params.status;
    const response = await this.transport.request<ClassificationLevel>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/classification-level`,
      query,
    });
    return response.data;
  }

  /**
   * Updates the classification level of a blog post.
   *
   * The server returns 204 with no response body, and the resource discards the empty response.
   * `status` selects the `current` version or the `draft` version.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-blogposts-id-classification-level-put
   */
  async updateClassificationLevel(
    blogPostId: string,
    data: UpdateBlogPostClassificationLevelData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/classification-level`,
      body: data,
    });
  }

  /**
   * Resets the classification level of a blog post to the default of the space.
   *
   * The request body is `{ status }`. The SDK default is `current`, and the other value is `draft`.
   * The server returns 204.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-classification-level/#api-blogposts-id-classification-level-reset-post
   */
  async resetClassificationLevel(
    blogPostId: string,
    data: ResetBlogPostClassificationLevelData = { status: 'current' },
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/classification-level/reset`,
      body: data,
    });
  }

  // ── custom content (B076) ─────────────────────────────────────────────────

  /**
   * Gets one page of the custom-content children of a blog post. The server makes `type`
   * necessary.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-custom-content-get
   */
  async listCustomContent(
    blogPostId: string,
    params: ListBlogPostCustomContentParams,
  ): Promise<CursorPaginatedResponse<CustomContent>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<CustomContent>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/custom-content`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each custom-content child of a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-custom-content-get
   */
  async *listCustomContentAll(
    blogPostId: string,
    params: Omit<ListBlogPostCustomContentParams, 'cursor'>,
  ): AsyncGenerator<CustomContent> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildCustomContentQuery(params);
    yield* paginateCursor<CustomContent>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/custom-content`,
      query,
    );
  }

  // ── footer comments (B077) ────────────────────────────────────────────────

  /**
   * Gets one page of the footer comments on a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-footer-comments-get
   */
  async listFooterComments(
    blogPostId: string,
    params?: ListBlogPostFooterCommentsParams,
  ): Promise<CursorPaginatedResponse<FooterComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildComments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/footer-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<FooterComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each footer comment on a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-footer-comments-get
   */
  async *listFooterCommentsAll(
    blogPostId: string,
    params?: Omit<ListBlogPostFooterCommentsParams, 'cursor'>,
  ): AsyncGenerator<FooterComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildComments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/footer-comments`,
      params,
    );
    yield* paginateCursor<FooterComment>(this.transport, path, query);
  }

  // ── inline comments (B078) ────────────────────────────────────────────────

  /**
   * Gets one page of the inline comments on a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-inline-comments-get
   */
  async listInlineComments(
    blogPostId: string,
    params?: ListBlogPostInlineCommentsParams,
  ): Promise<CursorPaginatedResponse<InlineComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildInlineComments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/inline-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<InlineComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each inline comment on a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-inline-comments-get
   */
  async *listInlineCommentsAll(
    blogPostId: string,
    params?: Omit<ListBlogPostInlineCommentsParams, 'cursor'>,
  ): AsyncGenerator<InlineComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildInlineComments(
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/inline-comments`,
      params,
    );
    yield* paginateCursor<InlineComment>(this.transport, path, query);
  }

  // ── likes (B080-B081) ─────────────────────────────────────────────────────

  /**
   * Gets the like count of a blog post.
   *
   * The method returns only the `{ count }` envelope. This endpoint does not use pagination, and
   * it does not accept query parameters.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-likes-count-get
   */
  async getLikeCount(blogPostId: string): Promise<BlogPostLikesCount> {
    const response = await this.transport.request<BlogPostLikesCount>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/likes/count`,
    });
    return response.data;
  }

  /**
   * Gets one page of the users who liked a blog post.
   *
   * The spec allows `limit=0` for this endpoint (minimum=0). Because of this, the method does not
   * use the `validatePageSize` function (minimum=1).
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-likes-users-get
   */
  async listLikeUsers(
    blogPostId: string,
    params?: ListBlogPostLikeUsersParams,
  ): Promise<CursorPaginatedResponse<BlogPostLikeUser>> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit < 0)) {
      throw new ValidationError(`limit must be a non-negative integer, got: ${params.limit}`);
    }
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<BlogPostLikeUser>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/likes/users`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each user who liked a blog post from all the pages.
   *
   * Unlike {@link listLikeUsers}, `limit` must be 1 or more. A request with a limit of 0 returns a
   * page that has no users, so the iteration cannot make progress with such pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-likes-users-get
   */
  async *listLikeUsersAll(
    blogPostId: string,
    params?: Omit<ListBlogPostLikeUsersParams, 'cursor'>,
  ): AsyncGenerator<BlogPostLikeUser> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<BlogPostLikeUser>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/likes/users`,
      query,
    );
  }

  // ── operations (B082) ─────────────────────────────────────────────────────

  /**
   * Gets the set of operations that the user who sends the request can do on the blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-blog-post/#api-blogposts-id-operations-get
   */
  async getOperations(blogPostId: string): Promise<BlogPostOperationsResponse> {
    const response = await this.transport.request<BlogPostOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/operations`,
    });
    return response.data;
  }

  // ── redact (B083) ─────────────────────────────────────────────────────────

  /**
   * Redacts sensitive content from a blog post.
   *
   * The tenant that you send the request to must have Atlassian Guard Premium. The server returns
   * 202 and the list of the redactions that it did. Each entry has a UUID. You can use the UUID to
   * restore the redaction after this request. The Atlassian documentation says that you cannot
   * restore a code-block redaction.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-redactions/#api-blogposts-id-redact-post
   */
  async redact(blogPostId: string, data: RedactBlogPostData): Promise<RedactBlogPostResponse> {
    const response = await this.transport.request<RedactBlogPostResponse>({
      method: 'POST',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/redact`,
      body: data,
    });
    return response.data;
  }

  // ── labels (B079) ─────────────────────────────────────────────────────────
  //
  // Mirrored from `LabelsResource.listForBlogPost` for callsite locality
  // (the listing already exists on the labels resource; we re-expose it
  // here with the richer sort / prefix params so that blog-post-centric
  // callers can stay on a single resource handle).

  /**
   * Gets one page of the labels of a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-blogposts-id-labels-get
   */
  async listLabels(
    blogPostId: string,
    params?: ListBlogPostLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.prefix !== undefined) query['prefix'] = params.prefix;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/labels`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each label on a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-blogposts-id-labels-get
   */
  async *listLabelsAll(
    blogPostId: string,
    params?: Omit<ListBlogPostLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.prefix !== undefined) query['prefix'] = params.prefix;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/labels`,
      query,
    );
  }

  // ── versions (B084) ───────────────────────────────────────────────────────
  //
  // The SDK already exposes `versions.listForBlogPost` / `listAllForBlogPost`
  // on `VersionsResource`. We re-expose them here so the blog-post handle
  // stays self-contained for callers walking the full sub-resource graph.

  /**
   * Gets one page of the versions of a blog post.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-version/#api-blogposts-id-versions-get
   */
  async listVersions(
    blogPostId: string,
    params?: ListBlogPostVersionsParams,
  ): Promise<CursorPaginatedResponse<ContentVersion>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<ContentVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/versions`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each version of a blog post from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-version/#api-blogposts-id-versions-get
   */
  async *listVersionsAll(
    blogPostId: string,
    params?: Omit<ListBlogPostVersionsParams, 'cursor'>,
  ): AsyncGenerator<ContentVersion> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentVersion>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/versions`,
      query,
    );
  }

  // ── restriction state & direct permissions ────────────────────────────────

  /**
   * Gets the direct restriction state of a blog post (spec `getBlogPostRestrictionState`).
   * The result does not include inherited restrictions.
   */
  async getRestrictionState(id: string): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/restriction-state`,
    });
    return response.data;
  }

  /**
   * Sets the direct restriction state of a blog post (spec `setBlogPostRestrictionState`).
   *
   * The method sends `params['allow-self-lockout']` only if the caller gives a value for it. If the
   * caller gives no value, the server rejects a change that removes the edit access that the caller
   * has.
   */
  async setRestrictionState(
    id: string,
    data: SetRestrictionStateData,
    params?: ContentPermissionWriteParams,
  ): Promise<RestrictionStateResponse> {
    const response = await this.transport.request<RestrictionStateResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/restriction-state`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the direct permissions on a blog post (spec `getBlogPostPermissions`).
   * `params['principal-id']` must be used with `params['principal-type']`.
   */
  async listPermissions(
    id: string,
    params?: ListContentPermissionsParams,
  ): Promise<CursorPaginatedResponse<ContentPermissionOutput>> {
    const response = await this.transport.request<CursorPaginatedResponse<ContentPermissionOutput>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/permissions`,
        query: permissionListQuery(params),
      },
    );
    return response.data;
  }

  /** Gets each direct permission on a blog post from all the pages. */
  async *listPermissionsAll(
    id: string,
    params?: Omit<ListContentPermissionsParams, 'cursor'>,
  ): AsyncGenerator<ContentPermissionOutput> {
    yield* paginateCursor<ContentPermissionOutput>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(id)}/permissions`,
      permissionListQuery(params),
    );
  }

  /**
   * Adds or replaces direct permissions for the specified principals on a blog post (spec
   * `addBlogPostPermissions`). The other principals keep their permissions. A principal holds one
   * `read` permission or one `update` permission. In one request, `update` has priority.
   */
  async addPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Replaces ALL direct permissions on a blog post with the specified set (spec
   * `setBlogPostPermissions`). The server removes the permissions that are not in `data`.
   */
  async setPermissions(
    id: string,
    data: ContentPermissionsRequest,
    params?: ContentPermissionWriteParams,
  ): Promise<ContentPermissionsResponse> {
    const response = await this.transport.request<ContentPermissionsResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/permissions`,
      query: permissionWriteQuery(params),
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes direct permissions from a blog post (spec `deleteBlogPostPermissions`).
   *
   * This method is destructive. If you give no filters, the server deletes ALL direct permissions.
   * To make the scope smaller, give `principal-type` and `principal-id`. You can also give
   * `operation`. The server rejects other combinations of filters with a 400 response.
   */
  async deletePermissions(id: string, params?: DeleteContentPermissionsParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(id)}/permissions`,
      query: permissionDeleteQuery(params),
    });
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * Returns the path and the query object for `GET /blogposts/{id}/attachments`. `status` has
   * `type: array`. The function puts it in the path as repeated query parameters, and it does not
   * write it as a CSV value (B1049).
   */
  private buildAttachments(
    basePath: string,
    params: ListBlogPostAttachmentsParams | undefined,
  ): { path: string; query: Record<string, string | number | boolean | undefined> } {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params === undefined) return { path: basePath, query };
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    const path = appendScalarOrArrayParam(basePath, 'status', params.status);
    if (params.mediaType !== undefined) query['mediaType'] = params.mediaType;
    if (params.filename !== undefined) query['filename'] = params.filename;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /**
   * Returns the path and the query object for `GET /blogposts/{id}/footer-comments`. `status` has
   * `type: array`. The function puts it in the path as repeated query parameters (B1049).
   */
  private buildComments(
    basePath: string,
    params: ListBlogPostFooterCommentsParams | undefined,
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
   * Returns the path and the query object for `GET /blogposts/{id}/inline-comments`. `status` and
   * `resolution-status` have `type: array`. The function puts them in the path as repeated query
   * parameters, and it does not write them as CSV values (B1049).
   */
  private buildInlineComments(
    basePath: string,
    params: ListBlogPostInlineCommentsParams | undefined,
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

  /** Returns the query object for `GET /blogposts/{id}/custom-content`. */
  private buildCustomContentQuery(
    params: ListBlogPostCustomContentParams,
  ): Record<string, string | number | boolean | undefined> {
    const query: Record<string, string | number | boolean | undefined> = {};
    query['type'] = params.type;
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    return query;
  }
}
