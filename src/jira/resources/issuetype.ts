import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { IssueType } from '../types.js';

/** The request body to create an issue type (POST /issuetype). */
export interface CreateIssueTypeData {
  readonly name: string;
  readonly description?: string;
  /**
   * The type of the issue type.
   * - `subtask`: a standard subtask issue type
   * - `standard`: a standard issue type that is not a subtask
   *
   * @deprecated Jira marks this property as deprecated. Use `hierarchyLevel`. Jira continues to
   * accept this property, so code that uses it continues to operate.
   */
  readonly type?: 'subtask' | 'standard';
  /**
   * The hierarchy level. Use `-1` for sub-tasks and `0` for standard issue types.
   * The custom levels above 0 are for Premium/Enterprise only.
   */
  readonly hierarchyLevel?: number;
}

/** The request body to update an issue type (PUT /issuetype/{id}). */
export interface UpdateIssueTypeData {
  readonly name?: string;
  readonly description?: string;
  /** The ID of the avatar to give to the issue type. */
  readonly avatarId?: number;
}

/** The response of POST /issuetype/{id}/avatar2. It has the updated data about the avatar. */
export interface IssueTypeAvatar {
  readonly id: string;
  readonly isSystemAvatar: boolean;
  readonly isSelected: boolean;
  readonly isDeletable: boolean;
  readonly fileName?: string;
  readonly urls?: Record<string, string>;
}

/** The query parameters of POST /issuetype/{id}/avatar2. They set the crop region of the avatar. */
export interface LoadIssueTypeAvatarParams {
  /** The X coordinate of the top-left corner of the crop region. */
  readonly x?: number;
  /** The Y coordinate of the top-left corner of the crop region. */
  readonly y?: number;
  /** The length of each side of the crop region. The crop region is a square. */
  readonly size: number;
}

/** One property key entry that GET /issuetype/{issueTypeId}/properties returns. */
export interface IssueTypePropertyKey {
  readonly self: string;
  readonly key: string;
}

/** The response of GET /issuetype/{issueTypeId}/properties. */
export interface IssueTypePropertyKeys {
  readonly keys: readonly IssueTypePropertyKey[];
}

/** One issue type property that a request gets by its key. */
export interface IssueTypeProperty {
  readonly key: string;
  readonly value: unknown;
}

/** The issue types of one project, as GET /issuetype/project returns them. */
export type IssueTypesForProject = readonly IssueType[];

/** The query parameters of GET /issuetype/project. */
export interface ListIssueTypesForProjectParams {
  /**
   * The hierarchy level filter. The values are `-1` for subtask, `0` for base, and `1` for epic.
   */
  readonly level?: number;
}

/** Makes sure that `value` is a non-empty string. Throws `ValidationError` if it is not. */
function requireNonEmpty(name: string, value: string): void {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`${name} must be a non-empty string`);
  }
}

/**
 * The singular resource for Jira issue types. It has the resource methods that create, update, and
 * delete an issue type with `/rest/api/3/issuetype`. It also has the resource methods for the
 * sub-resources of an issue type: alternatives, avatar2, properties, and the issue types of a
 * project. The bulk-list `IssueTypesResource` does not have these resource methods (B556-B565).
 */
