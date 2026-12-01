import { appendRepeatedParams } from '../../core/query.js';
import type { Transport } from '../../core/types.js';

/**
 * A label that is attached to a group. The group picker returns the label.
 *
 * The `GroupLabel` schema of the spec describes this type.
 */
export interface GroupLabel {
  readonly text?: string;
  readonly title?: string;
  readonly type?: 'ADMIN' | 'SINGLE' | 'MULTIPLE';
}

/** One group suggestion from the combined picker. */
export interface GroupSuggestion {
  readonly groupId?: string;
  readonly name?: string;
  readonly html?: string;
  readonly avatarUrl?: string;
  readonly labels?: GroupLabel[];
  readonly managedBy?: 'EXTERNAL' | 'ADMINS' | 'TEAM_MEMBERS' | 'OPEN';
  readonly usageType?: 'USERBASE_GROUP' | 'TEAM_COLLABORATION' | 'ADMIN_OVERSIGHT';
}

/** One user suggestion from the combined picker. */
export interface UserSuggestion {
  readonly accountId?: string;
  readonly displayName?: string;
  readonly avatarUrl?: string;
  readonly html?: string;
  readonly accountType?: 'atlassian' | 'app' | 'customer' | 'unknown';
  /** @deprecated See the deprecation notice of Atlassian about the user privacy API migration. */
  readonly key?: string;
  /** @deprecated See the deprecation notice of Atlassian about the user privacy API migration. */
  readonly name?: string;
}

/**
 * The section of group suggestions that the combined picker returns.
 *
 * The `FoundGroups` schema of the spec describes this type.
 */
export interface GroupSuggestionsSection {
  readonly groups?: GroupSuggestion[];
  readonly header?: string;
  readonly total?: number;
}

/**
 * The section of user suggestions that the combined picker returns.
 *
 * The `FoundUsers` schema of the spec describes this type.
 */
export interface UserSuggestionsSection {
  readonly users?: UserSuggestion[];
  readonly header?: string;
  readonly total?: number;
}

/** The response envelope of GET /rest/api/3/groupuserpicker. */
export interface GroupUserPickerResponse {
  readonly groups?: GroupSuggestionsSection;
  readonly users?: UserSuggestionsSection;
}

/** The query parameters of the combined group+user picker. */
export interface GroupUserPickerParams {
  /** The query string to filter the results. The Jira v3 spec makes this property necessary. */
  readonly query: string;
  /** The maximum number of results in each section. The default is 50. */
  readonly maxResults?: number;
  /** If true, the server shows the avatar URLs in the user results. */
  readonly showAvatar?: boolean;
  /**
   * The custom field ID of the field that this request is for, for example \`customfield_10050\`.
   * If you give this parameter, the server uses the \`projectId\` and \`issueTypeId\` filters.
   * If you do not give \`fieldId\`, the server fully ignores \`projectId\` (spec constraint).
   */
  readonly fieldId?: string;
  /**
   * The IDs of the projects. The results have only members of these projects.
   * **This parameter has an effect only if you also give \`fieldId\`** (spec constraint).
   * The SDK sends one query parameter for each ID: \`?projectId=a&projectId=b\`.
   */
  readonly projectId?: string[];
  /**
   * The IDs of the issue types. This parameter limits the results.
   * **This parameter has an effect only if you also give \`fieldId\`** (spec constraint).
   * The SDK sends one query parameter for each ID: \`?issueTypeId=a&issueTypeId=b\`.
   */
  readonly issueTypeId?: string[];
  /**
   * The size of the avatar to return.
   * The values are the values of the spec enum for avatarSize.
   */
  readonly avatarSize?:
    | 'xsmall'
    | 'xsmall@2x'
    | 'xsmall@3x'
    | 'small'
    | 'small@2x'
    | 'small@3x'
    | 'medium'
    | 'medium@2x'
    | 'medium@3x'
    | 'large'
    | 'large@2x'
    | 'large@3x'
    | 'xlarge'
    | 'xlarge@2x'
    | 'xlarge@3x'
    | 'xxlarge'
    | 'xxlarge@2x'
    | 'xxlarge@3x'
    | 'xxxlarge'
    | 'xxxlarge@2x'
    | 'xxxlarge@3x';
  /** If true, the search for groups is case insensitive. */
  readonly caseInsensitive?: boolean;
  /** If true, the user suggestions include AI agents. The default is false. */
  readonly includeAiAgents?: boolean;
  /** If true, the server excludes Connect app users and groups. */
  readonly excludeConnectUsers?: boolean;
}

/**
 * The resource for the Jira group+user picker. Its method sends GET /rest/api/3/groupuserpicker.
 *
 * NOTE: BACKLOG gave the file name \`groupuserpicker.ts\`. The file has a new name,
 * \`group-user-picker.ts\`, because of the kebab-case file name rule in project-jira-pattern.md.
 *
 * The method returns combined autocomplete suggestions for groups and for users.
 */
export class GroupUserPickerResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Finds the groups and the users that match a query, for autocomplete.
   * GET /rest/api/3/groupuserpicker
   */
  async pick(params: GroupUserPickerParams): Promise<GroupUserPickerResponse> {
    const query: Record<string, string | number | boolean | undefined> = {};
    query['query'] = params.query;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    if (params.showAvatar !== undefined) query['showAvatar'] = params.showAvatar;
    if (params.fieldId !== undefined) query['fieldId'] = params.fieldId;
    if (params.avatarSize !== undefined) query['avatarSize'] = params.avatarSize;
    if (params.caseInsensitive !== undefined) query['caseInsensitive'] = params.caseInsensitive;
    if (params.includeAiAgents !== undefined) query['includeAiAgents'] = params.includeAiAgents;
    // The groupuserpicker endpoint's documented filter is `excludeConnectAddons`
    // (the `excludeConnectUsers` spelling belongs to GET /user/picker). Keep the
    // public param name but send the correct wire param so the filter is applied.
    if (params.excludeConnectUsers !== undefined)
      query['excludeConnectAddons'] = params.excludeConnectUsers;

    // projectId and issueTypeId are type:array in the spec — must be repeated params, not CSV.
    let path = appendRepeatedParams(
      `${this.baseUrl}/groupuserpicker`,
      'projectId',
      params.projectId,
    );
    path = appendRepeatedParams(path, 'issueTypeId', params.issueTypeId);

    const response = await this.transport.request<GroupUserPickerResponse>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }
}
