import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { IssueAttachment } from '../types.js';

/**
 * @deprecated The package keeps this response wrapper for compatibility with earlier versions.
 * Nothing in the SDK uses it.
 */
export interface IssueAttachmentsResponse {
  readonly attachments: IssueAttachment[];
}

/** One entry in an archive attachment, for example a zip file. This is the raw format. */
export interface AttachmentArchiveEntry {
  readonly entryIndex?: number;
  readonly mediaType?: string;
  /** The name of the entry in the archive. */
  readonly name?: string;
  /** A shorter version of the entry name, for display. */
  readonly abbreviatedName?: string;
  readonly size?: number;
}

/** One entry in an archive attachment. This is the human-readable format. */
export interface AttachmentArchiveItemReadable {
  readonly index?: number;
  readonly label?: string;
  readonly mediaType?: string;
  readonly path?: string;
  readonly size?: string;
}

/**
 * The contents of an archive attachment in the human-readable format. This interface follows
 * `AttachmentArchiveMetadataReadable` in the Jira REST v3 spec. This format is better than the raw
 * format to show to end users, because a person can read the `size` of each entry (for example
 * `"2.5 kB"`).
 */
export interface AttachmentArchiveMetadataReadable {
  readonly id?: number;
  readonly name?: string;
  readonly entries?: readonly AttachmentArchiveItemReadable[];
  readonly totalEntryCount?: number;
  readonly mediaType?: string;
}

/**
 * The contents of an archive attachment in the raw format. This interface follows
 * `AttachmentArchive` in the Jira REST v3 spec. The `size` of each entry is a number of bytes. The
 * `/expand/human` endpoint returns this value as a string that a person can read.
 */
export interface AttachmentArchive {
  readonly entries?: readonly AttachmentArchiveEntry[];
  readonly totalEntryCount?: number;
}

/**
 * The attachment settings of the Jira instance (`GET /attachment/meta`). The settings show if an
 * administrator enabled attachments. They also show the maximum number of bytes for the upload of
 * each file.
 */
export interface AttachmentSettings {
  readonly enabled: boolean;
  readonly uploadLimit: number;
}

/** The query parameters for {@link IssueAttachmentsResource.downloadContent}. */
export interface DownloadAttachmentContentParams {
  /**
   * If `false`, the server returns the binary response body directly (200/206). If the caller
   * does not give this parameter, or if it is `true`, the server returns a `303 See Other`
   * response. This response redirects to a media-CDN URL. The runtime `fetch` follows that
   * redirect, and the caller does not have to follow it. The caller gets the binary body. If the
   * caller does not give this parameter, the server uses its default behavior.
   */
  readonly redirect?: boolean;
}

/** The query parameters for {@link IssueAttachmentsResource.downloadThumbnail}. */
export interface DownloadAttachmentThumbnailParams {
  /** See {@link DownloadAttachmentContentParams.redirect}. */
  readonly redirect?: boolean;
  /**
   * This parameter sets the response for an attachment that has no preview that the server can
   * make (for example, an unknown MIME type). If the caller does not give this parameter, or if it
   * is `true`, the server returns a generic placeholder thumbnail. If it is `false`, the server
   * returns `404`. The server default is `true`.
   */
  readonly fallbackToDefault?: boolean;
  /**
   * A hint for the width of the thumbnail, in px. The server can decrease it to its own maximum.
   */
  readonly width?: number;
  /**
   * A hint for the height of the thumbnail, in px. The server can decrease it to its own maximum.
   */
  readonly height?: number;
}

/**
 * The Jira Issue Attachments resource. Its resource methods get a list of the attachments on an
 * issue, get one attachment, upload an attachment, and manage attachments.
 */
