import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendScalarOrArrayParam } from '../../core/query.js';
import { nonEmptyQuery } from './query.js';
import type {
  Attachment,
  AttachmentDetailedVersion,
  AttachmentFooterComment,
  AttachmentOperationsResponse,
  AttachmentVersion,
  DeleteAttachmentParams,
  GetAttachmentParams,
  GetAttachmentThumbnailParams,
  ListAllAttachmentsParams,
  ListAttachmentFooterCommentsParams,
  ListAttachmentLabelsParams,
  ListAttachmentVersionsParams,
  ListAttachmentsParams,
  UploadAttachmentResult,
} from '../types/attachments.js';
import type {
  ContentProperty,
  CreateContentPropertyData,
  Label,
  ListSharedContentPropertiesParams,
  UpdateSharedContentPropertyData,
} from '../types/common.js';

/**
 * The query object that the underlying transport accepts. Each value is a string, a number, a
 * Boolean, or undefined.
 */
type Query = Record<string, string | number | boolean | undefined>;

/**
 * Returns the upload body for an attachment upload. The upload uses the v1 endpoint, because v2 has
 * no `POST /pages/{id}/attachments`. If the caller gives a `mimeType` that is different from the
 * `type` of the blob, the function puts the bytes in a new `Blob`. The multipart part then has the
 * type that the caller gave.
 */
function wrapUploadContent(content: Blob, mimeType: string | undefined): Blob {
  const needsOverride = mimeType !== undefined && content.type !== mimeType;
  if (!needsOverride) return content;
  return new Blob([content], { type: mimeType });
}

/**
 * Validates that `versionNumber` is a positive integer before the SDK sends a request. This is the
 * same check that the CLI does for `--version-number`. Because of this, an SDK caller gets an error
 * before a request goes to the server.
 */
function validateVersionNumber(versionNumber: number): void {
  if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
    throw new Error(`versionNumber must be a positive integer, got: ${versionNumber}`);
  }
}

/**
 * The resource methods for Confluence attachments. These methods get a list of attachments, get
 * one attachment, delete an attachment, and upload an attachment to a page.
 */
