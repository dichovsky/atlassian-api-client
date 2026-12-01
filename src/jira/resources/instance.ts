import type { Transport } from '../../core/types.js';

/** The license information of the Jira instance. */
export interface InstanceLicense {
  readonly applications: readonly LicensedApplication[];
}

/** A Jira application that has a license. */
export interface LicensedApplication {
  readonly id: string;
  /** The plan of the license. The spec enum has the values `UNLICENSED`, `FREE`, and `PAID`. */
  readonly plan: 'UNLICENSED' | 'FREE' | 'PAID';
}

/**
 * The resource for Jira instance information. Its method sends GET /rest/api/3/instance/license.
 */
export class InstanceResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the license information of the Jira instance.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getLicense(): Promise<InstanceLicense> {
    const response = await this.transport.request<InstanceLicense>({
      method: 'GET',
      path: `${this.baseUrl}/instance/license`,
    });
    return response.data;
  }
}
