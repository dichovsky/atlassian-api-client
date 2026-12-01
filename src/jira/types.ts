/**
 * A Jira issue with the full field expansion.
 *
 * It contains the core fields of the issue. It also contains optional expanded data, for example
 * transitions, rendered fields, and the changelog, if the caller selects them.
 */
export interface Issue {
  readonly id: string;
  readonly key: string;
  readonly self: string;
  readonly fields: Record<string, unknown>;
  readonly expand?: string;
  readonly renderedFields?: Record<string, unknown>;
  readonly transitions?: Transition[];
  readonly changelog?: Record<string, unknown>;
}

/**
 * The short response that the server returns after it creates an issue.
 *
 * It contains the key, the ID, and the self URL of the issue. You can use them to refer to the new
 * issue.
 */
export interface CreatedIssue {
  readonly id: string;
  readonly key: string;
  readonly self: string;
}

/**
 * A Jira project with metadata.
 *
 * It includes the project type, the privacy of the project, the information about the lead, and the
 * avatar URLs.
 */
export interface Project {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly self: string;
  readonly projectTypeKey: string;
  readonly style?: string;
  readonly isPrivate?: boolean;
  readonly description?: string;
  readonly lead?: UserRef;
  readonly avatarUrls?: Record<string, string>;
}

/**
 * A Jira user with account information.
 *
 * It includes the email address, the display name, the time zone, the locale, and the avatar URLs.
 */
export interface User {
  readonly accountId: string;
  readonly accountType?: string;
  readonly emailAddress?: string;
  readonly displayName: string;
  readonly active: boolean;
  readonly self: string;
  readonly avatarUrls?: Record<string, string>;
  readonly timeZone?: string;
  readonly locale?: string;
}

/**
 * A short object that refers to a user. Nested objects use it, so that they do not hold the full
 * User objects.
 *
 * It contains only the accountId, the displayName, and the self URL.
 */
export interface UserRef {
  readonly accountId: string;
  readonly displayName?: string;
  readonly self?: string;
}

/** The scope of a next-gen project item (spec: Scope). */
export interface IssueTypeScope {
  readonly type?: 'PROJECT' | 'TEMPLATE';
  readonly project?: Record<string, unknown>;
}

/**
 * A Jira issue type (for example Bug, Task, or Story).
 *
 * It includes the hierarchy level and the icon URL for display.
 */
export interface IssueType {
  readonly id: string;
  readonly name: string;
  readonly self: string;
  readonly description?: string;
  readonly subtask?: boolean;
  readonly hierarchyLevel?: number;
  readonly iconUrl?: string;
  /** The ID of the issue type's avatar. */
  readonly avatarId?: number;
  /** The unique ID for next-gen projects. */
  readonly entityId?: string;
  /** The information about the next-gen projects in which the issue type is available. */
  readonly scope?: IssueTypeScope;
}

/**
 * A Jira priority level (for example Highest, High, Medium, Low, or Lowest).
 *
 * It includes the description and the icon URL for display.
 */
export interface Priority {
  readonly id: string;
  readonly name: string;
  readonly self: string;
  readonly description?: string;
  readonly iconUrl?: string;
  readonly statusColor?: string;
  /** If true, this priority is the default. */
  readonly isDefault?: boolean;
  /** The avatarId of the avatar for the issue priority. */
  readonly avatarId?: number;
}

/**
 * A Jira status (for example Open, In Progress, or Done).
 *
 * It includes the status category and the scope information.
 */
export interface Status {
  readonly id: string;
  readonly name: string;
  readonly self?: string;
  readonly description?: string;
  readonly statusCategory?: StatusCategory;
  readonly scope?: Record<string, unknown>;
  readonly usages?: Record<string, unknown>[];
}

/**
 * A Jira status category (for example New, In Progress, or Done).
 *
 * It groups the issue statuses at a high level.
 */
export interface StatusCategory {
  readonly id: number;
  readonly key: string;
  readonly name: string;
  readonly colorName: string;
  readonly self?: string;
}

