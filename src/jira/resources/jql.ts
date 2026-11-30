import type { Transport } from '../../core/types.js';
import { validatePageSize } from '../../core/pagination.js';
import { validateInt32 } from '../../core/query.js';

// ── GET /invalid-jqls-access-log (experimental) ──────────────────────────────

/** The avatar URLs of the user in an invalid-JQL audit entry. Spec: `AuditUserAvatarUrls`. */
export interface InvalidJqlAuditUserAvatarUrls {
  readonly '16x16'?: string;
  readonly '24x24'?: string;
  readonly '32x32'?: string;
  readonly '48x48'?: string;
}

/** The user who ran an invalid JQL search. Spec: `AuditUser`. */
export interface InvalidJqlAuditUser {
  readonly accountId?: string;
  readonly active?: boolean;
  readonly avatarUrls?: InvalidJqlAuditUserAvatarUrls;
  readonly displayName?: string;
  readonly key?: string;
  readonly name?: string;
  readonly self?: string;
}

/** One invalid JQL search that Jira can no longer support. Spec: `AuditEntry`. */
export interface InvalidJqlAuditEntry {
  readonly caller?: string;
  readonly createdAt?: string;
  /** The ID of the saved filter, if the JQL came from a filter. */
  readonly filterId?: string;
  readonly jql?: string;
  readonly requestUrl?: string;
  readonly user?: InvalidJqlAuditUser;
  readonly userAgent?: string;
  readonly validationMessage?: string;
}

/** A page of invalid-JQL audit entries with cursor pagination. Spec: `AuditPage`. */
export interface InvalidJqlAuditPage {
  readonly entries?: readonly InvalidJqlAuditEntry[];
  readonly isLast?: boolean;
  readonly nextPageToken?: string;
  readonly nextPageURL?: string;
}

/** The query parameters of GET /rest/api/3/invalid-jqls-access-log. */
export interface GetInvalidJqlAuditEntriesParams {
  /** An external account ID. The server returns only the entries for this account. */
  readonly userAccountId?: string;
  /** The cursor from the `nextPageToken` of a previous response. */
  readonly nextPageToken?: string;
  /**
   * The maximum number of entries in one page. The range is 1-100. The server default is 50.
   */
  readonly maxResults?: number;
}

// ── B588: POST /jql/autocompletedata ─────────────────────────────────────────

export interface SearchAutoCompleteFilter {
  readonly projectIds?: number[];
  readonly includeCollapsedFields?: boolean;
}

// ── B590/B591/B592: JQL function precomputation types ────────────────────────

export interface JqlFunctionPrecomputation {
  readonly id?: string;
  readonly functionKey?: string;
  readonly functionName?: string;
  readonly field?: string;
  readonly operator?: string;
  readonly arguments?: string[];
  readonly value?: string;
  readonly error?: string;
  readonly created?: string;
  readonly updated?: string;
  readonly used?: string;
}

export interface JqlPrecomputationsPage {
  readonly isLast?: boolean;
  readonly maxResults?: number;
  readonly nextPage?: string;
  readonly self?: string;
  readonly startAt?: number;
  readonly total?: number;
  readonly values?: JqlFunctionPrecomputation[];
}

export interface GetPrecomputationsParams {
  readonly functionKey?: string[];
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?: string;
}

export interface JqlFunctionPrecomputationUpdateItem {
  readonly id: string;
  readonly value?: string;
  readonly error?: string;
}

export interface UpdatePrecomputationsData {
  readonly values: JqlFunctionPrecomputationUpdateItem[];
}

export interface UpdatePrecomputationsParams {
  readonly skipNotFoundPrecomputations?: boolean;
}

export interface UpdatePrecomputationsResponse {
  readonly notFoundPrecomputationIDs?: string[];
}

// ── B592: POST /jql/function/computation/search ───────────────────────────────

export interface GetPrecomputationsByIdData {
  readonly precomputationIDs?: string[];
}

export interface GetPrecomputationsByIdParams {
  readonly orderBy?: string;
}

