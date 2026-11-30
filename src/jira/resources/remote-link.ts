import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** The status appearance of a remote link lozenge. */
export type RemoteLinkAppearance =
  | 'default'
  | 'inprogress'
  | 'moved'
  | 'new'
  | 'removed'
  | 'prototype'
  | 'success';

/** The type of a remote link. */
export type RemoteLinkType =
  | 'document'
  | 'alert'
  | 'test'
  | 'security'
  | 'logFile'
  | 'prototype'
  | 'coverage'
  | 'bugReport'
  | 'other';

/** The status object of a remote link. */
export interface RemoteLinkStatus {
  readonly appearance: RemoteLinkAppearance;
  readonly label: string;
}

/**
 * A Jira remote link of the Remote Links API (not issue remote links).
 * Spec: `RemoteLinkData` (jira-software.json /rest/remotelinks/1.0/remotelink/{remoteLinkId}).
 *
 * NOTE: The API URL is different from the standard `/rest/api/3/…`. This resource
 * uses `/rest/remotelinks/1.0/…` (the Jira Remote Links integration API).
 */
export interface RemoteLink {
  /** The schema version. The current value is "1.0". */
  readonly schemaVersion?: '1.0';
  /** The identifier of the Remote Link. It must be unique for a given Provider. */
  readonly id: string;
  /**
   * A monotonically increasing number for the sequence of updates.
   * The spec makes this property necessary.
   */
  readonly updateSequenceNumber: number;
  /** The name of the Remote Link for a person to read. */
  readonly displayName: string;
  /** The URL of this Remote Link in your system. */
  readonly url: string;
  /** The type of the Remote Link. */
  readonly type: RemoteLinkType;
  /** An optional description to attach to this Remote Link. */
  readonly description?: string;
  /** The last-updated timestamp. */
  readonly lastUpdated: string;
  /** The entities to connect the Remote Link to. */
  readonly associations?: unknown[];
  /** The status of the Remote Link. */
  readonly status?: RemoteLinkStatus;
  /** An optional list of the action IDs that the provider can do on this link. */
  readonly actionIds?: string[];
  /**
   * A map of key/value pairs. They are used to make action URLs from the templates that
   * the provider registered.
   */
  readonly attributeMap?: Record<string, string>;
}

/**
 * The resource for Jira remote links. It has the resource methods for DELETE and GET
 * /rest/remotelinks/1.0/remotelink/{remoteLinkId}.
 *
 * @devnotes The URL paths start with `/rest/remotelinks/1.0` (not `/rest/api/3`).
 *   This is the Jira Remote Links integration API. It is different from the
 *   issue remote links at `/rest/api/3/issue/{issueIdOrKey}/remotelink`.
 */
export class RemoteLinkResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets a remote link by ID.
   * The route is GET /rest/remotelinks/1.0/remotelink/{remoteLinkId}.
   */
  async get(remoteLinkId: string): Promise<RemoteLink> {
    const response = await this.transport.request<RemoteLink>({
      method: 'GET',
      path: `${this.baseUrl}/remotelink/${encodePathSegment(remoteLinkId, 'remoteLinkId')}`,
    });
    return response.data;
  }

  /**
   * Deletes a remote link by ID.
   * The route is DELETE /rest/remotelinks/1.0/remotelink/{remoteLinkId}.
   *
   * @param remoteLinkId - The ID of the Remote Link to delete.
   * @param updateSequenceNumber - Deprecated. In the spec, this guard is "no longer
   *   supported", so Jira ignores it. Formerly, Jira deleted only data with an
   *   `updateSequenceNumber` ≤ this value. The CLI rejects it.
   */
  async delete(remoteLinkId: string, updateSequenceNumber?: number): Promise<void> {
    const query: Record<string, string | number | undefined> = {};
    if (updateSequenceNumber !== undefined) {
      query['_updateSequenceNumber'] = updateSequenceNumber;
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/remotelink/${encodePathSegment(remoteLinkId, 'remoteLinkId')}`,
      query,
    });
  }
}
