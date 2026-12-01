import type { Transport } from '../../core/types.js';
import { paginateSearch, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { SearchResult, SearchParams, Issue } from '../types.js';
import type { FieldSchema } from './fields.js';

export interface ApproximateCountResult {
  readonly count: number;
}

/** The current GET and POST `/rest/api/3/search/jql` use these parameters. */
export interface JqlSearchParams {
  readonly jql?: string;
  readonly nextPageToken?: string;
  readonly maxResults?: number;
  readonly fields?: string[];
  readonly expand?: string[];
  readonly properties?: string[];
  readonly fieldsByKeys?: boolean;
  /** If true, the current JQL search results include issues from archived projects. */
  readonly includeArchivedProjects?: boolean;
  /**
   * The strong-consistency issue IDs to reconcile with the search results.
   * The maximum is 50. GET and POST /rest/api/3/search/jql accept this property.
   */
  readonly reconcileIssues?: number[];
}

/** Parameters that only the current GET `/rest/api/3/search/jql` accepts. */
export interface JqlSearchGetParams extends JqlSearchParams {
  /**
   * If true, the search fails on the first error and does not return a part of the results.
   * Only GET /rest/api/3/search/jql accepts this property.
   */
  readonly failFast?: boolean;
}

/** Parameters that only the deprecated GET `/rest/api/3/search` accepts. */
export interface LegacySearchGetParams extends SearchParams {
  /** If true, the search fails on the first error that occurs while Jira loads a field. */
  readonly failFast?: boolean;
}

/**
 * The response shape for GET/POST /rest/api/3/search/jql (`SearchAndReconcileResults`).
 * `isLast` shows if this is the last page of results.
 */
export interface JqlSearchResult {
  readonly issues: Issue[];
  readonly nextPageToken?: string;
  readonly isLast?: boolean;
  readonly names?: Record<string, string>;
  readonly schema?: Record<string, FieldSchema>;
  /**
   * Experimental structured warnings that the server returns with the results of a search that
   * does not fail.
   */
  readonly warnings?: SearchWarning[];
}

/** Structured details for a search limit warning. */
export interface SearchWarningLimitDetails {
  readonly actual?: number;
  readonly arguments?: string;
  readonly clause?: string;
  readonly limit?: number;
}

/** Experimental warning that the enhanced search API returns. */
export interface SearchWarning {
  readonly type?: string;
  readonly message?: string;
  readonly details?: SearchWarningLimitDetails;
}

export class SearchResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Searches for issues with the legacy JQL endpoint that uses offset pagination (POST).
   * @deprecated Atlassian will remove `/rest/api/3/search`. Use searchJqlPost().
   */
  async search(params: SearchParams): Promise<SearchResult> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const body: Record<string, unknown> = {
      jql: params.jql,
    };
    if (params.startAt !== undefined) body['startAt'] = params.startAt;
    if (params.maxResults !== undefined) body['maxResults'] = params.maxResults;
    if (params.fields !== undefined) body['fields'] = params.fields;
    // POST `/search` body (`SearchRequestBean.expand`) is `type: array` — send as-is.
    if (params.expand !== undefined) body['expand'] = params.expand;
    if (params.validateQuery !== undefined) body['validateQuery'] = params.validateQuery;
    if (params.properties !== undefined) body['properties'] = params.properties;
    if (params.fieldsByKeys !== undefined) body['fieldsByKeys'] = params.fieldsByKeys;
    const response = await this.transport.request<SearchResult>({
      method: 'POST',
      path: `${this.baseUrl}/search`,
      body,
    });
    return response.data;
  }

  /**
   * Searches for issues with the legacy JQL endpoint that uses offset pagination (GET).
   * @deprecated Atlassian will remove `/rest/api/3/search`. Use searchJqlGet().
   */
  async searchGet(params: LegacySearchGetParams): Promise<SearchResult> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {
      jql: params.jql,
    };
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    // `/search` GET: `fields`/`properties` are `type: array` → repeated params baked into the
    // path; `expand` is `type: string` → comma-joined (B1049).
    if (params.expand !== undefined) query['expand'] = params.expand.join(',');
    if (params.validateQuery !== undefined) query['validateQuery'] = params.validateQuery;
    if (params.fieldsByKeys !== undefined) query['fieldsByKeys'] = params.fieldsByKeys;
    if (params.failFast !== undefined) query['failFast'] = params.failFast;

    let path = appendRepeatedParams(`${this.baseUrl}/search`, 'fields', params.fields);
    path = appendRepeatedParams(path, 'properties', params.properties);
    const response = await this.transport.request<SearchResult>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each issue from all the pages of the legacy search endpoint that uses offset pagination.
   * @deprecated Atlassian will remove `/rest/api/3/search`. Use searchJqlGet/Post to get the pages.
   */
  async *searchAll(params: Omit<SearchParams, 'startAt'>): AsyncGenerator<Issue> {
    const body: Record<string, unknown> = { jql: params.jql };
    if (params.fields !== undefined) body['fields'] = params.fields;
    if (params.expand !== undefined) body['expand'] = params.expand;
    if (params.validateQuery !== undefined) body['validateQuery'] = params.validateQuery;
    if (params.properties !== undefined) body['properties'] = params.properties;
    if (params.fieldsByKeys !== undefined) body['fieldsByKeys'] = params.fieldsByKeys;
    yield* paginateSearch<Issue>(this.transport, `${this.baseUrl}/search`, body, params.maxResults);
  }

  /** Gets the approximate count of the issues that a JQL query finds (POST). B766 */
  async approximateCount(jql: string): Promise<ApproximateCountResult> {
    const response = await this.transport.request<ApproximateCountResult>({
      method: 'POST',
      path: `${this.baseUrl}/search/approximate-count`,
      body: { jql },
    });
    return response.data;
  }

  /** Searches for issues with JQL and cursor pagination (GET). B767 */
  async searchJqlGet(params: JqlSearchGetParams): Promise<JqlSearchResult> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.jql !== undefined) query['jql'] = params.jql;
    if (params.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    // `/search/jql` GET: `fields`/`properties` are `type: array` → repeated
    // params baked into the path; `expand` is `type: string` → CSV (B1049).
    if (params.expand) query['expand'] = params.expand.join(',');
    if (params.fieldsByKeys !== undefined) query['fieldsByKeys'] = params.fieldsByKeys;
    if (params.includeArchivedProjects !== undefined) {
      query['includeArchivedProjects'] = params.includeArchivedProjects;
    }
    if (params.failFast !== undefined) query['failFast'] = params.failFast;
    let path = appendRepeatedParams(`${this.baseUrl}/search/jql`, 'fields', params.fields);
    path = appendRepeatedParams(path, 'properties', params.properties);
    // `reconcileIssues` is `type: array` → repeated params baked into the path.
    path = appendRepeatedParams(path, 'reconcileIssues', params.reconcileIssues?.map(String));
    const response = await this.transport.request<JqlSearchResult>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Searches for issues with JQL and cursor pagination (POST). B768 */
  async searchJqlPost(params: JqlSearchParams): Promise<JqlSearchResult> {
    if (params.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const body: Record<string, unknown> = {};
    if (params.jql !== undefined) body['jql'] = params.jql;
    if (params.nextPageToken !== undefined) body['nextPageToken'] = params.nextPageToken;
    if (params.maxResults !== undefined) body['maxResults'] = params.maxResults;
    if (params.fields) body['fields'] = params.fields;
    // `expand` is the one array-shaped param the /search/jql POST body
    // (SearchAndReconcileRequestBean) defines as a comma-delimited STRING,
    // not an array — unlike `fields`/`properties`. Mirror `searchJqlGet`.
    if (params.expand) body['expand'] = params.expand.join(',');
    if (params.properties) body['properties'] = params.properties;
    if (params.fieldsByKeys !== undefined) body['fieldsByKeys'] = params.fieldsByKeys;
    if (params.includeArchivedProjects !== undefined) {
      body['includeArchivedProjects'] = params.includeArchivedProjects;
    }
    // `reconcileIssues` is `type: array` in POST body — send as array directly.
    if (params.reconcileIssues) body['reconcileIssues'] = params.reconcileIssues;
    const response = await this.transport.request<JqlSearchResult>({
      method: 'POST',
      path: `${this.baseUrl}/search/jql`,
      body,
    });
    return response.data;
  }
}
