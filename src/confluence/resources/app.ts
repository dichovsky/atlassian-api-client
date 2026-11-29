import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { CursorPaginatedResponse } from '../../core/pagination.js';
import { paginateCursor, validatePageSize } from '../../core/pagination.js';
import type { AppProperty, ListAppPropertiesParams, UpsertAppPropertyData } from '../types/app.js';

/**
 * The resource methods for the experimental Confluence Forge app-properties API.
 *
 * Each app property has a key (`propertyKey`) and a value. The value can be any JSON value. The
 * property is for the app that sends the request. It is
 * not for a page, a blog post, or a space. The paths of the Confluence v2 endpoints start with
 * `/wiki/api/v2/app/properties`. The endpoints use the same cursor pagination as the other v2
 * lists.
 *
 * Atlassian makes it necessary to send each request of this API group through Forge `asApp()`. The
 * default HTTP transport with basic or bearer authentication cannot make that execution context.
 * Use an injected transport that is made for Forge. These properties are different from Connect
 * app properties and from the properties of a user.
 *
 * @see https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-app-properties/
 */
export class AppResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets one page of app properties.
   * @experimental Forge `asApp()` only.
   */
  async listProperties(
    params?: ListAppPropertiesParams,
  ): Promise<CursorPaginatedResponse<AppProperty>> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.cursor !== undefined) query['cursor'] = params.cursor;

    const response = await this.transport.request<CursorPaginatedResponse<AppProperty>>({
      method: 'GET',
      path: `${this.baseUrl}/app/properties`,
      query,
    });
    return response.data;
  }

  /**
   * Gets the app property that has the specified key.
   * @experimental Forge `asApp()` only.
   */
  async getProperty(propertyKey: string): Promise<AppProperty> {
    const response = await this.transport.request<AppProperty>({
      method: 'GET',
      path: `${this.baseUrl}/app/properties/${encodePathSegment(propertyKey)}`,
    });
    return response.data;
  }

  /**
   * Creates or updates the app property that has the key `propertyKey`.
   *
   * The Confluence v2 endpoint is one `PUT` request that creates the property or updates it. The
   * request body is the raw JSON value to keep, and the Confluence server wraps it. The caller
   * gives the value in `data.value`. There is no wrapper object and no version field, because
   * Confluence does not use optimistic concurrency for app properties. The endpoint returns no
   * response body. The status code is 200 if the request updates the property, and 201 if it
   * creates the property.
   *
   * @experimental Forge `asApp()` only.
   */
  async upsertProperty(propertyKey: string, data: UpsertAppPropertyData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/app/properties/${encodePathSegment(propertyKey)}`,
      body: data.value,
    });
  }

  /**
   * Deletes the app property that has the specified key.
   * @experimental Forge `asApp()` only.
   */
  async deleteProperty(propertyKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/app/properties/${encodePathSegment(propertyKey)}`,
    });
  }

  /**
   * Gets each app property from all the pages.
   * @experimental Forge `asApp()` only.
   */
  async *listPropertiesAll(
    params?: Omit<ListAppPropertiesParams, 'cursor'>,
  ): AsyncGenerator<AppProperty> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.limit !== undefined) query['limit'] = params.limit;
    yield* paginateCursor<AppProperty>(this.transport, `${this.baseUrl}/app/properties`, query);
  }
}
