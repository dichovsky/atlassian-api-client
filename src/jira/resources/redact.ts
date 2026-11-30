import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** The content entity that one redaction targets. */
export interface ContentItem {
  /**
   * The ID of the content entity.
   *
   * For an issue field, this is the field ID, for example `summary` or `customfield_10000`.
   * For a comment, this is the comment ID. For a worklog, this is the worklog ID.
   */
  readonly entityId: string;
  /** The type of the entity to redact. */
  readonly entityType: 'issuefieldvalue' | 'issue-comment' | 'issue-worklog';
  /** The issue ID. */
  readonly id: string;
}

/** The position of the text to redact in a content item. */
export interface RedactionPosition {
  /**
   * An ADF pointer that gives the position of the text to redact. It is necessary only for a
   * rich-text (ADF) field. It is not necessary for a plain-text field.
   */
  readonly adfPointer?: string;
  /** The text to redact, as a SHA-256 hash with a Base64 digest. */
  readonly expectedText: string;
  /** The start index of the redaction in the content. The redaction includes this index. */
  readonly from: number;
  /** The end index of the redaction in the content. The redaction does not include this index. */
  readonly to: number;
}

/** One redaction request item. */
export interface RedactionItem {
  /** The content entity to redact. */
  readonly contentItem: ContentItem;
  /** A unique ID for the redaction request. The ID should be a UUID. */
  readonly externalId: string;
  /** The reason to redact the content. */
  readonly reason: string;
  /** The position of the text to redact. */
  readonly redactionPosition: RedactionPosition;
}

/** The request body to start an issue redaction job. */
export interface RedactIssueData {
  /** The list of redactions to do. */
  readonly redactions: RedactionItem[];
}

/** The status of a redaction job that is in progress or completed. */
export interface RedactJobStatus {
  /** The data of the bulk redaction response. Its shape is admin-async/undocumented. */
  readonly bulkRedactionResponse?: Record<string, unknown>;
  /** The status of the redaction job. */
  readonly jobStatus?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
}

/**
 * The resource for Jira redaction. It has the resource methods for POST /rest/api/3/redact and
 * GET /rest/api/3/redact/status/{jobId}.
 */
export class RedactResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Starts an asynchronous issue redaction job.
   * Only an administrator can use this endpoint. This method returns the job ID (a bare UUID
   * string). The caller can use the job ID to monitor the job.
   */
  async start(data: RedactIssueData): Promise<string> {
    const response = await this.transport.request<string>({
      method: 'POST',
      path: `${this.baseUrl}/redact`,
      body: { redactions: data.redactions },
    });
    return response.data;
  }

  /**
   * Gets the status of a redaction job that is in progress or completed.
   * Only an administrator can use this endpoint.
   */
  async getStatus(jobId: string): Promise<RedactJobStatus> {
    const response = await this.transport.request<RedactJobStatus>({
      method: 'GET',
      path: `${this.baseUrl}/redact/status/${encodePathSegment(jobId)}`,
    });
    return response.data;
  }
}
