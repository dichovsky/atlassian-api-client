import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { Sprint } from './sprints.js';
import type { ListSoftwareIssuesParams, SoftwareIssueResults } from './software-issues.js';

/** An agile board in Jira Software. The spec returns `type` as a string, and not as an enum. */
export interface Board {
  readonly id: number;
  readonly self: string;
  readonly name: string;
  /**
   * The type of the board, as the API returns it. The values are usually 'scrum', 'kanban', or
   * 'simple'.
   */
  readonly type: string;
  readonly location?: {
    readonly projectId?: number;
    readonly projectKey?: string;
    readonly projectName?: string;
    readonly displayName?: string;
    /** The URI of the project avatar. */
    readonly avatarURI?: string;
    /** The name of the location (project or user). */
    readonly name?: string;
    /** The project type key, for example 'software'. */
    readonly projectTypeKey?: string;
    /** The account ID if the location type is 'user'. */
    readonly userAccountId?: string;
    /** The user ID if the location type is 'user'. */
    readonly userId?: number;
  };
  /** The users and groups that own the board. Read-only. */
  readonly admins?: {
    readonly users?: readonly Record<string, unknown>[];
    readonly groups?: readonly Record<string, unknown>[];
  };
  /** If true, the board can be edited. Read-only. */
  readonly canEdit?: boolean;
  /** If true, the board is selected as a favorite. Read-only. */
  readonly favourite?: boolean;
  /** If true, the board is private. Read-only. */
  readonly isPrivate?: boolean;
}

/** A minimal board item that the listByFilter endpoint returns (`{id, name, self}`). */
export interface BoardSummary {
  readonly id: number;
  readonly name: string;
  readonly self: string;
}

/** The query parameters to get a list of agile boards (`GET /board`). */
export interface ListBoardsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** A filter for the board type. */
  readonly type?: 'scrum' | 'kanban' | 'simple';
  readonly name?: string;
  readonly projectKeyOrId?: string;
  /** A filter for the account ID of the owner of the board location. */
  readonly accountIdLocation?: string;
  /** A filter for the project key or ID of the board location. */
  readonly projectLocation?: string;
  /** If true, the server includes private boards in the response. */
  readonly includePrivate?: boolean;
  /** If true, the server uses the opposite of the location filter. */
  readonly negateLocationFiltering?: boolean;
  /** The field by which the server sorts the results. */
  readonly orderBy?: 'name' | '-name' | '+name';
  /** A comma-separated list of the fields to expand. */
  readonly expand?: string;
  /**
   * A filter for the project type keys. The spec has `type: array`, so the client sends one query
   * parameter for each value.
   */
  readonly projectTypeLocation?: string[];
  /** The ID of the filter that the server uses to filter the boards. */
  readonly filterId?: number;
}

export interface CreateBoardData {
  readonly name: string;
  /** The board type. The spec allows these values: 'kanban', 'scrum', 'agility'. */
  readonly type: 'kanban' | 'scrum' | 'agility';
  readonly filterId: number;
  readonly location?: {
    readonly type?: 'project' | 'user';
    readonly projectKeyOrId?: string;
  };
}

/** The approximate issue count that the Jira Software board count endpoints return. */
export interface ApproximateIssueCount {
  /**
   * The number of issues in the board scope. If the caller gives a JQL filter, the number includes
   * only the issues that agree with the filter.
   */
  readonly count?: number;
}

/** The query parameters that the Jira Software board count endpoints accept. */
export interface ApproximateIssueCountParams {
  /** An optional JQL filter. It applies in the board scope or the backlog scope. */
  readonly jql?: string;
}

/** A Jira issue, as the board-scoped issue list endpoints return it. */
export interface BoardIssue {
  readonly id: string;
  readonly key: string;
  readonly self: string;
  readonly fields: Record<string, unknown>;
}

/** The query parameters to get a list of the issues on a board. */
export interface ListBoardIssuesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly jql?: string;
  readonly fields?: string[];
  /** If true, the server validates the JQL query. The default is true. */
  readonly validateQuery?: boolean;
  /** A comma-separated list of the fields to expand in the response. */
  readonly expand?: string;
}

