import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { ValidationError } from '../../core/errors.js';

/**
 * A commit entity in a repository.
 */
export interface RepositoryCommit {
  readonly id?: string;
  readonly issueKeys?: readonly string[];
  readonly updateSequenceId?: number;
  readonly hash?: string;
  readonly message?: string;
  readonly authorTimestamp?: string;
  readonly displayId?: string;
  readonly url?: string;
  readonly fileCount?: number;
}

/**
 * A branch entity in a repository.
 */
export interface RepositoryBranch {
  readonly id?: string;
  readonly issueKeys?: readonly string[];
  readonly updateSequenceId?: number;
  readonly name?: string;
  readonly url?: string;
  readonly createPullRequestUrl?: string;
}

/**
 * A pull request entity in a repository.
 */
export interface RepositoryPullRequest {
  readonly id?: string;
  readonly issueKeys?: readonly string[];
  readonly updateSequenceId?: number;
  readonly status?: string;
  readonly title?: string;
  readonly url?: string;
  readonly displayId?: string;
  readonly sourceBranch?: string;
  readonly destinationBranch?: string;
  readonly lastUpdate?: string;
}

/**
 * A repository entity that GET /rest/devinfo/0.10/repository/{repositoryId} returns.
 */
export interface Repository {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly forkOf?: string;
  readonly url?: string;
  readonly avatar?: string;
  readonly avatarDescription?: string;
  readonly updateSequenceId?: number;
  readonly commits?: readonly RepositoryCommit[];
  readonly branches?: readonly RepositoryBranch[];
  readonly pullRequests?: readonly RepositoryPullRequest[];
}

/**
 * Optional query parameters for delete requests that use an update sequence.
 */
export interface DeleteRepositoryParams {
  /**
   * The optional update sequence ID that validates updates in sequence.
   * The server deletes only the data that has an update sequence ID that is equal to or less
   * than the `_updateSequenceId` value.
   */
  readonly updateSequenceId?: number;
}

/**
 * The Jira DevInfo Repository resource. It sends GET and DELETE requests to
 * /rest/devinfo/0.10/repository/{repositoryId}, and DELETE requests to
 * /rest/devinfo/0.10/repository/{repositoryId}/{entityType}/{entityId}.
 *
 * @devnotes The URL path starts with `/rest/devinfo/0.10`, not `/rest/api/3`.
 *   This is the Jira Development Information (DevInfo) API.
 *   The resource gets and deletes repository dev-info entities.
 */
export class RepositoryResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Makes the optional `_updateSequenceId` query. It validates that the value is an integer
   * that is 0 or more. It throws an error if the caller gives `NaN`, a float, or a negative
   * number.
   */
  private buildUpdateSequenceIdQuery(params?: DeleteRepositoryParams): Record<string, string> {
    const query: Record<string, string> = {};
    if (params?.updateSequenceId !== undefined) {
      const value = params.updateSequenceId;
      if (!Number.isInteger(value) || value < 0) {
        throw new ValidationError('updateSequenceId must be a non-negative integer');
      }
      query['_updateSequenceId'] = String(value);
    }
    return query;
  }

  /**
   * Gets the repository that has the specified ID, with its commits, branches, and pull requests.
   * GET /rest/devinfo/0.10/repository/{repositoryId}
   */
  async get(repositoryId: string): Promise<Repository> {
    if (!repositoryId) throw new ValidationError('repositoryId is required');
    const response = await this.transport.request<Repository>({
      method: 'GET',
      path: `${this.baseUrl}/repository/${encodePathSegment(repositoryId, 'repositoryId')}`,
    });
    return response.data;
  }

  /**
   * Deletes the repository that has the specified ID and all the related dev-info entities.
   * DELETE /rest/devinfo/0.10/repository/{repositoryId}
   *
   * @param repositoryId - The ID of the repository to delete.
   * @param params - Optional `_updateSequenceId` query parameter.
   */
  async delete(repositoryId: string, params?: DeleteRepositoryParams): Promise<void> {
    if (!repositoryId) throw new ValidationError('repositoryId is required');
    const query = this.buildUpdateSequenceIdQuery(params);
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/repository/${encodePathSegment(repositoryId, 'repositoryId')}`,
      query,
    });
  }

  /**
   * Deletes one dev-info entity (commit, branch, or pull request) from a repository.
   * DELETE /rest/devinfo/0.10/repository/{repositoryId}/{entityType}/{entityId}
   *
   * @param repositoryId - The ID of the repository.
   * @param entityType - The type of entity: `commit`, `branch`, or `pull_request`.
   * @param entityId - The ID of the entity to delete.
   * @param params - Optional `_updateSequenceId` query parameter.
   */
  async deleteEntity(
    repositoryId: string,
    entityType: string,
    entityId: string,
    params?: DeleteRepositoryParams,
  ): Promise<void> {
    if (!repositoryId) throw new ValidationError('repositoryId is required');
    if (!entityType) throw new ValidationError('entityType is required');
    if (!entityId) throw new ValidationError('entityId is required');
    const query = this.buildUpdateSequenceIdQuery(params);
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/repository/${encodePathSegment(repositoryId, 'repositoryId')}/${encodePathSegment(entityType, 'entityType')}/${encodePathSegment(entityId, 'entityId')}`,
      query,
    });
  }
}
