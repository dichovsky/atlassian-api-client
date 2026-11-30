import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import { appendRepeatedParams } from '../../core/query.js';
import type {
  User,
  SearchUsersParams,
  CreateUserData,
  AssignableMultiProjectSearchParams,
  AssignableSearchParams,
  BulkUsersParams,
  BulkUsersResponse,
  BulkMigrationParams,
  UserMigrationRecord,
  UserColumnItem,
  UserEmailRecord,
  BulkUserEmailsResponse,
  UserGroupEntry,
  GetUserGroupsParams,
  GetPermissionUsersParams,
  UserPickerParams,
  UserPickerResponse,
  UserPropertyKeys,
  UserIdentifierParams,
  UserProperty,
  SearchUsersQueryParams,
  UserSearchQueryResult,
  UserKeySearchQueryResult,
  ViewIssueSearchUsersParams,
  ListAllUsersParams,
  SearchAllUsersParams,
} from '../types.js';

/** The query parameters for GET /rest/api/3/user and GET /rest/api/3/myself. */
export interface GetUserParams {
  /** A CSV list of expand options: `groups` (with the nested groups), `applicationRoles`. */
  readonly expand?: string;
}

/** Throws an error if a necessary `type: array` query parameter has no values. */
function requireValues(values: readonly string[], name: string): void {
  if (values.length === 0) throw new ValidationError(`${name} must contain at least one value`);
}

