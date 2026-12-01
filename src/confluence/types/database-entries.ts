/**
 * The types for the experimental Confluence v2 database data endpoints
 * (`GET /databases/{id}/fields`, `/views`, `/entries`, `/entries/{entryId}`).
 *
 * The types have the same shapes as the `Database*` OpenAPI schemas. Field definitions and entry
 * values are discriminated unions. The discriminant is `type`.
 */

/**
 * The type of a database field. The type has the same values as the OpenAPI `DatabaseFieldType`
 * enum.
 */
export type DatabaseFieldType =
  | 'text'
  | 'aiSummary'
  | 'number'
  | 'checkbox'
  | 'date'
  | 'select'
  | 'hyperlink'
  | 'user'
  | 'attachment'
  | 'jiraIssue'
  | 'pageLink'
  | 'entryLink'
  | 'entryDetails'
  | 'backlink'
  | 'pageDetails'
  | 'pageLabels'
  | 'pageStatus'
  | 'jiraIssueDetails';

// ── field definitions ───────────────────────────────────────────────────────

/** The settings of a `text` field. */
export interface DatabaseTextFieldSettings {
  /** If `true`, the field can have rich text (ADF). */
  readonly richText: boolean;
}

/** The settings of an `aiSummary` field. */
export interface DatabaseAiSummaryFieldSettings {
  readonly aiRunMetadata?: { readonly lastAiRunUserAccountId: string | null };
}

/** The display format of a `number` field. */
export interface DatabaseNumberFormat {
  readonly type: 'number' | 'percent' | 'currency' | 'custom';
  /** The display symbol before the value, for example `$`. */
  readonly prefix?: string;
  /** The display symbol after the value, for example `%`. */
  readonly suffix?: string;
  /**
   * The explicit decimal precision. The property is missing if the field uses the format default.
   */
  readonly decimalPlaces?: number;
}

/** The settings of a `number` field. */
export interface DatabaseNumberFieldSettings {
  readonly format?: DatabaseNumberFormat;
}

/** One configured option of a `select` field. A selected value has the same shape. */
export interface DatabaseSelectOption {
  readonly id: string;
  readonly label: string;
}

/** The settings of a `select` field. */
export interface DatabaseSelectFieldSettings {
  /** The ordered list of configured options. */
  readonly options: readonly DatabaseSelectOption[];
}

/** The settings of a `date` field. */
export interface DatabaseDateFieldSettings {
  /**
   * If `true`, the values are datetimes that have an offset. If `false`, the values are
   * `YYYY-MM-DD` dates.
   */
  readonly includesTime: boolean;
}

/** The settings of a `jiraIssue` field. */
export interface DatabaseJiraIssueFieldSettings {
  /** The ID of the connected Jira Cloud site. */
  readonly cloudId?: string;
  /** The ID of the connected Jira Server/Data Center site. */
  readonly serverId?: string;
}

/** The settings of an `entryDetails` lookup field. */
export interface DatabaseEntryDetailsFieldSettings {
  /** The link field that is the source of this lookup field. */
  readonly sourceFieldId?: string;
  /** The target field of the lookup. */
  readonly lookupFieldId?: string;
}

/** The settings of a `backlink` field. */
export interface DatabaseBacklinkFieldSettings {
  /** The Confluence content ID of the source database. */
  readonly sourceDatabaseContentId?: string;
}

/** The settings of a `pageDetails` lookup field. */
export interface DatabasePageDetailsFieldSettings {
  /** The page-link field that is the source of this lookup. */
  readonly sourceFieldId?: string;
  /** The selected page property key. */
  readonly pagePropertyKey?: string;
}

/** The settings of a `jiraIssueDetails` lookup field. */
export interface DatabaseJiraIssueDetailsFieldSettings {
  /** The Jira issue field that is the source of this lookup. */
  readonly sourceFieldId?: string;
  /** The selected Jira field key. */
  readonly jiraFieldKey?: string;
}

/** The settings of a `pageLabels` / `pageStatus` lookup field. */
export interface DatabaseSourceFieldSettings {
  /** The source field of this lookup. */
  readonly sourceFieldId?: string;
}

/** The settings of field types that have no settings. */
export type DatabaseEmptyFieldSettings = Readonly<Record<string, never>>;

/** The properties that each field definition has. */
export interface DatabaseFieldDefinition<T extends DatabaseFieldType, S> {
  /** The stable identifier of the field. */
  readonly id: string;
  /** The field name that users can see. */
  readonly name: string;
  /** The field description that a user sets. */
  readonly description: string | null;
  readonly type: T;
  readonly settings: S;
}

/**
 * A database field definition. The discriminant is `type`. The type has the same shape as the
 * OpenAPI `DatabaseField` `oneOf`.
 */
