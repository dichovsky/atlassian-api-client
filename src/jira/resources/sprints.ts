import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { BoardIssue } from './boards.js';
import type { ListSoftwareIssuesParams, SoftwareIssueResults } from './software-issues.js';

export interface SprintPropertyKey {
  readonly self: string;
  readonly key: string;
}

export interface SprintPropertyKeys {
  readonly keys: readonly SprintPropertyKey[];
}

export interface SprintProperty {
  readonly key: string;
  readonly value: unknown;
}

/** An agile sprint in Jira Software. */
export interface Sprint {
  readonly id: number;
  readonly self: string;
  readonly state: 'active' | 'closed' | 'future';
  readonly name: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly completeDate?: string;
  readonly originBoardId?: number;
  readonly goal?: string;
}

/** The request body to create a new sprint. */
export interface CreateSprintData {
  readonly name: string;
  readonly originBoardId: number;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly goal?: string;
}

/**
 * The request body to update a sprint that exists (PUT does a full replace). All properties
 * are optional for a partial update (POST semantics). The spec PUT body has more properties that
 * are read-only in practice (`id`, `self`, `createdDate`, `completeDate`). The caller can send
 * them, so that a sprint from a response can go back in a request with no changes.
 */
export interface UpdateSprintData {
  readonly id?: number;
  readonly self?: string;
  readonly name?: string;
  readonly state?: 'active' | 'closed' | 'future';
  readonly startDate?: string;
  readonly endDate?: string;
  readonly completeDate?: string;
  readonly createdDate?: string;
  readonly originBoardId?: number;
  readonly goal?: string;
}

/** The query parameters for the request that gets the issues in a sprint. */
export interface ListSprintIssuesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly jql?: string;
  readonly fields?: string[];
  /** If true, the server validates the JQL query. The default is true. */
  readonly validateQuery?: boolean;
  /** A CSV list of the fields to expand in the response. */
  readonly expand?: string;
}

