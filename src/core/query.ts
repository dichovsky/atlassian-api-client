import { ValidationError } from './errors.js';

/**
 * Adds a repeated query parameter (`type: array`, `style: form`, `explode: true`) at the end of a
 * URL path. The path can contain a query string.
 *
 * The transport `query` object is `Record<string, scalar>`. The function `buildUrl` writes it with
 * `URLSearchParams.set`, which keeps only one value for each key. Because of this, the scalar
 * object cannot send an array query parameter. The Jira Cloud v3 OpenAPI spec specifies such a
 * parameter as `type: array` (the default is `style: form, explode: true`). If a caller joins the
 * values with commas (`?id=a%2Cb`), Jira reads the result as one value, and no item has that value.
 * Jira then drops the filter and does not report an error.
 *
 * This function writes the repeated pairs (`?id=a&id=b`) directly into the path string.
 * {@link WorkflowSchemeResource.getProjectAssociations} (#198), {@link UsersResource.bulkGet}, and
 * {@link JqlResource.getPrecomputations} (#200) do the same in their own code. The function encodes
 * each value with `encodeURIComponent`, as those resource methods do.
 *
 * - If the array of values is empty or `undefined`, the function returns the path and does not
 *   change it. Thus an optional filter that can have many values does not add an empty `?name=`.
 * - If `path` contains a `?`, the separator is `&`. If the path does not, the separator is `?`. A
 *   subsequent call on the same path adds its pairs with `&`. Thus more than one repeated parameter
 *   (for example `id` and `scope`) can go in the same path.
 *
 * @param path - The URL path to extend. The path can contain a query string.
 * @param name - The name of the query parameter. The function writes the name as it is and does not
 *   encode it, because spec parameter names are bare ASCII identifiers.
 * @param values - The values to write as repeated parameters. The function changes each value to a
 *   string and encodes it with `encodeURIComponent`.
 * @returns A new path string that has the repeated parameters at the end.
 */
export function appendRepeatedParams(
  path: string,
  name: string,
  values: readonly (string | number)[] | undefined,
): string {
  if (values === undefined || values.length === 0) {
    return path;
  }
  const pairs = values.map((value) => `${name}=${encodeURIComponent(String(value))}`).join('&');
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${pairs}`;
}

/**
 * Adds a `type: array` query parameter at the end of a URL path. The SDK input for this parameter
 * accepts one scalar or an array. Some Confluence v2 filters use this shape, for example `status`,
 * `resolution-status`, and `keys`.
 *
 * The function serializes the 2 shapes as repeated parameters with {@link appendRepeatedParams}. A
 * scalar becomes one `?status=current`. An array becomes `?status=current&status=archived`. This
 * function does not join the values with commas. The server reads a value that is joined with
 * commas as one value, and no item has that value. The server then drops the filter and does not
 * report an error (B1049).
 *
 * - The function returns the path and does not change it for `undefined` and for an empty array.
 *   This follows the rule that `csvOrScalar` and `csvParam` used before: "treat empty as unset".
 * - The function puts a scalar in an array that has only one value. Then the scalar goes through
 *   the same step as an array: `encodeURIComponent` encodes it and the function writes it into the
 *   path.
 *
 * @param path - The URL path to extend. The path can contain a query string.
 * @param name - The name of the query parameter. The function writes the name as it is.
 * @param value - A scalar, an array of scalars, or `undefined`.
 * @returns A new path string that has the repeated parameters at the end.
 */
export function appendScalarOrArrayParam(
  path: string,
  name: string,
  value: string | number | readonly (string | number)[] | undefined,
): string {
  if (value === undefined) {
    return path;
  }
  const values = Array.isArray(value)
    ? (value as readonly (string | number)[])
    : [value as string | number];
  return appendRepeatedParams(path, name, values);
}

/** Validates a query value of the OpenAPI type signed 32-bit integer. */
export function validateInt32(value: number, name: string): number {
  if (!Number.isInteger(value) || value < -2_147_483_648 || value > 2_147_483_647) {
    throw new ValidationError(`${name} must be a signed 32-bit integer`);
  }
  return value;
}
