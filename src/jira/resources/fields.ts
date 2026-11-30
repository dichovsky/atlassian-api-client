import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { OffsetPaginatedResponse } from '../../core/pagination.js';
import { validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import type { TaskProgressBeanObject } from './workflowscheme.js';

/** The schema of a Jira field (JsonTypeBean). */
export interface FieldSchema {
  readonly type: string;
  readonly system?: string;
  readonly custom?: string;
  readonly customId?: number;
  readonly items?: string;
  readonly configuration?: Record<string, unknown>;
}

/**
 * A Jira field that the paginated GET /field/search endpoint returns.
 * Spec: Field schema. The spec makes id, name, and schema necessary.
 * This type does NOT include `custom`, `orderable`, `navigable`, `searchable`,
 * `clauseNames`, or `scope`. These properties are part of FieldDetails (GET /field).
 */
export interface Field {
  readonly id: string;
  readonly name: string;
  /** The field name, translated for the user that sends the request. */
  readonly translatedName?: string;
  readonly schema: FieldSchema;
  readonly key?: string;
  readonly description?: string;
  /** The field description, translated for the user that sends the request. */
  readonly translatedDescription?: string;
  readonly isLocked?: boolean;
  readonly isUnscreenable?: boolean;
  readonly contextsCount?: number;
  readonly screensCount?: number;
  readonly projectsCount?: number;
  readonly searcherKey?: string;
  readonly stableId?: string;
  readonly typeDisplayName?: string;
  readonly lastUsed?: {
    readonly type?: 'TRACKED' | 'NOT_TRACKED' | 'NO_INFORMATION';
    readonly value?: string;
  };
}

/**
 * A Jira field that GET /field (all fields, flat array) and POST /field (create custom field)
 * return. Spec: FieldDetails schema.
 * This type includes `custom`, `orderable`, `navigable`, `searchable`, `clauseNames`, `scope`.
 */
export interface FieldDetails {
  readonly id: string;
  readonly key?: string;
  readonly name: string;
  readonly custom: boolean;
  readonly orderable?: boolean;
  readonly navigable?: boolean;
  readonly searchable?: boolean;
  readonly clauseNames?: string[];
  readonly scope?: {
    readonly type: 'PROJECT' | 'TEMPLATE';
    readonly project?: { readonly id: string };
  };
  readonly schema?: FieldSchema;
}

/**
 * The searcher keys that Jira custom fields accept.
 * Spec: CustomFieldDefinitionJsonBean.searcherKey enum.
 */
export type FieldSearcherKey =
  | 'com.atlassian.jira.plugin.system.customfieldtypes:cascadingselectsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:daterange'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:datetimerange'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:exactnumber'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:exacttextsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:grouppickersearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:labelsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:multiselectsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:numberrange'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:projectsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:textsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:userpickergroupsearcher'
  | 'com.atlassian.jira.plugin.system.customfieldtypes:versionsearcher';

/** The request body that creates a new custom Jira field. */
export interface CreateFieldData {
  readonly name: string;
  readonly description?: string;
  readonly type: string;
  readonly searcherKey?: FieldSearcherKey;
}

/** The request body that updates a custom Jira field. */
export interface UpdateFieldData {
  readonly name?: string;
  readonly description?: string;
  readonly searcherKey?: FieldSearcherKey;
}

/**
 * The orderBy values that GET /field/search accepts.
 * Spec: contextsCount, lastUsed, name, screensCount, projectsCount (with an optional +/- prefix).
 * The `| (string & {})` tail keeps autocomplete, and the type also accepts all other strings.
 */
export type FieldOrderBy =
  | 'contextsCount'
  | '-contextsCount'
  | '+contextsCount'
  | 'lastUsed'
  | '-lastUsed'
  | '+lastUsed'
  | 'name'
  | '-name'
  | '+name'
  | 'screensCount'
  | '-screensCount'
  | '+screensCount'
  | 'projectsCount'
  | '-projectsCount'
  | '+projectsCount'
  | (string & {});

/** The query parameters to get one page of Jira fields. */
export interface ListFieldsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly type?: ('custom' | 'system')[];
  readonly id?: string[];
  readonly query?: string;
  readonly orderBy?: FieldOrderBy;
  readonly expand?: string;
  /** The project IDs to filter by. Spec: projectIds (int64[]). B446 */
  readonly projectIds?: number[];
}

/** A custom field context. */
export interface FieldContext {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly isGlobalContext: boolean;
  readonly isAnyIssueType: boolean;
}

/** One page of FieldContext items. */
export type FieldContextPage = OffsetPaginatedResponse<FieldContext>;

