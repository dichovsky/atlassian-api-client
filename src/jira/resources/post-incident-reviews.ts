import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira Operations post-incident review record.
 *
 * NOTE: The URL paths of this resource do not start with the standard `/rest/api/3/…`. The URL
 * paths start with `/rest/operations/1.0/…` (Jira Operations / JSM Incident Management API).
 */

/** The status that a Post-Incident Review has at this time. */
export type PostIncidentReviewStatus =
  | 'in progress'
  | 'outstanding actions'
  | 'completed'
  | 'unknown';

/** An association of a Post-Incident Review, for example with a Jira issue or a service. */
export interface PostIncidentReviewAssociation {
  readonly associationType?: 'issueIdOrKeys' | 'serviceIdOrKeys' | 'ati:cloud:compass:event-source';
  readonly values?: string[];
}

/**
 * The full response shape of GET /rest/operations/1.0/post-incident-reviews/{reviewId}.
 * The necessary properties are the same as the `required` array in the pinned jira-software.json
 * spec.
 */
export interface PostIncidentReview {
  readonly schemaVersion: '1.0';
  readonly id: string;
  readonly updateSequenceNumber: number;
  /**
   * A summary of the Review in text that a person can read. The UI shows it. If there is no
   * summary, the UI shows the ID.
   */
  readonly summary: string;
  /** The description of the review in Markdown format. */
  readonly description: string;
  /** The URL of a summary view of the review. */
  readonly url: string;
  /** The IDs of the Incidents that this Review is about. The array has 1 to 100 IDs. */
  readonly reviews: string[];
  /** The RFC3339 timestamp of the time when the Review was created. */
  readonly createdDate: string;
  /** The RFC3339 timestamp of the last update of the Review. */
  readonly lastUpdated: string;
  readonly status: PostIncidentReviewStatus;
  /** The optional associations with Jira issues or services. The array has 1 to 100 items. */
  readonly associations?: PostIncidentReviewAssociation[];
}

/**
 * The resource methods for Jira post-incident reviews. They send DELETE and GET requests to
 * /rest/operations/1.0/post-incident-reviews/{reviewId}.
 *
 * @devnotes The URL paths start with `/rest/operations/1.0` (not `/rest/api/3`).
 *   These URL paths are part of the Jira Operations (JSM) Incident Management API.
 *   Spec: `spec/jira-software.json`, OpenAPI path
 *   `/rest/operations/1.0/post-incident-reviews/{reviewId}`.
 */
export class PostIncidentReviewsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Deletes the post-incident review that has the specified ID.
   * DELETE /rest/operations/1.0/post-incident-reviews/{reviewId}
   */
  async delete(reviewId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/post-incident-reviews/${encodePathSegment(reviewId, 'reviewId')}`,
    });
  }

  /**
   * Gets the post-incident review that has the specified ID.
   * GET /rest/operations/1.0/post-incident-reviews/{reviewId}
   */
  async get(reviewId: string): Promise<PostIncidentReview> {
    const response = await this.transport.request<PostIncidentReview>({
      method: 'GET',
      path: `${this.baseUrl}/post-incident-reviews/${encodePathSegment(reviewId, 'reviewId')}`,
    });
    return response.data;
  }
}
