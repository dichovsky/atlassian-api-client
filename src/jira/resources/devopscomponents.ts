import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * The tier values of a DevOps component.
 * The values agree with the `DevOpsComponentData.tier` enum in jira-software.json.
 */
export type DevopsComponentTier = 'Tier 1' | 'Tier 2' | 'Tier 3' | 'Tier 4';

/**
 * The component type values of a DevOps component.
 * The values agree with the `DevOpsComponentData.componentType` enum in jira-software.json.
 */
export type DevopsComponentType =
  | 'Service'
  | 'Application'
  | 'Library'
  | 'Capability'
  | 'Cloud resource'
  | 'Data pipeline'
  | 'Machine learning model'
  | 'UI element'
  | 'Website'
  | 'Other';

/**
 * A Jira DevOps component record.
 *
 * NOTE: The URL paths of this resource do not start with the standard `/rest/api/3/…`. They
 * start with `/rest/devopscomponents/1.0/…` (the Jira DevOps Components API).
 *
 * The necessary fields agree with the `DevOpsComponentData` schema in jira-software.json, but the
 * schema version is optional in this type.
 */
export interface DevopsComponent {
  readonly schemaVersion?: '1.0';
  readonly id: string;
  readonly updateSequenceNumber: number;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly avatarUrl: string;
  readonly tier: DevopsComponentTier;
  readonly componentType: DevopsComponentType;
  readonly lastUpdated: string;
  readonly providerName?: string;
}

/**
 * The resource for Jira DevOps Components.
 * Its routes are DELETE and GET /rest/devopscomponents/1.0/devopscomponents/{componentId}.
 *
 * @devnotes The URL paths start with `/rest/devopscomponents/1.0` (not `/rest/api/3`).
 *   This is the Jira DevOps Components integration API.
 *   Spec: https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-devops/
 */
export class DevopscomponentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Deletes the DevOps component that has the specified ID.
   * DELETE /rest/devopscomponents/1.0/devopscomponents/{componentId}
   */
  async delete(componentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/devopscomponents/${encodePathSegment(componentId, 'componentId')}`,
    });
  }

  /**
   * Gets the DevOps component that has the specified ID.
   * GET /rest/devopscomponents/1.0/devopscomponents/{componentId}
   */
  async get(componentId: string): Promise<DevopsComponent> {
    const response = await this.transport.request<DevopsComponent>({
      method: 'GET',
      path: `${this.baseUrl}/devopscomponents/${encodePathSegment(componentId, 'componentId')}`,
    });
    return response.data;
  }
}
