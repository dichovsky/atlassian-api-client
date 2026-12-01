/**
 * The built-in v2 Confluence content types. Comment content has two types: `inline-comment` and
 * `footer-comment`. v1 used one `comment` type for these two types of comment. Custom content
 * types are strings that the server gives. These strings are not in this union. See
 * {@link ConvertContentIdsToTypesResponse}.
 */
export type ConfluenceContentType =
  | 'page'
  | 'blogpost'
  | 'attachment'
  | 'footer-comment'
  | 'inline-comment';

/**
 * The request body for `POST /content/convert-ids-to-types`.
 *
 * The OpenAPI spec lets the entries of `contentIds` be strings or numbers. The array can have a
 * maximum of 100 entries. The server validates this limit. The SDK does not check the limit before
 * it sends the request. This gives the limit only one source, the server.
 */
export interface ConvertContentIdsToTypesData {
  readonly contentIds: readonly (string | number)[];
}

/**
 * The shape of the response for `POST /content/convert-ids-to-types`.
 *
 * The `results` property has one entry for each content ID in the request. The key is the content
 * ID as a string. The value is a known {@link ConfluenceContentType} or a custom content type
 * identifier (a string from the server).
 */
export interface ConvertContentIdsToTypesResponse {
  readonly results?: Readonly<Record<string, ConfluenceContentType | string>>;
}
