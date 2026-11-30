import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * A Jira notification event. The server returns it in the events of a notification scheme.
 * It has the full event data that the read endpoints return.
 */
export interface NotificationEventRef {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  /** The template event, if this event is a custom event that is made from a standard event. */
  readonly templateEvent?: NotificationEventRef;
}

/**
 * One notification target in an event of a notification scheme. The read endpoints return it
 * (`EventNotification` in the spec).
 *
 * `notificationType` identifies the type of the recipient, for example `CurrentAssignee`,
 * `Group`, `User`, `ProjectLead`, or `EmailAddress`. `parameter` is the value for this type, for
 * example a group name, an accountId, or an email address.
 */
export interface NotificationSchemeNotification {
  /** The ID of the notification. Spec: integer. */
  readonly id?: number;
  readonly notificationType?: string;
  readonly parameter?: string;
  /**
   * The identifier for `notificationType`. The spec recommends that you use this property and not
   * `parameter`.
   */
  readonly recipient?: string;
  readonly emailAddress?: string;
  readonly expand?: string;
  /** The specified group (when `notificationType` is `Group` or `GroupCustomField`). */
  readonly group?: {
    readonly name?: string;
    readonly groupId?: string | null;
    readonly self?: string;
  };
  /** The specified user (when `notificationType` is `User`). */
  readonly user?: {
    readonly accountId?: string;
    readonly displayName?: string;
    readonly active?: boolean;
    readonly self?: string;
    readonly accountType?: string;
    readonly emailAddress?: string;
  };
  /** The specified project role (when `notificationType` is `ProjectRole`). */
  readonly projectRole?: {
    readonly id?: number;
    readonly name?: string;
    readonly self?: string;
    readonly description?: string;
  };
  /** The custom user or group field (when `notificationType` is `UserCustomField` or `GroupCustomField`). */
  readonly field?: {
    readonly id?: string;
    readonly key?: string;
    readonly name?: string;
    readonly custom?: boolean;
    readonly navigable?: boolean;
  };
}

/**
 * A `(event, notifications[])` mapping in a notification scheme. `event.id` identifies the Jira
 * event that causes this notification list, for example issue created or issue updated.
 * `NotificationScheme.id` identifies the notification scheme.
 */
export interface NotificationSchemeEvent {
  readonly event: NotificationEventRef;
  readonly notifications: NotificationSchemeNotification[];
}

/** A Jira notification scheme. */
export interface NotificationScheme {
  readonly id?: string;
  readonly self?: string;
  readonly name: string;
  readonly description?: string;
  readonly expand?: string;
  readonly notificationSchemeEvents?: NotificationSchemeEvent[];
  readonly scope?: {
    /** Spec: enum `PROJECT | TEMPLATE`. */
    readonly type?: 'PROJECT' | 'TEMPLATE';
    readonly project?: {
      readonly id?: string;
      readonly key?: string;
      readonly name?: string;
    };
  };
  readonly projects?: string[];
}

/** The query parameters of GET /rest/api/3/notificationscheme. */
export interface ListNotificationSchemesParams {
  /** The offset for pagination. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of schemes on each page. The default is 50. */
  readonly maxResults?: number;
  /** A filter by scheme IDs. */
  readonly id?: string[];
  /** A filter by the IDs of the projects that the scheme is assigned to. */
  readonly projectId?: string[];
  /** The expand values, for example `notificationSchemeEvents` or `all`. */
  readonly expand?: string;
  /** If true, the server returns only the default notification scheme. */
  readonly onlyDefault?: boolean;
}

/** The query parameters of GET /rest/api/3/notificationscheme/{id}. */
export interface GetNotificationSchemeParams {
  readonly expand?: string;
}

/**
 * One notification entry for the request bodies of write requests (create/addNotifications).
 * Spec: `NotificationSchemeNotificationDetails`. A write request accepts only `notificationType`
 * and `parameter`. All other `EventNotification` fields are read-only.
 */