export class AttachmentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    private readonly v1BaseUrl: string,
  ) {}

  /**
   * Gets one page of the attachments of a Confluence page.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-pages-id-attachments-get
   */
  async listForPage(
    pageId: string,
    params?: ListAttachmentsParams,
  ): Promise<CursorPaginatedResponse<Attachment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Attachment>>({
      method: 'GET',
      path: this.buildPageAttachmentsPath(pageId, params),
      query: this.buildPageAttachmentsQuery(params),
    });
    return response.data;
  }

  /**
   * Gets the attachment that has the specified ID. Use `params.include-*` to put the sub-resources
   * in the response. The sub-resources are labels, properties, operations, versions, and
   * collaborators.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-get
   */
  async get(id: string, params?: GetAttachmentParams): Promise<Attachment> {
    const response = await this.transport.request<Attachment>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(id)}`,
      query: this.buildGetQuery(params),
    });
    return response.data;
  }

  /**
   * Deletes the attachment that has the specified ID. To permanently delete an attachment that is
   * in the trash, give `params.purge=true`.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-delete
   */
  async delete(id: string, params?: DeleteAttachmentParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/attachments/${encodePathSegment(id)}`,
      query: this.buildDeleteQuery(params),
    });
  }

  /**
   * Uploads an attachment to a Confluence page. The method uses the Confluence REST v1 endpoint.
   *
   * The Confluence Cloud REST v2 API has **no write path for attachments**.
   * `GET /pages/{id}/attachments` is read-only, and v2 has no `POST` equivalent. Each request to
   * the v2 path on an Atlassian site returns 404 or 405.
   *
   * This method sends the request to this v1 endpoint, not to a v2 endpoint:
   * `POST /wiki/rest/api/content/{pageId}/child/attachment`
   *
   * Atlassian makes the `X-Atlassian-Token: nocheck` request header necessary on multipart upload
   * requests. With this header, the server does not do XSRF validation.
   *
   * **Note:** The return type of this method changed from `CursorPaginatedResponse<Attachment>` to
   * {@link UploadAttachmentResult}. The type before the change is a v2 shape, but the v2 API has no
   * such response. The type after the change is the structure that the v1 endpoint returns. This
   * correction is documented as a breaking change in 3.0.0.
   *
   * @param pageId - The Confluence page that gets the attachment.
   * @param filename - The filename that Confluence shows for the attachment.
   * @param content - The file content as a {@link Blob}. A Node ESM caller can put a `Buffer`, a
   *   `Uint8Array`, or a buffer from a `fs.ReadStream` in a `Blob`. Then the caller gives the
   *   result to this method. The current signature does not accept a raw `ReadableStream`.
   * @param mimeType - An optional MIME type that replaces the MIME type of the file content. For
   *   example, `'image/png'`.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-content---attachments/#api-wiki-rest-api-content-id-child-attachment-post
   */
  async upload(
    pageId: string,
    filename: string,
    content: Blob,
    mimeType?: string,
  ): Promise<UploadAttachmentResult> {
    const formData = new FormData();
    const file = wrapUploadContent(content, mimeType);
    formData.append('file', file, filename);

    const response = await this.transport.request<UploadAttachmentResult>({
      method: 'POST',
      path: `${this.v1BaseUrl}/content/${encodePathSegment(pageId)}/child/attachment`,
      formData,
      headers: { 'X-Atlassian-Token': 'nocheck' },
    });
    return response.data;
  }

  /**
   * Gets each attachment of a Confluence page from all the pages.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-pages-id-attachments-get
   */
  async *listAllForPage(
    pageId: string,
    params?: Omit<ListAttachmentsParams, 'cursor'>,
  ): AsyncGenerator<Attachment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<Attachment>(
      this.transport,
      this.buildPageAttachmentsPath(pageId, params),
      this.buildPageAttachmentsQuery(params),
    );
  }

  // ── tenant-wide listing ───────────────────────────────────────────────────

  /**
   * Gets one page of the attachments in the tenant (`GET /attachments`). You can use the `status`
   * array filter. The SDK sends one query parameter for each value. You can also use `mediaType`,
   * `filename`, `sort`, `limit`, and `cursor`.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-get
   */
  async list(params?: ListAllAttachmentsParams): Promise<CursorPaginatedResponse<Attachment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Attachment>>({
      method: 'GET',
      path: this.buildListPath(params),
      query: this.buildListQuery(params),
    });
    return response.data;
  }

  /**
   * Gets each attachment in the tenant from all the pages. The caller does not have to follow the
   * cursors.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-get
   */
  async *listAll(params?: Omit<ListAllAttachmentsParams, 'cursor'>): AsyncGenerator<Attachment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<Attachment>(
      this.transport,
      this.buildListPath(params),
      this.buildListQuery(params),
    );
  }

  // ── content properties ───────────────────────────────────────────────────

  /**
   * Gets one page of the content properties of an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-get
   */
  async listProperties(
    attachmentId: string,
    params?: ListSharedContentPropertiesParams,
  ): Promise<CursorPaginatedResponse<ContentProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<ContentProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties`,
      query: this.buildPropertiesQuery(params),
    });
    return response.data;
  }

  /**
   * Gets each content property of an attachment from all the pages.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-get
   */
  async *listPropertiesAll(
    attachmentId: string,
    params?: Omit<ListSharedContentPropertiesParams, 'cursor'>,
  ): AsyncGenerator<ContentProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<ContentProperty>(
      this.transport,
      `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties`,
      this.buildPropertiesQuery(params),
    );
  }

  /**
   * Creates a content property on an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-post
   */
  async createProperty(
    attachmentId: string,
    data: CreateContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'POST',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the content property of an attachment that has the specified property ID.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-property-id-get
   */
  async getProperty(attachmentId: string, propertyId: string): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties/${encodePathSegment(propertyId)}`,
    });
    return response.data;
  }

  /**
   * Updates a content property on an attachment.
   *
   * Confluence uses optimistic concurrency. The value of `data.version.number` must be one more
   * than the current version of the property. If it is not, the server returns 409.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-property-id-put
   */
  async updateProperty(
    attachmentId: string,
    propertyId: string,
    data: UpdateSharedContentPropertyData,
  ): Promise<ContentProperty> {
    const response = await this.transport.request<ContentProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties/${encodePathSegment(propertyId)}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Deletes a content property on an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content-properties/#api-attachments-attachment-id-properties-property-id-delete
   */
  async deleteProperty(attachmentId: string, propertyId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/properties/${encodePathSegment(propertyId)}`,
    });
  }

  // ── versions ─────────────────────────────────────────────────────────────

  /**
   * Gets one page of the versions of an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-versions-get
   */
  async listVersions(
    attachmentId: string,
    params?: ListAttachmentVersionsParams,
  ): Promise<CursorPaginatedResponse<AttachmentVersion>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<AttachmentVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/versions`,
      query: this.buildVersionsQuery(params),
    });
    return response.data;
  }

  /**
   * Gets each version of an attachment from all the pages.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-versions-get
   */
  async *listAllVersions(
    attachmentId: string,
    params?: Omit<ListAttachmentVersionsParams, 'cursor'>,
  ): AsyncGenerator<AttachmentVersion> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<AttachmentVersion>(
      this.transport,
      `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/versions`,
      this.buildVersionsQuery(params),
    );
  }

  /**
   * Gets the specified version of an attachment. `versionNumber` must be a positive integer. If a
   * value fails this check, the promise rejects and the method sends no request.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-versions-version-number-get
   */
  async getVersion(
    attachmentId: string,
    versionNumber: number,
  ): Promise<AttachmentDetailedVersion> {
    validateVersionNumber(versionNumber);
    const response = await this.transport.request<AttachmentDetailedVersion>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/versions/${encodePathSegment(String(versionNumber))}`,
    });
    return response.data;
  }

  // ── footer comments ──────────────────────────────────────────────────────

  /**
   * Gets one page of the footer comments of an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-comment/#api-attachments-id-footer-comments-get
   */
  async listFooterComments(
    attachmentId: string,
    params?: ListAttachmentFooterCommentsParams,
  ): Promise<CursorPaginatedResponse<AttachmentFooterComment>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<AttachmentFooterComment>>(
      {
        method: 'GET',
        path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/footer-comments`,
        query: this.buildFooterCommentsQuery(params),
      },
    );
    return response.data;
  }

  /**
   * Gets each footer comment of an attachment from all the pages.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-comment/#api-attachments-id-footer-comments-get
   */
  async *listAllFooterComments(
    attachmentId: string,
    params?: Omit<ListAttachmentFooterCommentsParams, 'cursor'>,
  ): AsyncGenerator<AttachmentFooterComment> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<AttachmentFooterComment>(
      this.transport,
      `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/footer-comments`,
      this.buildFooterCommentsQuery(params),
    );
  }

  // ── labels ───────────────────────────────────────────────────────────────

  /**
   * Gets one page of the labels on an attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-attachments-id-labels-get
   */
  async listLabels(
    attachmentId: string,
    params?: ListAttachmentLabelsParams,
  ): Promise<CursorPaginatedResponse<Label>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const response = await this.transport.request<CursorPaginatedResponse<Label>>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/labels`,
      query: this.buildLabelsQuery(params),
    });
    return response.data;
  }

  /**
   * Gets each label on an attachment from all the pages.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-label/#api-attachments-id-labels-get
   */
  async *listAllLabels(
    attachmentId: string,
    params?: Omit<ListAttachmentLabelsParams, 'cursor'>,
  ): AsyncGenerator<Label> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    yield* paginateCursor<Label>(
      this.transport,
      `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/labels`,
      this.buildLabelsQuery(params),
    );
  }

  // ── operations ───────────────────────────────────────────────────────────

  /**
   * Gets the set of operations that the user who sends the request can do on the attachment.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-operation/#api-attachments-id-operations-get
   */
  async getOperations(attachmentId: string): Promise<AttachmentOperationsResponse> {
    const response = await this.transport.request<AttachmentOperationsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/operations`,
    });
    return response.data;
  }

  // ── thumbnail ────────────────────────────────────────────────────────────

  /**
   * Downloads the thumbnail of the attachment that has the specified ID.
   *
   * The endpoint returns `302 Found` and redirects to a media-CDN URL. That URL has the thumbnail
   * bytes. The runtime `fetch` follows the redirect, and the caller does not have to follow it. The
   * default is `redirect: 'follow'`. Because of this, this method returns the thumbnail body as an
   * `ArrayBuffer`. The caller can write the body to disk, pipe it to an HTTP response, or put it in
   * a `Blob`.
   *
   * `width` and `height` are optional hints for the dimensions of the thumbnail. If you do not give
   * these two parameters, the thumbnail has the default dimensions of the server. `version` gives
   * the attachment version that the thumbnail is for. The default is the newest version.
   *
   * @remarks
   * The response is a binary `ArrayBuffer`. If you set {@link ClientConfig.maxResponseBytes}, the
   * transport applies that limit to the number of bytes in the buffer. The transport rejects
   * a thumbnail that has more bytes than the limit. This occurs before the transport returns the
   * thumbnail to the caller.
   * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-attachment/#api-attachments-id-thumbnail-download-get
   */
  async downloadThumbnail(
    attachmentId: string,
    params?: GetAttachmentThumbnailParams,
  ): Promise<ArrayBuffer> {
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/attachments/${encodePathSegment(attachmentId)}/thumbnail/download`,
      query: this.buildThumbnailQuery(params),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }

  // ── internals ────────────────────────────────────────────────────────────

  /**
   * Returns the query object of the single-value parameters for `GET /attachments`.
   * {@link buildListPath} puts the `type: array` `status` filter in the path (B1049).
   */
  private buildListQuery(params: ListAllAttachmentsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.mediaType !== undefined) query.mediaType = params.mediaType;
    if (params.filename !== undefined) query.filename = params.filename;
    if (params.limit !== undefined) query.limit = params.limit;
    return query;
  }

  /**
   * Puts the `type: array` `status` filter in the path of `GET /attachments` as repeated query
   * parameters (`?status=current&status=archived`). The server parses a CSV value as one unknown
   * status value. The server then drops the filter (B1049).
   */
  private buildListPath(params: ListAllAttachmentsParams | undefined): string {
    return appendScalarOrArrayParam(`${this.baseUrl}/attachments`, 'status', params?.status);
  }

  /** Returns the query object for `GET /pages/{pageId}/attachments`. */
  private buildPageAttachmentsQuery(params: ListAttachmentsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.limit !== undefined) query.limit = params.limit;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.mediaType !== undefined) query.mediaType = params.mediaType;
    if (params.filename !== undefined) query.filename = params.filename;
    return query;
  }

  /**
   * Returns the path of `GET /pages/{id}/attachments`. The path keeps the repeated status values.
   */
  private buildPageAttachmentsPath(
    pageId: string,
    params: ListAttachmentsParams | undefined,
  ): string {
    return appendScalarOrArrayParam(
      `${this.baseUrl}/pages/${encodePathSegment(pageId)}/attachments`,
      'status',
      params?.status,
    );
  }

  /** Returns the query object for `GET /attachments/{id}`. */
  private buildGetQuery(params: GetAttachmentParams | undefined): Query | undefined {
    const query: Query = {};
    if (params === undefined) return undefined;
    if (params.version !== undefined) query.version = params.version;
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

  /** Returns the query object for `DELETE /attachments/{id}`. */
  private buildDeleteQuery(params: DeleteAttachmentParams | undefined): Query | undefined {
    if (params?.purge === undefined) return undefined;
    return { purge: params.purge };
  }

  /** Returns the query object for `GET /attachments/{id}/properties`. */
  private buildPropertiesQuery(params: ListSharedContentPropertiesParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.key !== undefined) query.key = params.key;
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.limit !== undefined) query.limit = params.limit;
    return query;
  }

  /** Returns the query object for `GET /attachments/{id}/versions`. */
  private buildVersionsQuery(params: ListAttachmentVersionsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.limit !== undefined) query.limit = params.limit;
    return query;
  }

  /** Returns the query object for `GET /attachments/{id}/footer-comments`. */
  private buildFooterCommentsQuery(params: ListAttachmentFooterCommentsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params['body-format'] !== undefined) query['body-format'] = params['body-format'];
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.version !== undefined) query.version = params.version;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.limit !== undefined) query.limit = params.limit;
    return query;
  }

  /** Returns the query object for `GET /attachments/{id}/labels`. */
  private buildLabelsQuery(params: ListAttachmentLabelsParams | undefined): Query {
    const query: Query = {};
    if (params === undefined) return query;
    if (params.prefix !== undefined) query.prefix = params.prefix;
    if (params.sort !== undefined) query.sort = params.sort;
    if (params.cursor !== undefined) query.cursor = params.cursor;
    if (params.limit !== undefined) query.limit = params.limit;
    return query;
  }

  /** Returns the query object for `GET /attachments/{id}/thumbnail/download`. */
  private buildThumbnailQuery(params: GetAttachmentThumbnailParams | undefined): Query | undefined {
    const query: Query = {};
    if (params === undefined) return undefined;
    if (params.version !== undefined) query.version = params.version;
    if (params.width !== undefined) query.width = params.width;
    if (params.height !== undefined) query.height = params.height;
    return nonEmptyQuery(query);
  }
}
