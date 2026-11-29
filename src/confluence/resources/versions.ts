import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type { ListBlogPostVersionsParams } from '../types/blog-posts.js';
import type { DetailedVersion } from '../types/comments.js';
import type { BlogPostVersionItem, ListVersionsParams, PageVersion } from '../types/versions.js';

export class VersionsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the versions of a Confluence page. */
  async listForPage(
    pageId: string,
    params?: ListVersionsParams,
  ): Promise<CursorPaginatedResponse<PageVersion>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<PageVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/versions`,
      query: params as Record<string, string | number | boolean | undefined>,
    });
    return response.data;
  }

  /** Gets the specified version of a Confluence page. */
  async getForPage(pageId: string, versionNumber: number): Promise<DetailedVersion> {
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new ValidationError('versionNumber must be a positive integer');
    }
    const response = await this.transport.request<DetailedVersion>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/versions/${versionNumber}`,
    });
    return response.data;
  }

  /**
   * Gets one page of the versions of a blog post.
   *
   * @see {@link BlogPostsResource.listVersions} for the primary method that has the same
   * parameters.
   */
  async listForBlogPost(
    blogPostId: string,
    params?: ListBlogPostVersionsParams,
  ): Promise<CursorPaginatedResponse<BlogPostVersionItem>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<BlogPostVersionItem>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/versions`,
      query,
    });
    return response.data;
  }

  /** Gets the specified version of a blog post. */
  async getForBlogPost(blogPostId: string, versionNumber: number): Promise<DetailedVersion> {
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new ValidationError('versionNumber must be a positive integer');
    }
    const response = await this.transport.request<DetailedVersion>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/versions/${versionNumber}`,
    });
    return response.data;
  }

  /** Gets each version of a Confluence page from all the pages of the list. */
  async *listAllForPage(
    pageId: string,
    params?: Omit<ListVersionsParams, 'cursor'>,
  ): AsyncGenerator<PageVersion> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<PageVersion>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/versions`,
      params as Record<string, string | number | boolean | undefined>,
    );
  }

  /** Gets each version of a blog post from all the pages of the list. */
  async *listAllForBlogPost(
    blogPostId: string,
    params?: Omit<ListBlogPostVersionsParams, 'cursor'>,
  ): AsyncGenerator<BlogPostVersionItem> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<BlogPostVersionItem>(
      this.transport,
      `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/versions`,
      query,
    );
  }
}