/**
 * A Jira workflow transition (for example Resolve Issue or Start Progress).
 *
 * It includes the target status. It also shows if the transition is global, initial, or
 * conditional.
 */
export interface Transition {
  readonly id: string;
  readonly name: string;
  readonly to: {
    readonly id: string;
    readonly name: string;
    readonly statusCategory?: StatusCategory;
  };
  readonly hasScreen?: boolean;
  readonly isGlobal?: boolean;
  readonly isInitial?: boolean;
  readonly isConditional?: boolean;
}

/**
 * The wrapper for a Jira search result. The search API returns it.
 *
 * It contains the list of the issues that the search finds and the pagination metadata.
 */
export interface SearchResult {
  readonly issues: Issue[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly expand?: string;
}

// --- Params ---

/** The parameters to get one Jira issue. */
export interface GetIssueParams {
  readonly fields?: string[];
  /** A comma-separated list of expand options (type: string in spec). */
  readonly expand?: string;
  readonly properties?: string[];
  /** If true, the entries of `fields` are field keys, not field IDs. */
  readonly fieldsByKeys?: boolean;
  /** If true, the server adds the project to the Recently viewed project list of the user. */
  readonly updateHistory?: boolean;
  /** If true, the request fails quickly if an error occurs while the server reads the fields. */
  readonly failFast?: boolean;
}

/** The request body to create a Jira issue. */
export interface CreateIssueData {
  readonly fields: Record<string, unknown>;
  readonly update?: Record<string, unknown[]>;
  readonly properties?: Record<string, unknown>[];
  /** More information about the issue history (spec: HistoryMetadata). */
  readonly historyMetadata?: Record<string, unknown>;
  readonly transition?: { readonly id: string; readonly looped?: boolean };
}

/** The request body to update a Jira issue. */
export interface UpdateIssueData {
  readonly fields?: Record<string, unknown>;
  readonly update?: Record<string, unknown[]>;
  readonly properties?: Record<string, unknown>[];
  /** More information about the issue history (spec: HistoryMetadata). */
  readonly historyMetadata?: Record<string, unknown>;
  readonly transition?: { readonly id: string; readonly looped?: boolean };
}

/** The request body to transition a Jira issue. */
export interface TransitionData {
  /** `looped` keeps the issue in its status (spec: IssueTransition). */
  readonly transition: { readonly id: string; readonly looped?: boolean };
  readonly fields?: Record<string, unknown>;
  readonly update?: Record<string, unknown[]>;
  readonly properties?: Record<string, unknown>[];
  /** More information about the issue history (spec: HistoryMetadata). */
  readonly historyMetadata?: Record<string, unknown>;
}

/** The parameters to get a list of Jira projects. */
export interface ListProjectsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?:
    | 'category'
    | '-category'
    | '+category'
    | 'key'
    | '-key'
    | '+key'
    | 'name'
    | '-name'
    | '+name'
    | 'owner'
    | '-owner'
    | '+owner'
    | 'issueCount'
    | '-issueCount'
    | '+issueCount'
    | 'lastIssueUpdatedDate'
    | '-lastIssueUpdatedDate'
    | '+lastIssueUpdatedDate'
    | 'archivedDate'
    | '-archivedDate'
    | '+archivedDate'
    | 'deletedDate'
    | '-deletedDate'
    | '+deletedDate';
  readonly expand?: string[];
  readonly status?: string[];
  readonly typeKey?: string;
  /** The permission action that is necessary on the returned projects. The default is `view`. */
  readonly action?: 'view' | 'browse' | 'edit' | 'create';
  /**
   * A filter by project IDs (int64, type: array). The client sends one query parameter for each
   * value. Strings keep the full precision.
   */
  readonly id?: readonly (string | number)[];
  /**
   * A filter by project keys (type: array). The client sends one query parameter for each value.
   */
  readonly keys?: string[];
  /** A filter by text in the project name, description, or key. */
  readonly query?: string;
  /** A filter by the project category ID (int64). Strings keep the full precision. */
  readonly categoryId?: string | number;
  /** A JQL query that filters projects by entity properties. */
  readonly propertyQuery?: string;
  /** A filter by properties (type: array). The client sends one query parameter for each value. */
  readonly properties?: string[];
}