export interface ListBoardSprintsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly state?: string; // comma-separated: 'future', 'active', 'closed'
}

export interface BoardPropertyKey {
  readonly self: string;
  readonly key: string;
}

export interface BoardPropertyKeys {
  readonly keys: readonly BoardPropertyKey[];
}

export interface BoardProperty {
  readonly key: string;
  readonly value: unknown;
}

export interface QuickFilter {
  readonly id: number;
  readonly boardId: number;
  readonly name: string;
  readonly jql: string;
  readonly description?: string;
  readonly position?: number;
}

export interface ListQuickFiltersParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

export type BoardReports = Record<string, unknown>;

export interface BoardConfiguration {
  readonly id: number;
  readonly self: string;
  readonly name: string;
  readonly type: string;
  readonly estimation?: Record<string, unknown>;
  readonly ranking?: Record<string, unknown>;
  readonly columnConfig?: Record<string, unknown>;
  /** The sub-query that Scrum boards use. Note: the JSON key is `subQuery` (camelCase Q). */
  readonly subQuery?: { readonly query?: string };
  /** The filter of this board. */
  readonly filter?: { readonly id?: string; readonly self?: string };
  /** The location of this board. */
  readonly location?: { readonly type?: 'project' | 'user'; readonly projectKeyOrId?: string };
}

export interface Epic {
  readonly id: number;
  readonly self: string;
  readonly name: string;
  readonly summary?: string;
  readonly color?: { readonly key: string };
  readonly done?: boolean;
}

export interface ListEpicIssuesParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly jql?: string;
  readonly fields?: string[];
  /** If true, the server validates the JQL query. The default is true. */
  readonly validateQuery?: boolean;
  /** A comma-separated list of the fields to expand in the response. */
  readonly expand?: string;
}

export interface BoardFeature {
  readonly boardFeature: string;
  readonly boardId: number;
  /** The state of the feature. The possible values are ENABLED, DISABLED, and COMING_SOON. */
  readonly state: 'ENABLED' | 'DISABLED' | 'COMING_SOON';
  readonly togglable: boolean;
  readonly featureId?: string;
  readonly featureType?: 'BASIC' | 'ESTIMATION';
  readonly imageUri?: string;
  readonly learnMoreArticleId?: string;
}

export interface BoardFeaturesResponse {
  readonly features: readonly BoardFeature[];
}

export interface ToggleFeatureData {
  readonly feature: string;
  readonly enabling: boolean;
}

export interface BoardProject {
  readonly id: string;
  readonly key: string;
  readonly self: string;
  readonly name: string;
  readonly avatarUrls?: Record<string, string>;
  readonly projectCategory?: Record<string, unknown>;
  /** The project type key, for example 'software'. The spec example includes this property. */
  readonly projectTypeKey?: string;
  /** If true, the project is a simplified (next-gen) project. The spec example includes it. */
  readonly simplified?: boolean;
}

export interface BoardVersion {
  readonly id: number;
  readonly self: string;
  readonly name: string;
  readonly description?: string;
  readonly archived?: boolean;
  readonly released?: boolean;
  readonly releaseDate?: string;
  readonly projectId?: number;
}

export interface ListBoardVersionsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /**
   * Filters the results to the versions that are released or to the versions that are unreleased.
   * The spec gives this as `type: string` and the valid values are 'true' and 'false'.
   */
  readonly released?: string;
}

/** The internal shape of the agile SearchResults envelope in the response body. */
interface SearchResults {
  readonly issues: BoardIssue[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly expand?: string;
}

export class BoardsResource {
  private readonly softwareBaseUrl: string;

  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
    /**
     * The base URL for the Jira Software "enhanced" (JSIS) endpoints (`/rest/software/1.0`). This
     * parameter is optional so that code that constructs the resource without a client stays
     * compatible with earlier versions. If the caller omits it, the constructor replaces the agile
     * segment of `baseUrl` (`/rest/agile/1.0` → `/rest/software/1.0`) and uses the result.
     */
    softwareBaseUrl?: string,
  ) {
    this.softwareBaseUrl =
      softwareBaseUrl ?? baseUrl.replace('/rest/agile/1.0', '/rest/software/1.0');
  }