export interface NotificationSchemeNotificationWrite {
  /**
   * The notification type, for example `CurrentAssignee`, `Group`, or `User`. Jira Cloud
   * no longer supports `EmailAddress` (CHANGE-1031).
   */
  readonly notificationType: string;
  /** The value for the specified notification type. */
  readonly parameter?: string;
}

/**
 * A `(event, notifications[])` write entry for the create/addNotifications request bodies.
 * Spec: `NotificationSchemeEventDetails`. In the spec, `event` is `{id: string}` and
 * `notifications` is `NotificationSchemeNotificationDetails[]`.
 */
export interface NotificationSchemeEventWrite {
  /** The event that causes this notification list. A write request accepts only `id`. */
  readonly event: { readonly id: string };
  readonly notifications: NotificationSchemeNotificationWrite[];
}

/** The request body of POST /rest/api/3/notificationscheme. */
export interface CreateNotificationSchemeData {
  readonly name: string;
  readonly description?: string;
  readonly notificationSchemeEvents?: NotificationSchemeEventWrite[];
}

/** The request body of PUT /rest/api/3/notificationscheme/{id}. */
export interface UpdateNotificationSchemeData {
  readonly name?: string;
  readonly description?: string;
}

/** The request body of PUT /rest/api/3/notificationscheme/{id}/notification. */
export interface AddNotificationsData {
  readonly notificationSchemeEvents: NotificationSchemeEventWrite[];
}

/** The response body of POST /rest/api/3/notificationscheme. */
export interface CreatedNotificationScheme {
  readonly id: string;
}

/** An association entry that GET /rest/api/3/notificationscheme/project returns. */
export interface NotificationSchemeProjectAssociation {
  readonly notificationSchemeId: string;
  readonly projectId: string;
}

/** The query parameters of GET /rest/api/3/notificationscheme/project. */
export interface ListNotificationSchemeProjectsParams {
  /** The offset for pagination. The default is 0. */
  readonly startAt?: number;
  /** The maximum number of items on each page. The default is 50. */
  readonly maxResults?: number;
  /** A filter by notification scheme IDs. */
  readonly notificationSchemeId?: string[];
  /** A filter by project IDs. */
  readonly projectId?: string[];
}

/**
 * The Jira Notification Schemes resource (B605-B612).
 *
 * It has the resource methods for all the `/rest/api/3/notificationscheme` endpoints. They get
 * pages of schemes, and create, get, update, and delete a scheme. They also add and remove
 * notifications and get the project associations.
 */