export type DatabaseField =
  | DatabaseFieldDefinition<'text', DatabaseTextFieldSettings>
  | DatabaseFieldDefinition<'aiSummary', DatabaseAiSummaryFieldSettings>
  | DatabaseFieldDefinition<'number', DatabaseNumberFieldSettings>
  | DatabaseFieldDefinition<'checkbox', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'date', DatabaseDateFieldSettings>
  | DatabaseFieldDefinition<'select', DatabaseSelectFieldSettings>
  | DatabaseFieldDefinition<'hyperlink', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'user', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'attachment', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'jiraIssue', DatabaseJiraIssueFieldSettings>
  | DatabaseFieldDefinition<'pageLink', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'entryLink', DatabaseEmptyFieldSettings>
  | DatabaseFieldDefinition<'entryDetails', DatabaseEntryDetailsFieldSettings>
  | DatabaseFieldDefinition<'backlink', DatabaseBacklinkFieldSettings>
  | DatabaseFieldDefinition<'pageDetails', DatabasePageDetailsFieldSettings>
  | DatabaseFieldDefinition<'pageLabels', DatabaseSourceFieldSettings>
  | DatabaseFieldDefinition<'pageStatus', DatabaseSourceFieldSettings>
  | DatabaseFieldDefinition<'jiraIssueDetails', DatabaseJiraIssueDetailsFieldSettings>;

// ── views ───────────────────────────────────────────────────────────────────

/** The metadata for a named view on a database. The view configuration is not included. */
export interface DatabaseView {
  /** The stable identifier of the view. */
  readonly id: string;
  /** The view name that users can see. */
  readonly name: string;
  readonly type: 'table' | 'gallery' | 'board' | 'calendar' | 'timeline';
}

// ── entry values ────────────────────────────────────────────────────────────

/** A minimal Atlassian Document Format envelope. */
export interface DatabaseAdfDocument {
  readonly version: number;
  readonly type: 'doc';
  readonly content?: readonly unknown[];
}

/** The value of a `text` field. */
export interface DatabaseTextValue {
  readonly type: 'text';
  readonly plain: string | null;
  readonly rich: DatabaseAdfDocument | null;
}

/** The value of an `aiSummary` field. */
export interface DatabaseAiSummaryValue {
  readonly type: 'aiSummary';
  readonly plain: string | null;
  readonly rich: DatabaseAdfDocument | null;
  readonly metadata: {
    readonly lastUpdatedAt: string | null;
    readonly lastUpdatedBy: 'ai' | 'user' | null;
    readonly lastUpdatedUserAccountId: string | null;
  } | null;
}

/**
 * The value of a `number` field. The value is a canonical finite decimal string, or `null` if the
 * value is not set.
 */
export interface DatabaseNumberValue {
  readonly type: 'number';
  readonly value: string | null;
}

/** The value of a `checkbox` field. */
export interface DatabaseCheckboxValue {
  readonly type: 'checkbox';
  readonly value: boolean | null;
}

/** The value of a `date` field. The value is `YYYY-MM-DD` or a datetime that has an offset. */
export interface DatabaseDateValue {
  readonly type: 'date';
  readonly value: string | null;
}

/** The value of a `select` field. */
export interface DatabaseSelectValue {
  readonly type: 'select';
  readonly value: readonly DatabaseSelectOption[] | null;
}

/** One link in a `hyperlink` value. */
export interface DatabaseHyperlinkItem {
  readonly url: string;
  readonly label?: string;
}

/** The value of a `hyperlink` field. */
export interface DatabaseHyperlinkValue {
  readonly type: 'hyperlink';
  readonly value: readonly DatabaseHyperlinkItem[] | null;
}

/** The value of a `user` field. */
export interface DatabaseUserValue {
  readonly type: 'user';
  readonly value: readonly { readonly accountId: string }[] | null;
}

/** The value of an `attachment` field. */
export interface DatabaseAttachmentValue {
  readonly type: 'attachment';
  readonly value: readonly { readonly mediaId: string }[] | null;
}

/** The value of a `jiraIssue` field. */
export interface DatabaseJiraIssueValue {
  readonly type: 'jiraIssue';
  readonly value:
    | readonly {
        readonly key: string;
        readonly cloudId?: string;
        readonly serverId?: string;
      }[]
    | null;
}

/** The value of a `pageLink` field. */
export interface DatabasePageLinkValue {
  readonly type: 'pageLink';
  readonly value: readonly { readonly contentId: string }[] | null;
}

/** The value of an `entryLink` field. */
export interface DatabaseEntryLinkValue {
  readonly type: 'entryLink';
  readonly value:
    | readonly {
        readonly entryId: string;
        /** The property is missing if the target entry is in the same database. */
        readonly databaseContentId?: string;
      }[]
    | null;
}

