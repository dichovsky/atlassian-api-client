import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  ListSharedContentPropertiesParams,
  UpdateCommentData,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type {
  CreateFooterCommentData,
  CreateInlineCommentData,
  FooterComment,
  GetFooterCommentParams,
  GetInlineCommentParams,
  InlineComment,
  ListFooterCommentsParams,
  ListInlineCommentsParams,
  UpdateInlineCommentData,
} from '../types/comments.js';

/**
 * Returns the request path and query for a list of the comments on a Confluence page. In the spec,
 * `status` and `resolution-status` have `type: array`, so the function puts them in the path as
 * repeated query parameters. The server reads a comma-joined value as one unknown value (B1049).
 * The other parameters, which have one value each, go in the query object.
 */
function commentListRequest(
  basePath: string,
  params: ListFooterCommentsParams | ListInlineCommentsParams | undefined,
): { path: string; query: Record<string, string | number | undefined> | undefined } {
  if (params === undefined) return { path: basePath, query: undefined };
  if (params.limit !== undefined) validatePageSize(params.limit, 'limit');
  const { status, 'resolution-status': resolution, ...rest } = params as ListInlineCommentsParams;
  let path = appendScalarOrArrayParam(basePath, 'status', status);
  path = appendScalarOrArrayParam(path, 'resolution-status', resolution);
  return { path, query: rest };
}

export class CommentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // --- Footer Comments ---

  /** Gets one page of the footer comments on a Confluence page. */
  async listFooter(
    pageId: string,
    params?: ListFooterCommentsParams,
  ): Promise<CursorPaginatedResponse<FooterComment>> {
    const { path, query } = commentListRequest(
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/footer-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<FooterComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets the footer comment that has the specified ID. */
  async getFooter(commentId: string, params?: GetFooterCommentParams): Promise<FooterComment> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.version !== undefined) query['version'] = params.version;
    if (params?.['include-properties'] !== undefined)
      query['include-properties'] = params['include-properties'];
    if (params?.['include-operations'] !== undefined)
      query['include-operations'] = params['include-operations'];
    if (params?.['include-likes'] !== undefined) query['include-likes'] = params['include-likes'];
    if (params?.['include-versions'] !== undefined)
      query['include-versions'] = params['include-versions'];
    if (params?.['include-version'] !== undefined)
      query['include-version'] = params['include-version'];
    const response = await this.transport.request<FooterComment>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}`,
      query,
    });
    return response.data;
  }

  /** Creates a footer comment. */
  async createFooter(data: CreateFooterCommentData): Promise<FooterComment> {
    const response = await this.transport.request<FooterComment>({
      method: 'POST',
      path: `${this.baseUrl}/footer-comments`,
      body: data,
    });
    return response.data;
  }

  /** Updates a footer comment. */
  async updateFooter(commentId: string, data: UpdateCommentData): Promise<FooterComment> {
    const response = await this.transport.request<FooterComment>({
      method: 'PUT',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes a footer comment. */
  async deleteFooter(commentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}`,
    });
  }

  // --- Inline Comments ---

  /** Gets one page of the inline comments on a Confluence page. */
  async listInline(
    pageId: string,
    params?: ListInlineCommentsParams,
  ): Promise<CursorPaginatedResponse<InlineComment>> {
    const { path, query } = commentListRequest(
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/inline-comments`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<InlineComment>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets the inline comment that has the specified ID. */
  async getInline(commentId: string, params?: GetInlineCommentParams): Promise<InlineComment> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.version !== undefined) query['version'] = params.version;
    if (params?.['include-properties'] !== undefined)
      query['include-properties'] = params['include-properties'];
    if (params?.['include-operations'] !== undefined)
      query['include-operations'] = params['include-operations'];
    if (params?.['include-likes'] !== undefined) query['include-likes'] = params['include-likes'];
    if (params?.['include-versions'] !== undefined)
      query['include-versions'] = params['include-versions'];
    if (params?.['include-version'] !== undefined)
      query['include-version'] = params['include-version'];
    const response = await this.transport.request<InlineComment>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}`,
      query,
    });
    return response.data;
  }

  /** Creates an inline comment. */
  async createInline(data: CreateInlineCommentData): Promise<InlineComment> {
    const response = await this.transport.request<InlineComment>({
      method: 'POST',
      path: `${this.baseUrl}/inline-comments`,
      body: data,
    });
    return response.data;
  }

  /**
   * Updates an inline comment. The method accepts the shared comment-update body and the
   * `resolved` flag, which only inline comments have. The PUT endpoint also resolves and
   * unresolves the inline comment (spec: `UpdateInlineCommentModel`).
   */
  async updateInline(commentId: string, data: UpdateInlineCommentData): Promise<InlineComment> {
    const response = await this.transport.request<InlineComment>({
      method: 'PUT',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes an inline comment. */
  async deleteInline(commentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}`,
    });
  }

  // --- Comment Content Properties ---
  //
  // Comments (both footer and inline) expose a content-property collection at
  // `/wiki/api/v2/comments/{comment-id}/properties` — the same shape used by
  // pages and databases. The path uses the unified `/comments/` segment
  // regardless of comment type (the server resolves the comment by id), so
  // these methods cover both. Pagination is cursor-based; updates use the
  // standard optimistic-concurrency `version.number` echo.
  //
  // @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-comment-properties/

  /** Gets one page of the content properties of a comment. */
  async listProperties(
    commentId: string,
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
      path: `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties`,
      query,
    });
    return response.data;
  }

  /** Gets each content property of a comment from all the pages. */
  async *listPropertiesAll(
    commentId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties`,
      query,
    );
  }

  /** Creates a content property on a comment. */
  async createProperty(
    commentId: string,
    data: CreateContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /** Gets the content property of a comment that has the specified property ID. */
  async getProperty(commentId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a comment.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   */
  async updateProperty(
    commentId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes a content property on a comment. */
  async deleteProperty(commentId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/comments/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }
}