export class NotificationSchemeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B605: Gets one page of notification schemes. The method uses offset pagination.
   * GET /rest/api/3/notificationscheme
   */
  async list(
    params?: ListNotificationSchemesParams,
  ): Promise<OffsetPaginatedResponse<NotificationScheme>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<NotificationScheme>>({
      method: 'GET',
      path: buildListPath(`${this.baseUrl}/notificationscheme`, params),
      query,
    });
    return response.data;
  }

  /**
   * B605: Gets each notification scheme from all the pages. The generator calls
   * {@link paginateOffset} to get the pages.
   */
  async *listAll(
    params?: Omit<ListNotificationSchemesParams, 'startAt'>,
  ): AsyncGenerator<NotificationScheme> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildListQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<NotificationScheme>(
      this.transport,
      buildListPath(`${this.baseUrl}/notificationscheme`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B606: Creates a notification scheme.
   * POST /rest/api/3/notificationscheme
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async create(data: CreateNotificationSchemeData): Promise<CreatedNotificationScheme> {
    const body: Record<string, unknown> = { name: data.name };
    if (data.description !== undefined) body['description'] = data.description;
    if (data.notificationSchemeEvents !== undefined) {
      body['notificationSchemeEvents'] = data.notificationSchemeEvents;
    }
    const response = await this.transport.request<CreatedNotificationScheme>({
      method: 'POST',
      path: `${this.baseUrl}/notificationscheme`,
      body,
    });
    return response.data;
  }

  /**
   * B607: Gets the notification scheme that has the specified ID.
   * GET /rest/api/3/notificationscheme/{id}
   */
  async get(id: string, params?: GetNotificationSchemeParams): Promise<NotificationScheme> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<NotificationScheme>({
      method: 'GET',
      path: `${this.baseUrl}/notificationscheme/${encodePathSegment(id)}`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B608: Updates a notification scheme. The method returns void (204 No Content).
   * PUT /rest/api/3/notificationscheme/{id}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async update(id: string, data: UpdateNotificationSchemeData): Promise<void> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.description !== undefined) body['description'] = data.description;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/notificationscheme/${encodePathSegment(id)}`,
      body,
    });
  }

  /**
   * B609: Adds notifications to a notification scheme. The method returns void (204).
   * PUT /rest/api/3/notificationscheme/{id}/notification
   */
  async addNotifications(id: string, data: AddNotificationsData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/notificationscheme/${encodePathSegment(id)}/notification`,
      body: { notificationSchemeEvents: data.notificationSchemeEvents },
    });
  }

  /**
   * B610: Deletes a notification scheme.
   * DELETE /rest/api/3/notificationscheme/{notificationSchemeId}
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async delete(notificationSchemeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/notificationscheme/${encodePathSegment(notificationSchemeId)}`,
    });
  }

  /**
   * B611: Removes one notification from a notification scheme.
   * DELETE /rest/api/3/notificationscheme/{notificationSchemeId}/notification/{notificationId}
   */
  async removeNotification(notificationSchemeId: string, notificationId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/notificationscheme/${encodePathSegment(notificationSchemeId)}/notification/${encodePathSegment(notificationId)}`,
    });
  }

  /**
   * B612: Gets one page of the projects that use the specified notification schemes.
   * GET /rest/api/3/notificationscheme/project
   */
  async listProjects(
    params?: ListNotificationSchemeProjectsParams,
  ): Promise<OffsetPaginatedResponse<NotificationSchemeProjectAssociation>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectQuery(params);
    const response = await this.transport.request<
      OffsetPaginatedResponse<NotificationSchemeProjectAssociation>
    >({
      method: 'GET',
      path: buildProjectPath(`${this.baseUrl}/notificationscheme/project`, params),
      query,
    });
    return response.data;
  }

  /**
   * B612: Gets each project-scheme association from all the pages. The generator calls
   * {@link paginateOffset} to get the pages.
   */
  async *listProjectsAll(
    params?: Omit<ListNotificationSchemeProjectsParams, 'startAt'>,
  ): AsyncGenerator<NotificationSchemeProjectAssociation> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildProjectQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<NotificationSchemeProjectAssociation>(
      this.transport,
      buildProjectPath(`${this.baseUrl}/notificationscheme/project`, params),
      query,
      params?.maxResults,
    );
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildListQuery(
  params: ListNotificationSchemesParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `id` and `projectId` are `type: array` query params, emitted as repeated
  // params via `buildListPath` (not CSV-joined into the scalar query bag).
  if (params?.expand !== undefined) query['expand'] = params.expand;
  if (params?.onlyDefault !== undefined) query['onlyDefault'] = params.onlyDefault;
  return query;
}

/**
 * Appends the `id` and `projectId` (`type: array`) parameters to a scheme-list path. The function
 * adds one query parameter for each value.
 */
function buildListPath(
  basePath: string,
  params: ListNotificationSchemesParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'id', params?.id);
  path = appendRepeatedParams(path, 'projectId', params?.projectId);
  return path;
}

function buildProjectQuery(
  params: ListNotificationSchemeProjectsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `notificationSchemeId` and `projectId` are `type: array` query params,
  // emitted as repeated params built into the path (not CSV-joined here).
  return query;
}

/**
 * Appends the `notificationSchemeId` and `projectId` (`type: array`) parameters to the
 * project-list path. The function adds one query parameter for each value.
 */
function buildProjectPath(
  basePath: string,
  params: ListNotificationSchemeProjectsParams | undefined,
): string {
  let path = appendRepeatedParams(basePath, 'notificationSchemeId', params?.notificationSchemeId);
  path = appendRepeatedParams(path, 'projectId', params?.projectId);
  return path;
}