export interface GetPrecomputationsByIdResponse {
  readonly precomputations?: JqlFunctionPrecomputation[];
  readonly notFoundPrecomputationIDs?: string[];
}

// ── B593: POST /jql/match ─────────────────────────────────────────────────────

export interface IssuesAndJqlQueries {
  readonly issueIds: number[];
  readonly jqls: string[];
}

export interface IssueMatchesForJql {
  readonly matchedIssues: number[];
  readonly errors: string[];
}

export interface IssueMatches {
  readonly matches: IssueMatchesForJql[];
}

// ── B595: POST /jql/pdcleaner ─────────────────────────────────────────────────

export interface JqlPersonalDataMigrationRequest {
  readonly queryStrings?: string[];
}

export interface JqlQueryWithUnknownUsers {
  readonly originalQuery?: string;
  readonly convertedQuery?: string;
}

export interface ConvertedJqlQueries {
  readonly queryStrings?: string[];
  readonly queriesWithUnknownUsers?: JqlQueryWithUnknownUsers[];
}

// ─────────────────────────────────────────────────────────────────────────────

/** The autocomplete data to make JQL queries: field names, function names, and reserved words. */
export interface JqlAutocompleteData {
  readonly visibleFieldNames?: JqlAutocompleteField[];
  readonly visibleFunctionNames?: JqlAutocompleteSuggestion[];
  readonly jqlReservedWords?: string[];
}

/**
 * The autocomplete field reference data (`FieldReferenceData` schema).
 *
 * `cfid` is the custom field ID. The spec makes this property optional. `operators_description`
 * is NOT in the spec. It was removed.
 */
export interface JqlAutocompleteField {
  readonly value: string;
  readonly displayName?: string;
  readonly orderable?: string;
  readonly searchable?: string;
  readonly auto?: string;
  readonly deprecated?: string;
  readonly deprecatedSearcherKey?: string;
  readonly types?: string[];
  readonly operators?: string[];
  /** The custom field ID, if the field is a custom field. */
  readonly cfid?: string;
}

/**
 * An autocomplete function suggestion (`FunctionReferenceData` schema).
 *
 * `types` is in the spec. `isAggregate` is NOT in the spec. It was removed.
 */
export interface JqlAutocompleteSuggestion {
  readonly value: string;
  readonly displayName?: string;
  readonly isList?: string;
  /** The data types that the function returns. */
  readonly types?: string[];
  readonly supportsListAndSingleValueOperators?: string;
}

/** The request body to parse one or more JQL query strings. */
export interface ParseJqlQueriesData {
  readonly queries: string[];
  readonly validation?: 'strict' | 'warn' | 'none';
}

/** The response of the JQL parse endpoint. It has the parsed query representations. */
export interface ParsedJqlQueries {
  readonly queries: ParsedJqlQuery[];
}

/**
 * The result of a parsed JQL query (`ParsedJqlQuery` schema).
 *
 * In the spec, `errors` and `warnings` are optional string arrays.
 */
export interface ParsedJqlQuery {
  readonly query: string;
  readonly structure?: Record<string, unknown>;
  readonly errors?: string[];
  /** The list of warning messages. The spec makes this property optional. */
  readonly warnings?: string[];
}

/**
 * A JQL query to sanitize (spec `JqlQueryToSanitize`) for `accountId`. If the query has no account
 * ID, Jira sanitizes the query for an anonymous user.
 */
export interface JqlQueryToSanitize {
  readonly query: string;
  /**
   * Spec `nullable: true`. If the value is `null`, Jira sanitizes the query for an anonymous user.
   * This is the same as no value.
   */
  readonly accountId?: string | null;
}

/**
 * The details of a sanitized JQL query (`SanitizedJqlQuery` schema).
 *
 * `accountId` is optional. It is null if the query is not for a specified user.
 * `errors` has the same structure as the `ErrorCollection` schema. It has `errorMessages`,
 * `errors`, and `status`.
 * `count` is NOT in the spec (`ErrorCollection`). It was removed.
 */
