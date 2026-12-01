import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * The current status of a Jira Operations incident.
 * Spec: `IncidentStatus` enum in jira-software.json.
 */
export type IncidentStatus = 'open' | 'resolved' | 'unknown';

/** The severity level of an incident. Spec: `IncidentSeverity`. */
export type IncidentSeverityLevel = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'unknown';

/** The severity information of an incident. */
export interface IncidentSeverity {
  readonly level: IncidentSeverityLevel;
}

/** The association type for the items that link to an incident. */
export type IncidentAssociationType =
  | 'issueIdOrKeys'
  | 'serviceIdOrKeys'
  | 'ati:cloud:compass:event-source';

/** An association that links an incident to Jira issues or to other items. */
export interface IncidentAssociation {
  readonly associationType: IncidentAssociationType;
  readonly values: string[];
}

/**
 * A Jira Operations incident record.
 *
 * NOTE: The URL paths of this resource do not start with the standard `/rest/api/3/…`. They start
 * with `/rest/operations/1.0/…` (Jira Operations / JSM Incident Management API).
 * Spec: jira-software.json `/rest/operations/1.0/incidents/{incidentId}`.
 */
export interface Incident {
  /** The schema version. The value is always "1.0". */
  readonly schemaVersion: string;
  /** The unique identifier of this incident. */
  readonly id: string;
  /** The sequence number that orders the updates. The number only increases. */
  readonly updateSequenceNumber: number;
  /** The summary of the incident. A person can read it. */
  readonly summary: string;
  /** The IDs of the components that the incident affects. */
  readonly affectedComponents: string[];
  /** The description of the incident in Markdown. */
  readonly description: string;
  /** The URL of a summary view of the incident. */
  readonly url: string;
  /** The ISO 8601 / RFC 3339 timestamp of the time when the incident was created. */
  readonly createdDate: string;
  /** The ISO 8601 / RFC 3339 timestamp of the last update. */
  readonly lastUpdated: string;
  /** The current status of the incident. */
  readonly status: IncidentStatus;
  /** The severity information. This property is optional. */
  readonly severity?: IncidentSeverity;
  /** The list of associations with Jira issues or services. This property is optional. */
  readonly associations?: IncidentAssociation[];
}

/**
 * The resource for Jira incidents. Its methods send DELETE and GET requests to
 * /rest/operations/1.0/incidents/{incidentId}.
 *
 * @devnotes The URL paths start with `/rest/operations/1.0`. They do not start with `/rest/api/3`.
 *   This is the Jira Operations (JSM) Incident Management API.
 *   Spec: https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-incidents/
 */
export class IncidentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Deletes the incident that has the specified ID.
   * DELETE /rest/operations/1.0/incidents/{incidentId}
   */
  async delete(incidentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/incidents/${encodePathSegment(incidentId, 'incidentId')}`,
    });
  }

  /**
   * Gets the incident that has the specified ID.
   * GET /rest/operations/1.0/incidents/{incidentId}
   */
  async get(incidentId: string): Promise<Incident> {
    const response = await this.transport.request<Incident>({
      method: 'GET',
      path: `${this.baseUrl}/incidents/${encodePathSegment(incidentId, 'incidentId')}`,
    });
    return response.data;
  }
}
