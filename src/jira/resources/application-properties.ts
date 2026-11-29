import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira application property. This is a configuration pair of a key and a value that applies to
 * all of the server. The URL path `/rest/api/3/application-properties` gives access to the
 * properties. Some properties are read-only and are for administrators. The `advanced-settings`
 * endpoint returns them. The caller can update the other properties with PUT
 * `/application-properties/{id}`.
 */
export interface ApplicationProperty {
  /** The stable ID of the property. The value is the same as `key`. */
  readonly id: string;
  /** The key of the property, for example `jira.home`. */
  readonly key: string;
  /**
   * The value that the property has at this time, as a string. The server serializes Boolean
   * values and numbers to strings.
   */
  readonly value: string;
  /** The display name. This property is missing for some advanced settings. */
  readonly name?: string;
  /** The description text. */
  readonly desc?: string;
  /** The type of the value. The type is usually `string`, `boolean`, `integer`, or `enum`. */
  readonly type?: string;
  /** The default value on the server. It applies if the caller has not changed the property. */
  readonly defaultValue?: string;
  /** An example value that shows the correct format. */
  readonly example?: string;
  /** For a property of the type `enum`, the closed set of accepted values. */
  readonly allowedValues?: readonly string[];
}

/**
 * The query parameters for GET /rest/api/3/application-properties.
 *
 * - `key` filters the result to one property, by ID. If the caller gives this filter, it has
 *   priority over the other filters.
 * - `permissionLevel` filters the properties by their permission level. The Atlassian REST v3 spec
 *   gives the type as a string (schema: `{ type: 'string' }`) and not as a closed enum. The client
 *   sends the value without a change, so the server can add accepted values without a client
 *   release.
 * - `keyFilter` is a regular expression that the server applies to the keys.
 */
export interface ListApplicationPropertiesParams {
  readonly key?: string;
  readonly permissionLevel?: string;
  readonly keyFilter?: string;
}

/**
 * The request body for PUT /rest/api/3/application-properties/{id}.
 *
 * In the spec, the body includes the ID again and a new `value`. Only `value` has an effect on the
 * update.
 */
export interface UpdateApplicationPropertyData {
  readonly id: string;
  readonly value: string;
}

/**
 * The Jira application properties resource. The properties are configuration pairs of a key and a
 * value that apply to all of the server, at `/rest/api/3/application-properties`. The resource
 * includes B331 (list), B332 (update), and B333 (advanced-settings).
 */
export class ApplicationPropertiesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the application properties with GET /rest/api/3/application-properties. The caller can
   * filter the result with `key`, `permissionLevel`, or a `keyFilter` regular expression.
   *
   * The method always returns an array. The 200 schema in the spec is an array. But the
   * description in the spec states that a request with `key` returns the one property as an
   * object. If the response body is an object, the method puts it in an array that has one item.
   * If the response body is empty, the method returns `[]`.
   */
  async list(
    params: ListApplicationPropertiesParams = {},
  ): Promise<readonly ApplicationProperty[]> {
    const query: Record<string, string | undefined> = {
      ...(params.key !== undefined && { key: params.key }),
      ...(params.permissionLevel !== undefined && { permissionLevel: params.permissionLevel }),
      ...(params.keyFilter !== undefined && { keyFilter: params.keyFilter }),
    };
    const response = await this.transport.request<
      readonly ApplicationProperty[] | ApplicationProperty
    >({
      method: 'GET',
      path: `${this.baseUrl}/application-properties`,
      query,
    });
    const data = response.data as readonly ApplicationProperty[] | ApplicationProperty | null;
    if (data === undefined || data === null) return [];
    return Array.isArray(data) ? data : [data as ApplicationProperty];
  }

  /**
   * Updates the value of an application property with PUT
   * /rest/api/3/application-properties/{id}. Returns the updated `ApplicationProperty`.
   */
  async update(id: string, data: UpdateApplicationPropertyData): Promise<ApplicationProperty> {
    const response = await this.transport.request<ApplicationProperty>({
      method: 'PUT',
      path: `${this.baseUrl}/application-properties/${encodePathSegment(id, 'id')}`,
      body: data,
    });
    return response.data;
  }

  /**
   * Gets the application properties that are for administrators only, with GET
   * /rest/api/3/application-properties/advanced-settings. The "advanced settings" sub-page of the
   * Jira administration UI shows these properties.
   */
  async listAdvancedSettings(): Promise<readonly ApplicationProperty[]> {
    const response = await this.transport.request<readonly ApplicationProperty[]>({
      method: 'GET',
      path: `${this.baseUrl}/application-properties/advanced-settings`,
    });
    return response.data;
  }
}
