import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type {
  IssueComment,
  ListIssueCommentsParams,
  CreateIssueCommentData,
  UpdateIssueCommentData,
} from '../types.js';
import { validatePageSize } from '../../core/pagination.js';

/** A paginated response that has the comments of an issue. */
export interface IssueCommentsResponse {
  readonly comments: IssueComment[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
}

/** One property key entry that GET /comment/{commentId}/properties returns. */
export interface IssueCommentPropertyKey {
  readonly self: string;
  readonly key: string;
}

/** The response of GET /comment/{commentId}/properties. */
export interface IssueCommentPropertyKeys {
  readonly keys: readonly IssueCommentPropertyKey[];
}

/** One comment property that the caller gets by its key. */
export interface IssueCommentProperty {
  readonly key: string;
  readonly value: unknown;
}

/**
 * The request body for POST /comment/list. It gets many comments with one request, by their IDs.
 */
export interface BulkFetchIssueCommentsData {
  /** The IDs of the comments to get. The maximum is 1000. The Jira API accepts only int64 IDs. */
  readonly ids: readonly number[];
}

/** The query parameters for POST /comment/list. */
export interface BulkFetchIssueCommentsParams {
  /** A comma-separated list of the items to expand (for example `renderedBody,properties`). */
  readonly expand?: string;
}

/** The query parameters for GET and POST /issue/{issueIdOrKey}/comment[/{id}]. */
export interface IssueCommentExpandParams {
  /** The value `renderedBody` makes the server return the comment body as rendered HTML. */
  readonly expand?: string;
}

/** The query parameters for PUT /issue/{issueIdOrKey}/comment/{id}. */
export interface UpdateIssueCommentParams extends IssueCommentExpandParams {
  /** If true, the server notifies the users of the update. The server default is `true`. */
  readonly notifyUsers?: boolean;
  /**
   * If true, the server makes the edit also if the screen security prevents it. Only Connect and
   * Forge apps that have Administer Jira can use this query parameter.
   */
  readonly overrideEditableFlag?: boolean;
}

/** The paginated response of POST /comment/list (`PageBeanComment`). */
export interface BulkFetchIssueCommentsResponse {
  readonly values: readonly IssueComment[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly isLast: boolean;
  readonly self?: string;
  readonly nextPage?: string;
}

/**
 * Validates that `value` is a non-empty string. If the value is not a non-empty string, the
 * function throws `ValidationError`.
 */
function requireNonEmpty(name: string, value: string): void {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`${name} must be a non-empty string`);
  }
}

/**
 * The Jira Issue Comments resource. It gets, creates, updates, and deletes the comments on issues.
 */
export class IssueCommentsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the comments of an issue. */
  async list(
    issueIdOrKey: string,
    params?: ListIssueCommentsParams,
  ): Promise<IssueCommentsResponse> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');

    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.orderBy) query['orderBy'] = params.orderBy;
    if (params?.expand) query['expand'] = params.expand;

    const response = await this.transport.request<IssueCommentsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/comment`,
      query,
    });
    return response.data;
  }

  /** Gets the comment that has the specified ID. */
  async get(
    issueIdOrKey: string,
    commentId: string,
    params?: IssueCommentExpandParams,
  ): Promise<IssueComment> {
    const response = await this.transport.request<IssueComment>({
      method: 'GET',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/comment/${encodePathSegment(commentId)}`,
      query: { expand: params?.expand },
    });
    return response.data;
  }

  /** Creates a comment on an issue. */
  async create(
    issueIdOrKey: string,
    data: CreateIssueCommentData,
    params?: IssueCommentExpandParams,
  ): Promise<IssueComment> {
    const response = await this.transport.request<IssueComment>({
      method: 'POST',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/comment`,
      query: { expand: params?.expand },
      body: data,
    });
    return response.data;
  }

  /** Updates an existing comment. */
  async update(
    issueIdOrKey: string,
    commentId: string,
    data: UpdateIssueCommentData,
    params?: UpdateIssueCommentParams,
  ): Promise<IssueComment> {
    const response = await this.transport.request<IssueComment>({
      method: 'PUT',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/comment/${encodePathSegment(commentId)}`,
      query: {
        notifyUsers: params?.notifyUsers,
        overrideEditableFlag: params?.overrideEditableFlag,
        expand: params?.expand,
      },
      body: data,
    });
    return response.data;
  }

  /** Deletes a comment. */
  async delete(issueIdOrKey: string, commentId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issue/${encodePathSegment(issueIdOrKey)}/comment/${encodePathSegment(commentId)}`,
    });
  }

  /**
   * Gets the property keys of a comment (B356). The route is
   * GET /comment/{commentId}/properties.
   */
  async listProperties(commentId: string): Promise<IssueCommentPropertyKeys> {
    requireNonEmpty('commentId', commentId);
    const response = await this.transport.request<IssueCommentPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/comment/${encodePathSegment(commentId)}/properties`,
    });
    return response.data;
  }

  /**
   * Gets one comment property (B358). The route is
   * GET /comment/{commentId}/properties/{propertyKey}.
   */
  async getProperty(commentId: string, propertyKey: string): Promise<IssueCommentProperty> {
    requireNonEmpty('commentId', commentId);
    requireNonEmpty('propertyKey', propertyKey);
    const response = await this.transport.request<IssueCommentProperty>({
      method: 'GET',
      path: `${this.baseUrl}/comment/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Sets a comment property (B359). If the property exists, the server replaces its value. The
   * value is JSON that has no fixed type. The response status is 200 or 201.
   */
  async setProperty(commentId: string, propertyKey: string, value: unknown): Promise<void> {
    requireNonEmpty('commentId', commentId);
    requireNonEmpty('propertyKey', propertyKey);
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/comment/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /**
   * Deletes a comment property (B357). The route is
   * DELETE /comment/{commentId}/properties/{propertyKey}.
   */
  async deleteProperty(commentId: string, propertyKey: string): Promise<void> {
    requireNonEmpty('commentId', commentId);
    requireNonEmpty('propertyKey', propertyKey);
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/comment/${encodePathSegment(commentId)}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * Gets many comments with one request, by their IDs (B360). The route is POST /comment/list.
   *
   * Returns a `PageBeanComment` page (`values`, `startAt`, `maxResults`, `total`, `isLast`).
   * The maximum is 1000 IDs for each request.
   */
  async bulkFetch(
    data: BulkFetchIssueCommentsData,
    params?: BulkFetchIssueCommentsParams,
  ): Promise<BulkFetchIssueCommentsResponse> {
    if (!Array.isArray(data.ids) || data.ids.length === 0) {
      throw new ValidationError('ids must be a non-empty array');
    }
    if (data.ids.length > 1000) {
      throw new ValidationError('ids cannot exceed 1000 (Atlassian API limit)');
    }
    for (const id of data.ids) {
      // Above 2^53 a number has already lost precision (…993 reads as …992).
      if (!Number.isSafeInteger(id) || id <= 0) {
        throw new ValidationError(
          `ids must contain only positive integers within the safe integer range (at most 2^53 - 1), got: ${id}`,
        );
      }
    }
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<BulkFetchIssueCommentsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/comment/list`,
      query,
      body: { ids: data.ids },
    });
    return response.data;
  }
}
