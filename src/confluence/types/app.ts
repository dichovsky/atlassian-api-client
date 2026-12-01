/**
 * A Confluence app property. The v2 `/app/properties` endpoints return it.
 * The `value` is the JSON that the app put in the property. It can be a string, a number,
 * a Boolean, an array, or an object.
 */
export interface AppProperty {
  readonly key: string;
  readonly value: unknown;
}

/** The parameters of the request that gets one page of app properties (cursor pagination). */
export interface ListAppPropertiesParams {
  readonly limit?: number;
  readonly cursor?: string;
}

/**
 * The body of a request that creates or updates an app property.
 *
 * The Confluence v2 PUT endpoint accepts the raw JSON value as the request body.
 * This type puts the value in `{ value }`, so that the resource API describes itself.
 * The wrapper is local. The request body does not contain it.
 */
export interface UpsertAppPropertyData {
  readonly value: unknown;
}
