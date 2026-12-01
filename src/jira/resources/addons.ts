import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * One property key entry that the list-properties endpoint returns.
 *
 * Spec: `PropertyKey` schema. The route is
 * `GET /rest/atlassian-connect/1/addons/{addonKey}/properties`.
 */
export interface AddonPropertyKey {
  /** The key of the property. */
  readonly key?: string;
  /** The URL of the property resource. */
  readonly self?: string;
}

/**
 * The response of `GET /rest/atlassian-connect/1/addons/{addonKey}/properties`.
 *
 * Spec: `PropertyKeys` schema.
 */
export interface AddonPropertyKeys {
  /** The array of property key entries. */
  readonly keys?: readonly AddonPropertyKey[];
}

/**
 * One app property that the get-property endpoint returns.
 *
 * Spec: `EntityProperty` schema. The route is
 * `GET /rest/atlassian-connect/1/addons/{addonKey}/properties/{propertyKey}`.
 */
export interface AddonProperty {
  /** The property key. */
  readonly key?: string;
  /** The property value. It can be a JSON object, array, string, number, Boolean, or null. */
  readonly value?: unknown;
}

/**
 * The response of PUT /rest/atlassian-connect/1/addons/{addonKey}/properties/{propertyKey}.
 *
 * Spec: `OperationMessage` schema. The server returns this object with the status code 200 if the
 * request updates the property and 201 if the request creates the property.
 */
export interface AddonPropertyOperationMessage {
  /** A text message for a person. The message gives the result. */
  readonly message: string;
  /** The HTTP status code of the response. */
  readonly statusCode: number;
}

/**
 * The resource for the properties of Jira Connect addons.
 *
 * **URL paths:** The URL paths start with `/rest/atlassian-connect/1`. This is the Atlassian
 * Connect API, not `/rest/api/3`.
 *
 * The resource methods are for B939-B942:
 * - B939 `GET  /addons/{addonKey}/properties`: gets the property keys
 * - B941 `GET  /addons/{addonKey}/properties/{propertyKey}`: gets a property
 * - B942 `PUT  /addons/{addonKey}/properties/{propertyKey}`: sets a property
 * - B940 `DELETE /addons/{addonKey}/properties/{propertyKey}`: deletes a property
 *
 * Only a Connect app that has the same key as `addonKey` can send requests to these endpoints.
 * A Forge app that has `app.connect.key` can also get access to the properties of Connect apps.
 */
export class AddonsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets all the property keys of a Connect app.
   * The server does not return the reserved key
   * `connect_client_key_019cdff3-8bfb-71fe-9628-875b700aebb8`.
   * GET /rest/atlassian-connect/1/addons/{addonKey}/properties
   *
   * B939
   */
  async listProperties(addonKey: string): Promise<AddonPropertyKeys> {
    const response = await this.transport.request<AddonPropertyKeys>({
      method: 'GET',
      path: `${this.baseUrl}/addons/${encodePathSegment(addonKey, 'addonKey')}/properties`,
    });
    return response.data;
  }

  /**
   * Gets the key and the value of a Connect app property.
   * GET /rest/atlassian-connect/1/addons/{addonKey}/properties/{propertyKey}
   *
   * B941
   */
  async getProperty(addonKey: string, propertyKey: string): Promise<AddonProperty> {
    const response = await this.transport.request<AddonProperty>({
      method: 'GET',
      path: `${this.baseUrl}/addons/${encodePathSegment(addonKey, 'addonKey')}/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
    });
    return response.data;
  }

  /**
   * Sets the value of a Connect app property. The method creates the property or updates it.
   * The value must be a JSON blob. The JSON must be correct, and the blob must not be empty. The
   * maximum length is 32768 characters.
   * PUT /rest/atlassian-connect/1/addons/{addonKey}/properties/{propertyKey}
   *
   * The method returns an `OperationMessage`. Its statusCode is 200 if the request updates the
   * property and 201 if the request creates the property.
   *
   * B942
   */
  async setProperty(
    addonKey: string,
    propertyKey: string,
    value: unknown,
  ): Promise<AddonPropertyOperationMessage> {
    const response = await this.transport.request<AddonPropertyOperationMessage>({
      method: 'PUT',
      path: `${this.baseUrl}/addons/${encodePathSegment(addonKey, 'addonKey')}/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
      body: value,
    });
    return response.data;
  }

  /**
   * Deletes a Connect app property.
   * DELETE /rest/atlassian-connect/1/addons/{addonKey}/properties/{propertyKey}
   *
   * B940
   */
  async deleteProperty(addonKey: string, propertyKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/addons/${encodePathSegment(addonKey, 'addonKey')}/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
    });
  }
}
