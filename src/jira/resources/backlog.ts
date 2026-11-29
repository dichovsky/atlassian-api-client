import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';

/**
 * The optional rank options to move issues to the backlog of a board.
 * The caller can use the options to rank the moved issues relative to an existing issue.
 */
export interface MoveIssuesToBoardOptions {
  /** The key of an issue. The server ranks the moved issues after this issue. */
  readonly rankAfterIssue?: string;
  /** The key of an issue. The server ranks the moved issues before this issue. */
  readonly rankBeforeIssue?: string;
  /** The ID of the custom field that the server uses to rank the issues. */
  readonly rankCustomFieldId?: number;
}

export class BacklogResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Moves issues to the backlog of a specified board (B235).
   * POST /rest/agile/1.0/backlog/{boardId}/issue
   * The response is 204 No Content, or 207 if the request does not fully succeed.
   */
  async moveIssuesToBoard(
    boardId: number,
    issues: readonly string[],
    options?: MoveIssuesToBoardOptions,
  ): Promise<void> {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      throw new ValidationError('boardId must be a positive integer');
    }
    validateIssues(issues);
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/backlog/${boardId}/issue`,
      body: { issues, ...options },
    });
  }

  /**
   * Moves issues to the backlog, with no board scope (B236).
   * POST /rest/agile/1.0/backlog/issue
   * The response is 204 No Content.
   */
  async moveIssues(issues: readonly string[]): Promise<void> {
    validateIssues(issues);
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/backlog/issue`,
      body: { issues },
    });
  }
}

function validateIssues(issues: readonly string[]): void {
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
}
