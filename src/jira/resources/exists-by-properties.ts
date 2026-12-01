import type { Transport } from '../../core/types.js';

/**
 * The parameters for the existsByProperties check.
 *
 * Spec: GET /rest/devinfo/0.10/existsByProperties
 * The only query parameter in the spec is `_updateSequenceId`. The caller can give other key=value
 * properties that the data must have (for example accountId=123&projectId=ABC). A minimum of one
 * property is necessary. If the request has no property, the server returns 400.
 */
export interface ExistsByPropertiesParams {
  /**
   * Filters out the entities and repositories that have an updateSequenceId more than the
   * specified value. Optional.
   */
  readonly _updateSequenceId?: number;
  /** Other key=value properties that the data must have. */
  readonly [key: string]: string | number | undefined;
}

/**
 * The response of the existsByProperties check.
 * Spec: ExistsForPropertiesResponse. The property is `hasDataMatchingProperties`.
 */
export interface ExistsByPropertiesResponse {
  readonly hasDataMatchingProperties: boolean;
}

/**
 * The Jira Exists By Properties resource. It sends GET /rest/devinfo/0.10/existsByProperties.
 *
 * @devnotes The URL paths start with `/rest/devinfo/0.10` (not `/rest/api/3`).
 *   This is the Jira Development Information (DevInfo) API.
 *   The resource finds out if there are DevInfo entities for the given property conditions.
 */
export class ExistsByPropertiesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Finds out if there are DevInfo entities that have the given properties.
   * GET /rest/devinfo/0.10/existsByProperties
   */
  async get(params?: ExistsByPropertiesParams): Promise<ExistsByPropertiesResponse> {
    // Null prototype: a `__proto__` property key is sent, not swallowed by the setter.
    const query: Record<string, string | number> = Object.create(null);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          query[key] = value;
        }
      }
    }

    const response = await this.transport.request<ExistsByPropertiesResponse>({
      method: 'GET',
      path: `${this.baseUrl}/existsByProperties`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }
}
