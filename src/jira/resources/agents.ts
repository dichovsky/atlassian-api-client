import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';

/** The maximum number of invocations or issues in one bulk agent-session request. */
const MAX_BULK_AGENT_ITEMS = 50;

/** One agent-session invocation for an issue. Spec: `BulkAgentSessionInvocation`. */
export interface BulkAgentSessionInvocation {
  /** The ID of the Rovo agent. */
  readonly agentId: string;
  /** The numeric ID of the issue, as a string. */
  readonly issueId: string;
  /** A UUID for the item. Each item in the request must have a different UUID. */
  readonly requestId: string;
  /** An optional prompt for this invocation. */
  readonly userPrompt?: string | null;
}

/**
 * The request body of POST /agents/bulk/invoke/batch.
 * Spec: `BulkStartAgentSessionsBatchRequest`.
 */
export interface StartAgentSessionsBatchData {
  /** A UUID that the caller gives. */
  readonly clientMutationId: string;
  /** Between 1 and 50 invocations. */
  readonly invocations: readonly BulkAgentSessionInvocation[];
}

/**
 * The request body of POST /agents/bulk/invoke/uniform.
 * Spec: `BulkStartUniformAgentSessionsRequest`.
 */
export interface StartAgentSessionsUniformData {
  /** The ID of the Rovo agent. */
  readonly agentId: string;
  /** A UUID that the caller gives. */
  readonly clientMutationId: string;
  /** Between 1 and 50 numeric issue-ID strings. Each string must be different. */
  readonly issueIds: readonly string[];
  /** An optional prompt for each issue. The prompt is the same for all the issues. */
  readonly userPrompt?: string | null;
}

/** The outcome code of one item. Spec: `BulkAgentSessionOutcome.result`. */
export type BulkAgentSessionResult =
  | 'STARTED'
  | 'ALREADY_STARTED'
  | 'FAILED'
  | 'RATE_LIMITED'
  | 'IN_DOUBT';

/** The error for one item, in an HTTP 200 response. Spec: `BulkAgentSessionItemError`. */
export interface BulkAgentSessionItemError {
  readonly message?: string;
  /** The HTTP status code. */
  readonly statusCode?: number;
  /** The error type, for example `AGENT_NOT_FOUND`, `ISSUE_NOT_FOUND`, or `RATE_LIMITED`. */
  readonly type?: string;
}

/** The start outcome for one invocation. Spec: `BulkAgentSessionOutcome`. */
export interface BulkAgentSessionOutcome {
  readonly agentId?: string;
  /** The conversation ID. It is only for the `STARTED` and `ALREADY_STARTED` results. */
  readonly conversationId?: string | null;
  readonly error?: BulkAgentSessionItemError | null;
  readonly issueId?: string;
  /**
   * The `requestId` of the item for a batch request. For a uniform request, the value is the shared
   * `clientMutationId`.
   */
  readonly requestId?: string;
  readonly result?: BulkAgentSessionResult;
}

/**
 * The outcomes of the session starts. They do not show that the agent completed its work.
 * Spec: `BulkAgentSessionsResponse`.
 *
 * @remarks
 * `success` is true if `startedCount` or `alreadyStartedCount` is more than 0. It does not show
 * that all the items have a satisfactory outcome. Examine `results`.
 */
export interface BulkAgentSessionsResponse {
  readonly alreadyStartedCount?: number;
  /** The number of FAILED and IN_DOUBT items. */
  readonly failedCount?: number;
  readonly rateLimitedCount?: number;
  /** One outcome for each item in the request. */
  readonly results?: readonly BulkAgentSessionOutcome[];
  readonly startedCount?: number;
  readonly success?: boolean;
}

function assertItemCount(count: number, field: string): void {
  if (count < 1 || count > MAX_BULK_AGENT_ITEMS) {
    throw new ValidationError(
      `${field} must contain between 1 and ${MAX_BULK_AGENT_ITEMS} items (got ${count})`,
    );
  }
}

/**
 * The resource for Jira agents. It starts Rovo agent sessions in bulk on issues
 * (`/rest/api/3/agents/bulk/invoke/*`).
 *
 * @remarks
 * **EXPERIMENTAL:** Atlassian marks the two operations `x-experimental`. The caller must have the
 * global *Bulk change* permission and the Browse Projects permission on each target issue.
 * The two requests return the outcomes of the session starts in the response. The work of the agent
 * continues asynchronously. If an item fails, the server reports the failure in a 200 response.
 */
export class AgentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * POST /rest/api/3/agents/bulk/invoke/batch starts agent sessions for a batch of issues
   * (`startBatch`). Each invocation has an agent and an optional prompt.
   *
   * @throws ValidationError when `invocations` has less than 1 item or more than 50 items.
   * @experimental Atlassian marks this operation as experimental.
   */
  async startBatch(data: StartAgentSessionsBatchData): Promise<BulkAgentSessionsResponse> {
    // `?.` because CLI `--body` JSON and JS callers reach here unchecked.
    assertItemCount(data.invocations?.length ?? 0, 'invocations');
    const response = await this.transport.request<BulkAgentSessionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/agents/bulk/invoke/batch`,
      body: data,
    });
    return response.data;
  }

  /**
   * POST /rest/api/3/agents/bulk/invoke/uniform starts the same agent on 1-50 issues
   * (`startUniform`). All the issues have the same optional prompt.
   *
   * @throws ValidationError when `issueIds` has less than 1 item or more than 50 items.
   * @experimental Atlassian marks this operation as experimental.
   */
  async startUniform(data: StartAgentSessionsUniformData): Promise<BulkAgentSessionsResponse> {
    assertItemCount(data.issueIds?.length ?? 0, 'issueIds');
    const response = await this.transport.request<BulkAgentSessionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/agents/bulk/invoke/uniform`,
      body: data,
    });
    return response.data;
  }
}
