import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import type { Attachment } from '../types/attachments.js';
import type { BlogPost } from '../types/blog-posts.js';
import type { Label } from '../types/common.js';
import type {
  ListAllLabelsParams,
  ListAttachmentsByLabelParams,
  ListBlogPostsByLabelParams,
  ListLabelsParams,
  ListPagesByLabelParams,
} from '../types/labels.js';
import type { Page } from '../types/pages.js';

/** The query object that the transport accepts. Each value is a scalar. */
type Query = Record<string, string | number | boolean | undefined>;

/**
 * A request target in two parts: the URL path and the scalar query object. The client puts the
 * `type: array` filters in `path`, with one query parameter for each value. Everything else stays
 * in `query` (B1049).
 */
interface PathAndQuery {
  readonly path: string;
  readonly query: Query;
}

export class LabelsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the labels of a Confluence page. */
  async listForPage(
    pageId: string,
    params?: ListLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/pages/${encodePathSegment(pageId)}/labels`,
      query: params as Query,
    });
    return response.data;
  }

  /** Gets one page of the labels of a space. The endpoint accepts only `prefix: 'my' | 'team'`. */
  async listForSpace(
    spaceId: string,
    params?: ListLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/spaces/${encodePathSegment(spaceId)}/labels`,
      query: params as Query,
    });
    return response.data;
  }

  /** Gets one page of the labels of a blog post. */
  async listForBlogPost(
    blogPostId: string,
    params?: ListLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/blogposts/${encodePathSegment(blogPostId)}/labels`,
      query: params as Query,
    });
    return response.data;
  }

  /**
   * Gets one page of the labels in the tenant (`GET /labels`).
   *
   * This method supports the array filters `label-id` and `prefix` (`type: array`), and also
   * `sort`, `limit`, and `cursor`. The client sends an array filter as one query parameter for
   * each value, for example `?label-id=1&label-id=2`.
   */
  async list(params?: ListAllLabelsParams): Promise<CursorPaginatedResponse<Label>> {
    const { path, query } = this.buildList(params);
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets each label in the tenant from all the pages. The generator follows the cursors. */
  async *listAll(params?: Omit<ListAllLabelsParams, 'cursor'>): AsyncGenerator<Label> {
    const { path, query } = this.buildList(params);
    yield* paginateCursor<Label>(this.transport, path, query);
  }

  /** Gets one page of the attachments that have a label (`GET /labels/{id}/attachments`). */
  async listAttachments(
    labelId: string,
    params?: ListAttachmentsByLabelParams,
  ): Promise<CursorPaginatedResponse<Attachment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Attachment>>({
      method: 'GET',
      path: `${this.baseUrl}/labels/${encodePathSegment(labelId)}/attachments`,
      query: params as Query,
    });
    return response.data;
  }

  /**
   * Gets each attachment that has a label from all the pages. The generator follows the cursors.
   */
  async *listAllAttachments(
    labelId: string,
    params?: Omit<ListAttachmentsByLabelParams, 'cursor'>,
  ): AsyncGenerator<Attachment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<Attachment>(
      this.transport,
      `${this.baseUrl}/labels/${encodePathSegment(labelId)}/attachments`,
      params as Query,
    );
  }

  /** Gets one page of the blog posts that have a label (`GET /labels/{id}/blogposts`). */
  async listBlogPosts(
    labelId: string,
    params?: ListBlogPostsByLabelParams,
  ): Promise<CursorPaginatedResponse<BlogPost>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildContentByLabel(
      `${this.baseUrl}/labels/${encodePathSegment(labelId)}/blogposts`,
      params,
    );
    const response = await this.transport.request<CursorPaginatedResponse<BlogPost>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets each blog post that has a label from all the pages. The generator follows the cursors. */
  async *listAllBlogPosts(
    labelId: string,
    params?: Omit<ListBlogPostsByLabelParams, 'cursor'>,
  ): AsyncGenerator<BlogPost> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildContentByLabel(
      `${this.baseUrl}/labels/${encodePathSegment(labelId)}/blogposts`,
      params,
    );
    yield* paginateCursor<BlogPost>(this.transport, path, query);
  }

  /** Gets one page of the Confluence pages that have a label (`GET /labels/{id}/pages`). */
  async listPages(
    labelId: string,
    params?: ListPagesByLabelParams,
  ): Promise<CursorPaginatedResponse<Page>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildContentByLabel(
      `${this.baseUrl}/labels/${encodePathSegment(labelId)}/pages`,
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
   * Gets each Confluence page that has a label from all the pages. The generator follows the
   * cursors.
   */
  async *listAllPages(
    labelId: string,
    params?: Omit<ListPagesByLabelParams, 'cursor'>,
  ): AsyncGenerator<Page> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildContentByLabel(
      `${this.baseUrl}/labels/${encodePathSegment(labelId)}/pages`,
      params,
    );
    yield* paginateCursor<Page>(this.transport, path, query);
  }

  /** Gets each label of a Confluence page from all the pages. */
  async *listAllForPage(
    pageId: string,
    params?: Omit<ListLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/labels`,
      params as Query,
    );
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * Builds the URL path and the scalar query object for `GET /labels`. `label-id` and `prefix`
   * have `type: array`, so the client puts them in the URL path with one query parameter for each
   * value. If the client sends a CSV value, the server parses it as one value, and no label has
   * that value (B1049).
   */
  private buildList(params: ListAllLabelsParams | undefined): PathAndQuery {
    const basePath = `${this.baseUrl}/labels`;
    const query: Query = {};
    if (params === undefined) return { path: basePath, query };
    if (params.limit !== undefined) validatePageSize(params.limit, 'limit');
    let path = appendScalarOrArrayParam(basePath, 'label-id', params['label-id']);
    path = appendScalarOrArrayParam(path, 'prefix', params.prefix);
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.limit !== undefined) query.limit = params.limit;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    return { path, query };
  }

  /**
   * Builds the URL path and the scalar query object for `GET /labels/{id}/{pages|blogposts}`. The
   * two endpoints have the same parameters. Only the `sort` enum is different. The `space-id`
   * filter has `type: array`. The client puts it in the URL path with one query parameter for each
   * value and not as CSV (B1049).
   */
  private buildContentByLabel(
    basePath: string,
    params: ListBlogPostsByLabelParams | ListPagesByLabelParams | undefined,
  ): PathAndQuery {
    const query: Query = {};
    if (params === undefined) return { path: basePath, query };
    const path = appendScalarOrArrayParam(basePath, 'space-id', params['space-id']);
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.limit !== undefined) query.limit = params.limit;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    return { path, query };
  }
}
