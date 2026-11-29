import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { BoardIssue } from './boards.js';
import type { ListSoftwareIssuesParams, SoftwareIssueResults } from './software-issues.js';

/**
 * The internal shape of the response body of the agile epic and sprint issue endpoints
 * (`{issues:[...]}`).
 */
interface EpicSearchResults {
  readonly issues: BoardIssue[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly expand?: string;
}

export interface Epic {
  readonly id: number;
  readonly self: string;
  readonly name: string;
  readonly summary?: string;
  readonly color?: {
    readonly key: string;
  };
  readonly done: boolean;
  /** The key of the epic, for example 'PROJ-42'. The spec responses do not always have it. */
  readonly key?: string;
}

/** The enum values that the spec defines for `UpdateEpicData.color.key`. */
export type EpicColorKey =
  | 'color_1'
  | 'color_2'
  | 'color_3'
  | 'color_4'
  | 'color_5'
  | 'color_6'
  | 'color_7'
  | 'color_8'
  | 'color_9'
  | 'color_10'
  | 'color_11'
  | 'color_12'
  | 'color_13'
  | 'color_14';

export interface UpdateEpicData {
  readonly name?: string;
  readonly summary?: string;
  readonly color?: {
    /** Must be one of the 14 color keys that the spec defines: color_1 … color_14. */
    readonly key: EpicColorKey;
  };
  readonly done?: boolean;
}

export interface ListEpicIssuesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly jql?: string;
  readonly fields?: string[];
  /** If true, the server validates the JQL query. The default is true. */
  readonly validateQuery?: boolean;
  /** A comma-separated list of fields to expand in the response. */
  readonly expand?: string;
}

export interface RankEpicData {
  readonly rankBeforeEpic?: string;
  readonly rankAfterEpic?: string;
  readonly rankCustomFieldId?: number;
}

