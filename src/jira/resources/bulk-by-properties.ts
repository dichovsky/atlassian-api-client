import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';

/**
 * The parameters for the DELETE requests of bulkByProperties.
 *
 * The caller chooses the keys of the property key and value pairs. The API accepts the pairs as
 * query parameters, for example `?accountId=account-123&createdBy=user-456`. The server combines
 * multiple properties with AND logic. The caller must give one or more properties.
 */
export interface BulkByPropertiesParams {
  /**
   * Property key and value pairs that the caller chooses. The server uses them to find the
   * entities to delete.
   */
  readonly properties: Record<string, string | number>;
}

/**
 * The parameters for DELETE /rest/devinfo/0.10/bulkByProperties (B962).
 *
 * This interface adds the optional `_updateSequenceId` filter to the base parameters. The server
 * deletes only the stored data that has an `updateSequenceId` ≤ the specified value. This filter
 * helps the server apply submit requests and delete requests correctly if the caller sends them
 * at almost the same time.
 */
export interface DeleteDevInfoByPropertiesParams extends BulkByPropertiesParams {
  /** Optional. The server deletes only the entities that have an updateSequenceId ≤ this value. */
  readonly _updateSequenceId?: number;
}

/**
 * The parameters for DELETE /rest/featureflags/0.1/bulkByProperties (B972).
 *
 * @deprecated The `_updateSequenceId` parameter usage is no longer supported
 * by the server per the spec; it is included here for completeness only.
 */
export interface DeleteFeatureFlagsByPropertiesParams extends BulkByPropertiesParams {
  /**
   * @deprecated No longer supported by the server.
   * Only stored data with an `updateSequenceId` ≤ this value would have been deleted.
   */
  readonly _updateSequenceId?: number;
}

/**
 * The base URLs for each of the eight DevOps integration APIs that have a
 * `DELETE /bulkByProperties` endpoint. The constructor of the resource receives these URLs.
 */
export interface BulkByPropertiesBaseUrls {
  readonly builds: string;
  readonly deployments: string;
  readonly devinfo: string;
  readonly devopscomponents: string;
  readonly featureflags: string;
  readonly operations: string;
  readonly remotelinks: string;
  readonly security: string;
}

/**
 * The Jira Bulk-By-Properties resource. It sends DELETE /bulkByProperties to eight DevOps
 * integration APIs (B953, B957, B962, B968, B972, B981, B990, B994).
 *
 * All eight endpoints have the same contract:
 *   - Method: DELETE
 *   - Path:   `<product-base>/bulkByProperties`
 *   - Query:  property key and value pairs that the caller chooses (AND logic)
 *   - Response: 202 Accepted, asynchronous deletion (empty body)
 *
 * Each method returns `Promise<void>` because the server responds with 202 and no response body.
 * Jira removes the data asynchronously, after some time.
 */
export class BulkByPropertiesResource {
  constructor(
    private readonly transport: Transport,
    private readonly bases: BulkByPropertiesBaseUrls,
  ) {}

  /**
   * Deletes the builds that have the specified properties.
   * DELETE /rest/builds/0.1/bulkByProperties (B953)
   */
  async deleteBuildsByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.builds}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the deployments that have the specified properties.
   * DELETE /rest/deployments/0.1/bulkByProperties (B957)
   */
  async deleteDeploymentsByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.deployments}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the development information entities that have the specified properties.
   * DELETE /rest/devinfo/0.10/bulkByProperties (B962)
   */
  async deleteDevInfoByProperties(params: DeleteDevInfoByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.devinfo}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the DevOps component entities that have the specified properties.
   * DELETE /rest/devopscomponents/1.0/bulkByProperties (B968)
   */
  async deleteDevOpsComponentsByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.devopscomponents}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the feature flag entities that have the specified properties.
   * DELETE /rest/featureflags/0.1/bulkByProperties (B972)
   */
  async deleteFeatureFlagsByProperties(
    params: DeleteFeatureFlagsByPropertiesParams,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.featureflags}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the operations entities that have the specified properties.
   * DELETE /rest/operations/1.0/bulkByProperties (B981)
   */
  async deleteOperationsByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.operations}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the remote link entities that have the specified properties.
   * DELETE /rest/remotelinks/1.0/bulkByProperties (B990)
   */
  async deleteRemoteLinksByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.remotelinks}/bulkByProperties`,
      query: buildQuery(params),
    });
  }

  /**
   * Deletes the security entities that have the specified properties.
   * DELETE /rest/security/1.0/bulkByProperties (B994)
   */
  async deleteSecurityByProperties(params: BulkByPropertiesParams): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.bases.security}/bulkByProperties`,
      query: buildQuery(params),
    });
  }
}

/**
 * Builds the query object from the parameters. It maps the property key and value pairs to query
 * parameters.
 */
function buildQuery(
  params: BulkByPropertiesParams & { readonly _updateSequenceId?: number },
): Record<string, string> {
  const entries = Object.entries(params.properties);
  if (entries.length === 0) {
    throw new ValidationError(
      'bulkByProperties requires at least one property to match — refusing to send an unfiltered bulk delete',
    );
  }
  // Null prototype: a `__proto__` key stays a filter instead of hitting the
  // setter and leaving an unfiltered bulk delete.
  const query: Record<string, string> = Object.create(null);
  for (const [k, v] of entries) {
    query[k] = String(v);
  }
  if (params._updateSequenceId !== undefined) {
    query['_updateSequenceId'] = String(params._updateSequenceId);
  }
  return query;
}
