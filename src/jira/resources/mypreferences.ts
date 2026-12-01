import type { Transport } from '../../core/types.js';

/** The locale object that GET /rest/api/3/mypreferences/locale returns. */
export interface Locale {
  readonly locale: string;
}

/** The Jira My Preferences resource (B601-B604, B925). */
export class MyPreferencesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the value of a preference of the current user.
   * B602: GET /rest/api/3/mypreferences
   */
  async getPreference(key: string): Promise<string> {
    const response = await this.transport.request<string>({
      method: 'GET',
      path: `${this.baseUrl}/mypreferences`,
      query: { key },
    });
    return response.data;
  }

  /**
   * Sets the value of a preference of the current user.
   * B603: PUT /rest/api/3/mypreferences
   *
   * The request body is the raw string value, serialized as JSON. The result is a JSON string.
   * `buildFetchBody` calls `JSON.stringify(body)`, so a string value that you give directly
   * becomes a correct JSON-encoded string in the request body that the transport sends.
   */
  async setPreference(key: string, value: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/mypreferences`,
      query: { key },
      body: value,
    });
  }

  /**
   * Deletes a preference of the current user.
   * B601: DELETE /rest/api/3/mypreferences
   */
  async removePreference(key: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/mypreferences`,
      query: { key },
    });
  }

  /**
   * Gets the locale of the current user.
   * B604: GET /rest/api/3/mypreferences/locale
   */
  async getLocale(): Promise<Locale> {
    const response = await this.transport.request<Locale>({
      method: 'GET',
      path: `${this.baseUrl}/mypreferences/locale`,
    });
    return response.data;
  }

  /**
   * Sets the locale of the current user.
   * B925: PUT /rest/api/3/mypreferences/locale
   *
   * @deprecated This endpoint is deprecated per the Jira platform v3 spec.
   */
  async setLocale(locale: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/mypreferences/locale`,
      body: { locale },
    });
  }
}