export class IssueTypeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Creates a new issue type (B556). The route is POST /issuetype. */
  async create(data: CreateIssueTypeData): Promise<IssueType> {
    requireNonEmpty('name', data.name);
    const response = await this.transport.request<IssueType>({
      method: 'POST',
      path: `${this.baseUrl}/issuetype`,
      body: data,
    });
    return response.data;
  }

  /** Deletes an issue type (B557). The route is DELETE /issuetype/{id}. */
  async delete(id: string, alternativeIssueTypeId?: string): Promise<void> {
    requireNonEmpty('id', id);
    const query: Record<string, string> = {};
    if (alternativeIssueTypeId !== undefined) {
      requireNonEmpty('alternativeIssueTypeId', alternativeIssueTypeId);
      query['alternativeIssueTypeId'] = alternativeIssueTypeId;
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(id)}`,
      query,
    });
  }

  /** Updates an issue type (B558). The route is PUT /issuetype/{id}. */
  async update(id: string, data: UpdateIssueTypeData): Promise<IssueType> {
    requireNonEmpty('id', id);
    const response = await this.transport.request<IssueType>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(id)}`,
      body: data,
    });
    return response.data;
  }

  /** Gets the issue types that can replace the given issue type (B559). */
  async listAlternatives(id: string): Promise<IssueType[]> {
    requireNonEmpty('id', id);
    const response = await this.transport.request<IssueType[]>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(id)}/alternatives`,
    });
    return response.data;
  }

  /**
   * Uploads (loads) a new avatar for an issue type (B560). The route is
   * POST /issuetype/{id}/avatar2.
   *
   * The spec gives the media type `*\/*`. The request body is raw binary. The method sends the
   * image bytes as the request body. The `type` of the Blob sets the `Content-Type` request
   * header. The request header `X-Atlassian-Token: no-check` is necessary, so that Jira does not do
   * the XSRF validation. The query parameters `x`, `y`, and `size` give the crop region of the
   * avatar.
   */
  async loadAvatar(
    id: string,
    content: Blob,
    params: LoadIssueTypeAvatarParams,
  ): Promise<IssueTypeAvatar> {
    requireNonEmpty('id', id);
    if (!Number.isInteger(params.size) || params.size <= 0) {
      throw new ValidationError('size must be a positive integer');
    }
    const query: Record<string, string | number> = { size: params.size };
    if (params.x !== undefined) {
      if (!Number.isInteger(params.x) || params.x < 0) {
        throw new ValidationError('x must be a non-negative integer');
      }
      query['x'] = params.x;
    }
    if (params.y !== undefined) {
      if (!Number.isInteger(params.y) || params.y < 0) {
        throw new ValidationError('y must be a non-negative integer');
      }
      query['y'] = params.y;
    }

    const response = await this.transport.request<IssueTypeAvatar>({
      method: 'POST',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(id)}/avatar2`,
      query,
      binaryBody: content,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
    return response.data;
  }

  /** Gets the property keys of an issue type (B561). */
  async listProperties(issueTypeId: string): Promise<IssueTypePropertyKeys> {
    requireNonEmpty('issueTypeId', issueTypeId);
    const response = await this.transport.request<IssueTypePropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(issueTypeId)}/properties`,
    });
    return response.data;
  }

  /** Deletes an issue type property (B562). */
  async deleteProperty(issueTypeId: string, propertyKey: string): Promise<void> {
    requireNonEmpty('issueTypeId', issueTypeId);
    requireNonEmpty('propertyKey', propertyKey);
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(issueTypeId)}/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /** Gets one issue type property (B563). */
  async getProperty(issueTypeId: string, propertyKey: string): Promise<IssueTypeProperty> {
    requireNonEmpty('issueTypeId', issueTypeId);
    requireNonEmpty('propertyKey', propertyKey);
    const response = await this.transport.request<IssueTypeProperty>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(issueTypeId)}/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Sets an issue type property (B564). If the property has a value, the request replaces it.
   * The value can be a JSON object, array, string, number, Boolean, or null.
   */
  async setProperty(issueTypeId: string, propertyKey: string, value: unknown): Promise<void> {
    requireNonEmpty('issueTypeId', issueTypeId);
    requireNonEmpty('propertyKey', propertyKey);
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(issueTypeId)}/properties/${encodePathSegment(propertyKey)}`,
      body: value,
    });
  }

  /**
   * Gets the issue types of a project (B565). The route is GET /issuetype/project.
   * `params.level` filters the issue types by hierarchy level: `-1` for subtask, `0` for base, and
   * `1` for epic.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listForProject(
    projectId: number,
    params?: ListIssueTypesForProjectParams,
  ): Promise<IssueTypesForProject> {
    if (!Number.isInteger(projectId) || projectId <= 0) {
      throw new ValidationError('projectId must be a positive integer');
    }
    if (params?.level !== undefined && !Number.isInteger(params.level)) {
      throw new ValidationError('level must be an integer');
    }
    const response = await this.transport.request<IssueTypesForProject>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype/project`,
      query: { projectId, level: params?.level },
    });
    return response.data;
  }
}
