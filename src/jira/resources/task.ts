import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** A long-running Jira task (TaskProgressBeanObject schema). */
export interface Task {
  readonly id: string;
  readonly self: string;
  readonly description?: string;
  readonly status:
    | 'ENQUEUED'
    | 'RUNNING'
    | 'COMPLETE'
    | 'FAILED'
    | 'CANCEL_REQUESTED'
    | 'CANCELLED'
    | 'DEAD';
  readonly message?: string;
  readonly result?: unknown;
  readonly submittedBy: number;
  readonly progress: number;
  readonly elapsedRuntime: number;
  readonly submitted: number;
  readonly started?: number;
  readonly finished?: number;
  readonly lastUpdate: number;
}

/** The Jira task resource. It has the GET and POST /rest/api/3/task endpoints. */
export class TaskResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the status of the long-running async task that has the specified task ID. Some operations
   * create tasks. For example, a bulk field update creates one.
   */
  async get(taskId: string): Promise<Task> {
    const response = await this.transport.request<Task>({
      method: 'GET',
      path: `${this.baseUrl}/task/${encodePathSegment(taskId)}`,
    });
    return response.data;
  }

  /**
   * Cancels a long-running async task. The task must be in progress. The server cannot cancel a
   * task that is complete.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async cancel(taskId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/task/${encodePathSegment(taskId)}/cancel`,
    });
  }
}
