import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import { nonEmptyQuery } from './query.js';
import type { Attachment } from '../types/attachments.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  Label,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';
import type { FooterComment } from '../types/comments.js';
import type {
  CreateCustomContentData,
  CustomContent,
  CustomContentChild,
  CustomContentOperationsResponse,
  DeleteCustomContentParams,
  GetCustomContentParams,
  ListCustomContentAttachmentsParams,
  ListCustomContentChildrenParams,
  ListCustomContentFooterCommentsParams,
  ListCustomContentLabelsParams,
  ListCustomContentParams,
  ListCustomContentVersionsParams,
  UpdateCustomContentData,
} from '../types/custom-content.js';
import type { ContentVersion } from '../types/versions.js';

/**
 * The query object that the underlying transport accepts. Each value is a string, a number, a
 * Boolean, or undefined.
 */
type Query = Record<string, string | number | boolean | undefined>;

/**
 * The resource methods for Confluence v2 custom content.
 *
 * The methods work with the `/custom-content` lifecycle (`list`, `get`, `create`, `update`, and
 * `delete`). They also work with the `/custom-content/{id}/…` sub-resources. These are content
 * properties, the version history (one version and a list of versions), attachments, children,
 * footer comments, labels, and the operations that the user can do. Content properties use cursor
 * pagination, and an update of a content property uses optimistic concurrency.
 *
 * Pagination uses the standard cursor pagination of Confluence. Each `list*` method returns a
 * `CursorPaginatedResponse`. The `_links.next` URL of this response has the `cursor` parameter. The
 * `listAll*` async generators call `paginateCursor`. This function puts the cursor in the request
 * for each page.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/
 */