export class UsersResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the user that has the specified account ID. */
  async get(accountId: string, params?: GetUserParams): Promise<User> {
    const response = await this.transport.request<User>({
      method: 'GET',
      path: `${this.baseUrl}/user`,
      query: { accountId, expand: params?.expand },
    });
    return response.data;
  }

  /** Gets the user that the credentials of the client identify. */
  async getCurrentUser(params?: GetUserParams): Promise<User> {
    const response = await this.transport.request<User>({
      method: 'GET',
      path: `${this.baseUrl}/myself`,
      query: { expand: params?.expand },
    });
    return response.data;
  }

  /** Finds users with a query string. */
  async search(params: SearchUsersParams): Promise<User[]> {
    const query: Record<string, string | number | undefined> = {};
    if (params.query !== undefined) query['query'] = params.query;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    if (params.property !== undefined) query['property'] = params.property;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/search`,
      query,
    });
    return response.data;
  }

  /** Deletes the user that has the specified account ID (B797). */
  async deleteUser(accountId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/user`,
      query: { accountId },
    });
  }

  /** Creates a new user (B798). */
  async createUser(data: CreateUserData): Promise<User> {
    const response = await this.transport.request<User>({
      method: 'POST',
      path: `${this.baseUrl}/user`,
      body: data,
    });
    return response.data;
  }

  /** Finds the users who can be assigned to issues in one or more projects (B799). */
  async assignableMultiProjectSearch(params: AssignableMultiProjectSearchParams): Promise<User[]> {
    const query: Record<string, string | number | undefined> = {};
    if (params.query !== undefined) query['query'] = params.query;
    if (params.username !== undefined) query['username'] = params.username;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    if (params.projectKeys !== undefined) query['projectKeys'] = params.projectKeys.join(',');
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/assignable/multiProjectSearch`,
      query,
    });
    return response.data;
  }

  /** Finds the users who can be assigned to issues in a project, or to one issue (B800). */
  async assignableSearch(params: AssignableSearchParams): Promise<User[]> {
    const query: Record<string, string | number | boolean | undefined> = {
      project: params.project,
    };
    if (params.query !== undefined) query['query'] = params.query;
    if (params.sessionId !== undefined) query['sessionId'] = params.sessionId;
    if (params.username !== undefined) query['username'] = params.username;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    if (params.issueKey !== undefined) query['issueKey'] = params.issueKey;
    if (params.issueId !== undefined) query['issueId'] = params.issueId;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.actionDescriptorId !== undefined)
      query['actionDescriptorId'] = params.actionDescriptorId;
    if (params.recommend !== undefined) query['recommend'] = params.recommend;
    let path = `${this.baseUrl}/user/assignable/search`;
    path = appendRepeatedParams(path, 'accountType', params.accountType);
    path = appendRepeatedParams(path, 'appType', params.appType);
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets the users that have the specified account IDs (B801).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async bulkGet(params: BulkUsersParams): Promise<BulkUsersResponse> {
    // accountId is a required repeated query param (?accountId=a&accountId=b).
    requireValues(params.accountId, 'accountId');
    const query: Record<string, string | number | undefined> = {};
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<BulkUsersResponse>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/user/bulk`, 'accountId', params.accountId),
      query,
    });
    return response.data;
  }

  /**
   * Gets the account IDs for legacy usernames or keys (B802).
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async bulkMigration(params: BulkMigrationParams): Promise<UserMigrationRecord[]> {
    // `username` and `key` are repeated query params; build them into the path
    // so the transport does not collapse the duplicate keys.
    const repeated: string[] = [];
    if (params.username !== undefined) {
      repeated.push(...params.username.map((u) => `username=${encodeURIComponent(u)}`));
    }
    if (params.key !== undefined) {
      repeated.push(...params.key.map((k) => `key=${encodeURIComponent(k)}`));
    }
    const query: Record<string, string | number | undefined> = {};
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const path =
      repeated.length > 0
        ? `${this.baseUrl}/user/bulk/migration?${repeated.join('&')}`
        : `${this.baseUrl}/user/bulk/migration`;
    const response = await this.transport.request<UserMigrationRecord[]>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Resets the default issue table columns of a user (B803). */
  async resetColumns(accountId?: string): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (accountId !== undefined) query['accountId'] = accountId;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/user/columns`,
      query,
    });
  }

  /** Gets the default issue table columns of a user (B804). */
  async getColumns(accountId?: string): Promise<UserColumnItem[]> {
    const query: Record<string, string | undefined> = {};
    if (accountId !== undefined) query['accountId'] = accountId;
    const response = await this.transport.request<UserColumnItem[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/columns`,
      query,
    });
    return response.data;
  }

  /**
   * Sets the columns in the sequence of the array. An empty array removes all the default columns
   * for this user.
   */
  async setColumns(columns: string[], accountId?: string): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (accountId !== undefined) query['accountId'] = accountId;
    const formData = new FormData();
    for (const column of columns) formData.append('columns', column);
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/user/columns`,
      query,
      formData,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
  }

  /** Gets the email address of the user that has the specified account ID (B806). */
  async getEmail(accountId: string): Promise<UserEmailRecord> {
    const response = await this.transport.request<UserEmailRecord>({
      method: 'GET',
      path: `${this.baseUrl}/user/email`,
      query: { accountId },
    });
    return response.data;
  }

  /** Gets the email addresses of the users that have the specified account IDs (B807). */
  async bulkGetEmails(accountIds: string[]): Promise<BulkUserEmailsResponse> {
    requireValues(accountIds, 'accountIds');
    const response = await this.transport.request<BulkUserEmailsResponse>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/user/email/bulk`, 'accountId', accountIds),
    });
    return response.data;
  }

  /** Gets the groups of a user (B808). */
  async getGroups(params: GetUserGroupsParams): Promise<UserGroupEntry[]> {
    const query: Record<string, string | undefined> = {
      accountId: params.accountId,
    };
    if (params.username !== undefined) query['username'] = params.username;
    if (params.key !== undefined) query['key'] = params.key;
    const response = await this.transport.request<UserGroupEntry[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/groups`,
      query,
    });
    return response.data;
  }

  /** Finds the users that have a specified permission (B809). */
  async getPermissionUsers(params: GetPermissionUsersParams = {}): Promise<User[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.projectKey !== undefined) query['projectKey'] = params.projectKey;
    if (params.issueKey !== undefined) query['issueKey'] = params.issueKey;
    if (params.query !== undefined) query['query'] = params.query;
    if (params.permissions !== undefined) query['permissions'] = params.permissions.join(',');
    if (params.username !== undefined) query['username'] = params.username;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/permission/search`,
      query,
    });
    return response.data;
  }

  /** Returns a list of the users that a query string finds, for use in a user picker (B810). */
  async picker(params: UserPickerParams): Promise<UserPickerResponse> {
    const query: Record<string, string | number | boolean | undefined> = { query: params.query };
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.showAvatar !== undefined) query['showAvatar'] = params.showAvatar;
    if (params.avatarSize !== undefined) query['avatarSize'] = params.avatarSize;
    if (params.excludeConnectUsers !== undefined)
      query['excludeConnectUsers'] = params.excludeConnectUsers;
    let path = `${this.baseUrl}/user/picker`;
    path = appendRepeatedParams(path, 'exclude', params.exclude);
    path = appendRepeatedParams(path, 'excludeAccountIds', params.excludeAccountIds);
    const response = await this.transport.request<UserPickerResponse>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Returns the keys of all the properties of a user (B811). */
  async listProperties(params: UserIdentifierParams = {}): Promise<UserPropertyKeys> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.userKey !== undefined) query['userKey'] = params.userKey;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    const response = await this.transport.request<UserPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/user/properties`,
      query,
    });
    return response.data;
  }

  /** Deletes a property from a user account (B812). */
  async deleteProperty(propertyKey: string, params: UserIdentifierParams = {}): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.userKey !== undefined) query['userKey'] = params.userKey;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/user/properties/${encodePathSegment(propertyKey)}`,
      query,
    });
  }

  /** Returns the value of a user's property (B813). */
  async getProperty(propertyKey: string, params: UserIdentifierParams = {}): Promise<UserProperty> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.userKey !== undefined) query['userKey'] = params.userKey;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    const response = await this.transport.request<UserProperty>({
      method: 'GET',
      path: `${this.baseUrl}/user/properties/${encodePathSegment(propertyKey)}`,
      query,
    });
    return response.data;
  }

  /** Sets the value of a property on a user account (B814). */
  async setProperty(
    propertyKey: string,
    value: unknown,
    params: UserIdentifierParams = {},
  ): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.userKey !== undefined) query['userKey'] = params.userKey;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/user/properties/${encodePathSegment(propertyKey)}`,
      query,
      body: value,
    });
  }

  /** Finds users with structured query parameters (B815). */
  async searchQuery(params: SearchUsersQueryParams = {}): Promise<UserSearchQueryResult> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.query !== undefined) query['query'] = params.query;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<UserSearchQueryResult>({
      method: 'GET',
      path: `${this.baseUrl}/user/search/query`,
      query,
    });
    return response.data;
  }

  /** Finds users with a query and returns their user keys (B816). */
  async searchQueryKey(params: SearchUsersQueryParams = {}): Promise<UserKeySearchQueryResult> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.query !== undefined) query['query'] = params.query;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    // Spec GET /user/search/query/key uses `maxResult` (singular), not `maxResults`.
    if (params.maxResults !== undefined) query['maxResult'] = params.maxResults;
    const response = await this.transport.request<UserKeySearchQueryResult>({
      method: 'GET',
      path: `${this.baseUrl}/user/search/query/key`,
      query,
    });
    return response.data;
  }

  /**
   * Returns the users who have the permission to browse an issue, or the issues in a project
   * (B817).
   */
  async viewIssueSearch(params: ViewIssueSearchUsersParams = {}): Promise<User[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.issueKey !== undefined) query['issueKey'] = params.issueKey;
    if (params.projectKey !== undefined) query['projectKey'] = params.projectKey;
    if (params.query !== undefined) query['query'] = params.query;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.username !== undefined) query['username'] = params.username;
    if (params.accountId !== undefined) query['accountId'] = params.accountId;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/user/viewissue/search`,
      query,
    });
    return response.data;
  }

  /** Returns a list of all users (B818). */
  async list(params: ListAllUsersParams = {}): Promise<User[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/users`,
      query,
    });
    return response.data;
  }

  /**
   * Returns a page of all users (B819). This method is almost the same as {@link list}. The spec
   * for GET /users/search has only `startAt`, `maxResults`, and `expand`. `query` and `username`
   * are not part of the spec, and they do not filter. To find users by name or email address, use
   * {@link search} or {@link picker}.
   */
  async listSearch(params: SearchAllUsersParams = {}): Promise<User[]> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.query !== undefined) query['query'] = params.query;
    if (params.username !== undefined) query['username'] = params.username;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.expand !== undefined) query['expand'] = params.expand;
    const response = await this.transport.request<User[]>({
      method: 'GET',
      path: `${this.baseUrl}/users/search`,
      query,
    });
    return response.data;
  }
}
