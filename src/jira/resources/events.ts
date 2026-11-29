import type { Transport } from '../../core/types.js';

/** A Jira event (issue link type or workflow event). */
export interface JiraEvent {
  /** The ID of the event. */
  readonly id?: number;
  /** The name of the event. */
  readonly name?: string;
}

/** The resource for Jira events. Its route is GET /rest/api/3/events. */
export class EventsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets all the Jira events. These are the issue events that workflow conditions and
   * post-functions use.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(): Promise<JiraEvent[]> {
    const response = await this.transport.request<JiraEvent[]>({
      method: 'GET',
      path: `${this.baseUrl}/events`,
    });
    return response.data;
  }
}