/** The query parameters to get one page of field contexts (B415). */
export interface ListFieldContextsParams {
  readonly isAnyIssueType?: boolean;
  readonly isGlobalContext?: boolean;
  readonly contextId?: number[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The request body that creates a custom field context (B416). */
export interface CreateFieldContextData {
  readonly name: string;
  readonly description?: string;
  readonly projectIds?: string[];
  readonly issueTypeIds?: string[];
}

/**
 * The shape of the response that POST /field/{fieldId}/context returns
 * (CreateCustomFieldContext). B416
 */
export interface CreatedFieldContext {
  readonly id?: string;
  readonly name: string;
  readonly description?: string;
  readonly projectIds?: string[];
  readonly issueTypeIds?: string[];
}

/** The request body that updates a custom field context (B418). */
export interface UpdateFieldContextData {
  readonly name?: string;
  readonly description?: string;
}

/** One custom field context option (B421). */
export interface FieldContextOption {
  readonly id: string;
  readonly value: string;
  readonly disabled: boolean;
  readonly optionId?: string;
}

/** One page of FieldContextOption items (B421). */
export type FieldContextOptionPage = OffsetPaginatedResponse<FieldContextOption>;

/** The query parameters to get one page of field context options (B421). */
export interface ListFieldContextOptionsParams {
  readonly optionId?: number;
  /**
   * A literal substring of the option value. The filter is case-insensitive. If the query is
   * blank, all the values pass the filter.
   */
  readonly query?: string;
  readonly onlyOptions?: boolean;
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** One option to create in a field context (B422). */
export interface FieldContextOptionCreateItem {
  readonly value: string;
  readonly disabled?: boolean;
  readonly optionId?: string;
}

/** The request body that creates many custom field context options in one request (B422). */
export interface BulkCreateFieldContextOptionData {
  readonly options?: readonly FieldContextOptionCreateItem[];
}

/** The response body that POST /field/{fieldId}/context/{contextId}/option returns (B422). */
export interface CreatedFieldContextOptionsList {
  readonly options?: readonly FieldContextOption[];
}

/** One option to update in a field context (B423). */
export interface FieldContextOptionUpdateItem {
  readonly id: string;
  readonly value?: string;
  readonly disabled?: boolean;
}

/** The request body that updates many custom field context options in one request (B423). */
export interface BulkUpdateFieldContextOptionData {
  readonly options?: readonly FieldContextOptionUpdateItem[];
}

/**
 * The response body that PUT /field/{fieldId}/context/{contextId}/option returns (B423).
 * In the spec, `CustomFieldUpdatedContextOptionsList` contains `CustomFieldOptionUpdate` items
 * (id + value? + disabled?). The items do not have the full `CustomFieldContextOption` shape.
 */
export interface UpdatedFieldContextOptionsList {
  readonly options?: readonly FieldContextOptionUpdateItem[];
}

/** The query parameters to replace a custom field option on issues (B425). */
export interface ReplaceContextOptionOnIssuesParams {
  readonly replaceWith?: number;
  readonly jql?: string;
}

/**
 * The task progress result that
 * DELETE /field/{fieldId}/context/{contextId}/option/{optionId}/issue returns (B425, 303).
 */
export interface TaskProgressBeanRemoveOptionFromIssuesResult {
  readonly id: string;
  readonly self: string;
  readonly description?: string;
  readonly status: string;
  readonly message?: string;
  readonly progress: number;
  readonly elapsedRuntime: number;
  readonly submitted: number;
  readonly submittedBy: number;
  readonly started?: number;
  readonly finished?: number;
  readonly lastUpdate: number;
  readonly result?: {
    readonly modifiedIssues?: readonly number[];
    readonly unmodifiedIssues?: readonly number[];
    readonly errors?: unknown;
  };
}

/** The request body that changes the sequence of custom field context options (B426). */
export interface OrderFieldContextOptionsData {
  readonly customFieldOptionIds: readonly string[];
  readonly after?: string;
  readonly position?: 'First' | 'Last';
}

// ── Issue-type mapping types (B419, B420, B429) ──────────────────────────────

/**
 * The request body that adds issue types to a context or removes issue types from it (B419, B420).
 */
export interface FieldContextIssueTypeIdsBody {
  readonly issueTypeIds: readonly string[];
}

/**
 * The request body that adds issue types to a context (B419). Spec: `AddIssueTypesToContext`.
 *
 * @remarks
 * The caller must give a minimum of one of `issueTypeIds` and `isAnyIssueType`.
 * The value `issueTypeIds: []` counts as given.
 */
export interface AddIssueTypesToContextBody {
  /**
   * The issue type IDs to add. If `isAnyIssueType` is set, this property is optional and nullable.
   */
  readonly issueTypeIds?: readonly string[] | null;
  /** If true, the request adds or keeps the any-issue-type mapping. The default is false. */
  readonly isAnyIssueType?: boolean;
  /**
   * The default value for the mappings that the request adds. If you do not give it, Jira copies
   * the default of the first mapping that the context has.
   */
  readonly defaultValue?: FieldContextDefaultValue;
}

/** One mapping of a context to an issue type (B429). */
export interface FieldContextIssueTypeMapping {
  /** The ID of the context. */
  readonly contextId: string;
  /** The ID of the issue type. It is missing if isAnyIssueType is true. */
  readonly issueTypeId?: string;
  /** If true, the context applies to all issue types. */
  readonly isAnyIssueType?: boolean;
}

/** One page of FieldContextIssueTypeMapping items (B429). */
export type FieldContextIssueTypeMappingPage =
  OffsetPaginatedResponse<FieldContextIssueTypeMapping>;

/** The query parameters to get one page of field context issue-type mappings (B429). */
export interface ListFieldContextIssueTypeMappingParams {
  readonly contextId?: number[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

// ── Default-value polymorphic types (B905, B906) ─────────────────────────────
//
// Spec: CustomFieldContextDefaultValue (oneOf, discriminated by `type`)
// Snapshot date: 2026-11-08
//
// All 28 spec-defined variants are typed exactly below (no variant is silently
// lumped into a fallback). A forward-compat fallback is appended at the end of
// the union for unknown future variants.
//
// Variant inventory (28 typed exactly):
//   datepicker         → FieldContextDefaultValueDate
//   datetimepicker     → FieldContextDefaultValueDateTime
//   float              → FieldContextDefaultValueFloat
//   forge.datetime     → FieldContextDefaultValueForgeDateTimeField
//   forge.group        → FieldContextDefaultValueForgeGroupField
//   forge.group.list   → FieldContextDefaultValueForgeMultiGroupField
//   forge.number       → FieldContextDefaultValueForgeNumberField
//   forge.object       → FieldContextDefaultValueForgeObjectField
//   forge.string       → FieldContextDefaultValueForgeStringField
//   forge.string.list  → FieldContextDefaultValueForgeMultiStringField
//   forge.user         → FieldContextDefaultValueForgeUserField
//   forge.user.list    → FieldContextDefaultValueForgeMultiUserField
//   grouppicker.multiple → FieldContextDefaultValueMultipleGroupPicker
//   grouppicker.single → FieldContextDefaultValueSingleGroupPicker
//   labels             → FieldContextDefaultValueLabels
//   longtext           → FieldContextDefaultValueLongText
//   multi.user.select  → FieldContextDefaultValueMultiUserPicker
//   option.cascading   → FieldContextDefaultValueCascadingOption
//   option.multiple    → FieldContextDefaultValueMultipleOption
//   option.single      → FieldContextDefaultValueSingleOption
//   project            → FieldContextDefaultValueProject
//   readonly           → FieldContextDefaultValueReadOnly
//   single.user.select → FieldContextSingleUserPickerDefaults
//   textarea           → FieldContextDefaultValueTextArea
//   textfield          → FieldContextDefaultValueTextField
//   url                → FieldContextDefaultValueURL
//   version.multiple   → FieldContextDefaultValueMultipleVersionPicker
//   version.single     → FieldContextDefaultValueSingleVersionPicker

/** The filter for the autocomplete suggestions of a user picker. */
export interface FieldContextUserFilter {
  readonly enabled: boolean;
  readonly groups?: readonly string[];
  readonly roleIds?: readonly number[];
}

/** type: `option.cascading`. The default value of a cascading select list. */
export interface FieldContextDefaultValueCascadingOption {
  readonly type: 'option.cascading';
  readonly contextId: string;
  readonly optionId: string;
  readonly cascadingOptionId?: string;
}

/** type: `option.multiple`. The default value of a multi-select list or a checkbox list. */
export interface FieldContextDefaultValueMultipleOption {
  readonly type: 'option.multiple';
  readonly contextId: string;
  readonly optionIds: readonly string[];
}

/** type: `option.single`. The default value of a single-select list or a radio-button list. */
export interface FieldContextDefaultValueSingleOption {
  readonly type: 'option.single';
  readonly contextId: string;
  readonly optionId: string;
}

/** type: `single.user.select`. The default value of a single user picker. */
export interface FieldContextDefaultValueSingleUserPicker {
  readonly type: 'single.user.select';
  readonly contextId: string;
  readonly accountId: string;
  readonly userFilter: FieldContextUserFilter;
}

/** type: `multi.user.select`. The default value of a multi user picker. */
export interface FieldContextDefaultValueMultiUserPicker {
  readonly type: 'multi.user.select';
  readonly contextId: string;
  readonly accountIds: readonly string[];
}

/** type: `grouppicker.single`. The default value of a single group picker. */
export interface FieldContextDefaultValueSingleGroupPicker {
  readonly type: 'grouppicker.single';
  readonly contextId: string;
  readonly groupId: string;
}

/** type: `grouppicker.multiple`. The default value of a multiple group picker. */
export interface FieldContextDefaultValueMultipleGroupPicker {
  readonly type: 'grouppicker.multiple';
  readonly contextId: string;
  readonly groupIds: readonly string[];
}

/** type: `datepicker`. The default value of a date field (ISO date string). */
export interface FieldContextDefaultValueDate {
  readonly type: 'datepicker';
  readonly contextId: string;
  readonly date?: string;
  readonly useCurrent?: boolean;
}

/** type: `datetimepicker`. The default value of a date-time field (ISO datetime string). */
export interface FieldContextDefaultValueDateTime {
  readonly type: 'datetimepicker';
  readonly contextId: string;
  readonly dateTime?: string;
  readonly useCurrent?: boolean;
}

/** type: `url`. The default value of a URL field. */
export interface FieldContextDefaultValueURL {
  readonly type: 'url';
  readonly contextId: string;
  readonly url: string;
}

/** type: `project`. The default value of a project picker. */
export interface FieldContextDefaultValueProject {
  readonly type: 'project';
  readonly contextId: string;
  readonly projectId: string;
}

/** type: `float`. The default value of a floating-point number field. */
export interface FieldContextDefaultValueFloat {
  readonly type: 'float';
  readonly contextId: string;
  readonly number: number;
}

/** type: `labels`. The default value of a labels field. */
export interface FieldContextDefaultValueLabels {
  readonly type: 'labels';
  readonly contextId: string;
  readonly labels: readonly string[];
}

/**
 * type: `longtext`. The default value of a plain-text paragraph field. The value keeps the line
 * breaks.
 */
export interface FieldContextDefaultValueLongText {
  readonly type: 'longtext';
  readonly contextId: string;
  readonly text?: string;
}

/** type: `textfield`. The default value of a text field. The maximum length is 254 characters. */
export interface FieldContextDefaultValueTextField {
  readonly type: 'textfield';
  readonly contextId: string;
  readonly text?: string;
}

/**
 * The default value of a text area field. The character limit of text fields on the Jira instance
 * applies.
 */
export interface FieldContextDefaultValueTextArea {
  readonly type: 'textarea';
  readonly contextId: string;
  readonly text?: string;
}

/**
 * type: `readonly`. The default value of a read-only text field. The maximum length is 255
 * characters.
 */
export interface FieldContextDefaultValueReadOnly {
  readonly type: 'readonly';
  readonly contextId: string;
  readonly text?: string;
}

/** type: `version.single`. The default value of a single version picker. */
export interface FieldContextDefaultValueSingleVersionPicker {
  readonly type: 'version.single';
  readonly contextId: string;
  readonly versionId: string;
  readonly versionOrder?: string;
}

/** type: `version.multiple`. The default value of a multiple version picker. */
export interface FieldContextDefaultValueMultipleVersionPicker {
  readonly type: 'version.multiple';
  readonly contextId: string;
  readonly versionIds: readonly string[];
  readonly versionOrder?: string;
}

/**
 * type: `forge.string`. The default value of a Forge string field. The maximum length is 254
 * characters.
 */
export interface FieldContextDefaultValueForgeStringField {
  readonly type: 'forge.string';
  readonly contextId: string;
  readonly text?: string;
}

/**
 * type: `forge.string.list`. The default value of a Forge field that has a collection of strings.
 */
export interface FieldContextDefaultValueForgeMultiStringField {
  readonly type: 'forge.string.list';
  readonly contextId: string;
  readonly values?: readonly string[];
}

/** type: `forge.object`. The default value of a Forge object field. */
export interface FieldContextDefaultValueForgeObjectField {
  readonly type: 'forge.object';
  readonly contextId: string;
  readonly object?: Record<string, unknown>;
}

/** type: `forge.datetime`. The default value of a Forge date-time field. */
export interface FieldContextDefaultValueForgeDateTimeField {
  readonly type: 'forge.datetime';
  readonly contextId: string;
  readonly dateTime?: string;
  readonly useCurrent?: boolean;
}

/** type: `forge.group`. The default value of a Forge group field. */
export interface FieldContextDefaultValueForgeGroupField {
  readonly type: 'forge.group';
  readonly contextId: string;
  readonly groupId: string;
}

/** type: `forge.group.list`. The default value of a Forge field that has a collection of groups. */
export interface FieldContextDefaultValueForgeMultiGroupField {
  readonly type: 'forge.group.list';
  readonly contextId: string;
  readonly groupIds: readonly string[];
}

/** type: `forge.number`. The default value of a Forge number field. */
export interface FieldContextDefaultValueForgeNumberField {
  readonly type: 'forge.number';
  readonly contextId: string;
  readonly number: number;
}

/** type: `forge.user`. The default value of a Forge user field. */
export interface FieldContextDefaultValueForgeUserField {
  readonly type: 'forge.user';
  readonly contextId: string;
  readonly accountId: string;
  readonly userFilter: FieldContextUserFilter;
}

/** type: `forge.user.list`. The default value of a Forge field that has a collection of users. */
export interface FieldContextDefaultValueForgeMultiUserField {
  readonly type: 'forge.user.list';
  readonly contextId: string;
  readonly accountIds: readonly string[];
}

/**
 * The type for the default-value variants that are not in the spec snapshot (2026-05-30).
 * It gives compatibility with future versions of the spec. The union has this type last, so the
 * typed variants come first in narrowing.
 */
export interface FieldContextDefaultValueUnknown {
  readonly type: string;
  readonly contextId: string;
  readonly [key: string]: unknown;
}

/**
 * The polymorphic union for CustomFieldContextDefaultValue.
 * The discriminator is the `type` string literal.
 * The union has 28 variants. Each variant has an accurate type from the spec snapshot 2026-11-08.
 * FieldContextDefaultValueUnknown at the end is the type for future variants.
 */
export type FieldContextDefaultValue =
  | FieldContextDefaultValueCascadingOption
  | FieldContextDefaultValueMultipleOption
  | FieldContextDefaultValueSingleOption
  | FieldContextDefaultValueSingleUserPicker
  | FieldContextDefaultValueMultiUserPicker
  | FieldContextDefaultValueSingleGroupPicker
  | FieldContextDefaultValueMultipleGroupPicker
  | FieldContextDefaultValueDate
  | FieldContextDefaultValueDateTime
  | FieldContextDefaultValueURL
  | FieldContextDefaultValueProject
  | FieldContextDefaultValueFloat
  | FieldContextDefaultValueLabels
  | FieldContextDefaultValueLongText
  | FieldContextDefaultValueTextField
  | FieldContextDefaultValueTextArea
  | FieldContextDefaultValueReadOnly
  | FieldContextDefaultValueSingleVersionPicker
  | FieldContextDefaultValueMultipleVersionPicker
  | FieldContextDefaultValueForgeStringField
  | FieldContextDefaultValueForgeMultiStringField
  | FieldContextDefaultValueForgeObjectField
  | FieldContextDefaultValueForgeDateTimeField
  | FieldContextDefaultValueForgeGroupField
  | FieldContextDefaultValueForgeMultiGroupField
  | FieldContextDefaultValueForgeNumberField
  | FieldContextDefaultValueForgeUserField
  | FieldContextDefaultValueForgeMultiUserField
  | FieldContextDefaultValueUnknown;

/** One page of FieldContextDefaultValue items (B905). */
export type FieldContextDefaultValuePage = OffsetPaginatedResponse<FieldContextDefaultValue>;

/** The query parameters to get one page of field context default values (B905). */
export interface ListFieldContextDefaultValueParams {
  readonly contextId?: number[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** A default value for one issue type in a field context. */
export interface IssueTypeDefaultValue {
  /**
   * If this property is true, the value applies to all the issue types that do not have their own
   * entry.
   */
  readonly isAnyIssueType?: boolean | null;
  /** The ID of one issue type, or null for the catch-all entry. */
  readonly issueTypeId?: string | null;
  /** The polymorphic default value of the field. */
  readonly value?: FieldContextDefaultValue;
}

/** The default values of one custom-field context, as one group. */
export interface ContextDefaultValues {
  readonly contextId: number;
  readonly defaultValues?: readonly IssueTypeDefaultValue[];
}

/** The page that the current grouped default-values endpoint returns. */
export type GroupedContextDefaultValuesPage = OffsetPaginatedResponse<ContextDefaultValues>;

/** The query parameters of the current grouped default-values endpoint. */
export interface GetContextDefaultValuesParams {
  readonly contextId?: number[];
  readonly issueTypeId?: string[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The request body that updates many field context default values in one request (B906). */
export interface FieldContextDefaultValueUpdateBody {
  readonly defaultValues?: readonly FieldContextDefaultValue[];
}

/**
 * One default-value update for an issue-type scope in a context.
 * Spec: `IssueTypeDefaultValueUpdate`.
 */
export interface IssueTypeDefaultValueUpdate {
  /** The ID of the context. */
  readonly contextId: number;
  /** The issue type that this default applies to. Do not give it if you use `isAnyIssueType`. */
  readonly issueTypeId?: string | null;
  /**
   * If true, this is the catch-all default for the issue types that do not have their own default.
   */
  readonly isAnyIssueType?: boolean | null;
  /** The new default value. If it is null, the request removes the default for this target. */
  readonly value?: FieldContextDefaultValue | null;
}

/**
 * The request body of PUT /field/{fieldId}/context/defaultValues.
 * Spec: `CustomFieldContextDefaultValuesUpdate`.
 */
export interface UpdateContextDefaultValuesBody {
  readonly defaultValues?: readonly IssueTypeDefaultValueUpdate[];
}

// ── Field-key option types (B433–B440) ─────────────────────────────────────

/**
 * The scope configuration of a field-key option.
 * Spec: IssueFieldOptionConfiguration.scope (IssueFieldOptionScopeBean)
 */
export interface IssueFieldOptionScope {
  /** DEPRECATED. The legacy project IDs. */
  readonly projects?: readonly number[];
  /** The projects in which the option is available. This property overrides the global context. */
  readonly projects2?: readonly {
    /** The ID of the project that the option attributes apply to. */
    readonly id?: number;
    /** The attributes of the option in the project. */
    readonly attributes?: readonly ('notSelectable' | 'defaultValue')[];
  }[];
  /**
   * If this property is in the object, the option is available in all projects, also if its value
   * is an empty object.
   * Spec: GlobalScopeBean.
   */
  readonly global?: {
    /** The attributes of the option in the global context. */
    readonly attributes?: readonly ('notSelectable' | 'defaultValue')[];
  };
}

/** The configuration of a field-key option. Spec: IssueFieldOptionConfiguration. */
export interface IssueFieldOptionConfiguration {
  /** DEPRECATED. The attributes that apply to the option. */
  readonly attributes?: readonly ('notSelectable' | 'defaultValue')[];
  /** The project scope of the option. */
  readonly scope?: IssueFieldOptionScope;
}

/**
 * One issue field option (managed by a Connect app).
 * Spec: IssueFieldOption. The spec makes id and value necessary.
 * B433, B434, B436, B437
 */
export interface IssueFieldOption {
  /** The unique ID of the option. */
  readonly id: number;
  /** The name of the option. Jira shows this name. */
  readonly value: string;
  /** Key-value properties that the caller selects. JQL queries can use these properties. */
  readonly properties?: Record<string, unknown>;
  /** The configuration of the scope and the attributes. */
  readonly config?: IssueFieldOptionConfiguration;
}

/** One page of IssueFieldOption items. B433, B439, B440 */
export type IssueFieldOptionPage = OffsetPaginatedResponse<IssueFieldOption>;

/** The query parameters to get one page of the field options (B433). */
export interface ListIssueFieldOptionsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/**
 * The request body that creates a field option (B434).
 * Spec: IssueFieldOptionCreateBean. The spec makes value necessary.
 */
export interface CreateIssueFieldOptionData {
  /** The name of the option. Jira shows this name. */
  readonly value: string;
  /** Key-value properties that the caller selects. JQL queries can use these properties. */
  readonly properties?: Record<string, unknown>;
  /** The configuration of the scope and the attributes. */
  readonly config?: IssueFieldOptionConfiguration;
}

/** The query parameters to replace a field option on issues (B438). */
export interface ReplaceIssueFieldOptionOnIssuesParams {
  /** The ID of the option that replaces the selected option. */
  readonly replaceWith?: number;
  /** A JQL query that gives the issues to update. */
  readonly jql?: string;
  /**
   * If true, the server overrides the screen security so that the request can change hidden
   * fields.
   */
  readonly overrideScreenSecurity?: boolean;
  /**
   * If true, the server overrides the screen security so that the request can change fields that
   * are not editable.
   */
  readonly overrideEditableFlag?: boolean;
}

/** The query parameters to get one page of field option suggestions (B439, B440). */
export interface ListIssueFieldOptionSuggestionsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  /** The ID of the project. The results include only the options that are available in it. */
  readonly projectId?: number;
}

// ── Field admin types (B414, B432, B442, B443, B444, B445, B446, B447) ──────

/** One project association entry that B414 returns.
 * Spec: FieldProjectAssociation */
export interface FieldProjectAssociation {
  readonly projectId?: string;
}

/** One page of FieldProjectAssociation items (B414).
 * Spec: PageBeanFieldProjectAssociation */
export type FieldProjectAssociationPage = OffsetPaginatedResponse<FieldProjectAssociation>;

/** The query parameters to get one page of field project associations (B414). */
export interface ListFieldProjectAssociationsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** One screen with tab data that B432 returns.
 * Spec: ScreenWithTab */
export interface ScreenWithTab {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly scope?: unknown;
  readonly tab?: {
    readonly id?: number;
    readonly name?: string;
  };
}

/** One page of ScreenWithTab items (B432).
 * Spec: PageBeanScreenWithTab */
export type ScreenWithTabPage = OffsetPaginatedResponse<ScreenWithTab>;

/** The query parameters to get one page of the screens for a field (B432). */
export interface ListScreensForFieldParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly expand?: string;
}

/** A context association item in an association request (B444, B445).
 * Spec: AssociationContextObject. The discriminator is `type` (for example PROJECT_ID). */
export interface AssociationContextObject {
  readonly type: string;
  readonly identifier?: unknown;
}

/** A field identifier item in an association request (B444, B445).
 * Spec: FieldIdentifierObject. The discriminator is `type` (for example FIELD_ID). */
export interface FieldIdentifierObject {
  readonly type: string;
  readonly identifier?: unknown;
}

/** The request body of PUT /rest/api/3/field/association (B445) and
 * DELETE /rest/api/3/field/association (B444).
 * Spec: FieldAssociationsRequest */
export interface FieldAssociationsRequest {
  readonly associationContexts: readonly AssociationContextObject[];
  readonly fields: readonly FieldIdentifierObject[];
}

/** The query parameters of GET /rest/api/3/field/search/trashed (B447). */
export interface ListTrashedFieldsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly id?: string[];
  readonly query?: string;
  readonly expand?: string;
  readonly orderBy?: string;
}

// ── Project mapping types (B427, B428, B430, B431) ──────────────────────────

/** The request body that assigns projects to a context or removes projects from it (B427, B428).
 * Spec: ProjectIds */
export interface FieldContextProjectIdsBody {
  readonly projectIds: readonly string[];
}

/** One context-to-project association entry (B431).
 * Spec: CustomFieldContextProjectMapping */
export interface FieldContextProjectMapping {
  /** The ID of the context. */
  readonly contextId: string;
  /** The ID of the project. It is missing for global contexts. */
  readonly projectId?: string;
  /** If true, the context is global (it applies to all projects). */
  readonly isGlobalContext?: boolean;
}

/** One page of FieldContextProjectMapping items (B431).
 * Spec: PageBeanCustomFieldContextProjectMapping */
export type FieldContextProjectMappingPage = OffsetPaginatedResponse<FieldContextProjectMapping>;

/** The query parameters to get one page of context-to-project mappings (B431). */
export interface ListFieldContextProjectMappingParams {
  /** The IDs of the contexts to filter by. */
  readonly contextId?: number[];
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** One project+issueType entry in the request that gets the contexts for many pairs (B430).
 * Spec: ProjectIssueTypeMapping */
export interface FieldContextProjectIssueTypeMapping {
  readonly projectId: string;
  readonly issueTypeId: string;
}

/** The request body that gets the contexts for many project+issueType pairs (B430).
 * Spec: ProjectIssueTypeMappings */
export interface FieldContextMappingBulkBody {
  readonly mappings: readonly FieldContextProjectIssueTypeMapping[];
}

/** One result item from the request that gets the contexts for many pairs (B430).
 * Spec: ContextForProjectAndIssueType. The spec makes contextId necessary (non-nullable string). */
export interface FieldContextForProjectAndIssueType {
  readonly contextId: string;
  readonly issueTypeId: string;
  readonly projectId: string;
}

/** One page of results of the request that gets the contexts for many pairs (B430).
 * Spec: PageBeanContextForProjectAndIssueType */
export type FieldContextMappingPage = OffsetPaginatedResponse<FieldContextForProjectAndIssueType>;

/** The query parameters of the request that gets the contexts for many pairs (B430). */
export interface GetFieldContextMappingsParams {
  readonly startAt?: number;
  readonly maxResults?: number;
}

/** The options of {@link FieldsResource.delete}. */
export interface DeleteFieldParams {
  /**
   * Only the SDK uses this option. The SDK does not send it to the server. If true, the method
   * returns the deletion task (`TaskProgressBeanObject`) and not `void`.
   */
  readonly returnTask?: boolean;
}

export class FieldsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets one page of the fields, with optional filters. */
  async list(params?: ListFieldsParams): Promise<OffsetPaginatedResponse<Field>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.query !== undefined) query['query'] = params.query;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }
    // `type`, `id` and `projectIds` are `type: array` query params (repeated
    // `id=a&id=b` per the v3 spec), built into the path — not CSV-joined into
    // the scalar query bag (which collapses duplicate keys).
    let path = appendRepeatedParams(`${this.baseUrl}/field/search`, 'type', params?.type);
    path = appendRepeatedParams(path, 'id', params?.id);
    path = appendRepeatedParams(path, 'projectIds', params?.projectIds);

    const response = await this.transport.request<OffsetPaginatedResponse<Field>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /** Gets all the fields (flat array, without pagination). Spec: GET /field → FieldDetails[]. */
  async listAll(): Promise<FieldDetails[]> {
    const response = await this.transport.request<FieldDetails[]>({
      method: 'GET',
      path: `${this.baseUrl}/field`,
    });
    return response.data;
  }

  /**
   * Creates a custom field.
   * Spec: POST /field → 201 FieldDetails (not Field).
   * @returns FieldDetails. It includes custom, orderable, navigable, and other properties.
   */
  async create(data: CreateFieldData): Promise<FieldDetails> {
    const response = await this.transport.request<FieldDetails>({
      method: 'POST',
      path: `${this.baseUrl}/field`,
      body: data,
    });
    return response.data;
  }

  /** Updates a custom field. The method returns void (204 No Content in the spec). */
  async update(fieldId: string, data: UpdateFieldData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}`,
      body: data,
    });
  }

  /**
   * Deletes a custom field (the field can be in the trash or not). The deletion is asynchronous.
   * Jira returns a 303 redirect to the deletion task, and the transport follows the redirect.
   * If you give `returnTask: true`, the method returns that task (monitor it with
   * `client.task.get(task.id)`), or `undefined` if the response of Jira has no task (a 204 or an
   * empty 200). The spec gives only the 303. If you do not give this value, the method returns
   * `void`.
   */
  delete(
    fieldId: string,
    params: DeleteFieldParams & { readonly returnTask: true },
  ): Promise<TaskProgressBeanObject | undefined>;
  /**
   * Deletes a custom field. The deletion is asynchronous (see the `returnTask` overload). Only a
   * literal `returnTask: true` selects the task-typed overload. If a `DeleteFieldParams` value has
   * a `returnTask` of `true` at runtime, the return type here is `Promise<void>`. But the method
   * returns the task.
   */
  delete(fieldId: string, params?: DeleteFieldParams): Promise<void>;
  async delete(
    fieldId: string,
    params?: DeleteFieldParams,
  ): Promise<TaskProgressBeanObject | void> {
    const response = await this.transport.request<TaskProgressBeanObject>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}`,
    });
    return params?.returnTask === true ? response.data : undefined;
  }

  /** Gets one page of the contexts for a custom field. B415 */
  async listContexts(fieldId: string, params?: ListFieldContextsParams): Promise<FieldContextPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.isAnyIssueType !== undefined) query['isAnyIssueType'] = params.isAnyIssueType;
      if (params.isGlobalContext !== undefined) query['isGlobalContext'] = params.isGlobalContext;
      // `contextId` is a `type: array` query param, built into the path below.
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextPage>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context`,
        'contextId',
        params?.contextId,
      ),
      query,
    });
    return response.data;
  }

  /** Creates a custom field context. B416 */
  async createContext(fieldId: string, data: CreateFieldContextData): Promise<CreatedFieldContext> {
    const response = await this.transport.request<CreatedFieldContext>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context`,
      body: data,
    });
    return response.data;
  }

  /** Updates a custom field context. B418 */
  async updateContext(
    fieldId: string,
    contextId: number,
    data: UpdateFieldContextData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}`,
      body: data,
    });
  }

  /** Deletes a custom field context. B417 */
  async deleteContext(fieldId: string, contextId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}`,
    });
  }

  /**
   * Gets one page of the options for a custom field context. B421
   * Jira applies `query`, `optionId`, and `onlyOptions` together before pagination.
   * The `total` of the response is the number of options in the filtered result, on all the pages.
   */
  async listContextOptions(
    fieldId: string,
    contextId: number,
    params?: ListFieldContextOptionsParams,
  ): Promise<FieldContextOptionPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.optionId !== undefined) query['optionId'] = params.optionId;
      if (params.query !== undefined) query['query'] = params.query;
      if (params.onlyOptions !== undefined) query['onlyOptions'] = params.onlyOptions;
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextOptionPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option`,
      query,
    });
    return response.data;
  }

  /** Creates many options for a custom field context in one request. B422 */
  async createContextOptions(
    fieldId: string,
    contextId: number,
    data: BulkCreateFieldContextOptionData,
  ): Promise<CreatedFieldContextOptionsList> {
    const response = await this.transport.request<CreatedFieldContextOptionsList>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option`,
      body: data,
    });
    return response.data;
  }

  /** Updates many options for a custom field context in one request. B423 */
  async updateContextOptions(
    fieldId: string,
    contextId: number,
    data: BulkUpdateFieldContextOptionData,
  ): Promise<UpdatedFieldContextOptionsList> {
    const response = await this.transport.request<UpdatedFieldContextOptionsList>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option`,
      body: data,
    });
    return response.data;
  }

  /** Deletes one custom field context option. B424 */
  async deleteContextOption(fieldId: string, contextId: number, optionId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option/${encodePathSegment(String(optionId))}`,
    });
  }

  /** Replaces a custom field option on issues. The method starts an asynchronous task. B425
   * Jira returns 303 with a TaskProgressBeanRemoveOptionFromIssuesResult. */
  async replaceContextOptionOnIssues(
    fieldId: string,
    contextId: number,
    optionId: number,
    params?: ReplaceContextOptionOnIssuesParams,
  ): Promise<TaskProgressBeanRemoveOptionFromIssuesResult> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.replaceWith !== undefined) query['replaceWith'] = params.replaceWith;
      if (params.jql !== undefined) query['jql'] = params.jql;
    }
    const response = await this.transport.request<TaskProgressBeanRemoveOptionFromIssuesResult>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option/${encodePathSegment(String(optionId))}/issue`,
      query,
    });
    return response.data;
  }

  /** Changes the sequence of the custom field context options. B426 */
  async reorderContextOptions(
    fieldId: string,
    contextId: number,
    data: OrderFieldContextOptionsData,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/option/move`,
      body: data,
    });
  }

  /**
   * Adds issue types to a custom field context. B419
   *
   * @throws ValidationError if `issueTypeIds` is undefined or null, and `isAnyIssueType` is
   * undefined or null. The value `issueTypeIds: []` counts as given.
   */
  async setContextIssueTypes(
    fieldId: string,
    contextId: number,
    data: AddIssueTypesToContextBody,
  ): Promise<void> {
    const hasIssueTypeIds = data.issueTypeIds !== undefined && data.issueTypeIds !== null;
    const hasAnyIssueType = data.isAnyIssueType !== undefined && data.isAnyIssueType !== null;
    if (!hasIssueTypeIds && !hasAnyIssueType) {
      throw new ValidationError(
        'setContextIssueTypes requires at least one of issueTypeIds or isAnyIssueType',
      );
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/issuetype`,
      body: data,
    });
  }

  /** Removes issue types from a custom field context. B420 */
  async removeContextIssueTypes(
    fieldId: string,
    contextId: number,
    data: FieldContextIssueTypeIdsBody,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/issuetype/remove`,
      body: data,
    });
  }

  /** Gets one page of the issue-type-to-context mappings for a custom field. B429 */
  async listContextIssueTypeMappings(
    fieldId: string,
    params?: ListFieldContextIssueTypeMappingParams,
  ): Promise<FieldContextIssueTypeMappingPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      // `contextId` is a `type: array` query param, built into the path below.
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextIssueTypeMappingPage>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/issuetypemapping`,
        'contextId',
        params?.contextId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the default values for custom field contexts. B905
   * @deprecated This API is deprecated. Atlassian will remove it in October 2026 (CHANGE-3082).
   */
  async listContextDefaultValues(
    fieldId: string,
    params?: ListFieldContextDefaultValueParams,
  ): Promise<FieldContextDefaultValuePage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      // `contextId` is a `type: array` query param, built into the path below.
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextDefaultValuePage>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/defaultValue`,
        'contextId',
        params?.contextId,
      ),
      query,
    });
    return response.data;
  }

  /**
   * Gets one page of the default values. The response groups them by custom-field context and
   * issue type.
   * GET /rest/api/3/field/{fieldId}/context/defaultValues
   *
   * This endpoint replaces the deprecated singular `/defaultValue` endpoint.
   * The tenant must be in the early access program (CHANGE-3082), and the caller
   * must have the Administer Jira global permission. Jira returns HTTP 403 if one of these is
   * missing.
   * @experimental Atlassian marks this operation as experimental.
   */
  async getContextDefaultValues(
    fieldId: string,
    params?: GetContextDefaultValuesParams,
  ): Promise<GroupedContextDefaultValuesPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;

    let path = appendRepeatedParams(
      `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/defaultValues`,
      'contextId',
      params?.contextId,
    );
    path = appendRepeatedParams(path, 'issueTypeId', params?.issueTypeId);
    const response = await this.transport.request<GroupedContextDefaultValuesPage>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Sets the default values for custom field contexts. B906
   * @deprecated This API is deprecated. Atlassian will remove it in October 2026 (CHANGE-3082).
   */
  async setContextDefaultValues(
    fieldId: string,
    data: FieldContextDefaultValueUpdateBody,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/defaultValue`,
      body: data,
    });
  }

  /**
   * Updates the default values for each context and issue type (204).
   * PUT /rest/api/3/field/{fieldId}/context/defaultValues (`setContextDefaultValues`).
   *
   * @remarks
   * The method has the name `updateContextDefaultValues` because
   * {@link FieldsResource.setContextDefaultValues} writes to the deprecated singular
   * `/context/defaultValue` endpoint. Each entry has one issue type (`issueTypeId`) or the
   * catch-all (`isAnyIssueType: true`) as its target. A null `value` removes the default for that
   * target. The entries that the request does not list stay the same.
   * At this time, Atlassian limits this to tenants in the early access program (CHANGE-3082).
   */
  async updateContextDefaultValues(
    fieldId: string,
    data: UpdateContextDefaultValuesBody,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/defaultValues`,
      body: data,
    });
  }

  /** Assigns a custom field context to projects. B427
   * PUT /rest/api/3/field/{fieldId}/context/{contextId}/project — 204 */
  async setContextProjects(
    fieldId: string,
    contextId: number,
    data: FieldContextProjectIdsBody,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/project`,
      body: data,
    });
  }

  /** Removes a custom field context from projects. B428
   * POST /rest/api/3/field/{fieldId}/context/{contextId}/project/remove — 204 */
  async removeContextProjects(
    fieldId: string,
    contextId: number,
    data: FieldContextProjectIdsBody,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/${encodePathSegment(String(contextId))}/project/remove`,
      body: data,
    });
  }

  /** Gets one page of the custom field contexts for a set of project+issueType pairs. B430
   * POST /rest/api/3/field/{fieldId}/context/mapping — 200 (one page) */
  async getContextMappings(
    fieldId: string,
    data: FieldContextMappingBulkBody,
    params?: GetFieldContextMappingsParams,
  ): Promise<FieldContextMappingPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextMappingPage>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/mapping`,
      body: data,
      query,
    });
    return response.data;
  }

  /** Gets one page of the context-to-project mappings for a custom field. B431
   * GET /rest/api/3/field/{fieldId}/context/projectmapping */
  async listContextProjectMappings(
    fieldId: string,
    params?: ListFieldContextProjectMappingParams,
  ): Promise<FieldContextProjectMappingPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      // `contextId` is a `type: array` query param, built into the path below.
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldContextProjectMappingPage>({
      method: 'GET',
      path: appendRepeatedParams(
        `${this.baseUrl}/field/${encodePathSegment(fieldId)}/context/projectmapping`,
        'contextId',
        params?.contextId,
      ),
      query,
    });
    return response.data;
  }

  // ── Field admin methods (B414, B432, B442, B443, B444, B445, B447) ──────────

  /** Gets one page of the project associations for a custom field. B414
   * GET /rest/api/3/field/{fieldId}/association/project
   *
   * @experimental Atlassian marks this operation as experimental. */
  async listFieldProjectAssociations(
    fieldId: string,
    params?: ListFieldProjectAssociationsParams,
  ): Promise<FieldProjectAssociationPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<FieldProjectAssociationPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/association/project`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the screens for a field. B432
   * GET /rest/api/3/field/{fieldId}/screens */
  async listFieldScreens(
    fieldId: string,
    params?: ListScreensForFieldParams,
  ): Promise<ScreenWithTabPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.expand !== undefined) query['expand'] = params.expand;
    }
    const response = await this.transport.request<ScreenWithTabPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldId)}/screens`,
      query,
    });
    return response.data;
  }

  /** Restores a custom field from the trash. B442
   * POST /rest/api/3/field/{id}/restore — 200 empty object */
  async restoreField(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(id)}/restore`,
    });
  }

  /** Moves a custom field to the trash. B443
   * POST /rest/api/3/field/{id}/trash — 200 empty object */
  async trashField(id: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(id)}/trash`,
    });
  }

  /** Removes the associations between fields and projects or issue type contexts. B444
   * DELETE /rest/api/3/field/association — 204 */
  async removeAssociations(data: FieldAssociationsRequest): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/association`,
      body: data,
    });
  }

  /** Creates associations between fields and projects. B445
   * PUT /rest/api/3/field/association — 204 */
  async createAssociations(data: FieldAssociationsRequest): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/field/association`,
      body: data,
    });
  }

  /** Gets one page of the custom fields in the trash. B447
   * GET /rest/api/3/field/search/trashed */
  async listTrashedFields(
    params?: ListTrashedFieldsParams,
  ): Promise<OffsetPaginatedResponse<Field>> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      // `id` is a `type: array` query param, built into the path below.
      if (params.query !== undefined) query['query'] = params.query;
      if (params.expand !== undefined) query['expand'] = params.expand;
      if (params.orderBy !== undefined) query['orderBy'] = params.orderBy;
    }
    const response = await this.transport.request<OffsetPaginatedResponse<Field>>({
      method: 'GET',
      path: appendRepeatedParams(`${this.baseUrl}/field/search/trashed`, 'id', params?.id),
      query,
    });
    return response.data;
  }

  // ── Field-key option methods (B433–B440) — Connect-app-managed options ─────

  /** Gets one page of all the options for a Connect-app select list field. B433
   * GET /rest/api/3/field/{fieldKey}/option */
  async listFieldOptions(
    fieldKey: string,
    params?: ListIssueFieldOptionsParams,
  ): Promise<IssueFieldOptionPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    }
    const response = await this.transport.request<IssueFieldOptionPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option`,
      query,
    });
    return response.data;
  }

  /** Creates an option for a Connect-app select list field. B434
   * POST /rest/api/3/field/{fieldKey}/option */
  async createFieldOption(
    fieldKey: string,
    data: CreateIssueFieldOptionData,
  ): Promise<IssueFieldOption> {
    const response = await this.transport.request<IssueFieldOption>({
      method: 'POST',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option`,
      body: data,
    });
    return response.data;
  }

  /** Deletes an option from a Connect-app select list field. B435
   * DELETE /rest/api/3/field/{fieldKey}/option/{optionId} — 204 */
  async deleteFieldOption(fieldKey: string, optionId: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/${encodePathSegment(String(optionId))}`,
    });
  }

  /** Gets one option from a Connect-app select list field. B436
   * GET /rest/api/3/field/{fieldKey}/option/{optionId} */
  async getFieldOption(fieldKey: string, optionId: number): Promise<IssueFieldOption> {
    const response = await this.transport.request<IssueFieldOption>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/${encodePathSegment(String(optionId))}`,
    });
    return response.data;
  }

  /** Updates (or creates) an option on a Connect-app select list field. B437
   * PUT /rest/api/3/field/{fieldKey}/option/{optionId}
   * The id in the body must be the same as the optionId path parameter. */
  async updateFieldOption(
    fieldKey: string,
    optionId: number,
    data: IssueFieldOption,
  ): Promise<IssueFieldOption> {
    const response = await this.transport.request<IssueFieldOption>({
      method: 'PUT',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/${encodePathSegment(String(optionId))}`,
      body: data,
    });
    return response.data;
  }

  /** Deselects a Connect-app field option on all the issues that have this option. B438
   * If you give a JQL query, the server changes only the issues that the query finds.
   * The method starts an asynchronous task.
   * DELETE /rest/api/3/field/{fieldKey}/option/{optionId}/issue — 303
   * The method returns a TaskProgressBeanRemoveOptionFromIssuesResult. */
  async replaceFieldOptionOnIssues(
    fieldKey: string,
    optionId: number,
    params?: ReplaceIssueFieldOptionOnIssuesParams,
  ): Promise<TaskProgressBeanRemoveOptionFromIssuesResult> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.replaceWith !== undefined) query['replaceWith'] = params.replaceWith;
      if (params.jql !== undefined) query['jql'] = params.jql;
      if (params.overrideScreenSecurity !== undefined)
        query['overrideScreenSecurity'] = params.overrideScreenSecurity;
      if (params.overrideEditableFlag !== undefined)
        query['overrideEditableFlag'] = params.overrideEditableFlag;
    }
    const response = await this.transport.request<TaskProgressBeanRemoveOptionFromIssuesResult>({
      method: 'DELETE',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/${encodePathSegment(String(optionId))}/issue`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the selectable options for a Connect-app field (edit suggestions). B439
   * GET /rest/api/3/field/{fieldKey}/option/suggestions/edit */
  async listFieldOptionSuggestionsEdit(
    fieldKey: string,
    params?: ListIssueFieldOptionSuggestionsParams,
  ): Promise<IssueFieldOptionPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
    }
    const response = await this.transport.request<IssueFieldOptionPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/suggestions/edit`,
      query,
    });
    return response.data;
  }

  /** Gets one page of the options that the user can see for a Connect-app field (search/view
   * suggestions). B440
   * GET /rest/api/3/field/{fieldKey}/option/suggestions/search */
  async listFieldOptionSuggestionsSearch(
    fieldKey: string,
    params?: ListIssueFieldOptionSuggestionsParams,
  ): Promise<IssueFieldOptionPage> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params) {
      if (params.startAt !== undefined) query['startAt'] = params.startAt;
      if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
      if (params.projectId !== undefined) query['projectId'] = params.projectId;
    }
    const response = await this.transport.request<IssueFieldOptionPage>({
      method: 'GET',
      path: `${this.baseUrl}/field/${encodePathSegment(fieldKey)}/option/suggestions/search`,
      query,
    });
    return response.data;
  }
}