/** The value of a lookup-derived field. The API always returns `null` for these fields. */
export interface DatabaseNullLookupValue {
  readonly type:
    | 'entryDetails'
    | 'backlink'
    | 'pageDetails'
    | 'pageLabels'
    | 'pageStatus'
    | 'jiraIssueDetails';
  readonly value: null;
}

/**
 * The value of one field on an entry. The discriminant is `type`. The type has the same shape as
 * the OpenAPI `DatabaseFieldValue` `oneOf`.
 */
export type DatabaseFieldValue =
  | DatabaseTextValue
  | DatabaseAiSummaryValue
  | DatabaseNumberValue
  | DatabaseCheckboxValue
  | DatabaseDateValue
  | DatabaseSelectValue
  | DatabaseHyperlinkValue
  | DatabaseUserValue
  | DatabaseAttachmentValue
  | DatabaseJiraIssueValue
  | DatabasePageLinkValue
  | DatabaseEntryLinkValue
  | DatabaseNullLookupValue;

// ── entries & responses ─────────────────────────────────────────────────────

/** One entry (row) of a database. */
export interface DatabaseEntry {
  /** The stable identifier of the entry. */
  readonly id: string;
  /** The Confluence content ID of the parent database. */
  readonly databaseId: string;
  /** The map of field IDs to field values. The map has an entry for each field of the database. */
  readonly values: Readonly<Record<string, DatabaseFieldValue>>;
}

/**
 * The links on a Databases API representation. `self` and `next` are path-only. `base` is
 * absolute.
 */
export interface DatabasesPublicApiLinks {
  readonly self: string;
  readonly base: string;
  readonly next?: string;
}

/** The pagination metadata on the database list responses. */
export interface DatabasePaginationMeta {
  /** The requested page size that the server used for this page. */
  readonly pageSize: number;
  /**
   * The cursor that the request used to get this page. The property is missing on the first page.
   */
  readonly cursor?: string;
  /** If true, there is a page after this page. */
  readonly hasMore: boolean;
}

/** The envelope that all the database list responses share. */
export interface DatabaseListResponse<T> {
  readonly results: readonly T[];
  readonly _links: DatabasesPublicApiLinks;
  readonly meta: DatabasePaginationMeta;
}

/** The response of `GET /databases/{id}/fields`. */
export type DatabaseFieldListResponse = DatabaseListResponse<DatabaseField>;

/** The response of `GET /databases/{id}/views`. */
export type DatabaseViewListResponse = DatabaseListResponse<DatabaseView>;

/** The response of `GET /databases/{id}/entries`. */
export type DatabaseEntryListResponse = DatabaseListResponse<DatabaseEntry>;

/**
 * The response of `GET /databases/{id}/entries/{entryId}`. The response is one entry. It is not in
 * `results`.
 */
export interface DatabaseEntrySingleResponse extends DatabaseEntry {
  readonly _links: DatabasesPublicApiLinks;
}

// ── request parameters ──────────────────────────────────────────────────────

/** The conditional-request parameter that the four database data endpoints share. */
export interface DatabaseConditionalParams {
  /**
   * The SDK sends this value as the `If-None-Match` request header. If the entity tag matches, the
   * server returns `304 Not Modified` with no body. The transport then throws an `HttpError` with
   * `status === 304`.
   */
  readonly ifNoneMatch?: string;
}

/** The query parameters for `GET /databases/{id}/fields` and `GET /databases/{id}/views`. */
export interface ListDatabasePageParams extends DatabaseConditionalParams {
  /** The page size, from 1 to 250. The server default is 50. */
  readonly limit?: number;
  readonly cursor?: string;
}

/** The range operators that date and number fields accept. */
export type DatabaseFilterRange = Partial<
  Readonly<Record<'gte' | 'lte' | 'gt' | 'lt', string | number>>
>;

/**
 * The entry filter, as a map of field ID to filter. The SDK sends a scalar as
 * `filter[fieldId]=value`. A scalar can have the operator grammar of the server (`eq:x`, `in:a,b`,
 * `$empty`). The SDK sends a range object as `filter[fieldId][gte|lte|gt|lt]=value`. A range object
 * is for date and number fields only. The server uses AND for multiple filters.
 */
export type DatabaseEntryFilter = Readonly<
  Record<string, string | number | boolean | DatabaseFilterRange>
>;

/** The query parameters for `GET /databases/{id}/entries`. */
export interface ListDatabaseEntriesParams extends ListDatabasePageParams {
  /** One field ID to sort by. For a descending sort, put `-` before the field ID. */
  readonly sort?: string;
  readonly filter?: DatabaseEntryFilter;
}
