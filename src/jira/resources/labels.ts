import type { Transport } from '../../core/types.js';
import type { JiraLabel, ListLabelsParams } from '../types.js';
import { paginateOffset, validatePageSize } from '../../core/pagination.js';

/**
 * The paginated response for Jira labels.
 * Spec: `PageBeanString`. It has the `nextPage` and `self` URL properties.
 */
export interface LabelsResponse {
  readonly values: JiraLabel[];
  readonly startAt: number;
  readonly maxResults: number;
  readonly total: number;
  readonly isLast?: boolean;
  /** The URL of the next page of results, if there is a next page. */
  readonly nextPage?: string;
  /** The URL of this page. */
  readonly self?: string;
}

/**
 * The `query` and `scope` filters of `getAllLabels`. The object has only the keys for which the
 * caller gives a value.
 */
function labelFilterQuery(params?: Pick<ListLabelsParams, 'query' | 'scope'>): {
  query?: string;
  scope?: string;
} {
  return {
    ...(params?.query !== undefined && { query: params.query }),
    ...(params?.scope !== undefined && { scope: params.scope }),
  };
}

/** The resource for Jira labels. It gets all the labels in the Jira instance. */
export class LabelsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets one page of the labels. The pagination parameters are optional. The route is
   * GET /rest/api/3/label.
   * Spec: `getAllLabels`. This method returns a `PageBeanString` object.
   */
  async list(params?: ListLabelsParams): Promise<LabelsResponse> {
    if (params?.maxResults !== undefined) validatePageSize(params.maxResults, 'maxResults');
    const query: Record<string, string | number | undefined> = {};
    if (params?.startAt !== undefined) query['startAt'] = params.startAt;
    if (params?.maxResults !== undefined) query['maxResults'] = params.maxResults;
    Object.assign(query, labelFilterQuery(params));

    const response = await this.transport.request<LabelsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/label`,
      query,
    });
    return response.data;
  }

  /**
   * Gets each label in the Jira instance from all the pages, with offset pagination.
   * This method uses {@link paginateOffset}.
   *
   * @param params.maxResults A hint for the number of labels in one page. The method sends it as
   *   `maxResults`.
   * @param params.query A case-insensitive filter for the prefix of the label.
   * @param params.scope `RECENT_PROJECTS` or `ALL_BROWSEABLE_PROJECTS`.
   */
  async *listAll(params?: Omit<ListLabelsParams, 'startAt'>): AsyncGenerator<JiraLabel> {
    yield* paginateOffset<JiraLabel>(
      this.transport,
      `${this.baseUrl}/label`,
      labelFilterQuery(params),
      params?.maxResults,
    );
  }
}
