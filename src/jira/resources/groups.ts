import type { Transport } from '../../core/types.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { GroupLabel } from './group-user-picker.js';

/** A group match that the group picker returns. */
export interface GroupMatch {
  readonly groupId?: string;
  readonly name?: string;
  readonly html?: string;
  /** The avatar URL of the group or team, if the response has it. */
  readonly avatarUrl?: string;
  /** The labels of the group. */
  readonly labels?: GroupLabel[];
  /** Describes who manages the team and how they manage it. */
  readonly managedBy?: 'EXTERNAL' | 'ADMINS' | 'TEAM_MEMBERS' | 'OPEN';
  /** Describes the type of group. */
  readonly usageType?: 'USERBASE_GROUP' | 'TEAM_COLLABORATION' | 'ADMIN_OVERSIGHT';
}

/** The response envelope of GET /rest/api/3/groups/picker. */
export interface GroupPickerResponse {
  readonly header?: string;
  readonly total?: number;
  readonly groups?: GroupMatch[];
}

/** The query parameters of the group picker. */
export interface GroupPickerParams {
  /** The query string to filter the groups by name. */
  readonly query?: string;
  /**
   * The **names** of the groups to exclude from the results. The SDK sends one query parameter for
   * each name: `exclude=group1&exclude=group2`.
   */
  readonly exclude?: string[];
  /**
   * The **IDs** of the groups to exclude from the results. The SDK sends one query parameter for
   * each ID: `excludeId=id1&excludeId=id2`. This parameter is better than `exclude` for stable
   * exclusion.
   */
  readonly excludeId?: string[];
  /** If true, the search for groups is case insensitive. */
  readonly caseInsensitive?: boolean;
  /** The maximum number of groups to return. The default is 20. */
  readonly maxResults?: number;
  /**
   * @deprecated Atlassian removed this parameter ("no longer available"). The server ignores it,
   * so the results are not filtered. Use {@link excludeId}.
   */
  readonly userName?: string;
}

/**
 * A Jira user, as Jira returns it in a list of group members.
 *
 * The `/group/member` endpoint returns user records in pages. `accountId` is the stable
 * identifier. `accountType` identifies the type of the account: atlassian, app, or customer.
 */
export interface GroupMember {
  readonly self?: string;
  readonly accountId?: string;
  readonly accountType?: string;
  readonly emailAddress?: string;
  readonly avatarUrls?: {
    readonly '16x16'?: string;
    readonly '24x24'?: string;
    readonly '32x32'?: string;
    readonly '48x48'?: string;
  };
  readonly displayName?: string;
  readonly active?: boolean;
  readonly timeZone?: string;
  /**
   * @deprecated This property is no longer available. See the deprecation notice of Atlassian.
   */
  readonly key?: string;
  /**
   * @deprecated This property is no longer available. See the deprecation notice of Atlassian.
   */
  readonly name?: string;
}

/**
 * A Jira group. If the request has `expand=users`, the group has an inlined list of members. The
 * expanded `users` block contains the first N members and an envelope that has the pagination
 * data. You should get the full list of members from `listMembers` / `listAllMembers`.
 *
 * Note: the inlined `users` envelope has the kebab-case keys (`max-results`, `start-index`,
 * `end-index`). The keys are the same as in the response of Atlassian. The SDK keeps them as they
 * are and does not rename them. Callers can then use the raw data in other code and get no
 * unexpected results.
 */
export interface Group {
  readonly name: string;
  readonly groupId?: string;
  readonly self?: string;
  readonly users?: {
    readonly size?: number;
    readonly items?: readonly GroupMember[];
    readonly 'max-results'?: number;
    readonly 'start-index'?: number;
    readonly 'end-index'?: number;
  };
  readonly expand?: string;
}

/** An entry of the bulk list that GET /rest/api/3/group/bulk returns. */
export interface BulkGroupDetails {
  readonly groupId: string | null;
  readonly name: string;
}

