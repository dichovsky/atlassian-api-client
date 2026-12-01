import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** A Jira status category in a workflow status (StatusCategory schema). */
export interface JiraStatusCategoryRef {
  readonly id?: number;
  readonly key?: string;
  readonly name?: string;
  readonly colorName?: string;
  readonly self?: string;
}

/** The scope of a status: the project of the status and the scope type (Scope schema). */
export interface JiraStatusScope {
  readonly type?: 'PROJECT' | 'TEMPLATE';
  readonly project?: Record<string, unknown>;
}

/** A Jira workflow status that GET /rest/api/3/status returns (StatusDetails schema). */
export interface JiraStatus {
  readonly id?: string;
  readonly name?: string;
  readonly self?: string;
  readonly description?: string;
  readonly iconUrl?: string;
  readonly statusCategory?: JiraStatusCategoryRef;
  readonly scope?: JiraStatusScope;
}

/** The resource for the Jira statuses at GET /rest/api/3/status. */
export class StatusResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets all the statuses of the Jira site that the client is authenticated to. */
  async list(): Promise<JiraStatus[]> {
    const response = await this.transport.request<JiraStatus[]>({
      method: 'GET',
      path: `${this.baseUrl}/status`,
    });
    return response.data;
  }

  /** Gets the status that has the specified ID or name. */
  async get(idOrName: string): Promise<JiraStatus> {
    const response = await this.transport.request<JiraStatus>({
      method: 'GET',
      path: `${this.baseUrl}/status/${encodePathSegment(idOrName, 'idOrName')}`,
    });
    return response.data;
  }
}
