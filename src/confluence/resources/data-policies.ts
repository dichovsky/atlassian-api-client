import type { Transport } from '../../core/types.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import { appendRepeatedParams } from '../../core/query.js';
import { validateInt64Ids } from './query.js';
import type {
  DataPolicyMetadata,
  DataPolicySpace,
  ListDataPolicySpacesParams,
} from '../types/data-policies.js';

type SpaceFilters = ListDataPolicySpacesParams<string | number>;

type Query = Record<string, string | number | boolean | undefined>;

/**
 * A request target in two parts: a path and a query object. The path has the repeated query
 * parameters. The query object has the query parameters that have one value each. The
 * `type: array` filters `ids` and `keys` are in `path`.
 */
interface PathAndQuery {
  readonly path: string;
  readonly query: Query;
}

/**
 * The resource methods for the Confluence v2 `data-policies` API.
 *
 * Endpoints:
 *  - `GET /data-policies/metadata` — gets the data-policy metadata of the workspace.
 *  - `GET /data-policies/spaces` — gets a list of the spaces that have data policies. The list
 *    uses cursor pagination. You can filter it with `ids` and `keys`, and sort it with `sort`.
 *
 * The two endpoints are only for apps (Forge or Connect). If a caller uses a user token, the
 * response is `403 Forbidden`. The site must also have the data-policies entitlement.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-data-policies/
 */
export class DataPoliciesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the data-policy metadata of the workspace.
   * @experimental Atlassian marks this operation experimental.
   */
  async getMetadata(): Promise<DataPolicyMetadata> {
    const response = await this.transport.request<DataPolicyMetadata>({
      method: 'GET',
      path: `${this.baseUrl}/data-policies/metadata`,
    });
    return response.data;
  }

  /**
   * Gets one page of the spaces that have data policies.
   * @experimental Atlassian marks this operation experimental.
   */
  listSpaces(params?: SpaceFilters): Promise<CursorPaginatedResponse<DataPolicySpace>>;
  listSpaces(
    // oxlint-disable-next-line typescript/unified-signatures -- Parameters<> must retain numeric IDs.
    params?: ListDataPolicySpacesParams,
  ): Promise<CursorPaginatedResponse<DataPolicySpace>>;
  async listSpaces(params?: SpaceFilters): Promise<CursorPaginatedResponse<DataPolicySpace>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = buildSpaces(`${this.baseUrl}/data-policies/spaces`, params);

    const response = await this.transport.request<CursorPaginatedResponse<DataPolicySpace>>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Gets each space that has data policies from all the pages.
   * @experimental Uses Atlassian's experimental `data-policies/spaces` operation.
   */
  listAllSpaces(params?: Omit<SpaceFilters, 'cursor'>): AsyncGenerator<DataPolicySpace>;
  listAllSpaces(
    // oxlint-disable-next-line typescript/unified-signatures -- Parameters<> must retain numeric IDs.
    params?: Omit<ListDataPolicySpacesParams, 'cursor'>,
  ): AsyncGenerator<DataPolicySpace>;
  async *listAllSpaces(params?: Omit<SpaceFilters, 'cursor'>): AsyncGenerator<DataPolicySpace> {
    // Validate `limit` here (in addition to the per-page `listSpaces` path
    // exercised by `paginateCursor`) so JS callers that smuggle invalid values
    // fail fast before any HTTP request is issued. Mirrors the defensive
    // posture of `space-permissions.ts`.
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const { path, query } = buildListAll(`${this.baseUrl}/data-policies/spaces`, params);
    yield* paginateCursor<DataPolicySpace>(this.transport, path, query);
  }
}

/**
 * Serializes `ListDataPolicySpacesParams` into the format that the Confluence server uses.
 * The `ids` and `keys` filters have `type: array`. The function puts them in the path as repeated
 * query parameters (`?ids=1&ids=2`), and it does not write them as one comma-separated value. The
 * server parses a CSV value as one ID or key that no space has. The server then drops the filter
 * (B1049). The query parameters that have one value each stay in the query object. The function
 * does not put unset values in the query, so that the equality checks of the query in tests stay
 * accurate.
 */
function buildSpaces(basePath: string, params?: SpaceFilters): PathAndQuery {
  const query: Query = {};
  if (!params) return { path: basePath, query };
  validateInt64Ids('ids', params.ids);
  let path = appendRepeatedParams(basePath, 'ids', params.ids);
  path = appendRepeatedParams(path, 'keys', params.keys);
  if (params.sort !== undefined) query['sort'] = params.sort;
  if (params.cursor !== undefined) query['cursor'] = params.cursor;
  if (params.limit !== undefined) query['limit'] = params.limit;
  return { path, query };
}

/**
 * Returns the first path and query for `listAllSpaces`. The function removes the cursor that the
 * caller gives, so the generator always starts at the first page. To remove the cursor, the
 * function makes a new object, and it does not change the original object. The
 * `Omit<…, 'cursor'>` signature does not let a TypeScript caller give a `cursor`. The function also
 * removes a `cursor` that a JavaScript caller gives through the casts `as any` or `as object`. A
 * `cursor` is only in the query object that has the single-value parameters. It is never in the
 * path that has the repeated parameters.
 */
function buildListAll(basePath: string, params?: Omit<SpaceFilters, 'cursor'>): PathAndQuery {
  // `params` may carry a smuggled `cursor` at runtime; the spread below
  // deliberately omits it without mutating the result of `buildSpaces`.
  const { path, query } = buildSpaces(basePath, params);
  const { cursor: _cursor, ...rest } = query;
  return { path, query: rest };
}