/** The parameters for Jira JQL search queries. */
export interface SearchParams {
  readonly jql: string;
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly fields?: string[];
  /**
   * The expand options. For GET `/search`, the client serializes them as a comma-separated
   * `type:string` query parameter. In the request body of POST `/search`
   * (`SearchRequestBean.expand`), the value is `type:array`.
   */
  readonly expand?: string[];
  /**
   * This property controls how the server validates the JQL query. Enum: "strict" | "warn" |
   * "none" | "true" | "false".
   */
  readonly validateQuery?: 'strict' | 'warn' | 'none' | 'true' | 'false';
  /**
   * The list of issue properties to return (type: array). For GET, the client sends one query
   * parameter for each value.
   */
  readonly properties?: string[];
  /** If true, the entries of `fields` are field keys, not field IDs. */
  readonly fieldsByKeys?: boolean;
}

/** The parameters to find Jira users. */
export interface SearchUsersParams {
  readonly query?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
  /** A filter by account ID. */
  readonly accountId?: string;
  /** A query string that filters the users by their user properties. */
  readonly property?: string;
}

/** An entity property key-value pair (spec: EntityProperty). */
export interface EntityProperty {
  readonly key?: string;
  readonly value?: unknown;
}

/**
 * The limit on who can see an issue comment (spec: Visibility). The limit is a group or a role. It
 * applies only to the comment. The issue keeps its own permissions.
 */
export interface Visibility {
  readonly type?: 'group' | 'role';
  readonly value?: string;
  /**
   * The ID of the group or the name of the role. Only this group or role can see the comment. This
   * limit does not apply to the issue.
   */
  readonly identifier?: string | null;
}

/** A Jira issue comment. */
export interface IssueComment {
  readonly id: string;
  readonly self: string;
  readonly author?: UserRef;
  readonly updateAuthor?: UserRef;
  readonly body: Record<string, unknown>;
  readonly renderedBody?: string;
  readonly created: string;
  readonly updated: string;
  readonly visibility?: Visibility;
  /** If true, users can see the comment in Jira Service Desk. */
  readonly jsdPublic?: boolean;
  /** If true, a person added the comment from an external email. */
  readonly jsdAuthorCanSeeRequest?: boolean;
  readonly properties?: EntityProperty[];
}

/** A Jira issue attachment. */
export interface IssueAttachment {
  readonly id: string;
  readonly self: string;
  readonly filename: string;
  readonly author?: UserRef;
  readonly created: string;
  readonly size: number;
  readonly mimeType: string;
  readonly content: string;
  readonly thumbnail?: string;
}

/** A Jira label (string). */
export type JiraLabel = string;

// --- Comment Params ---

/** The parameters to get a list of comments on an issue. */
export interface ListIssueCommentsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly orderBy?: 'created' | '-created' | '+created';
  readonly expand?: string;
}

/** The request body to create a comment on an issue. */
export interface CreateIssueCommentData {
  readonly body: Record<string, unknown>;
  readonly visibility?: Visibility;
  readonly properties?: EntityProperty[];
}

/** The request body to update an issue comment. */
export interface UpdateIssueCommentData {
  readonly body: Record<string, unknown>;
  readonly visibility?: Visibility;
  readonly properties?: EntityProperty[];
}

// --- Label Params ---

/** The parameters to get a list of Jira labels. */
export interface ListLabelsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** A case-insensitive prefix that filters the labels before pagination. */
  readonly query?: string;
  /**
   * The scope of the request: `RECENT_PROJECTS` or `ALL_BROWSEABLE_PROJECTS`. If you do not set
   * this property, the scope of the request has no limit. If the value is blank, or if the server
   * does not know the value, the request uses `ALL_BROWSEABLE_PROJECTS`.
   */
  readonly scope?: string;
}

