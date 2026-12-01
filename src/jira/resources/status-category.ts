import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira status category that GET /rest/api/3/statuscategory returns.
 *
 * Spec: The `StatusCategory` schema has no `required` fields. All properties are optional. The spec
 * sets all properties as `readOnly`.
 */
export interface JiraStatusCategory {
  readonly id?: number;
  readonly key?: string;
  readonly name?: string;
  readonly colorName?: string;
  readonly self?: string;
}

/** The resource for the Jira status categories at GET /rest/api/3/statuscategory. */
export class StatusCategoryResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets all the status categories. */
  async list(): Promise<JiraStatusCategory[]> {
    const response = await this.transport.request<JiraStatusCategory[]>({
      method: 'GET',
      path: `${this.baseUrl}/statuscategory`,
    });
    return response.data;
  }

  /** Gets the status category that has the specified ID or key. */
  async get(idOrKey: string): Promise<JiraStatusCategory> {
    const response = await this.transport.request<JiraStatusCategory>({
      method: 'GET',
      path: `${this.baseUrl}/statuscategory/${encodePathSegment(idOrKey, 'idOrKey')}`,
    });
    return response.data;
  }
}
