import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * A service tier from the Atlassian Connect service registry.
 * In the spec, this is `ServiceRegistryTier`.
 */
export interface ServiceRegistryTier {
  readonly id?: string;
  readonly level?: number;
  readonly name?: string | null;
  readonly nameKey?: string;
  readonly description?: string | null;
}

/**
 * A service entry from the Atlassian Connect service registry.
 * In the spec, this is `ServiceRegistry`.
 *
 * The API URL is different from the standard `/rest/api/3/…`. This resource
 * uses `/rest/atlassian-connect/1/…` (Atlassian Connect API).
 */
export interface ServiceRegistryEntry {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly organizationId?: string;
  readonly revision?: string;
  readonly serviceTier?: ServiceRegistryTier;
}

/**
 * The Jira Service Registry resource for GET /rest/atlassian-connect/1/service-registry.
 *
 * @devnotes The URL path starts with `/rest/atlassian-connect/1`, not `/rest/api/3`.
 *   This is the Atlassian Connect service registry API. You can use it to find the
 *   installed Connect apps and their metadata.
 */
export class ServiceRegistryResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the service registry entries that have the specified service IDs.
   * GET /rest/atlassian-connect/1/service-registry
   *
   * The `serviceIds` query parameter is **necessary** (`type: array`, a minimum of 1 item and
   * a maximum of 20 items). The SDK sends one query parameter for each ID:
   * `?serviceIds=a&serviceIds=b`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async get(serviceIds: readonly string[]): Promise<ServiceRegistryEntry[]> {
    if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
      throw new ValidationError('get requires at least one serviceId (--service-ids)');
    }
    if (serviceIds.some((id) => id.trim() === '')) {
      throw new ValidationError('get requires non-empty serviceIds');
    }
    const response = await this.transport.request<ServiceRegistryEntry[]>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/service-registry`, 'serviceIds', serviceIds),
    });
    return response.data;
  }
}