export class EpicResource {
  private readonly softwareBaseUrl: string;

  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    /**
     * The API URL for the Jira Software "enhanced" (JSIS) endpoints (`/rest/software/1.0`). This
     * parameter is optional, so code that constructs the class directly can continue to work as
     * before. If you do not give it, the constructor derives it from `baseUrl`. The constructor
     * replaces the agile part of the URL (`/rest/agile/1.0` → `/rest/software/1.0`).
     */
    softwareBaseUrl?: string,
  ) {
    this.softwareBaseUrl =
      softwareBaseUrl ?? baseUrl.replace('/rest/agile/1.0', '/rest/software/1.0');
  }

  /** Gets the epic that has the specified ID or key (B260). */
  async get(epicIdOrKey: string): Promise<Epic> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
    }
    const response = await this.transport.request<Epic>({
      method: 'GET',
      path: `${this.baseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}`,
    });
    return response.data;
  }

  /**
   * Updates only the properties of an epic that you give (B261).
   * The Atlassian Agile API uses POST with patch semantics.
   */
  async partialUpdate(epicIdOrKey: string, data: UpdateEpicData): Promise<Epic> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
    }
    const response = await this.transport.request<Epic>({
      method: 'POST',
      path: `${this.baseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the issues in an epic (B901).
   *
   * The agile endpoint returns `{issues:[...], startAt, maxResults, total}`.
   * This method maps `.issues` → `.values`, so the result has the same shape as an
   * `OffsetPaginatedResponse`.
   *
   * @deprecated Use {@link getIssuesEnhanced} for new integrations.
   */
  async getIssues(
    epicIdOrKey: string,
    params?: ListEpicIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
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

    // `fields` is `type: array` → repeated params baked into the path (B1049).
    const response = await this.transport.request<EpicSearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}/issue`,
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

  /** Moves issues into an epic (B262). */
  async moveIssues(epicIdOrKey: string, issues: readonly string[]): Promise<void> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
    }
    if (!Array.isArray(issues) || issues.length === 0) {
      throw new ValidationError('issues must be a non-empty array');
    }
    for (const entry of issues) {
      if (typeof entry !== 'string' || entry.length === 0) {
        throw new ValidationError('issues entries must be non-empty strings');
      }
    }
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}/issue`,
      body: { issues },
    });
  }

  /** Ranks an epic before or after a different epic (B263). */
  async rank(epicIdOrKey: string, data: RankEpicData): Promise<void> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
    }
    if (data.rankBeforeEpic === undefined && data.rankAfterEpic === undefined) {
      throw new ValidationError('rankBeforeEpic or rankAfterEpic must be provided');
    }
    if (data.rankBeforeEpic !== undefined && data.rankAfterEpic !== undefined) {
      throw new ValidationError('rankBeforeEpic and rankAfterEpic are mutually exclusive');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}/rank`,
      body: data,
    });
  }

  /**
   * Gets one page of the issues that do not have an epic (B902).
   *
   * The agile endpoint returns `{issues:[...], startAt, maxResults, total}`.
   * This method maps `.issues` → `.values`, so the result has the same shape as an
   * `OffsetPaginatedResponse`.
   *
   * @deprecated Use {@link getIssuesWithoutEpicEnhanced} for new integrations.
   */
  async getIssuesWithoutEpic(
    params?: ListEpicIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.jql !== undefined) query['jql'] = params.jql;
      if (params.validateQuery !== undefined) query['validateQuery'] = params.validateQuery;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }

    // `fields` is `type: array` → repeated params baked into the path (B1049).
    const response = await this.transport.request<EpicSearchResults>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/epic/none/issue`, 'fields', params?.fields),
      query,
    });
    return {
      values: response.data.issues,
      startAt: response.data.startAt,
      maxResults: response.data.maxResults,
      total: response.data.total,
    };
  }

  /** Removes issues from their epics (B264). */
  async removeIssuesFromEpic(issues: readonly string[]): Promise<void> {
    if (!Array.isArray(issues) || issues.length === 0) {
      throw new ValidationError('issues must be a non-empty array');
    }
    for (const entry of issues) {
      if (typeof entry !== 'string' || entry.length === 0) {
        throw new ValidationError('issues entries must be non-empty strings');
      }
    }
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/epic/none/issue`,
      body: { issues },
    });
  }

  // ── Enhanced (JSIS) epic issue endpoints (B1028-B1029) ───────────────────

  /**
   * Gets one page of the issues for an epic (B1028). The method uses cursor pagination, and the
   * operation is not deprecated. The operationId is `getIssuesForEpicJSIS`. The method sends the
   * request to `/rest/software/1.0/epic/{epicIdOrKey}/issue`.
   * For new integrations, use this method and not the deprecated agile `getIssues`.
   */
  async getIssuesEnhanced(
    epicIdOrKey: string,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (typeof epicIdOrKey !== 'string' || epicIdOrKey.length === 0) {
      throw new ValidationError('epicIdOrKey must be a non-empty string');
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
    const basePath = `${this.softwareBaseUrl}/epic/${encodePathSegment(epicIdOrKey, 'epicIdOrKey')}/issue`;
    let finalPath = appendRepeatedParams(basePath, 'reconcileIssues', params?.reconcileIssues);
    finalPath = appendRepeatedParams(finalPath, 'fields', params?.fields);
    const response = await this.transport.request<SoftwareIssueResults>({
      method: 'GET',
      path: finalPath,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the issues that do not have an epic (B1029). The method uses cursor
   * pagination, and the operation is not deprecated. The operationId is
   * `getIssuesWithoutEpicJSIS`. The method sends the request to
   * `/rest/software/1.0/epic/none/issue`.
   * For new integrations, use this method and not the deprecated agile `getIssuesWithoutEpic`.
   */
  async getIssuesWithoutEpicEnhanced(
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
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
    const basePath = `${this.softwareBaseUrl}/epic/none/issue`;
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
