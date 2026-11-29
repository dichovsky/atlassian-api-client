/**
 * The shared query-builder helpers for the Confluence v2 resources.
 *
 * With these helpers, each resource can keep its `build*Query` methods for the parameters of one
 * endpoint. The resource does not have to do the same wire-format conversions again. For example,
 * a helper can put values into a CSV string or remove an empty array. Add a new helper here only
 * if 2 or more resources use the same conversion.
 */

import { ValidationError } from '../../core/errors.js';
import type { BodyFormat } from '../types/common.js';

/** The query object that the transport accepts. Each value is a scalar. */
type Query = Record<string, string | number | boolean | undefined>;

/** Throws an error if an ID cannot be represented accurately in the signed int64 wire format. */
export function validateInt64Ids(
  name: string,
  ids: readonly (string | number)[] | undefined,
): void {
  for (const id of ids ?? []) {
    if (typeof id === 'number') {
      if (!Number.isSafeInteger(id)) {
        throw new ValidationError(
          `${name} requires safe integers or decimal int64 strings, got: ${id}`,
        );
      }
    } else {
      if (!/^-?\d+$/.test(id)) {
        throw new ValidationError(`${name} must contain only decimal integer IDs, got: ${id}`);
      }
      const value = BigInt(id);
      if (value < -9_223_372_036_854_775_808n || value > 9_223_372_036_854_775_807n) {
        throw new ValidationError(`${name} must fit in a signed int64, got: ${id}`);
      }
    }
  }
}

/**
 * Returns `undefined` for an empty query object. Then the transport does not add a `?` with no
 * parameters to the URL. Methods in which all the parameters are optional use this function.
 */
export function nonEmptyQuery(query: Query): Query | undefined {
  return Object.keys(query).length === 0 ? undefined : query;
}

/**
 * The parameters that the Confluence v2 list endpoints share if they filter by space
 * (`GET /pages`, `GET /blogposts`). The public SDK input uses the camelCase `spaceId`. This name is
 * the same as the field of the response body and the name in the documented API. The query
 * parameter in the request is the kebab-case `space-id`.
 */
export interface SpaceScopedListParams {
  readonly spaceId?: string;
  readonly title?: string;
  readonly status?: string;
  readonly 'body-format'?: BodyFormat;
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * Builds the query object for a list endpoint that filters by space. It changes the camelCase
 * `spaceId` filter to the kebab-case `space-id` query parameter that the Confluence v2 API
 * expects. The server ignores a `spaceId` query parameter and returns no error. Then it returns
 * content from all the spaces and not from the requested space.
 */
export function withSpaceIdParam(params?: SpaceScopedListParams): Query | undefined {
  if (params === undefined) return undefined;
  const { spaceId, ...rest } = params;
  const query: Query = { ...rest };
  if (spaceId !== undefined) query['space-id'] = spaceId;
  return query;
}