/** The query parameters of DELETE /rest/api/3/group. */
export interface DeleteGroupParams {
  /**
   * The name of the group to delete. Atlassian deprecated this parameter and recommends `groupId`.
   */
  readonly groupname?: string;
  /** The stable identifier of the group. Atlassian recommends this parameter, not `groupname`. */
  readonly groupId?: string;
  /**
   * The name of a group. The membership of this group replaces the restrictions of the deleted
   * group.
   */
  readonly swapGroup?: string;
  /**
   * The ID of a group. The membership of this group replaces the restrictions of the deleted
   * group.
   */
  readonly swapGroupId?: string;
}

/** The query parameters of GET /rest/api/3/group. */
export interface GetGroupParams {
  /** The name of the group. Atlassian deprecated this parameter and recommends `groupId`. */
  readonly groupname?: string;
  /** The stable identifier of the group. Atlassian recommends this parameter, not `groupname`. */
  readonly groupId?: string;
  /**
   * The expand keys, separated by commas. The key `users` adds the first page of members to the
   * response.
   */
  readonly expand?: string;
}

/** The request body of POST /rest/api/3/group. */
export interface CreateGroupData {
  /** The name of the group to create. */
  readonly name: string;
}

/**
 * The group access type in the Atlassian Jira Cloud REST v3 spec
 * (`GET /rest/api/3/group/bulk`).
 *
 * Atlassian documents this closed set of values: `'site-admin' | 'admin' | 'user'`.
 */
export type GroupAccessType = 'site-admin' | 'admin' | 'user';

/** The query parameters of GET /rest/api/3/group/bulk. */
export interface ListBulkGroupsParams {
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The page size. The default is 50. Atlassian gives 50 as the maximum. */
  readonly maxResults?: number;
  /**
   * The IDs of the groups to filter the results. The SDK sends one query parameter for each ID.
   */
  readonly groupId?: string[];
  /**
   * The names of the groups to filter the results. The SDK sends one query parameter for each
   * name.
   */
  readonly groupName?: string[];
  /** The access type. The response has only the groups that have this access type. */
  readonly accessType?: GroupAccessType;
  /** The application key, to use together with `accessType`. */
  readonly applicationKey?: string;
}

/** The query parameters of GET /rest/api/3/group/member. */
export interface ListGroupMembersParams {
  /** The group name. Atlassian deprecated this parameter and recommends `groupId`. */
  readonly groupname?: string;
  /** The stable identifier of the group. Atlassian recommends this parameter, not `groupname`. */
  readonly groupId?: string;
  /** If true, the result includes inactive (deactivated) users. */
  readonly includeInactiveUsers?: boolean;
  /** The pagination offset. The default is 0. */
  readonly startAt?: number;
  /** The page size. The default is 50. */
  readonly maxResults?: number;
}

/** The query parameters of DELETE /rest/api/3/group/user. */
export interface RemoveGroupUserParams {
  /** The account ID of the user to remove. This parameter is necessary. */
  readonly accountId: string;
  /** The group name. Atlassian deprecated this parameter and recommends `groupId`. */
  readonly groupname?: string;
  /** The stable identifier of the group. Atlassian recommends this parameter, not `groupname`. */
  readonly groupId?: string;
}

/** The parameters of POST /rest/api/3/group/user. */
export interface AddGroupUserParams {
  /** The account ID of the user to add. The SDK sends it in the request body. */
  readonly accountId: string;
  /**
   * The group name. Atlassian deprecated this parameter and recommends `groupId`. The SDK sends it
   * as a query parameter.
   */
  readonly groupname?: string;
  /**
   * The stable identifier of the group. Atlassian recommends this parameter, not `groupname`. The
   * SDK sends it as a query parameter.
   */
  readonly groupId?: string;
}

