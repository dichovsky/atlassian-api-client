import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** A license metric that the approximateLicenseCount endpoints return. */
export interface LicenseMetric {
  /** The key of this license metric, for example `license.totalApproximateUserCount`. */
  readonly key: string;
  /** The calculated value of the metric as a string, for example `"1000"`. */
  readonly value: string;
}

/**
 * The set of Jira application keys for which per-product license counts are available.
 * These are the values of the `applicationKey` path parameter of
 * `/rest/api/3/license/approximateLicenseCount/product/{applicationKey}`.
 */
export type ApplicationKey =
  | 'jira-core'
  | 'jira-product-discovery'
  | 'jira-software'
  | 'jira-servicedesk';

/**
 * The resource for Jira licenses. It has the resource methods for the
 * GET /rest/api/3/license/approximateLicenseCount endpoints.
 */
export class LicenseResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the approximate user count for all the licensed Jira products.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getApproximateCount(): Promise<LicenseMetric> {
    const response = await this.transport.request<LicenseMetric>({
      method: 'GET',
      path: `${this.baseUrl}/license/approximateLicenseCount`,
    });
    return response.data;
  }

  /**
   * Gets the approximate user count for one Jira product, given its application key.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getApproximateCountForProduct(applicationKey: ApplicationKey): Promise<LicenseMetric> {
    const response = await this.transport.request<LicenseMetric>({
      method: 'GET',
      path: `${this.baseUrl}/license/approximateLicenseCount/product/${encodePathSegment(applicationKey)}`,
    });
    return response.data;
  }
}
