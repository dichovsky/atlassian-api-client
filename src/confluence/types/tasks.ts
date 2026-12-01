import type { ContentBody } from './common.js';

/**
 * The body-format values that the Confluence v2 task endpoints accept. The type has the same
 * values as `PrimaryBodyRepresentation` in the OpenAPI spec. That enum allows only `storage` and
 * `atlas_doc_format`, not `view` or `raw`.
 */
export type TaskBodyFormat = 'storage' | 'atlas_doc_format';

/** A Confluence task. */
export interface ConfluenceTask {
  readonly id: string;
  readonly localId?: string;
  readonly spaceId?: string;
  readonly pageId?: string;
  readonly blogPostId?: string;
  readonly status: 'incomplete' | 'complete';
  readonly body?: ContentBody;
  readonly createdBy?: string;
  readonly assignedTo?: string;
  readonly completedBy?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly dueAt?: string;
  readonly completedAt?: string;
}

/**
 * The parameters for the requests that get Confluence tasks.
 * The default ID type is numeric. Use `string | number` for filters that include decimal strings
 * that keep all the digits.
 */
export interface ListTasksParams<Id extends string | number = number> {
  readonly 'body-format'?: TaskBodyFormat;
  readonly includeBlankTasks?: boolean;
  readonly status?: 'incomplete' | 'complete';
  /**
   * A filter for task IDs. You can give up to 250 IDs. Give IDs outside the safe-integer range as
   * decimal int64 strings.
   */
  readonly taskId?: readonly Id[];
  /**
   * A filter for space IDs. You can give up to 250 IDs. Give IDs outside the safe-integer range as
   * decimal int64 strings.
   */
  readonly spaceId?: readonly Id[];
  /**
   * A filter for page IDs. You can give up to 250 IDs. Give IDs outside the safe-integer range as
   * decimal int64 strings.
   */
  readonly pageId?: readonly Id[];
  /**
   * A filter for blog post IDs. You can give up to 250 IDs. Give IDs outside the safe-integer
   * range as decimal int64 strings.
   */
  readonly blogPostId?: readonly Id[];
  /**
   * A filter for the account IDs of the users who created the tasks. You can give up to 250 IDs.
   */
  readonly createdBy?: readonly string[];
  /**
   * A filter for the account IDs of the users that the tasks are assigned to. You can give up to
   * 250 IDs.
   */
  readonly assignedTo?: readonly string[];
  /**
   * A filter for the account IDs of the users who completed the tasks. You can give up to 250
   * IDs.
   */
  readonly completedBy?: readonly string[];
  /**
   * The start of the date-time range of when the tasks were created, in epoch milliseconds. The
   * range includes the start.
   */
  readonly createdAtFrom?: number;
  /**
   * The end of the date-time range of when the tasks were created, in epoch milliseconds. The
   * range includes the end.
   */
  readonly createdAtTo?: number;
  /**
   * The start of the date-time range of when the tasks are due, in epoch milliseconds. The range
   * includes the start.
   */
  readonly dueAtFrom?: number;
  /**
   * The end of the date-time range of when the tasks are due, in epoch milliseconds. The range
   * includes the end.
   */
  readonly dueAtTo?: number;
  /**
   * The start of the date-time range of when the tasks were completed, in epoch milliseconds. The
   * range includes the start.
   */
  readonly completedAtFrom?: number;
  /**
   * The end of the date-time range of when the tasks were completed, in epoch milliseconds. The
   * range includes the end.
   */
  readonly completedAtTo?: number;
  readonly cursor?: string;
  readonly limit?: number;
}

/** The parameters of the request that gets one Confluence task. */
export interface GetTaskParams {
  readonly 'body-format'?: TaskBodyFormat;
}

/** The query parameters of the request that updates a Confluence task (`PUT /tasks/{id}`). */
export interface UpdateTaskParams {
  readonly 'body-format'?: TaskBodyFormat;
}

/** The request body of the request that updates a Confluence task. */
export interface UpdateTaskData {
  readonly status: 'incomplete' | 'complete';
}