export class CustomContentResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Gets one page of the custom content of one type. The spec (`getCustomContentByType`) makes
   * `params.type` necessary. If the type is missing or empty, the method throws
   * {@link ValidationError}. The method does not send a request that the server rejects.
   */
  async list(params?: ListCustomContentParams): Promise<CursorPaginatedResponse<CustomContent>> {
    const { path, query } = this.buildListRequest(params);
    const response = await this.transport.request<CursorPaginatedResponse<CustomContent>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the custom content item that has the specified ID. Use `params.include-*` to put the
   * sub-resources in the response. The sub-resources are labels, properties, operations, versions,
   * and collaborators.
   */
  async get(id: string, params?: GetCustomContentParams): Promise<CustomContent> {
    const response = await this.transport.request<CustomContent>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(id)}`,
      query: this.buildGetQuery(params),
    });
    return response.data;
  }

  /** Creates a custom content item. */
  async create(data: CreateCustomContentData): Promise<CustomContent> {
    const response = await this.transport.request<CustomContent>({
      method: 'POST',
      path: `${this.baseUrl}/custom-content`,
      body: data,
    });
    return response.data;
  }

  /** Updates a custom content item. */
  async update(id: string, data: UpdateCustomContentData): Promise<CustomContent> {
    const response = await this.transport.request<CustomContent>({
      method: 'PUT',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(id)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a custom content item. To permanently delete an item that is in the trash, give
   * `params.purge=true`.
   */
  async delete(id: string, params?: DeleteCustomContentParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(id)}`,
      query: this.buildDeleteQuery(params),
    });
  }

  /** Gets each custom content item of one type from all the pages. */
  async *listAll(params?: Omit<ListCustomContentParams, 'cursor'>): AsyncGenerator<CustomContent> {
    const { path, query } = this.buildListRequest(params);
    yield* paginateCursor<CustomContent>(this.transport, path, query);
  }

  // ── content properties (B094-B098) ────────────────────────────────────────
  //
  // Shared `ListSharedContentPropertiesParams` / `UpdateSharedContentPropertyData`
  // shapes — identical to the comments / attachments / databases / blog-posts
  // surfaces. Properties are cursor-paginated; the update path enforces
  // optimistic concurrency (`data.version.number` must be exactly one greater
  // than the current value, otherwise the server returns 409).

  /**
   * Gets one page of the content properties of a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-get
   */
  async listProperties(
    customContentId: string,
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
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each content property of a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-get
   */
  async *listPropertiesAll(
    customContentId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.key !== undefined) query['key'] = params.key;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties`,
      query,
    );
  }

  /**
   * Creates a content property on a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-post
   */
  async createProperty(
    customContentId: string,
    data: CreateContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the content property of a custom content item that has the specified property ID.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-property-id-get
   */
  async getProperty(customContentId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on a custom content item.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-property-id-put
   */
  async updateProperty(
    customContentId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a content property on a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-properties-property-id-delete
   */
  async deleteProperty(customContentId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── versions (B099-B100) ──────────────────────────────────────────────────

  /**
   * Gets one page of the versions of a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-versions-get
   */
  async listVersions(
    customContentId: string,
    params?: ListCustomContentVersionsParams,
  ): Promise<CursorPaginatedResponse<ContentVersion>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<ContentVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/versions`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each version of a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-versions-get
   */
  async *listVersionsAll(
    customContentId: string,
    params?: Omit<ListCustomContentVersionsParams, 'cursor'>,
  ): AsyncGenerator<ContentVersion> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<ContentVersion>(
      this.transport,
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/versions`,
      query,
    );
  }

  /**
   * Gets the version of a custom content item that has the specified version number.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-custom-content-id-versions-version-number-get
   */
  async getVersion(customContentId: string, versionNumber: number): Promise<ContentVersion> {
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new ValidationError(`versionNumber must be a positive integer, got: ${versionNumber}`);
    }
    const response = await this.transport.request<ContentVersion>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/versions/${encodePathSegment(String(versionNumber))}`,
    });
    return response.data;
  }

  // ── attachments (B104) ────────────────────────────────────────────────────

  /**
   * Gets one page of the attachments on a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-attachments-get
   */
  async listAttachments(
    customContentId: string,
    params?: ListCustomContentAttachmentsParams,
  ): Promise<CursorPaginatedResponse<Attachment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildAttachments(
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/attachments`,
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
   * Gets each attachment on a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-attachments-get
   */
  async *listAttachmentsAll(
    customContentId: string,
    params?: Omit<ListCustomContentAttachmentsParams, 'cursor'>,
  ): AsyncGenerator<Attachment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = this.buildAttachments(
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/attachments`,
      params,
    );
    yield* paginateCursor<Attachment>(this.transport, path, query);
  }

  // ── children (B105) ───────────────────────────────────────────────────────

  /**
   * Gets one page of the child custom content of a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-children-get
   */
  async listChildren(
    customContentId: string,
    params?: ListCustomContentChildrenParams,
  ): Promise<CursorPaginatedResponse<CustomContentChild>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    const response = await this.transport.request<CursorPaginatedResponse<CustomContentChild>>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/children`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each child custom content item of a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-children-get
   */
  async *listChildrenAll(
    customContentId: string,
    params?: Omit<ListCustomContentChildrenParams, 'cursor'>,
  ): AsyncGenerator<CustomContentChild> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    yield* paginateCursor<CustomContentChild>(
      this.transport,
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/children`,
      query,
    );
  }

  // ── footer comments (B106) ────────────────────────────────────────────────

  /**
   * Gets one page of the footer comments on a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-footer-comments-get
   */
  async listFooterComments(
    customContentId: string,
    params?: ListCustomContentFooterCommentsParams,
  ): Promise<CursorPaginatedResponse<FooterComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildFooterCommentsQuery(params);
    const response = await this.transport.request<CursorPaginatedResponse<FooterComment>>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/footer-comments`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each footer comment on a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-footer-comments-get
   */
  async *listFooterCommentsAll(
    customContentId: string,
    params?: Omit<ListCustomContentFooterCommentsParams, 'cursor'>,
  ): AsyncGenerator<FooterComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query = this.buildFooterCommentsQuery(params);
    yield* paginateCursor<FooterComment>(
      this.transport,
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/footer-comments`,
      query,
    );
  }

  // ── labels (B107) ─────────────────────────────────────────────────────────

  /**
   * Gets one page of the labels on a custom content item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-labels-get
   */
  async listLabels(
    customContentId: string,
    params?: ListCustomContentLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.prefix !== undefined) query['prefix'] = params.prefix;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/labels`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each label on a custom content item from all the pages.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-labels-get
   */
  async *listLabelsAll(
    customContentId: string,
    params?: Omit<ListCustomContentLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.prefix !== undefined) query['prefix'] = params.prefix;
    if (params?.sort !== undefined) query['sort'] = params.sort;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/labels`,
      query,
    );
  }

  // ── operations (B108) ─────────────────────────────────────────────────────

  /**
   * Gets the set of operations that the user who sends the request can do on the custom content
   * item.
   *
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-custom-content/#api-custom-content-id-operations-get
   */
  async getOperations(customContentId: string): Promise<CustomContentOperationsResponse> {
    const response = await this.transport.request<CustomContentOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/custom-content/${encodePathSegment(customContentId)}/operations`,
    });
    return response.data;
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * Returns the path and the query object for `GET /custom-content`. The request must have `type`.
   * In the spec, `id` and `space-id` have `type: array`, so the function puts them in the path as
   * repeated query parameters (B1049).
   */
  private buildListRequest(
    params: ListCustomContentParams | Omit<ListCustomContentParams, 'cursor'> | undefined,
  ): { path: string; query: Query | undefined } {
    if (params?.type === undefined || params.type === '') {
      throw new ValidationError('type is required to list custom content');
    }
    if (params.limit !== undefined) validatePageSize(params.limit, 'limit');
    let path = appendScalarOrArrayParam(`${this.baseUrl}/custom-content`, 'id', params.id);
    path = appendScalarOrArrayParam(path, 'space-id', params['space-id']);
    const query: Query = { type: params.type };
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if ('cursor' in params && params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return { path, query };
  }

  /** Returns the query object for `GET /custom-content/{id}`. */
  private buildGetQuery(params: GetCustomContentParams | undefined): Query | undefined {
    if (params === undefined) return undefined;
    const query: Query = {};
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.version !== undefined) query['version'] = params.version;
    if (params['include-labels'] !== undefined) query['include-labels'] = params['include-labels'];
    if (params['include-properties'] !== undefined) {
      query['include-properties'] = params['include-properties'];
    }
    if (params['include-operations'] !== undefined) {
      query['include-operations'] = params['include-operations'];
    }
    if (params['include-versions'] !== undefined) {
      query['include-versions'] = params['include-versions'];
    }
    if (params['include-version'] !== undefined) {
      query['include-version'] = params['include-version'];
    }
    if (params['include-collaborators'] !== undefined) {
      query['include-collaborators'] = params['include-collaborators'];
    }
    return nonEmptyQuery(query);
  }

  /** Returns the query object for `DELETE /custom-content/{id}`. */
  private buildDeleteQuery(params: DeleteCustomContentParams | undefined): Query | undefined {
    if (params?.purge === undefined) return undefined;
    return { purge: params.purge };
  }

  /**
   * Returns the path and the query object for `GET /custom-content/{id}/attachments`. The query
   * object has the parameters that have one value each. `status` has `type: array`, so the
   * function puts it in the path as repeated query parameters. It does not write a CSV value,
   * because the server parses a CSV value as one unknown value (B1049).
   */
  private buildAttachments(
    basePath: string,
    params: ListCustomContentAttachmentsParams | undefined,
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

  /** Returns the query object for `GET /custom-content/{id}/footer-comments`. */
  private buildFooterCommentsQuery(
    params: ListCustomContentFooterCommentsParams | undefined,
  ): Record<string, string | number | boolean | undefined> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params === undefined) return query;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.sort !== undefined) query['sort'] = params.sort;
    if (params.cursor !== undefined) query['cursor'] = params.cursor;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return query;
  }
}