export class IssueAttachmentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the attachments of an issue. The method reads them from the fields of the issue. */
  async list(issueIdOrKey: string): Promise<IssueAttachment[]> {
    // `fields` is a `type: array` query param in the spec — send as a repeated
    // param rather than a single CSV string.
    const path = appendRepeatedParams(
      `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}`,
      'fields',
      ['attachment'],
    );
    const response = await this.transport.request<{
      fields?: { attachment?: IssueAttachment[] };
    }>({
      method: 'GET',
      path,
    });
    return response.data.fields?.attachment ?? [];
  }

  /** Gets the metadata of the attachment that has the specified ID. */
  async get(attachmentId: string): Promise<IssueAttachment> {
    const response = await this.transport.request<IssueAttachment>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/${encodePathSegment(attachmentId)}`,
    });
    return response.data;
  }

  /**
   * Deletes the attachment that has the specified ID.
   * The route is `DELETE /rest/api/3/attachment/{id}`. The server returns 204.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-id-delete
   */
  async delete(attachmentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/attachment/${encodePathSegment(attachmentId)}`,
    });
  }

  /**
   * Gets the contents of an archive attachment in the human-readable format. The server formats
   * the number of bytes of each entry as a string.
   * The route is `GET /rest/api/3/attachment/{id}/expand/human`.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-id-expand-human-get
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async expandHuman(attachmentId: string): Promise<AttachmentArchiveMetadataReadable> {
    const response = await this.transport.request<AttachmentArchiveMetadataReadable>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/${encodePathSegment(attachmentId)}/expand/human`,
    });
    return response.data;
  }

  /**
   * Gets the contents of an archive attachment in the raw format. The server returns the number
   * of bytes of each entry as a number.
   * The route is `GET /rest/api/3/attachment/{id}/expand/raw`.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-id-expand-raw-get
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async expandRaw(attachmentId: string): Promise<AttachmentArchive> {
    const response = await this.transport.request<AttachmentArchive>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/${encodePathSegment(attachmentId)}/expand/raw`,
    });
    return response.data;
  }

  /**
   * Downloads the binary contents of an attachment.
   *
   * The route is `GET /rest/api/3/attachment/content/{id}`. The server usually returns a
   * `303 See Other` response that redirects to a media-CDN URL. The runtime `fetch` follows the
   * redirect (the default is `redirect: 'follow'`), and the caller does not have to follow it.
   * Thus, this method returns the bytes of the file as an `ArrayBuffer`, with or without a
   * redirect.
   *
   * @remarks
   * The transport buffers the response in memory. If the caller sets
   * {@link import('../../core/types.js').ClientConfig.maxResponseBytes}, the transport applies
   * that limit. It rejects a download that is too large, before the caller gets the data.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-content-id-get
   */
  async downloadContent(
    attachmentId: string,
    params?: DownloadAttachmentContentParams,
  ): Promise<ArrayBuffer> {
    const query: Record<string, string> = {};
    if (params?.redirect !== undefined) query.redirect = String(params.redirect);
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/content/${encodePathSegment(attachmentId)}`,
      ...(Object.keys(query).length > 0 && { query }),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }

  /**
   * Gets the attachment settings of the Jira instance. The settings show if attachments are
   * enabled. They also show the maximum number of bytes for each file.
   * The route is `GET /rest/api/3/attachment/meta`.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-meta-get
   */
  async getMeta(): Promise<AttachmentSettings> {
    const response = await this.transport.request<AttachmentSettings>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/meta`,
    });
    return response.data;
  }

  /**
   * Downloads a thumbnail preview of an attachment.
   *
   * The route is `GET /rest/api/3/attachment/thumbnail/{id}`. As for {@link downloadContent}, the
   * server usually returns `303` with a media-CDN URL, and `fetch` follows the redirect. The
   * caller does not have to follow it.
   *
   * @remarks
   * The transport buffers the response in memory.
   * {@link DownloadAttachmentThumbnailParams.fallbackToDefault} sets the response if the
   * attachment has no preview that the server can make. If the value is `true` or the caller does
   * not give it (the server default), the server returns a generic placeholder. If the value is
   * `false`, the server returns `404`.
   * @see https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-attachment-thumbnail-id-get
   */
  async downloadThumbnail(
    attachmentId: string,
    params?: DownloadAttachmentThumbnailParams,
  ): Promise<ArrayBuffer> {
    const query: Record<string, string> = {};
    if (params?.redirect !== undefined) query.redirect = String(params.redirect);
    if (params?.fallbackToDefault !== undefined) {
      query.fallbackToDefault = String(params.fallbackToDefault);
    }
    if (params?.width !== undefined) query.width = String(params.width);
    if (params?.height !== undefined) query.height = String(params.height);
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/attachment/thumbnail/${encodePathSegment(attachmentId)}`,
      ...(Object.keys(query).length > 0 && { query }),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }

  /**
   * Uploads an attachment to an issue.
   * Jira must get the X-Atlassian-Token: no-check request header. This header prevents the XSRF
   * validation.
   * @param issueIdOrKey - The issue that gets the attachment.
   * @param filename - The name of the file in Jira.
   * @param content - The content of the file, as a Blob.
   * @param mimeType - An optional MIME type that replaces the MIME type of the content.
   */
  async upload(
    issueIdOrKey: string,
    filename: string,
    content: Blob,
    mimeType?: string,
  ): Promise<IssueAttachment[]> {
    const formData = new FormData();
    const file =
      mimeType !== undefined && content.type !== mimeType
        ? new Blob([content], { type: mimeType })
        : content;
    formData.append('file', file, filename);

    const response = await this.transport.request<IssueAttachment[]>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/attachments`,
      formData,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
    return response.data;
  }
}
