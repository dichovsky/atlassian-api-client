import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type {
  CommentVersion,
  DetailedVersion,
  InlineComment,
  InlineCommentChild,
  InlineCommentLikeUser,
  InlineCommentLikesCount,
  InlineCommentOperationsResponse,
  ListInlineCommentChildrenParams,
  ListInlineCommentLikeUsersParams,
  ListInlineCommentVersionsParams,
  ListInlineCommentsAllParams,
} from '../types/comments.js';

/**
 * The resource methods for the Confluence v2 inline comments in the tenant.
 *
 * They include the `/wiki/api/v2/inline-comments…` collection:
 *  - The list of top-level comments.
 *  - The children, in threads.
 *  - The likes count and the users who liked.
 *  - The permitted operations.
 *  - The version history.
 *
 * {@link CommentsResource} has the list for each page (`GET /pages/{id}/inline-comments`) and the
 * requests to create, get, update, and delete. Confluence groups those requests in the unified
 * `comments` API. This resource only adds endpoints. Its methods send the v2 requests that have a
 * path that starts with `/inline-comments/…` and that the unified comments resource does not
 * include.
 *
 * Pagination uses the standard Confluence v2 cursor pagination. Each list response has the next
 * cursor in `_links.next?cursor=…`. The `paginateCursor` helper reads this cursor and sends it in
 * the next request.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-inline-comment/
 */
export class InlineCommentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── list (tenant-wide) ────────────────────────────────────────────────────

  /**
   * Gets one page of the inline comments in the tenant.
   *
   * Unlike {@link CommentsResource.listInline}, which limits the list to one page or blog post,
   * this endpoint includes each inline comment that the caller can view. To control the format of
   * the embedded `body`, use the optional `--body-format` flag. If you do not use the flag, the
   * server uses its default format.
   */
  async list(
    params?: ListInlineCommentsAllParams,
  ): Promise<CursorPaginatedResponse<InlineComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<InlineComment>>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments`,
      query,
    });
    return response.data;
  }

  /** Gets each inline comment in the tenant from all the pages. */
  async *listAll(
    params?: Omit<ListInlineCommentsAllParams, 'cursor'>,
  ): AsyncGenerator<InlineComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<InlineComment>(this.transport, `${this.baseUrl}/inline-comments`, query);
  }

  // ── children ──────────────────────────────────────────────────────────────

  /**
   * Gets one page of the child replies of an inline comment.
   *
   * The spec returns `InlineCommentChildrenModel` for this endpoint. It is different from
   * `InlineCommentModel`. It uses `BodyBulk`, which has no `view` property. It does not have the
   * properties `resolutionLastModifierId` and `resolutionLastModifiedAt`.
   */
  async listChildren(
    commentId: string,
    params?: ListInlineCommentChildrenParams,
  ): Promise<CursorPaginatedResponse<InlineCommentChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<InlineCommentChild>>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/children`,
      query,
    });
    return response.data;
  }

  /** Gets each child reply of an inline comment from all the pages. */
  async *listChildrenAll(
    commentId: string,
    params?: Omit<ListInlineCommentChildrenParams, 'cursor'>,
  ): AsyncGenerator<InlineCommentChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<InlineCommentChild>(
      this.transport,
      `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/children`,
      query,
    );
  }

  // ── likes ─────────────────────────────────────────────────────────────────

  /** Gets the number of likes on an inline comment. */
  async getLikesCount(commentId: string): Promise<InlineCommentLikesCount> {
    const response = await this.transport.request<InlineCommentLikesCount>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/likes/count`,
    });
    return response.data;
  }

  /**
   * Gets one page of the users who have liked an inline comment.
   *
   * The spec allows `limit=0` for this endpoint (minimum=0), so this method does not use the
   * standard `validatePageSize` helper (minimum=1).
   */
  async listLikeUsers(
    commentId: string,
    params?: ListInlineCommentLikeUsersParams,
  ): Promise<CursorPaginatedResponse<InlineCommentLikeUser>> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit < 0)) {
      throw new ValidationError(`limit must be a non-negative integer, got: ${params.limit}`);
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<InlineCommentLikeUser>>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/likes/users`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each user who has liked an inline comment from all the pages.
   *
   * Unlike {@link listLikeUsers}, `limit` must be 1 or more. If the limit is 0, a page has no
   * users, so the generator cannot use that value for the iteration.
   */
  async *listLikeUsersAll(
    commentId: string,
    params?: Omit<ListInlineCommentLikeUsersParams, 'cursor'>,
  ): AsyncGenerator<InlineCommentLikeUser> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<InlineCommentLikeUser>(
      this.transport,
      `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/likes/users`,
      query,
    );
  }

  // ── operations ────────────────────────────────────────────────────────────

  /** Gets the operations that the user who sends the request can do on an inline comment. */
  async getOperations(commentId: string): Promise<InlineCommentOperationsResponse> {
    const response = await this.transport.request<InlineCommentOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/operations`,
    });
    return response.data;
  }

  // ── versions ──────────────────────────────────────────────────────────────

  /**
   * Gets one page of the versions of an inline comment.
   *
   * The spec returns `CommentVersion` entries and not the generic `ContentVersion`. Each entry
   * includes a `comment` sub-object.
   */
  async listVersions(
    commentId: string,
    params?: ListInlineCommentVersionsParams,
  ): Promise<CursorPaginatedResponse<CommentVersion>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<CommentVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/versions`,
      query,
    });
    return response.data;
  }

  /** Gets each version of an inline comment from all the pages. */
  async *listVersionsAll(
    commentId: string,
    params?: Omit<ListInlineCommentVersionsParams, 'cursor'>,
  ): AsyncGenerator<CommentVersion> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<CommentVersion>(
      this.transport,
      `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/versions`,
      query,
    );
  }

  /**
   * Gets the version of an inline comment that has the specified version number.
   *
   * The spec returns `DetailedVersion` for this endpoint. It includes the properties
   * `collaborators`, `prevVersion`, `nextVersion`, and `contentTypeModified`. The generic
   * `ContentVersion` does not have these properties.
   *
   * The version number is a path parameter, and it must be a positive integer. Before the client
   * sends the request, it rejects a value that is not an integer or is not positive. This keeps
   * error messages out of the wire path.
   */
  async getVersion(commentId: string, versionNumber: number): Promise<DetailedVersion> {
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new ValidationError('versionNumber must be a positive integer');
    }
    const response = await this.transport.request<DetailedVersion>({
      method: 'GET',
      path: `${this.baseUrl}/inline-comments/${encodePathSegment(commentId)}/versions/${versionNumber}`,
    });
    return response.data;
  }
}