export interface SanitizedJqlQuery {
  readonly initialQuery: string;
  readonly sanitizedQuery?: string;
  /** The account ID of the user for whom Jira sanitized the query. The value can be null. */
  readonly accountId?: string | null;
  readonly errors?: {
    readonly errorMessages?: string[];
    readonly errors?: Record<string, string>;
    /** The HTTP status code of the error. */
    readonly status?: number;
  };
}

/**
 * The request body to sanitize one or more JQL queries. Jira removes personal data from the
 * queries.
 */
export interface SanitizeJqlQueriesData {
  readonly queries: JqlQueryToSanitize[];
}

/** The response of the JQL sanitize endpoint. It has the sanitized query strings. */
export interface SanitizedJqlQueries {
  readonly queries: SanitizedJqlQuery[];
}

/**
 * The query parameters to get field-value suggestions for JQL autocomplete
 * (`GET /jql/autocompletedata/suggestions`).
 *
 * The spec makes all the parameters optional. `fieldName` is NOT required.
 */
export interface JqlSuggestionsParams {
  readonly fieldName?: string;
  readonly fieldValue?: string;
  readonly predicateName?: string;
  readonly predicateValue?: string;
  /**
   * A hint for the number of field or predicate suggestions. The value is a signed 32-bit integer.
   * Jira limits the hint to a maximum of 50. Jira can use its default of 15 and not the hint.
   * @experimental Atlassian marks this parameter as experimental.
   */
  readonly maxResults?: number;
}

/** One field auto-complete suggestion (spec `AutoCompleteSuggestion`). */
export interface JqlSuggestion {
  readonly value: string;
  readonly displayName?: string;
}

/**
 * The field-value suggestions that the JQL field reference suggestions endpoint returns
 * (`AutoCompleteSuggestions` schema).
 *
 * The spec makes `results` optional.
 */
export interface JqlSuggestions {
  readonly results?: JqlSuggestion[];
}

