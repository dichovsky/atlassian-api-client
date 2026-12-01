/**
 * The workspace-level data-policy metadata that `GET /data-policies/metadata` returns. The OpenAPI
 * spec has only one optional flag. The flag shows if the workspace has content that is blocked from
 * the client app that sends the request.
 */
export interface DataPolicyMetadata {
  /** If true, the workspace has content that is blocked for the caller. */
  readonly anyContentBlocked?: boolean;
}

/** The data-policy object for each space. The server returns it in {@link DataPolicySpace}. */
export interface DataPolicySpaceFlags {
  /** If true, the space has content that is blocked for the caller. */
  readonly anyContentBlocked?: boolean;
}

/**
 * One body representation (`plain` or `view`) that the server returns in the space description
 * object. The interface has the same shape as the OpenAPI `BodyType` schema.
 */
export interface DataPolicyBodyType {
  /** The type of content representation that the value field uses. */
  readonly representation?: string;
  /** The body of the content in the format that `representation` names. */
  readonly value?: string;
}

/**
 * The description of a space. The server returns it in {@link DataPolicySpace}. It contains the
 * optional `plain` and `view` body representations. The interface has the same shape as the OpenAPI
 * `SpaceDescription` schema.
 */
export interface DataPolicySpaceDescription {
  readonly plain?: DataPolicyBodyType;
  readonly view?: DataPolicyBodyType;
}

/**
 * The icon of a space. The server returns it in {@link DataPolicySpace}. The interface has the same
 * shape as the OpenAPI `SpaceIcon` schema.
 */
export interface DataPolicySpaceIcon {
  /** The path (relative to the base URL) where a client can get the space icon. */
  readonly path?: string;
  /**
   * The path (relative to the base URL) where a client can get a download link for the icon. 3LO
   * apps should use this property and not `path`.
   */
  readonly apiDownloadLink?: string;
}

/**
 * The links object for a space. The server returns it in {@link DataPolicySpace}. The interface has
 * the same shape as the OpenAPI `SpaceLinks` schema.
 */
export interface DataPolicySpaceLinks {
  /** The web UI link of the space. */
  readonly webui?: string;
}

/**
 * A space entry that `GET /data-policies/spaces` returns. The OpenAPI spec makes all fields
 * optional. Callers should read missing properties as "not surfaced for this caller".
 */
export interface DataPolicySpace {
  readonly id?: string;
  readonly key?: string;
  readonly name?: string;
  readonly description?: DataPolicySpaceDescription;
  readonly dataPolicy?: DataPolicySpaceFlags;
  readonly icon?: DataPolicySpaceIcon;
  readonly _links?: DataPolicySpaceLinks;
}

/**
 * The sort order values that `/data-policies/spaces` accepts. The type has the same values as the
 * `SpaceSortOrder` enum in the OpenAPI spec. The `-` prefix reverses the direction.
 */
export type DataPolicySpaceSortOrder = 'id' | '-id' | 'key' | '-key' | 'name' | '-name';

/**
 * The query parameters for `GET /data-policies/spaces`.
 * The default ID type is numeric. Use `string | number` for filters that contain decimal strings
 * that keep all the digits.
 */
export interface ListDataPolicySpacesParams<Id extends string | number = number> {
  /**
   * A filter for space IDs. The maximum is 250 IDs. Give IDs outside the safe-integer range as
   * decimal int64 strings.
   */
  readonly ids?: readonly Id[];
  /** A filter for space keys. The server sets a maximum of 250 entries. */
  readonly keys?: readonly string[];
  /** The sort field. To reverse the direction, put `-` before the field. */
  readonly sort?: DataPolicySpaceSortOrder;
  /** An opaque cursor from `_links.next` of a previous page. */
  readonly cursor?: string;
  /** The maximum number of spaces to return, from 1 to 250. The server default is 25. */
  readonly limit?: number;
}
