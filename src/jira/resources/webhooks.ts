import type { Transport } from '../../core/types.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';

/**
 * The name of a Jira webhook event that the spec defines (`Webhook.events` and
 * `WebhookDetails.events`).
 *
 * The spec enum values for the `Webhook` response schema and for the `WebhookDetails` request
 * schema.
 */
export type WebhookEvent =
  | 'jira:issue_created'
  | 'jira:issue_updated'
  | 'jira:issue_deleted'
  | 'comment_created'
  | 'comment_updated'
  | 'comment_deleted'
  | 'issue_property_set'
  | 'issue_property_deleted'
  | 'sprint_created'
  | 'sprint_updated'
  | 'sprint_closed'
  | 'sprint_deleted'
  | 'sprint_started'
  | 'jira:version_released'
  | 'jira:version_unreleased'
  | 'jira:version_created'
  | 'jira:version_moved'
  | 'jira:version_updated'
  | 'jira:version_merged'
  | 'jira:version_deleted';

/**
 * One page of failed webhook deliveries. `GET /rest/api/3/webhook/failed` returns it.
 *
 * Spec: `FailedWebhooks`. The page uses cursor pagination with `next` (a full URL to the next
 * page) as the cursor. There is no `startAt`, `isLast`, or `total`. `maxResults` is the page size.
 */
export interface FailedWebhooks {
  readonly maxResults: number;
  /**
   * The URL to the next page of results. The response has this property only if the request
   * returned one or more results.
   */
  readonly next?: string;
  readonly values: FailedWebhook[];
}

/** A registered Jira webhook that a matching event triggers. Spec: `Webhook`. */
export interface Webhook {
  readonly id: number;
  readonly jqlFilter: string;
  /**
   * The URL that specifies where Jira sends the webhooks. The spec makes this property necessary.
   */
  readonly url: string;
  readonly fieldIdsFilter?: string[];
  readonly issuePropertyKeysFilter?: string[];
  /**
   * The Jira events that trigger the webhook. The `WebhookEvent` type accepts only the spec enum
   * values.
   */
  readonly events: WebhookEvent[];
  /** The date after which Jira no longer sends the webhook (milliseconds since epoch, int64). */
  readonly expirationDate?: number;
}

/**
 * The response of `PUT /rest/api/3/webhook/refresh`.
 * It contains the new expiration timestamp for the refreshed webhooks.
 *
 * Spec: `WebhooksExpirationDate`.
 */
export interface WebhooksExpirationDate {
  /** The expiration date of all the refreshed webhooks (milliseconds since epoch, int64). */
  readonly expirationDate: number;
}

export interface WebhookRegistration {
  readonly jqlFilter: string;
  readonly fieldIdsFilter?: string[];
  readonly issuePropertyKeysFilter?: string[];
  /**
   * The Jira events that trigger the webhook. The `WebhookEvent` type accepts only the spec enum
   * values.
   */
  readonly events: WebhookEvent[];
}

/**
 * The result of one webhook registration (spec `RegisteredWebhook`). It contains the ID of the new
 * webhook, or the errors that give the reasons why the webhook was not registered.
 */
export interface WebhookRegistrationResult {
  readonly createdWebhookId?: number;
  readonly errors?: string[];
}

/** The request body to register one or more Jira webhooks at a URL. */
export interface RegisterWebhookData {
  readonly url: string;
  readonly webhooks: WebhookRegistration[];
}

/** The response to a request that registers webhooks. It lists the result of each registration. */
export interface RegisteredWebhooks {
  readonly webhookRegistrationResult: WebhookRegistrationResult[];
}

/** The query parameters to get one page of the registered Jira webhooks. */
export interface ListWebhooksParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** One failed webhook delivery. GET /rest/api/3/webhook/failed returns it. */
export interface FailedWebhook {
  /** The webhook ID. */
  readonly id: string;
  /** The webhook body. */
  readonly body?: string;
  /** The URL of the webhook. */
  readonly url: string;
  /**
   * The time when the webhook was added to the list of failed webhooks (milliseconds since epoch).
   */
  readonly failureTime: number;
}

export interface ListFailedWebhooksParams {
  readonly maxResults?: number;
  /**
   * The server returns only the webhooks that have a failure time after this timestamp
   * (milliseconds since epoch).
   */
  readonly after?: number;
}

export class WebhooksResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the registered webhooks. This method uses offset pagination. */
  async list(params?: ListWebhooksParams): Promise<OffsetPaginatedResponse<Webhook>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }

    const response = await this.transport.request<OffsetPaginatedResponse<Webhook>>({
      method: 'GET',
      path: `${this.baseUrl}/webhook`,
      query,
    });
    return response.data;
  }

  /** Registers dynamic webhooks. */
  async register(data: RegisterWebhookData): Promise<RegisteredWebhooks> {
    const response = await this.transport.request<RegisteredWebhooks>({
      method: 'POST',
      path: `${this.baseUrl}/webhook`,
      body: data,
    });
    return response.data;
  }

  /** Deletes the webhooks that have the specified IDs. */
  async delete(webhookIds: number[]): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/webhook`,
      body: { webhookIds },
    });
  }

  /**
   * Refreshes the specified webhooks to extend their life. The method returns the new expiration
   * date.
   */
  async refresh(webhookIds: number[]): Promise<WebhooksExpirationDate> {
    const response = await this.transport.request<WebhooksExpirationDate>({
      method: 'PUT',
      path: `${this.baseUrl}/webhook/refresh`,
      body: { webhookIds },
    });
    return response.data;
  }

  /**
   * Gets one page of the failed webhook deliveries. The cursor is a timestamp.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listFailed(params?: ListFailedWebhooksParams): Promise<FailedWebhooks> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.after !== undefined) query['after'] = params.after;

    const response = await this.transport.request<FailedWebhooks>({
      method: 'GET',
      path: `${this.baseUrl}/webhook/failed`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each failed webhook delivery from all the pages. You can filter the deliveries by
   * timestamp.
   *
   * Pagination uses the `after` filter of Atlassian. The filter returns only the webhooks that have
   * a `failureTime` after the value of the filter. If the last failure on a page and the next
   * failure have the same `failureTime`, the generator possibly does not return the next failure.
   * The filter of the server causes this. It is not a bug in the client.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAllFailed(params?: ListFailedWebhooksParams): AsyncGenerator<FailedWebhook> {
    let after = params?.after;
    const maxResults = params?.maxResults;

    for (;;) {
      const page = await this.listFailed({
        ...(maxResults !== undefined && { maxResults }),
        after,
      });
      const values = page.values ?? [];
      for (const item of values) {
        yield item;
      }
      // `FailedWebhooks` has no `isLast`; an empty page signals the end.
      if (values.length === 0) break;
      const last = values[values.length - 1];
      const nextCursor = last?.failureTime;
      // Defensive guard: break if server returns a malformed cursor to avoid an infinite loop.
      if (!Number.isFinite(nextCursor)) break;
      after = nextCursor;
    }
  }
}