  /** Gets one page of the boards. The caller can use optional filters. */
  async list(params?: ListBoardsParams): Promise<OffsetPaginatedResponse<Board>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.type !== undefined) query['type'] = params.type;
      if (params.name !== undefined) query['name'] = params.name;
      if (params.projectKeyOrId !== undefined) query['projectKeyOrId'] = params.projectKeyOrId;
      if (params.accountIdLocation !== undefined)
        query['accountIdLocation'] = params.accountIdLocation;
      if (params.projectLocation !== undefined) query['projectLocation'] = params.projectLocation;
      if (params.includePrivate !== undefined) query['includePrivate'] = params.includePrivate;
      if (params.negateLocationFiltering !== undefined)
        query['negateLocationFiltering'] = params.negateLocationFiltering;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.filterId !== undefined) query['filterId'] = params.filterId;
    }

    // `projectTypeLocation` is spec `type: array` → repeated params baked into the path.
    const response = await this.transport.request<OffsetPaginatedResponse<Board>>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board`,
        'projectTypeLocation',
        params?.projectTypeLocation,
      ),
      query,
    });
    return response.data;
  }

  /** Creates a new board (B238). */
  async create(data: CreateBoardData): Promise<Board> {
    if (!data.name || typeof data.name !== 'string') {
      throw new ValidationError('name must be a non-empty string');
    }
    if (!data.type) {
      throw new ValidationError('type must be one of: kanban, scrum, agility');
    }
    if (!Number.isInteger(data.filterId) || data.filterId <= 0) {
      throw new ValidationError('filterId must be a positive integer');
    }
    const response = await this.transport.request<Board>({
      method: 'POST',
      path: `${this.baseUrl}/board`,
      body: data,
    });
    return response.data;
  }

  /** Gets the board that has the specified ID. */
  async get(boardId: number): Promise<Board> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<Board>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}`,
    });
    return response.data;
  }

  /** Deletes a board (B239). */
  async delete(boardId: number): Promise<void> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/board/${boardId}`,
    });
  }

  /**
   * Gets one page of the backlog issues of a board (B896).
   *
   * The agile endpoint returns `SearchResults` (`{ issues, startAt, maxResults, total }`).
   * This method maps `.issues` → `.values`. The result then has the `OffsetPaginatedResponse`
   * shape.
   *
   * @deprecated Use {@link getBacklogEnhanced} for token-paginated issue data and
   * {@link getBacklogApproximateCount} when only an approximate total is needed.
   */
  async getBacklog(
    boardId: number,
    params?: ListBoardIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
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

    // `fields` is `type: array` on the agile issue endpoints → repeated
    // params baked into the path, not CSV (B1049).
    const response = await this.transport.request<SearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board/${boardId}/backlog`,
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

  /** Gets the configuration of a board (B242). */
  async getConfiguration(boardId: number): Promise<BoardConfiguration> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<BoardConfiguration>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/configuration`,
    });
    return response.data;
  }

  /** Gets one page of the epics on a board (B243). */
  async listEpics(
    boardId: number,
    params?: {
      readonly startAt?: number;
      readonly maxResults?: number;
      /**
       * Filters the results to the epics that are done or to the epics that are not done.
       * The spec gives this as `type: string`. The valid values are 'true' and 'false'.
       */
      readonly done?: string;
    },
  ): Promise<OffsetPaginatedResponse<Epic>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.done !== undefined) query['done'] = params.done;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<Epic>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/epic`,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the issues in a specified epic on a board (B897).
   *
   * The agile endpoint returns `SearchResults` (`{ issues, startAt, maxResults, total }`).
   * This method maps `.issues` → `.values`. The result then has the `OffsetPaginatedResponse`
   * shape.
   *
   * @deprecated Use {@link getEpicIssuesEnhanced} for new integrations.
   */
  async getEpicIssues(
    boardId: number,
    epicId: number,
    params?: ListEpicIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (!Number.isInteger(epicId) || epicId <= 0) {
      throw new ValidationError('epicId must be a positive integer');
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
    const response = await this.transport.request<SearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board/${boardId}/epic/${epicId}/issue`,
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

  /**
   * Gets one page of the issues on a board that do not belong to an epic (B898).
   *
   * The agile endpoint returns `SearchResults` (`{ issues, startAt, maxResults, total }`).
   * This method maps `.issues` → `.values`. The result then has the `OffsetPaginatedResponse`
   * shape.
   *
   * @deprecated Use {@link getIssuesWithoutEpicEnhanced} for new integrations.
   */
  async getIssuesWithoutEpic(
    boardId: number,
    params?: ListEpicIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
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
    const response = await this.transport.request<SearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board/${boardId}/epic/none/issue`,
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

  /** Gets the state (enabled or disabled) of the features of a board (B244). */
  async getFeatures(boardId: number): Promise<BoardFeaturesResponse> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<BoardFeaturesResponse>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/features`,
    });
    return response.data;
  }

  /** Enables or disables a feature of a board (B245). */
  async toggleFeature(boardId: number, data: ToggleFeatureData): Promise<BoardFeaturesResponse> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (!data.feature || typeof data.feature !== 'string') {
      throw new ValidationError('feature must be a non-empty string');
    }
    if (typeof data.enabling !== 'boolean') {
      throw new ValidationError('enabling must be a boolean');
    }
    const response = await this.transport.request<BoardFeaturesResponse>({
      method: 'PUT',
      path: `${this.baseUrl}/board/${boardId}/features`,
      body: { boardId, enabling: data.enabling, feature: data.feature },
    });
    return response.data;
  }

  /**
   * Gets one page of the issues of a board.
   *
   * The agile endpoint returns `SearchResults` (`{ issues, startAt, maxResults, total }`).
   * This method maps `.issues` → `.values`. The result then has the `OffsetPaginatedResponse`
   * shape.
   *
   * @deprecated Use {@link getIssuesEnhanced} for token-paginated issue data and
   * {@link getIssueApproximateCount} when only an approximate total is needed.
   */
  async getIssues(
    boardId: number,
    params?: ListBoardIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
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
    const response = await this.transport.request<SearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board/${boardId}/issue`,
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

  /** Moves issues onto a board (B246). */
  async moveIssues(
    boardId: number,
    issues: readonly string[],
    rankBeforeIssue?: string,
    rankAfterIssue?: string,
    rankCustomFieldId?: number,
  ): Promise<void> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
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
      path: `${this.baseUrl}/board/${boardId}/issue`,
      body,
    });
  }

  /** Gets one page of the projects of a board (B248). */
  async listProjects(
    boardId: number,
    params?: { readonly startAt?: number; readonly maxResults?: number },
  ): Promise<OffsetPaginatedResponse<BoardProject>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<BoardProject>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/project`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the projects of a board, with full details (B249). */
  async listProjectsFull(
    boardId: number,
    params?: { readonly startAt?: number; readonly maxResults?: number },
  ): Promise<OffsetPaginatedResponse<BoardProject>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<BoardProject>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/project/full`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the sprints of a board (B257). */
  async listSprints(
    boardId: number,
    params?: ListBoardSprintsParams,
  ): Promise<OffsetPaginatedResponse<Sprint>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.state !== undefined) query['state'] = params.state;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<Sprint>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/sprint`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the versions of a board (B258). */
  async listVersions(
    boardId: number,
    params?: ListBoardVersionsParams,
  ): Promise<OffsetPaginatedResponse<BoardVersion>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.released !== undefined) query['released'] = params.released;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<BoardVersion>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/version`,
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the issues of a sprint on a board (B900).
   *
   * The agile endpoint returns `SearchResults` (`{ issues, startAt, maxResults, total }`).
   * This method maps `.issues` → `.values`. The result then has the `OffsetPaginatedResponse`
   * shape.
   *
   * @deprecated Use {@link getSprintIssuesEnhanced} for new integrations.
   */
  async getSprintIssues(
    boardId: number,
    sprintId: number,
    params?: ListBoardIssuesParams,
  ): Promise<OffsetPaginatedResponse<BoardIssue>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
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

    // `fields` is `type: array` → repeated params baked into the path (B1049).
    const response = await this.transport.request<SearchResults>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/board/${boardId}/sprint/${sprintId}/issue`,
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

  // ── Enhanced (JSIS) board issue endpoints (B1023-B1027) ─────────────────────
  // Non-deprecated token-paginated replacements for the agile board listings
  // above. Each returns a single page; pass the returned `nextPageToken` back
  // to fetch the next page. See `software-issues.ts` for the response shape.

  /**
   * Gets one page of the backlog issues of a board with the enhanced (cursor-paginated) software
   * endpoint (B1023). This method replaces {@link getBacklog}, and it is not deprecated.
   */
  async getBacklogEnhanced(
    boardId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    return this.requestSoftwareIssues(`${this.softwareBaseUrl}/board/${boardId}/backlog`, params);
  }

  /**
   * Gets one page of the issues of a board with the enhanced (cursor-paginated) software endpoint
   * (B1024). This method replaces {@link getIssues}, and it is not deprecated.
   */
  async getIssuesEnhanced(
    boardId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    return this.requestSoftwareIssues(`${this.softwareBaseUrl}/board/${boardId}/issue`, params);
  }

  /**
   * Gets one page of the issues of a board that have no epic, with the enhanced
   * (cursor-paginated) software endpoint (B1025). This method replaces
   * {@link getIssuesWithoutEpic}, and it is not deprecated.
   */
  async getIssuesWithoutEpicEnhanced(
    boardId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    return this.requestSoftwareIssues(
      `${this.softwareBaseUrl}/board/${boardId}/epic/none/issue`,
      params,
    );
  }

  /**
   * Gets one page of the issues in a specified epic on a board, with the enhanced
   * (cursor-paginated) software endpoint (B1026). This method replaces {@link getEpicIssues}, and
   * it is not deprecated.
   */
  async getEpicIssuesEnhanced(
    boardId: number,
    epicId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (!Number.isInteger(epicId) || epicId <= 0) {
      throw new ValidationError('epicId must be a positive integer');
    }
    return this.requestSoftwareIssues(
      `${this.softwareBaseUrl}/board/${boardId}/epic/${epicId}/issue`,
      params,
    );
  }

  /**
   * Gets one page of the issues of a sprint on a board, with the enhanced (cursor-paginated)
   * software endpoint (B1027). This method replaces {@link getSprintIssues}, and it is not
   * deprecated.
   */
  async getSprintIssuesEnhanced(
    boardId: number,
    sprintId: number,
    params?: ListSoftwareIssuesParams,
  ): Promise<SoftwareIssueResults> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (!Number.isInteger(sprintId) || sprintId <= 0) {
      throw new ValidationError('sprintId must be a positive integer');
    }
    return this.requestSoftwareIssues(
      `${this.softwareBaseUrl}/board/${boardId}/sprint/${sprintId}/issue`,
      params,
    );
  }

  /**
   * Gets the approximate number of issues in the backlog of a board. The caller can limit the
   * count with JQL.
   */
  async getBacklogApproximateCount(
    boardId: number,
    params?: ApproximateIssueCountParams,
  ): Promise<ApproximateIssueCount> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<ApproximateIssueCount>({
      method: 'GET',
      path: `${this.softwareBaseUrl}/board/${boardId}/backlog/approximate-count`,
      query: params?.jql === undefined ? undefined : { jql: params.jql },
    });
    return response.data;
  }

  /**
   * Gets the approximate number of issues on a board. The caller can limit the count with JQL.
   */
  async getIssueApproximateCount(
    boardId: number,
    params?: ApproximateIssueCountParams,
  ): Promise<ApproximateIssueCount> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<ApproximateIssueCount>({
      method: 'GET',
      path: `${this.softwareBaseUrl}/board/${boardId}/issue/approximate-count`,
      query: params?.jql === undefined ? undefined : { jql: params.jql },
    });
    return response.data;
  }

  /**
   * The shared request builder for the enhanced (JSIS) board issue endpoints.
   * The query parameters `reconcileIssues` and `fields` are `type: array` on the
   * `/rest/software/1.0` issue endpoints. The method puts `name=a&name=b` pairs in the URL path,
   * with one pair for each value. If the method used the scalar `query` object, that object can
   * only put the values together in one CSV value. The server then parses that value as one
   * unknown item, and the filter has no effect (B1049). `expand` is `type: string`, so it stays in
   * the scalar `query` object.
   */
  private async requestSoftwareIssues(
    path: string,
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
    let finalPath = appendRepeatedParams(path, 'reconcileIssues', params?.reconcileIssues);
    finalPath = appendRepeatedParams(finalPath, 'fields', params?.fields);
    const response = await this.transport.request<SoftwareIssueResults>({
      method: 'GET',
      path: finalPath,
      query,
    });
    return response.data;
  }

  /** Gets the property keys of a board (B250). */
  async listProperties(boardId: number): Promise<BoardPropertyKeys> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<BoardPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/properties`,
    });
    return response.data;
  }

  /** Deletes a board property (B251). */
  async deleteProperty(boardId: number, propertyKey: string): Promise<void> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/board/${boardId}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /** Gets a board property (B252). */
  async getProperty(boardId: number, propertyKey: string): Promise<BoardProperty> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    const response = await this.transport.request<BoardProperty>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Sets a board property, or overwrites it (B253). The request body is a JSON value that the
   * caller chooses.
   */
  async setProperty(boardId: number, propertyKey: string, value: unknown): Promise<void> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (typeof propertyKey !== 'string' || propertyKey.length === 0) {
      throw new ValidationError('propertyKey must be a non-empty string');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/board/${boardId}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /** Gets one page of the quick filters of a board (B254). */
  async listQuickFilters(
    boardId: number,
    params?: ListQuickFiltersParams,
  ): Promise<OffsetPaginatedResponse<QuickFilter>> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<OffsetPaginatedResponse<QuickFilter>>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/quickfilter`,
      query,
    });
    return response.data;
  }

  /** Gets the quick filter that has the specified ID (B255). */
  async getQuickFilter(boardId: number, quickFilterId: number): Promise<QuickFilter> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    if (!Number.isInteger(quickFilterId) || quickFilterId <= 0) {
      throw new ValidationError('quickFilterId must be a positive integer');
    }
    const response = await this.transport.request<QuickFilter>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/quickfilter/${quickFilterId}`,
    });
    return response.data;
  }

  /** Gets the reports of a board (B256). */
  async getReports(boardId: number): Promise<BoardReports> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    const response = await this.transport.request<BoardReports>({
      method: 'GET',
      path: `${this.baseUrl}/board/${boardId}/reports`,
    });
    return response.data;
  }

  /**
   * Gets one page of the boards for a filter (B259).
   *
   * Note: the response items in the spec have only `{id, name, self}`. The TypeScript type of the
   * items is `BoardSummary`.
   */
  async listByFilter(
    filterId: number,
    params?: { readonly startAt?: number; readonly maxResults?: number },
  ): Promise<OffsetPaginatedResponse<BoardSummary>> {
    if (!Number.isInteger(filterId) || filterId <= 0) {
      throw new ValidationError('filterId must be a positive integer');
    }
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<BoardSummary>>({
      method: 'GET',
      path: `${this.baseUrl}/board/filter/${filterId}`,
      query,
    });
    return response.data;
  }

  /** Gets each board from all the pages. */
  async *listAll(params?: Omit<ListBoardsParams, 'startAt'>): AsyncGenerator<Board> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.type !== undefined) query['type'] = params.type;
      if (params.name !== undefined) query['name'] = params.name;
      if (params.projectKeyOrId !== undefined) query['projectKeyOrId'] = params.projectKeyOrId;
      if (params.accountIdLocation !== undefined)
        query['accountIdLocation'] = params.accountIdLocation;
      if (params.projectLocation !== undefined) query['projectLocation'] = params.projectLocation;
      if (params.includePrivate !== undefined) query['includePrivate'] = params.includePrivate;
      if (params.negateLocationFiltering !== undefined)
        query['negateLocationFiltering'] = params.negateLocationFiltering;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.filterId !== undefined) query['filterId'] = params.filterId;
    }

    yield* paginateOffset<Board>(
      this.transport,
      appendRepeatedParams(
        `${this.baseUrl}/board`,
        'projectTypeLocation',
        params?.projectTypeLocation,
      ),
      query,
      params?.maxResults,
    );
  }
}
