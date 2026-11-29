import type { Transport } from '../../core/types.js';

/** A field change in a changelog entry. */
export interface ChangelogItem {
  readonly field: string;
  readonly fieldtype: string;
  readonly fieldId?: string;
  readonly from?: string | null;
  readonly fromString?: string | null;
  readonly to?: string | null;
  readonly toString?: string | null;
}

/**
 * A participant in the history metadata: the actor, the cause, or the generator.
 * Spec: `HistoryMetadataParticipant` (additionalProperties:true).
 */
export interface HistoryMetadataParticipant {
  readonly avatarUrl?: string;
  readonly displayName?: string;
  readonly displayNameKey?: string;
  readonly id?: string;
  readonly type?: string;
  readonly url?: string;
}

/**
 * The metadata of a changelog entry.
 * Spec: `HistoryMetadata` (additionalProperties:true).
 */
export interface HistoryMetadata {
  readonly activityDescription?: string;
  readonly activityDescriptionKey?: string;
  readonly actor?: HistoryMetadataParticipant;
  readonly cause?: HistoryMetadataParticipant;
  readonly description?: string;
  readonly descriptionKey?: string;
  readonly emailDescription?: string;
  readonly emailDescriptionKey?: string;
  readonly extraData?: Record<string, string>;
  readonly generator?: HistoryMetadataParticipant;
  readonly type?: string;
}

/** One changelog entry for an issue. Spec: `Changelog`. */
export interface ChangelogEntry {
  readonly id?: string;
  /** The user who made the change. Spec: `UserDetails`. */
  readonly author?: {
    readonly accountId?: string;
    readonly accountType?: string;
    readonly active?: boolean;
    readonly avatarUrls?: Record<string, string>;
    readonly displayName?: string;
    readonly emailAddress?: string;
    readonly key?: string;
    readonly name?: string;
    readonly self?: string;
    readonly timeZone?: string;
  };
  readonly created?: string;
  readonly historyMetadata?: HistoryMetadata;
  readonly items?: ChangelogItem[];
}

/**
 * The request body to get the changelogs of many issues in one request.
 *
 * Spec: `BulkChangelogRequestBean` (additionalProperties:false). The spec makes only
 * `issueIdsOrKeys` necessary. The only filter is `fieldIds`. Pagination uses the
 * `nextPageToken` cursor, not the offset `startAt`.
 */
export interface BulkFetchChangelogData {
  /** The IDs or keys of the issues to get the changelogs for. The array has 1–1000 items. */
  readonly issueIdsOrKeys: string[];
  /**
   * The IDs of the fields. The response has only the changelog entries that contain changes to
   * these fields. The maximum number of IDs is 10.
   */
  readonly fieldIds?: string[];
  /** The maximum number of items in one page. The range is 1–10000. The default is 1000. */
  readonly maxResults?: number;
  /**
   * The cursor for the next page. Use the value that a previous response returned. The value has
   * no meaning for the caller.
   */
  readonly nextPageToken?: string;
}

/** The changelogs of one issue in a bulk fetch response. */
export interface IssueChangeLog {
  readonly issueId?: string;
  readonly changeHistories?: ChangelogEntry[];
}

/**
 * The response of the bulk fetch of changelogs.
 *
 * Spec: `BulkChangelogResponseBean`. `issueChangeLogs` has one entry for each issue. Each entry
 * has the changelogs of that issue. `nextPageToken` is the cursor for the next page. It is null
 * or missing on the last page.
 */
export interface BulkChangelogResponse {
  readonly issueChangeLogs: IssueChangeLog[];
  readonly nextPageToken?: string;
}

/** The Jira Changelog resource. It sends POST /rest/api/3/changelog/bulkfetch. */
export class ChangelogResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the changelogs of a set of issues in one request.
   *
   * Returns the changelogs of each issue in `issueChangeLogs`. Also returns the `nextPageToken`
   * cursor for the next page. The cursor has no meaning for the caller.
   */
  async bulkFetch(data: BulkFetchChangelogData): Promise<BulkChangelogResponse> {
    const body: Record<string, unknown> = { issueIdsOrKeys: data.issueIdsOrKeys };
    if (data.fieldIds !== undefined) body['fieldIds'] = data.fieldIds;
    if (data.maxResults !== undefined) body['maxResults'] = data.maxResults;
    if (data.nextPageToken !== undefined) body['nextPageToken'] = data.nextPageToken;
    const response = await this.transport.request<BulkChangelogResponse>({
      method: 'POST',
      path: `${this.baseUrl}/changelog/bulkfetch`,
      body,
    });
    return response.data;
  }
}
