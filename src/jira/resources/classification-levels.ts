import type { Transport } from '../../core/types.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * The query parameters for {@link ClassificationLevelsResource.list}.
 * Spec: `GET /rest/api/3/classification-levels`.
 */
export interface ListClassificationLevelsParams {
  /**
   * The optional set of statuses to use as a filter.
   * Spec: `type:array`. The SDK sends one query parameter for each value.
   */
  readonly status?: readonly ('PUBLISHED' | 'ARCHIVED' | 'DRAFT')[];
  /**
   * The field that the server uses to sort the results.
   * Spec: `enum: ["rank", "-rank", "+rank"]`.
   */
  readonly orderBy?: 'rank' | '-rank' | '+rank';
}

/**
 * A Jira data classification level.
 * Spec: `DataClassificationTagBean`.
 */
export interface ClassificationLevel {
  /** The spec makes this property necessary. */
  readonly id: string;
  /** The spec makes this property necessary. */
  readonly status: string;
  readonly name?: string;
  readonly description?: string;
  readonly color?: string;
  readonly rank?: number;
  readonly guideline?: string;
  /** The guideline as rich text in ADF (Atlassian Document Format). */
  readonly guidelineADF?: string;
}

/**
 * The Jira Classification Levels resource. It sends GET /rest/api/3/classification-levels.
 *
 * Returns the list of all the data classification levels in the Jira site.
 */
export class ClassificationLevelsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets all the classification levels.
   * GET /rest/api/3/classification-levels
   *
   * @param params - The optional filters: `status` (one query parameter for each value) and
   * `orderBy`.
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async list(params?: ListClassificationLevelsParams): Promise<ClassificationLevel[]> {
    // `status` is `type:array` → repeated params baked into the path; `orderBy`
    // is a scalar query param (B1049 convention via appendRepeatedParams).
    const path = appendRepeatedParams(
      `${this.baseUrl}/classification-levels`,
      'status',
      params?.status,
    );
    const query: Record<string, string | undefined> = {};
    if (params?.orderBy !== undefined) {
      query['orderBy'] = params.orderBy;
    }

    const response = await this.transport.request<{ classifications?: ClassificationLevel[] }>({
      method: 'GET',
      path,
      query,
    });
    return response.data.classifications ?? [];
  }
}
