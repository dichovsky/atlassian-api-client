import type { Transport } from '../../core/types.js';
import type { SpaceRoleMode } from '../types/space-roles.js';

/**
 * The resource methods for the Confluence v2 space-role-mode API.
 *
 * Endpoints:
 *  - `GET /space-role-mode` — gets the space role mode of the tenant.
 *
 * This API is available on tenants that have Role-Based Access Control (RBAC). The mode has
 * one of these values:
 *  - `PRE_ROLES`: the site continues to use the pre-roles space permissions.
 *  - `ROLES_TRANSITION`: the site is in transition to the new role-based model.
 *  - `ROLES`: the site has fully changed to the new role-based model.
 *
 * See https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space-roles/
 */
export class SpaceRoleModeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the space role mode of the tenant. */
  async get(): Promise<SpaceRoleMode> {
    const response = await this.transport.request<SpaceRoleMode>({
      method: 'GET',
      path: `${this.baseUrl}/space-role-mode`,
    });
    return response.data;
  }
}