/**
 * The resource for Jira groups. Its methods include the group picker (legacy) and the CRUD-style
 * group management endpoints at `/rest/api/3/group{,/bulk,/member,/user}`.
 *
 * Each of the identity parameters (`groupname` / `groupId`) is optional in the client, because
 * Atlassian accepts one or the other. But the caller MUST give one or more of them for the
 * endpoints of one group. The server makes sure of this. The client does not validate it before the
 * request, so a change in the spec does not make a code release necessary.
 */
export class GroupsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Finds groups by name prefix, for autocomplete.
   * GET /rest/api/3/groups/picker
   */
  async picker(params?: GroupPickerParams): Promise<GroupPickerResponse> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.query !== undefined) query['query'] = params.query;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params?.caseInsensitive !== undefined) query['caseInsensitive'] = params.caseInsensitive;
    if (params?.userName !== undefined) query['userName'] = params.userName;

    // `exclude` and `excludeId` are `type:array` in the Jira v3 spec — emit as
    // repeated params built into the path (?exclude=g1&exclude=g2), not CSV.
    let path = appendRepeatedParams(`${this.baseUrl}/groups/picker`, 'exclude', params?.exclude);
    path = appendRepeatedParams(path, 'excludeId', params?.excludeId);

    const response = await this.transport.request<GroupPickerResponse>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * B923: Gets one group. The optional `expand=users` parameter adds an inline list of the first
   * page of members.
   * GET /rest/api/3/group
   *
   * @deprecated Atlassian deprecated this operation. Use {@link listMembers}
   *   (`GET /rest/api/3/group/member`) to list the users of a group.
   */
  async get(params?: GetGroupParams): Promise<Group> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.groupname !== undefined) query['groupname'] = params.groupname;
    if (params?.groupId !== undefined) query['groupId'] = params.groupId;
    if (params?.expand !== undefined) query['expand'] = params.expand;

    const response = await this.transport.request<Group>({
      method: 'GET',
      path: `${this.baseUrl}/group`,
      query,
    });
    return response.data;
  }

  /**
   * B469: Creates a new group that has the specified name.
   * POST /rest/api/3/group
   */
  async create(data: CreateGroupData): Promise<Group> {
    const response = await this.transport.request<Group>({
      method: 'POST',
      path: `${this.baseUrl}/group`,
      body: { name: data.name },
    });
    return response.data;
  }

  /**
   * B468: Deletes a group. The caller gives `groupname`, `groupId`, or the two. The optional
   * `swapGroup` / `swapGroupId` parameter assigns the restrictions of the deleted group to the
   * swap target.
   * DELETE /rest/api/3/group
   */
  async delete(params?: DeleteGroupParams): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.groupname !== undefined) query['groupname'] = params.groupname;
    if (params?.groupId !== undefined) query['groupId'] = params.groupId;
    if (params?.swapGroup !== undefined) query['swapGroup'] = params.swapGroup;
    if (params?.swapGroupId !== undefined) query['swapGroupId'] = params.swapGroupId;

    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/group`,
      query,
    });
  }

  /**
   * B470: Gets one page of groups (bulk variant) with offset pagination.
   * GET /rest/api/3/group/bulk
   *
   * Returns the raw page envelope. To get each group from all the pages, use {@link listAllBulk}.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listBulk(
    params?: ListBulkGroupsParams,
  ): Promise<OffsetPaginatedResponse<BulkGroupDetails>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildBulkQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<BulkGroupDetails>>({
      method: 'GET',
      path: buildBulkPath(`${this.baseUrl}/group/bulk`, params),
      query,
    });
    return response.data;
  }

  /**
   * B470: Gets each group from all the pages of `/group/bulk`. The method calls
   * {@link paginateOffset}. The offset of the next page increases by the number of rows that the
   * server returned. It never increases by the `maxResults` value that the server sends back. The
   * `maxPages` safety guards apply.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async *listAllBulk(
    params?: Omit<ListBulkGroupsParams, 'startAt'>,
  ): AsyncGenerator<BulkGroupDetails> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    // Omit `startAt` and `maxResults` from the base query — `paginateOffset`
    // always overwrites them per page (`startAt` from its cursor, `maxResults`
    // from the `pageSize` argument). Including them here would be misleading.
    const query = buildBulkQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<BulkGroupDetails>(
      this.transport,
      buildBulkPath(`${this.baseUrl}/group/bulk`, params),
      query,
      params?.maxResults,
    );
  }

  /**
   * B471: Gets one page of members of a group, with offset pagination.
   * GET /rest/api/3/group/member
   */
  async listMembers(
    params?: ListGroupMembersParams,
  ): Promise<OffsetPaginatedResponse<GroupMember>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query = buildMemberQuery(params);
    const response = await this.transport.request<OffsetPaginatedResponse<GroupMember>>({
      method: 'GET',
      path: `${this.baseUrl}/group/member`,
      query,
    });
    return response.data;
  }

  /**
   * B471: Gets each member from all the pages of `/group/member`. The method calls
   * {@link paginateOffset}.
   */
  async *listAllMembers(
    params?: Omit<ListGroupMembersParams, 'startAt'>,
  ): AsyncGenerator<GroupMember> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    // Omit `startAt` and `maxResults` from the base query — `paginateOffset`
    // always overwrites them per page (`startAt` from its cursor, `maxResults`
    // from the `pageSize` argument). Including them here would be misleading.
    const query = buildMemberQuery({ ...params, startAt: undefined, maxResults: undefined });
    yield* paginateOffset<GroupMember>(
      this.transport,
      `${this.baseUrl}/group/member`,
      query,
      params?.maxResults,
    );
  }

  /**
   * B472: Removes a user from a group.
   * DELETE /rest/api/3/group/user
   */
  async removeUser(params: RemoveGroupUserParams): Promise<void> {
    const query: Record<string, string | number | boolean | undefined> = {
      accountId: params.accountId,
    };
    if (params.groupname !== undefined) query['groupname'] = params.groupname;
    if (params.groupId !== undefined) query['groupId'] = params.groupId;

    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/group/user`,
      query,
    });
  }

  /**
   * B473: Adds a user to a group. The SDK sends `accountId` in the request body.
   * `groupname` / `groupId` are query parameters (in the Atlassian spec).
   * POST /rest/api/3/group/user
   */
  async addUser(params: AddGroupUserParams): Promise<Group> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params.groupname !== undefined) query['groupname'] = params.groupname;
    if (params.groupId !== undefined) query['groupId'] = params.groupId;

    const response = await this.transport.request<Group>({
      method: 'POST',
      path: `${this.baseUrl}/group/user`,
      query,
      body: { accountId: params.accountId },
    });
    return response.data;
  }
}