// --- User Management Types (B797-B808) ---

/** The request body to create a Jira user (B798). */
export interface CreateUserData {
  readonly emailAddress: string;
  /**
   * @deprecated No longer available (spec). If the user has a display name, the server does not
   * change it.
   */
  readonly displayName?: string;
  /** @deprecated No longer available (spec, user-privacy migration). */
  readonly name?: string;
  /**
   * @deprecated No longer available (spec). If the user has a password, the server does not change
   * it.
   */
  readonly password?: string;
  /** @deprecated Deprecated. Do not use this property (spec). Use `products`. */
  readonly applicationKeys?: string[];
  /**
   * The products that the new user can access: `jira-core`, `jira-servicedesk`,
   * `jira-product-discovery`, and `jira-software`. The spec makes this property necessary. For no
   * product access, give `[]`. The property is optional here only to prevent a breaking type
   * change.
   */
  readonly products?: string[];
}

/** The parameters to find assignable users in one or more projects (B799). */
export interface AssignableMultiProjectSearchParams {
  readonly query?: string;
  /** @deprecated No longer available (spec, user-privacy migration). Use `query` or `accountId`. */
  readonly username?: string;
  readonly accountId?: string;
  readonly projectKeys?: string[];
  readonly maxResults?: number;
  readonly startAt?: number;
}

/** The parameters to find assignable users for a project or an issue (B800). */
export interface AssignableSearchParams {
  /**
   * The project ID or key. If you do not give `issueKey` and you do not give `issueId`, this
   * property is necessary.
   */
  readonly project?: string;
  readonly query?: string;
  readonly sessionId?: string;
  /** @deprecated No longer available (spec, user-privacy migration). Use `query` or `accountId`. */
  readonly username?: string;
  readonly accountId?: string;
  /** The key of the issue for which the request finds assignable users. */
  readonly issueKey?: string;
  /** The ID of the issue for which the request finds assignable users. */
  readonly issueId?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly actionDescriptorId?: number;
  readonly recommend?: boolean;
  /**
   * A filter by account type (type: array). The client sends one query parameter for each value.
   */
  readonly accountType?: string[];
  /** A filter by app type (type: array). The client sends one query parameter for each value. */
  readonly appType?: string[];
}

