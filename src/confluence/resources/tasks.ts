import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import { nonEmptyQuery, validateInt64Ids } from './query.js';
import type {
  ConfluenceTask,
  ListTasksParams,
  GetTaskParams,
  UpdateTaskData,
  UpdateTaskParams,
} from '../types/tasks.js';

type TaskFilters = ListTasksParams<string | number>;

type Query = Record<string, string | number | boolean | undefined>;

/**
 * Changes the camelCase `ListTasksParams` filters to the kebab-case query parameters that the
 * Confluence v2 `GET /tasks` endpoint expects. The server ignores the camelCase names (`spaceId`,
 * `pageId`, and others) and returns no error. Then it returns tasks from all the spaces and pages
 * and not from the requested ones. A key that is in the request format (`body-format`, `status`,
 * `cursor`, `limit`) does not change.
 *
 * The array parameters are `task-id`, `space-id`, `page-id`, `blogpost-id`, `created-by`,
 * `assigned-to`, and `completed-by`. The function puts them in the URL path, with one query
 * parameter for each value, with {@link appendRepeatedParams}. A scalar query object collapses
 * duplicate keys. It keeps one value and drops the other values without an error.
 */
function buildTasksQuery(
  basePath: string,
  params?: TaskFilters,
): { path: string; query: Query | undefined } {
  if (params === undefined) return { path: basePath, query: undefined };
  const {
    includeBlankTasks,
    taskId,
    spaceId,
    pageId,
    blogPostId,
    createdBy,
    assignedTo,
    completedBy,
    createdAtFrom,
    createdAtTo,
    dueAtFrom,
    dueAtTo,
    completedAtFrom,
    completedAtTo,
    ...rest
  } = params;
  const query: Query = { ...rest };
  if (includeBlankTasks !== undefined) query['include-blank-tasks'] = includeBlankTasks;
  if (createdAtFrom !== undefined) query['created-at-from'] = createdAtFrom;
  if (createdAtTo !== undefined) query['created-at-to'] = createdAtTo;
  if (dueAtFrom !== undefined) query['due-at-from'] = dueAtFrom;
  if (dueAtTo !== undefined) query['due-at-to'] = dueAtTo;
  if (completedAtFrom !== undefined) query['completed-at-from'] = completedAtFrom;
  if (completedAtTo !== undefined) query['completed-at-to'] = completedAtTo;

  validateInt64Ids('task-id', taskId);
  validateInt64Ids('space-id', spaceId);
  validateInt64Ids('page-id', pageId);
  validateInt64Ids('blogpost-id', blogPostId);

  // Array-typed params: bake into the path as repeated segments.
  let path = appendRepeatedParams(basePath, 'task-id', taskId);
  path = appendRepeatedParams(path, 'space-id', spaceId);
  path = appendRepeatedParams(path, 'page-id', pageId);
  path = appendRepeatedParams(path, 'blogpost-id', blogPostId);
  path = appendRepeatedParams(path, 'created-by', createdBy);
  path = appendRepeatedParams(path, 'assigned-to', assignedTo);
  path = appendRepeatedParams(path, 'completed-by', completedBy);

  return { path, query: nonEmptyQuery(query) };
}

export class TasksResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of tasks. The caller can give optional filters. */
  list(params?: TaskFilters): Promise<CursorPaginatedResponse<ConfluenceTask>>;
  // oxlint-disable-next-line typescript/unified-signatures -- Parameters<> must retain numeric IDs.
  list(params?: ListTasksParams): Promise<CursorPaginatedResponse<ConfluenceTask>>;
  async list(params?: TaskFilters): Promise<CursorPaginatedResponse<ConfluenceTask>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const basePath = `${this.baseUrl}/tasks`;
    const { path, query } = buildTasksQuery(basePath, params);
    const response = await this.transport.request<CursorPaginatedResponse<ConfluenceTask>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets the task that has the specified ID. */
  async get(id: string, params?: GetTaskParams): Promise<ConfluenceTask> {
    const response = await this.transport.request<ConfluenceTask>({
      method: 'GET',
      path: `${this.baseUrl}/tasks/${encodePathSegment(id)}`,
      query: params as Record<string, string | number | boolean | undefined>,
    });
    return response.data;
  }

  /** Updates the task that has the specified ID. */
  async update(
    id: string,
    data: UpdateTaskData,
    params?: UpdateTaskParams,
  ): Promise<ConfluenceTask> {
    const response = await this.transport.request<ConfluenceTask>({
      method: 'PUT',
      path: `${this.baseUrl}/tasks/${encodePathSegment(id)}`,
      query: params as Record<string, string | number | boolean | undefined>,
      body: data,
    });
    return response.data;
  }

  /** Gets each task from all the pages. */
  listAll(params?: Omit<TaskFilters, 'cursor'>): AsyncGenerator<ConfluenceTask>;
  // oxlint-disable-next-line typescript/unified-signatures -- Parameters<> must retain numeric IDs.
  listAll(params?: Omit<ListTasksParams, 'cursor'>): AsyncGenerator<ConfluenceTask>;
  async *listAll(params?: Omit<TaskFilters, 'cursor'>): AsyncGenerator<ConfluenceTask> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const basePath = `${this.baseUrl}/tasks`;
    const { path, query } = buildTasksQuery(basePath, params);
    yield* paginateCursor<ConfluenceTask>(this.transport, path, query);
  }
}