// ─── Internal helpers (file-private) ──────────────────────────────────────

function buildBulkQuery(
  params: ListBulkGroupsParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  // `groupId` and `groupName` are `type: array` query params, emitted as
  // repeated params via `buildBulkPath` (not CSV-joined into the scalar bag).
  if (params?.accessType !== undefined) query['accessType'] = params.accessType;
  if (params?.applicationKey !== undefined) query['applicationKey'] = params.applicationKey;
  return query;
}

/**
 * Appends one query parameter for each value of `groupId` and `groupName` (`type: array`) to the
 * bulk path.
 */
function buildBulkPath(basePath: string, params: ListBulkGroupsParams | undefined): string {
  let path = appendRepeatedParams(basePath, 'groupId', params?.groupId);
  path = appendRepeatedParams(path, 'groupName', params?.groupName);
  return path;
}

function buildMemberQuery(
  params: ListGroupMembersParams | undefined,
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.groupname !== undefined) query['groupname'] = params.groupname;
  if (params?.groupId !== undefined) query['groupId'] = params.groupId;
  if (params?.includeInactiveUsers !== undefined) {
    query['includeInactiveUsers'] = params.includeInactiveUsers;
  }
  if (params?.startAt !== undefined) query['startAt'] = params.startAt;
  if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
  return query;
}