/** The parameters to get users in bulk (B801). */
export interface BulkUsersParams {
  readonly accountId: string[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The wrapper of the paginated response for the request that gets users in bulk (B801). */
export interface BulkUsersResponse {
  readonly maxResults: number;
  readonly startAt: number;
  readonly total: number;
  readonly isLast: boolean;
  readonly values: User[];
}

/** The parameters for the bulk migration of account IDs (B802). */
export interface BulkMigrationParams {
  readonly username?: string[];
  readonly key?: string[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The migration mapping from the legacy key to the accountId (B802). */
export interface UserMigrationRecord {
  readonly key?: string;
  readonly accountId?: string;
  readonly username?: string;
}

/** A user column setting (B804/B805). */
export interface UserColumnItem {
  readonly label: string;
  readonly value: string;
}

/** The response for the user email endpoint (B806). */
export interface UserEmailRecord {
  readonly accountId: string;
  readonly email: string;
}

/**
 * The response for the bulk email endpoint (B807).
 *
 * Spec: `UnrestrictedUserEmail`. It is one `{ accountId, email }` object, **not** a wrapper with a
 * `values` array. The spec has `additionalProperties: true`, so the response can have more fields.
 */
export interface BulkUserEmailsResponse {
  readonly accountId?: string;
  readonly email?: string;
}

/** A group entry that the user groups endpoint returns (B808). Spec: GroupName. */
export interface UserGroupEntry {
  readonly name?: string;
  readonly self?: string;
  /** The ID of the group. It can be null. */
  readonly groupId?: string | null;
}

/** The parameters to get the groups of a user (B808). */
export interface GetUserGroupsParams {
  readonly accountId: string;
  /** @deprecated No longer available (spec, user-privacy migration). Use `accountId`. */
  readonly username?: string;
  /** @deprecated No longer available (spec, user-privacy migration). Use `accountId`. */
  readonly key?: string;
}

// --- User property / extended search types (B809-B819) ---

/** The parameters to find users by permission. */
export interface GetPermissionUsersParams {
  readonly projectKey?: string;
  readonly issueKey?: string;
  readonly query?: string;
  readonly permissions?: string[];
  /** @deprecated No longer available (spec, user-privacy migration). Use `query` or `accountId`. */
  readonly username?: string;
  readonly accountId?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** A short user entry that the user picker endpoint returns. */
export interface UserPickerEntry {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly html?: string;
}

/** The response from the user picker endpoint (B810). */
export interface UserPickerResponse {
  readonly users: readonly UserPickerEntry[];
  readonly header?: string;
  readonly total?: number;
}

/** The parameters for the user picker endpoint. */
export interface UserPickerParams {
  readonly query: string;
  readonly maxResults?: number;
  readonly showAvatar?: boolean;
  /** @deprecated No longer available (spec, user-privacy migration). Use `excludeAccountIds`. */
  readonly exclude?: string[];
  readonly excludeAccountIds?: string[];
  readonly avatarSize?: string;
  readonly excludeConnectUsers?: boolean;
}

/** One property key entry that the list-properties endpoint returns. */
export interface UserPropertyKey {
  readonly key: string;
  readonly self: string;
}

/** The response from the list user properties endpoint (B811). */
export interface UserPropertyKeys {
  readonly keys: readonly UserPropertyKey[];
}

/** The response from the get user property endpoint (B813). */
export interface UserProperty {
  readonly key: string;
  readonly value: unknown;
}

/**
 * The parameters that identify a user by key or account ID. The property endpoints use these
 * parameters.
 */
export interface UserIdentifierParams {
  /** @deprecated No longer available (spec, user-privacy migration). Use `accountId`. */
  readonly userKey?: string;
  readonly accountId?: string;
}

/** The paginated response wrapper for User values (B815). Spec: PageBeanUser. */
export interface UserSearchQueryResult {
  readonly values?: readonly User[];
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly total?: number;
  readonly isLast?: boolean;
  readonly nextPage?: string;
  readonly self?: string;
}

/** A user key entry that the user search/query/key endpoint returns. Spec: UserKey. */
export interface UserKeyEntry {
  readonly key?: string;
  readonly accountId?: string;
}

/** The paginated response wrapper for user keys (B816). Spec: PageBeanUserKey. */
export interface UserKeySearchQueryResult {
  readonly values?: readonly UserKeyEntry[];
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly total?: number;
  readonly isLast?: boolean;
  readonly nextPage?: string;
  readonly self?: string;
}

/** The parameters for GET /rest/api/3/user/search/query (B815) and for the key variant (B816). */
export interface SearchUsersQueryParams {
  readonly query?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The parameters for GET /rest/api/3/user/viewissue/search (B817). */
export interface ViewIssueSearchUsersParams {
  readonly issueKey?: string;
  readonly projectKey?: string;
  readonly query?: string;
  readonly maxResults?: number;
  /** @deprecated No longer available (spec, user-privacy migration). Use `query` or `accountId`. */
  readonly username?: string;
  readonly accountId?: string;
  readonly startAt?: number;
}

/** The parameters for GET /rest/api/3/users (B818). */
export interface ListAllUsersParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** A comma-separated list of expand options. */
  readonly expand?: string;
}

/** The parameters for GET /rest/api/3/users/search (B819). */
export interface SearchAllUsersParams {
  /**
   * @deprecated The GET /users/search spec does not declare this property. Jira does not use it as
   * a filter.
   */
  readonly query?: string;
  /**
   * @deprecated The GET /users/search spec does not declare this property. Jira does not use it as
   * a filter.
   */
  readonly username?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
  /** A comma-separated list of expand options. */
  readonly expand?: string;
}