export class JqlResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the autocomplete data for JQL queries. */
  async getAutocompleteData(): Promise<JqlAutocompleteData> {
    const response = await this.transport.request<JqlAutocompleteData>({
      method: 'GET',
      path: `${this.baseUrl}/jql/autocompletedata`,
    });
    return response.data;
  }

  /** Gets the field reference suggestions for JQL autocomplete. */
  async getFieldReferenceSuggestions(params?: JqlSuggestionsParams): Promise<JqlSuggestions> {
    const query: Record<string, string | number> = {};
    if (params?.fieldName !== undefined) query['fieldName'] = params.fieldName;
    if (params?.fieldValue !== undefined) query['fieldValue'] = params.fieldValue;
    if (params?.predicateName !== undefined) query['predicateName'] = params.predicateName;
    if (params?.predicateValue !== undefined) query['predicateValue'] = params.predicateValue;
    if (params?.maxResults !== undefined) {
      query['maxResults'] = validateInt32(params.maxResults, 'maxResults');
    }

    const response = await this.transport.request<JqlSuggestions>({
      method: 'GET',
      path: `${this.baseUrl}/jql/autocompletedata/suggestions`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Parses JQL queries. */
  async parse(data: ParseJqlQueriesData): Promise<ParsedJqlQueries> {
    // `validation` is a required query param (in:query, enum strict/warn/none,
    // default strict) per the Jira v3 spec. The request body schema
    // JqlQueriesToParse contains only { queries } with additionalProperties:false,
    // so `validation` must NOT appear in the body.
    const { validation = 'strict', queries } = data;
    const response = await this.transport.request<ParsedJqlQueries>({
      method: 'POST',
      path: `${this.baseUrl}/jql/parse`,
      query: { validation },
      body: { queries },
    });
    return response.data;
  }

  /**
   * Sanitizes JQL queries. The route is POST /rest/api/3/jql/sanitize.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async sanitize(data: SanitizeJqlQueriesData): Promise<SanitizedJqlQueries> {
    const response = await this.transport.request<SanitizedJqlQueries>({
      method: 'POST',
      path: `${this.baseUrl}/jql/sanitize`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the field reference data (POST). The request can filter the data by project IDs or
   * include collapsed fields. B588
   */
  async getAutocompleteDataPost(filter?: SearchAutoCompleteFilter): Promise<JqlAutocompleteData> {
    const response = await this.transport.request<JqlAutocompleteData>({
      method: 'POST',
      path: `${this.baseUrl}/jql/autocompletedata`,
      body: filter ?? {},
    });
    return response.data;
  }

  /** Gets one page of the precomputations (apps). B590 */
  async getPrecomputations(params?: GetPrecomputationsParams): Promise<JqlPrecomputationsPage> {
    const query: Record<string, string | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = String(params.startAt);
    if (params?.maxResults !== undefined) query['maxResults'] = String(params.maxResults);
    if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;

    // `functionKey` is a repeatable query parameter (`functionKey=a&functionKey=b`,
    // per the spec — `type: array`). Jira parses a comma-joined value as a single
    // (nonexistent) key, so the repeated params are appended to the path; the
    // shared transport `query` map collapses duplicate keys. (See
    // AppResource.deleteDynamicModules / WorkflowSchemeResource for the pattern.)
    let path = `${this.baseUrl}/jql/function/computation`;
    if (params?.functionKey !== undefined && params.functionKey.length > 0) {
      const qs = params.functionKey
        .map((key) => `functionKey=${encodeURIComponent(key)}`)
        .join('&');
      path = `${path}?${qs}`;
    }

    const response = await this.transport.request<JqlPrecomputationsPage>({
      method: 'GET',
      path,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Updates the precomputations (apps). B591 */
  async updatePrecomputations(
    data: UpdatePrecomputationsData,
    params?: UpdatePrecomputationsParams,
  ): Promise<UpdatePrecomputationsResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.skipNotFoundPrecomputations !== undefined)
      query['skipNotFoundPrecomputations'] = String(params.skipNotFoundPrecomputations);

    const response = await this.transport.request<UpdatePrecomputationsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/jql/function/computation`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Gets the precomputations by ID (apps). B592 */
  async getPrecomputationsById(
    data: GetPrecomputationsByIdData,
    params?: GetPrecomputationsByIdParams,
  ): Promise<GetPrecomputationsByIdResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.orderBy !== undefined) query['orderBy'] = params.orderBy;

    const response = await this.transport.request<GetPrecomputationsByIdResponse>({
      method: 'POST',
      path: `${this.baseUrl}/jql/function/computation/search`,
      body: data,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /** Finds which issues match one or more JQL queries. B593 */
  async matchIssues(data: IssuesAndJqlQueries): Promise<IssueMatches> {
    const response = await this.transport.request<IssueMatches>({
      method: 'POST',
      path: `${this.baseUrl}/jql/match`,
      body: data,
    });
    return response.data;
  }

  /** Converts user identifiers to account IDs in JQL queries. B595 */
  async migrateQueries(data: JqlPersonalDataMigrationRequest): Promise<ConvertedJqlQueries> {
    const response = await this.transport.request<ConvertedJqlQueries>({
      method: 'POST',
      path: `${this.baseUrl}/jql/pdcleaner`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets one page of the JQL searches that Jira can no longer support, from the newest to the
   * oldest. Jira keeps them for 3 days.
   * The route is GET /rest/api/3/invalid-jqls-access-log (`getAuditEntries`).
   *
   * @remarks
   * The *Administer Jira* permission is necessary. To get the next page, give the `nextPageToken`
   * of the previous page.
   * `maxResults` must be an integer from 1 to 100. The SDK throws an error if the value is not a
   * positive integer. The server rejects a value that is more than 100.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async getInvalidJqlAuditEntries(
    params?: GetInvalidJqlAuditEntriesParams,
  ): Promise<InvalidJqlAuditPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.userAccountId !== undefined) query['userAccountId'] = params.userAccountId;
    if (params?.nextPageToken !== undefined) query['nextPageToken'] = params.nextPageToken;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<InvalidJqlAuditPage>({
      method: 'GET',
      path: `${this.baseUrl}/invalid-jqls-access-log`,
      query,
    });
    return response.data;
  }
}
