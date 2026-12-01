import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { ValidationError } from '../../core/errors.js';
import type {
  FooterComment,
  FooterCommentChild,
  FooterCommentLike,
  FooterCommentLikeCount,
  FooterCommentOperationsResponse,
  FooterCommentVersionDetail,
  FooterCommentVersionSummary,
  GetFooterCommentParams,
  ListFooterCommentChildrenParams,
  ListFooterCommentLikeUsersParams,
  ListFooterCommentVersionsParams,
  ListFooterCommentsTenantParams,
} from '../types/comments.js';

/**
 * The resource methods for the Confluence v2 footer comments in the tenant
 * (`/wiki/api/v2/footer-comments` and its `{id}/…` sub-collections).
 *
 * The footer comment endpoints for a page or a blog post (create, and list by container) are in
 * {@link CommentsResource}. They stay there for compatibility with v1 callers. This resource has
 * the read endpoints for the tenant. It also has the endpoints for the children, likes,
 * operations, and versions of each comment.
 *
 * Each list endpoint uses cursor pagination. The `*All` async generators use `paginateCursor`. For
 * each page, the helper reads the cursor from `_links.next` and puts it in the query of the next
 * request.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-footer-comment/
 */
export class FooterCommentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── tenant-wide list ──────────────────────────────────────────────────────

  /** Gets one page of the footer comments in the tenant. */
  async list(
    params?: ListFooterCommentsTenantParams,
  ): Promise<CursorPaginatedResponse<FooterComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<FooterComment>>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments`,
      query,
    });
    return response.data;
  }

  /** Gets each footer comment in the tenant from all the pages. */
  async *listAll(
    params?: Omit<ListFooterCommentsTenantParams, 'cursor'>,
  ): AsyncGenerator<FooterComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<FooterComment>(this.transport, `${this.baseUrl}/footer-comments`, query);
  }

  // ── single comment lookup ─────────────────────────────────────────────────

  /**
   * Gets the footer comment that has the specified ID. The response can include optional
   * sub-resources.
   */
  async get(commentId: string, params?: GetFooterCommentParams): Promise<FooterComment> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.version !== undefined) query['version'] = params.version;
    if (params?.['include-properties'] !== undefined) {
      query['include-properties'] = params['include-properties'];
    }
    if (params?.['include-operations'] !== undefined) {
      query['include-operations'] = params['include-operations'];
    }
    if (params?.['include-likes'] !== undefined) {
      query['include-likes'] = params['include-likes'];
    }
    if (params?.['include-versions'] !== undefined) {
      query['include-versions'] = params['include-versions'];
    }
    if (params?.['include-version'] !== undefined) {
      query['include-version'] = params['include-version'];
    }

    const response = await this.transport.request<FooterComment>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}`,
      query,
    });
    return response.data;
  }

  // ── child replies ─────────────────────────────────────────────────────────

  /** Gets one page of the child comments (replies) of a footer comment. */
  async listChildren(
    commentId: string,
    params?: ListFooterCommentChildrenParams,
  ): Promise<CursorPaginatedResponse<FooterCommentChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<FooterCommentChild>>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/children`,
      query,
    });
    return response.data;
  }

  /** Gets each child reply from all the pages. */
  async *listChildrenAll(
    commentId: string,
    params?: Omit<ListFooterCommentChildrenParams, 'cursor'>,
  ): AsyncGenerator<FooterCommentChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<FooterCommentChild>(
      this.transport,
      `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/children`,
      query,
    );
  }

  // ── likes ─────────────────────────────────────────────────────────────────

  /**
   * Gets the like count for a footer comment.
   *
   * Returns the bare `{ count }` envelope. This endpoint is not paginated, and it does not accept
   * query parameters.
   */
  async getLikeCount(commentId: string): Promise<FooterCommentLikeCount> {
    const response = await this.transport.request<FooterCommentLikeCount>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/likes/count`,
    });
    return response.data;
  }

  /**
   * Gets one page of the users who liked a footer comment.
   *
   * The spec allows `limit=0` for this endpoint (minimum=0). This is the same as
   * `InlineCommentsResource.listLikeUsers`.
   */
  async listLikeUsers(
    commentId: string,
    params?: ListFooterCommentLikeUsersParams,
  ): Promise<CursorPaginatedResponse<FooterCommentLike>> {
    if (params?.limit !== undefined && (!Number.isInteger(params.limit) || params.limit < 0)) {
      throw new ValidationError(`limit must be a non-negative integer, got: ${params.limit}`);
    }
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<CursorPaginatedResponse<FooterCommentLike>>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/likes/users`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each like author from all the pages.
   *
   * Unlike {@link listLikeUsers}, `limit` must be 1 or more. If the limit is 0, a page has no
   * users, so the generator cannot use that value for the iteration.
   */
  async *listLikeUsersAll(
    commentId: string,
    params?: Omit<ListFooterCommentLikeUsersParams, 'cursor'>,
  ): AsyncGenerator<FooterCommentLike> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<FooterCommentLike>(
      this.transport,
      `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/likes/users`,
      query,
    );
  }

  // ── operations ────────────────────────────────────────────────────────────

  /** Gets the operations that the user who sends the request can do on the footer comment. */
  async getOperations(commentId: string): Promise<FooterCommentOperationsResponse> {
    const response = await this.transport.request<FooterCommentOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/operations`,
    });
    return response.data;
  }

  // ── versions ──────────────────────────────────────────────────────────────

  /** Gets one page of the versions of a footer comment. */
  async listVersions(
    commentId: string,
    params?: ListFooterCommentVersionsParams,
  ): Promise<CursorPaginatedResponse<FooterCommentVersionSummary>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;

    const response = await this.transport.request<
      CursorPaginatedResponse<FooterCommentVersionSummary>
    >({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/versions`,
      query,
    });
    return response.data;
  }

  /** Gets each version of a footer comment from all the pages. */
  async *listVersionsAll(
    commentId: string,
    params?: Omit<ListFooterCommentVersionsParams, 'cursor'>,
  ): AsyncGenerator<FooterCommentVersionSummary> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<FooterCommentVersionSummary>(
      this.transport,
      `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/versions`,
      query,
    );
  }

  /** Gets the details of the specified version of a footer comment. */
  async getVersion(commentId: string, versionNumber: number): Promise<FooterCommentVersionDetail> {
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new ValidationError(`versionNumber must be a positive integer, got: ${versionNumber}`);
    }
    const response = await this.transport.request<FooterCommentVersionDetail>({
      method: 'GET',
      path: `${this.baseUrl}/footer-comments/${encodePathSegment(commentId)}/versions/${encodePathSegment(String(versionNumber))}`,
    });
    return response.data;
  }
}