export class SprintsResource {
  private readonly softwareBaseUrl: string;

  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    /**
     * The API URL for the Jira Software "enhanced" (JSIS) endpoints (`/rest/software/1.0`). This
     * parameter is optional so that code that constructs the resource directly stays compatible
     * with previous versions. If the caller does not give it, the constructor replaces the agile
     * segment of `baseUrl` (`/rest/agile/1.0` → `/rest/software/1.0`) and uses the result.
     */
    softwareBaseUrl?: string,
  ) {
    this.softwareBaseUrl =
      softwareBaseUrl ?? baseUrl.replace('/rest/agile/1.0', '/rest/software/1.0');
  }

  /** Gets the sprint that has the specified ID. */
  async get(sprintId: number): Promise<Sprint> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    const response = await this.transport.request<Sprint>({
      method: 'GET',
      path: `${this.baseUrl}/sprint/${sprintId}`,
    });
    return response.data;
  }

  /** Creates a new sprint. */
  async create(data: CreateSprintData): Promise<Sprint> {
    const response = await this.transport.request<Sprint>({
      method: 'POST',
      path: `${this.baseUrl}/sprint`,
      body: data,
    });
    return response.data;
  }

  /** Updates a sprint. */
  async update(sprintId: number, data: UpdateSprintData): Promise<Sprint> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    const response = await this.transport.request<Sprint>({
      method: 'PUT',
      path: `${this.baseUrl}/sprint/${sprintId}`,
      body: data,
    });
    return response.data;
  }

  /** Deletes a sprint. */
  async delete(sprintId: number): Promise<void> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/sprint/${sprintId}`,
    });
  }

  /**
   * Makes a partial update to a sprint (B316). In the Atlassian Agile API, the POST HTTP method has
   * patch semantics.
   */
  async partialUpdate(sprintId: number, data: UpdateSprintData): Promise<Sprint> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    const response = await this.transport.request<Sprint>({
      method: 'POST',
      path: `${this.baseUrl}/sprint/${sprintId}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Moves issues into a sprint (B318). The caller can move at most 50 issues in one method call.
   * If the caller gives the optional rank control parameters (`rankBeforeIssue`,
   * `rankAfterIssue`, `rankCustomFieldId`), the method sends them in the request body of the spec.
   */
  async moveIssues(
    sprintId: number,
    issues: readonly string[],
    rankBeforeIssue?: string,
    rankAfterIssue?: string,
    rankCustomFieldId?: number,
  ): Promise<void> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (!Array.isArray(issues) || issues.length === 0) {
      throw new ValidationError('issues must be a non-empty array');
    }
    if (issues.length > 50) {
      throw new ValidationError('issues must contain at most 50 entries');
    }
    for (const entry of issues) {
      if (typeof entry !== 'string' || entry.length === 0) {
        throw new ValidationError('issues entries must be non-empty strings');
      }
    }
    const body = {
      issues,
      ...(rankBeforeIssue !== undefined && { rankBeforeIssue }),
      ...(rankAfterIssue !== undefined && { rankAfterIssue }),
      ...(rankCustomFieldId !== undefined && { rankCustomFieldId }),
    };
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/sprint/${sprintId}/issue`,
      body,
    });
  }

  /** Gets the property keys of a sprint (B319). */
  async listProperties(sprintId: number): Promise<SprintPropertyKeys> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    const response = await this.transport.request<SprintPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/sprint/${sprintId}/properties`,
    });
    return response.data;
  }

  /** Gets a sprint property (B321). */
  async getProperty(sprintId: number, propertyKey: string): Promise<SprintProperty> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    const response = await this.transport.request<SprintProperty>({
      method: 'GET',
      path: `${this.baseUrl}/sprint/${sprintId}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /** Sets a sprint property, or replaces it if it exists (B322). The request body is any JSON. */
  async setProperty(sprintId: number, propertyKey: string, value: unknown): Promise<void> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/sprint/${sprintId}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /** Deletes a sprint property (B320). */
  async deleteProperty(sprintId: number, propertyKey: string): Promise<void> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/sprint/${sprintId}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * Swaps the rank of two sprints (B323). The method throws an error if the two IDs are the same.
   */
  async swap(sprintId: number, sprintToSwapWith: number): Promise<void> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (!Number.isInteger(sprintToSwapWith) || sprintToSwapWith <= 0) {
      throw new ValidationError('sprintToSwapWith must be a positive integer');
    }
    if (sprintId === sprintToSwapWith) {
      throw new ValidationError('cannot swap a sprint with itself');
    }
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/sprint/${sprintId}/swap`,
      body: { sprintToSwapWith },
    });
  }

  /**
   * Gets one page of the issues of a sprint with the deprecated agile endpoint. The response
   * schema in the spec (`SearchResults`) uses `.issues` as the array key. This method maps that key
   * to the `.values` envelope of `OffsetPaginatedResponse`. The caller then gets the standard
   * pagination shape.
   *
   * @deprecated Use {@link getIssuesEnhanced} (the JSIS endpoint that is not deprecated) for new
   * integrations.
   */
  async getIssues(
    sprintId: number,
    params?: ListSprintIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.jql !== undefined) query['jql'] = params.jql;
      if (params.validateQuery !== undefined) query['validateQuery'] = params.validateQuery;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }

    // The agile endpoint returns SearchResults: { issues, startAt, maxResults, total }
    // Map `.issues` → `.values` so callers get the standard OffsetPaginatedResponse shape.
    const response = await this.transport.request<{
      issues: BoardIssue[];
      startAt: number;
      maxResults: number;
      total: number;
    }>({
      method: 'GET',
      // `fields` is `type: array` → repeated params baked into the path (B1049).
      path: appendRepeatedParams(
        `${this.baseUrl}/sprint/${sprintId}/issue`,
        'fields',
        params?.fields,
      ),
      query,
    });
    return {
      values: response.data.issues,
      startAt: response.data.startAt,
      maxResults: response.data.maxResults,
      total: response.data.total,
    };
  }

  // ── Enhanced (JSIS) sprint issue endpoint (B1030) ────────────────────────

  /**
   * Gets one page of the issues of a sprint with cursor pagination. The method is not deprecated.
   * The operationId is `getIssuesForSprintJSIS` (B1030). The method sends the request to
   * `/rest/software/1.0/sprint/{sprintId}/issue`. For new integrations, use this method and not
   * the deprecated agile `getIssues`.
   */
  async getIssuesEnhanced(
    sprintId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.jql !== undefined) query['jql'] = params.jql;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.validateQuery !== undefined) query['validateQuery'] = params.validateQuery;
    }
    // `reconcileIssues` and `fields` are both `type: array` on the JSIS
    // endpoint → repeated params baked into the path, not CSV (B1049).
    const basePath = `${this.softwareBaseUrl}/sprint/${sprintId}/issue`;
    let finalPath = appendRepeatedParams(basePath, 'reconcileIssues', params?.reconcileIssues);
    finalPath = appendRepeatedParams(finalPath, 'fields', params?.fields);
    const response = await this.transport.request<SoftwareIssueResults>({
      method: 'GET',
      path: finalPath,
      query,
    });
    return response.data;
  }
}
