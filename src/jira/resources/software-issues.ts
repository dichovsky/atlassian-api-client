import type { BoardIssue } from './boards.js';

/**
 * One page of issues that the Jira Software "enhanced" (JSIS) issue-search endpoints return, for
 * example the board backlog and the board issues.
 *
 * The deprecated agile (`/rest/agile/1.0`) board listings use offset pagination. These endpoints
 * use opaque cursor pagination. Each request returns one page and a `nextPageToken`. To get the
 * next page, send that cursor as `nextPageToken` in the next request. If `isLast` is true or the
 * cursor is missing, the page is the last page.
 */
export interface SoftwareIssueResults {
  /** The issues on this page. */
  readonly issues: readonly BoardIssue[];
  /**
   * The cursor for the next page. If the page is the last page or the only page, the cursor is
   * missing, or the server sends `null`.
   */
  readonly nextPageToken?: string;
  /** If true, this page is the last page. */
  readonly isLast?: boolean;
  /** The expand options that gave more information in the response. */
  readonly expand?: string;
  /** The ID and the name of each field in the search results. */
  readonly names?: Record<string, string>;
  /** The schema that gives the field types in the search results. */
  readonly schema?: Record<string, unknown>;
  /** The warning messages about the JQL query. */
  readonly warningMessages?: readonly string[];
}

/**
 * The query parameters of the Jira Software "enhanced" (JSIS) issue-search endpoints. These
 * endpoints use cursor pagination and the same query parameters.
 *
 * The board backlog, board issue, epic, and sprint listings all use this type. It is also for use
 * by future software endpoints. It has no property that only one path uses.
 */
export interface ListSoftwareIssuesParams {
  /** The opaque cursor that the response for the previous page returned. */
  readonly nextPageToken?: string;
  /** The maximum number of issues that the server returns for each page. */
  readonly maxResults?: number;
  /** A JQL fragment that adds a filter on the issues. */
  readonly jql?: string;
  /**
   * The names of the fields to include in each issue that the server returns. In the spec,
   * `fields` is `type: array` for the `/rest/software/1.0` issue endpoints. The SDK sends one
   * query parameter for each value, `fields=a&fields=b`. It does not send one CSV value (B1049).
   */
  readonly fields?: readonly string[];
  /**
   * The IDs of the issues to reconcile strongly before the search runs. This forces Jira to make a
   * new index of these issues. The SDK sends one `reconcileIssues` query parameter for each ID.
   */
  readonly reconcileIssues?: readonly number[];
  /** The expand options that add more information to the issues. */
  readonly expand?: string;
  /** If false, the server does not validate the JQL query. */
  readonly validateQuery?: boolean;
}
