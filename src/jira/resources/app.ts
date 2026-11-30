import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import { appendRepeatedParams } from '../../core/query.js';

/**
 * The field context configuration of an app-defined custom field.
 *
 * The spec schema for this type is `ContextualConfiguration`. The response of
 * GET /rest/api/3/app/field/{fieldIdOrKey}/context/configuration has this schema.
 */
export interface FieldContextConfiguration {
  /** The ID of the configuration. */
  readonly id: string;
  /** The ID of the field context of the configuration (read-only). */
  readonly fieldContextId: string;
  /** The configuration data (app-defined opaque JSON). */
  readonly configuration?: unknown;
  /** The schema for the configuration data (app-defined opaque JSON). */
  readonly schema?: unknown;
}

/**
 * One field-context configuration to update.
 *
 * The spec schema for this type is `ContextualConfiguration` (write shape). `id` identifies the
 * configuration to update, and the spec makes it **necessary**. `fieldContextId` is read-only, and
 * the request body does not have it.
 */
export interface FieldContextConfigurationUpdate {
  /** The ID of the configuration to update. The spec makes this property necessary. */
  readonly id: string;
  /** The field configuration (app-defined opaque JSON). */
  readonly configuration?: unknown;
  /** The field value schema (app-defined opaque JSON). */
  readonly schema?: unknown;
}

/**
 * The request body of PUT /rest/api/3/app/field/{fieldIdOrKey}/context/configuration.
 *
 * The spec body is `CustomFieldConfigurations { configurations: ContextualConfiguration[] }`
 * (1–1000 items, and each item has a necessary `id`). A flat `{ configuration, schema }` body has
 * no `configurations` wrapper, which the spec makes necessary. The server rejects this body.
 */
export interface UpdateFieldContextConfigurationData {
  /** The configurations to update (1–1000 items). */
  readonly configurations: readonly FieldContextConfigurationUpdate[];
}

/**
 * The query parameters of GET /rest/api/3/app/field/{fieldIdOrKey}/context/configuration.
 *
 * These parameters filter the result set. The server returns the result set in pages. A request
 * can have only one of these filter groups:
 * `id` or `fieldContextId` or `issueId` or (`projectKeyOrId` + `issueTypeId`).
 */
export interface GetFieldContextConfigurationParams {
  /** The configuration IDs to filter by (one query parameter for each value, type:array). */
  readonly id?: readonly number[];
  /** The field context IDs to filter by (one query parameter for each value, type:array). */
  readonly fieldContextId?: readonly number[];
  /** The ID of the issue to filter the results by. */
  readonly issueId?: number;
  /** The ID or key of the project to filter by. You must use it with issueTypeId. */
  readonly projectKeyOrId?: string;
  /** The ID of the issue type to filter by. You must use it with projectKeyOrId. */
  readonly issueTypeId?: string;
  /** The offset of the page (0-based). */
  readonly startAt?: number;
  /** The maximum number of items on each page. */
  readonly maxResults?: number;
}

/**
 * The response of GET /rest/api/3/app/field/{fieldIdOrKey}/context/configuration.
 * The response has one page of the list.
 *
 * The spec schema for this type is `PageBeanContextualConfiguration`.
 */
export interface PageBeanContextualConfiguration {
  readonly isLast?: boolean;
  readonly maxResults?: number;
  readonly nextPage?: string;
  readonly self?: string;
  readonly startAt?: number;
  readonly total?: number;
  readonly values?: readonly FieldContextConfiguration[];
}

/**
 * One field-value entry for PUT /rest/api/3/app/field/{fieldIdOrKey}/value.
 *
 * The spec schema for this type is `CustomFieldValueUpdate`. The spec makes `issueIds` and `value`
 * necessary. The spec does NOT have the fields `issueIdsOrKeys` and `issueKeys`.
 */
export interface FieldValueUpdate {
  /** The IDs of the issues to update. The spec makes this property necessary. */
  readonly issueIds: readonly number[];
  /** The app-defined value to set for the field on the issues in this entry. */
  readonly value: unknown;
}

/** The request body of PUT /rest/api/3/app/field/{fieldIdOrKey}/value. */
export interface UpdateFieldValueData {
  /** The list of value updates. The list has one entry for each different value. */
  readonly updates?: readonly FieldValueUpdate[];
}

/**
 * The query parameters of PUT /rest/api/3/app/field/{fieldIdOrKey}/value and
 * POST /rest/api/3/app/field/value.
 */
export interface UpdateFieldValueParams {
  /** If true, the server generates a changelog for this update. The default is true. */
  readonly generateChangelog?: boolean;
  /** If true, the server generates app events for this update. The default is true. */
  readonly generateAppEvents?: boolean;
}

/**
 * The request body of POST /rest/api/3/app/field/context/configuration/list.
 *
 * The spec schema for this type is `ConfigurationsListParameters`. The spec makes `fieldIdsOrKeys`
 * **necessary** (minItems: 1). The spec does NOT include a `contextIds` field.
 */
export interface ListFieldContextConfigurationsData {
  /**
   * The IDs or keys of the fields to get configurations for. The spec makes this property
   * necessary, and the array has 1 or more items.
   */
  readonly fieldIdsOrKeys: readonly string[];
}

/**
 * The query parameters of POST /rest/api/3/app/field/context/configuration/list.
 *
 * These parameters filter the result. The server returns the result in pages. A request can have
 * only one of these filter groups:
 * `id` or `fieldContextId` or `issueId` or (`projectKeyOrId` + `issueTypeId`).
 */
export interface ListFieldContextConfigurationsParams {
  /** The configuration IDs to filter by (one query parameter for each value, type:array). */
  readonly id?: readonly number[];
  /** The field context IDs to filter by (one query parameter for each value, type:array). */
  readonly fieldContextId?: readonly number[];
  /** The ID of the issue to filter the results by. */
  readonly issueId?: number;
  /** The ID or key of the project to filter by. You must use it with issueTypeId. */
  readonly projectKeyOrId?: string;
  /** The ID of the issue type to filter by. You must use it with projectKeyOrId. */
  readonly issueTypeId?: string;
  /** The offset of the page (0-based). */
  readonly startAt?: number;
  /** The maximum number of items on each page. */
  readonly maxResults?: number;
}

/**
 * One field-context configuration item in the bulk list response.
 *
 * The spec schema for this type is `BulkContextualConfiguration`. It has the fields of the base
 * `ContextualConfiguration` schema, and it also has `customFieldId`.
 */
export interface BulkContextualConfiguration {
  /** The ID of the configuration. */
  readonly id: string;
  /** The ID of the custom field for this configuration. */
  readonly customFieldId: string;
  /** The ID of the field context of the configuration (read-only). */
  readonly fieldContextId: string;
  /** The configuration data (app-defined opaque JSON). */
  readonly configuration?: unknown;
  /** The schema for the configuration data (app-defined opaque JSON). */
  readonly schema?: unknown;
}

/**
 * The response of POST /rest/api/3/app/field/context/configuration/list.
 * The response has one page of the list.
 *
 * The spec schema for this type is `PageBeanBulkContextualConfiguration`.
 */
export interface FieldContextConfigurationList {
  readonly isLast?: boolean;
  readonly maxResults?: number;
  readonly nextPage?: string;
  readonly self?: string;
  readonly startAt?: number;
  readonly total?: number;
  /** The configuration entries for the fields or contexts in the request. */
  readonly values?: readonly BulkContextualConfiguration[];
}

/**
 * One bulk field-value entry for POST /rest/api/3/app/field/value.
 *
 * The spec schema for this type is `MultipleCustomFieldValuesUpdate`. It is a flat shape that has
 * `customField` (the field ID or key), `issueIds`, and `value`. It is NOT a nested `updates` array.
 * Each entry has only one field and only one value.
 */
export interface BulkFieldValueUpdate {
  /** The ID or key of the app-defined custom field to set. */
  readonly customField: string;
  /** The list of issue IDs to update. */
  readonly issueIds: readonly number[];
  /** The app-defined value to set for the field on the issues in this entry. */
  readonly value: unknown;
}

/** The request body of POST /rest/api/3/app/field/value. */
export interface BulkUpdateFieldValueData {
  /** The list of value updates. Each update is for one field. */
  readonly updates?: readonly BulkFieldValueUpdate[];
}

/**
 * A dynamic Atlassian Connect module. The app that sends the request registers it.
 *
 * GET /rest/atlassian-connect/1/app/module/dynamic returns it.
 */
export interface DynamicModule {
  /** The key of the module. Each module has a different key. */
  readonly key: string;
  /** The Connect module type, for example `jiraIssueFields` or `webhook`. */
  readonly type?: string;
  /** The name of the module. Connect accepts an i18n object for the name. */
  readonly name?: unknown;
  /** More properties. They are different for each module type. */
  readonly [extra: string]: unknown;
}

/** The response of GET /rest/atlassian-connect/1/app/module/dynamic. */
export interface DynamicModulesResponse {
  readonly modules: readonly DynamicModule[];
}

/** The request body of POST /rest/atlassian-connect/1/app/module/dynamic. */
export interface RegisterDynamicModulesData {
  /** The dynamic modules to register for the app that sends the request. */
  readonly modules: readonly DynamicModule[];
}

/** The query parameters of DELETE /rest/atlassian-connect/1/app/module/dynamic. */
export interface DeleteDynamicModulesParams {
  /**
   * The keys of the modules to remove. If you do not give this property, the server removes all
   * the dynamic modules of the app that sends the request.
   */
  readonly moduleKey?: readonly string[];
}

/** A Forge app property (GET /rest/forge/1/app/properties/{propertyKey}). */
export interface ForgeAppProperty {
  /** The property key. */
  readonly key: string;
  /** The property value (app-defined opaque JSON). */
  readonly value: unknown;
}

/** One key entry in the list of Forge app properties. */
export interface ForgeAppPropertyKey {
  /** The property key. */
  readonly key: string;
  /** The URL of the property resource. */
  readonly self?: string;
}

/** The response of GET /rest/forge/1/app/properties. */
export interface ForgeAppPropertyKeys {
  readonly keys: readonly ForgeAppPropertyKey[];
}

/**
 * The resource for the Jira "app" endpoints of Forge and Atlassian Connect.
 *
 * The resource has three groups of related endpoints. The URL paths of each group start with a
 * different value:
 *
 * - **`/rest/api/3/app/...`**: endpoints for the context and the value of app-defined
 *   custom fields (B326-B330). They use the standard `apiBaseUrl`.
 * - **`/rest/atlassian-connect/1/app/module/dynamic`**: endpoints that get, register, and delete
 *   Connect dynamic modules (B943-B945). They use `atlassianConnectBaseUrl`.
 * - **`/rest/forge/1/app/properties`**: endpoints for the properties that a Forge app keeps
 *   (B975-B978). They use `forgeBaseUrl`.
 *
 * All three groups are for the Forge or Connect app that sends the request. They are not for a
 * user. Some endpoints accept only OAuth 2.0 (3LO) or Connect JWT, and not basic authentication.
 */
export class AppResource {
  constructor(
    private readonly transport: Transport,
    private readonly apiBaseUrl: string,
    private readonly atlassianConnectBaseUrl: string,
    private readonly forgeBaseUrl: string,
  ) {}

  // ── Field context configuration (B326, B327, B329) ─────────────────────

  /**
   * Gets one page of the field context configurations of an app-defined custom field.
   * GET /rest/api/3/app/field/{fieldIdOrKey}/context/configuration
   */
  async getFieldContextConfiguration(
    fieldIdOrKey: string,
    params: GetFieldContextConfigurationParams = {},
  ): Promise<PageBeanContextualConfiguration> {
    let path = `${this.apiBaseUrl}/app/field/${encodePathSegment(fieldIdOrKey, 'fieldIdOrKey')}/context/configuration`;
    path = appendRepeatedParams(path, 'id', params.id?.map(String));
    path = appendRepeatedParams(path, 'fieldContextId', params.fieldContextId?.map(String));
    const query: Record<string, string | number | undefined> = {};
    if (params.issueId !== undefined) query['issueId'] = params.issueId;
    if (params.projectKeyOrId !== undefined) query['projectKeyOrId'] = params.projectKeyOrId;
    if (params.issueTypeId !== undefined) query['issueTypeId'] = params.issueTypeId;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<PageBeanContextualConfiguration>({
      method: 'GET',
      path,
      query,
    });
    return response.data;
  }

  /**
   * Updates the field context configuration of an app-defined custom field.
   * PUT /rest/api/3/app/field/{fieldIdOrKey}/context/configuration
   */
  async updateFieldContextConfiguration(
    fieldIdOrKey: string,
    data: UpdateFieldContextConfigurationData,
  ): Promise<void> {
    if (!Array.isArray(data.configurations) || data.configurations.length === 0) {
      throw new ValidationError('configurations must be a non-empty array');
    }
    if (data.configurations.some((c) => typeof c.id !== 'string' || c.id.length === 0)) {
      throw new ValidationError('each configuration requires a non-empty id');
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.apiBaseUrl}/app/field/${encodePathSegment(fieldIdOrKey, 'fieldIdOrKey')}/context/configuration`,
      body: data,
    });
  }

  /**
   * Gets one page of the field context configurations for the specified fields.
   * POST /rest/api/3/app/field/context/configuration/list
   *
   * @experimental Atlassian marks this operation as experimental.
   */
  async listFieldContextConfigurations(
    data: ListFieldContextConfigurationsData,
    params: ListFieldContextConfigurationsParams = {},
  ): Promise<FieldContextConfigurationList> {
    let path = `${this.apiBaseUrl}/app/field/context/configuration/list`;
    path = appendRepeatedParams(path, 'id', params.id?.map(String));
    path = appendRepeatedParams(path, 'fieldContextId', params.fieldContextId?.map(String));
    const query: Record<string, string | number | undefined> = {};
    if (params.issueId !== undefined) query['issueId'] = params.issueId;
    if (params.projectKeyOrId !== undefined) query['projectKeyOrId'] = params.projectKeyOrId;
    if (params.issueTypeId !== undefined) query['issueTypeId'] = params.issueTypeId;
    if (params.startAt !== undefined) query['startAt'] = params.startAt;
    if (params.maxResults !== undefined) query['maxResults'] = params.maxResults;
    const response = await this.transport.request<FieldContextConfigurationList>({
      method: 'POST',
      path,
      body: data,
      query,
    });
    return response.data;
  }

  // ── Field value updates (B328, B330) ───────────────────────────────────

  /**
   * Updates the values of one app-defined custom field on a set of issues.
   * PUT /rest/api/3/app/field/{fieldIdOrKey}/value
   */
  async updateFieldValue(
    fieldIdOrKey: string,
    data: UpdateFieldValueData,
    params: UpdateFieldValueParams = {},
  ): Promise<void> {
    const query: Record<string, boolean | undefined> = {};
    if (params.generateChangelog !== undefined)
      query['generateChangelog'] = params.generateChangelog;
    if (params.generateAppEvents !== undefined)
      query['generateAppEvents'] = params.generateAppEvents;
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.apiBaseUrl}/app/field/${encodePathSegment(fieldIdOrKey, 'fieldIdOrKey')}/value`,
      body: data,
      query,
    });
  }

  /**
   * Updates the values of more than one app-defined custom field in one bulk request.
   * POST /rest/api/3/app/field/value
   */
  async bulkUpdateFieldValue(
    data: BulkUpdateFieldValueData,
    params: UpdateFieldValueParams = {},
  ): Promise<void> {
    const query: Record<string, boolean | undefined> = {};
    if (params.generateChangelog !== undefined)
      query['generateChangelog'] = params.generateChangelog;
    if (params.generateAppEvents !== undefined)
      query['generateAppEvents'] = params.generateAppEvents;
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.apiBaseUrl}/app/field/value`,
      body: data,
      query,
    });
  }

  // ── Atlassian Connect dynamic modules (B943, B944, B945) ───────────────

  /**
   * Gets the dynamic Connect modules that the app that sends the request registered.
   * GET /rest/atlassian-connect/1/app/module/dynamic
   */
  async getDynamicModules(): Promise<DynamicModulesResponse> {
    const response = await this.transport.request<DynamicModulesResponse>({
      method: 'GET',
      path: `${this.atlassianConnectBaseUrl}/app/module/dynamic`,
    });
    return response.data;
  }

  /**
   * Registers dynamic Connect modules for the app that sends the request.
   * POST /rest/atlassian-connect/1/app/module/dynamic
   */
  async registerDynamicModules(data: RegisterDynamicModulesData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.atlassianConnectBaseUrl}/app/module/dynamic`,
      body: data,
    });
  }

  /**
   * Deletes dynamic Connect modules. If you do not give `moduleKey`, the server removes all the
   * dynamic modules of the app that sends the request.
   * DELETE /rest/atlassian-connect/1/app/module/dynamic
   *
   * @remarks
   * The Atlassian Connect spec makes it necessary to send `moduleKey` one time for each key
   * (`?moduleKey=a&moduleKey=b`). The shared transport `query` field keeps only one value for each
   * key. Because of this, the method appends the query string, with one parameter for each key, to
   * the request path directly.
   */
  async deleteDynamicModules(params?: DeleteDynamicModulesParams): Promise<void> {
    let path = `${this.atlassianConnectBaseUrl}/app/module/dynamic`;
    if (params?.moduleKey && params.moduleKey.length > 0) {
      const qs = params.moduleKey.map((key) => `moduleKey=${encodeURIComponent(key)}`).join('&');
      path = `${path}?${qs}`;
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path,
    });
  }

  // ── Forge app properties (B975, B976, B977, B978) ──────────────────────

  /**
   * Gets the keys of all the Forge app properties of the app that sends the request.
   * GET /rest/forge/1/app/properties
   */
  async listForgeProperties(): Promise<ForgeAppPropertyKeys> {
    const response = await this.transport.request<ForgeAppPropertyKeys>({
      method: 'GET',
      path: `${this.forgeBaseUrl}/app/properties`,
    });
    return response.data;
  }

  /**
   * Gets the Forge app property that has the specified key.
   * GET /rest/forge/1/app/properties/{propertyKey}
   */
  async getForgeProperty(propertyKey: string): Promise<ForgeAppProperty> {
    const response = await this.transport.request<ForgeAppProperty>({
      method: 'GET',
      path: `${this.forgeBaseUrl}/app/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
    });
    return response.data;
  }

  /**
   * Creates a Forge app property or updates it. The server keeps the `value` as opaque JSON
   * without a change, and `getForgeProperty` returns the same value.
   * PUT /rest/forge/1/app/properties/{propertyKey}
   */
  async setForgeProperty(propertyKey: string, value: unknown): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.forgeBaseUrl}/app/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
      body: value,
    });
  }

  /**
   * Deletes the Forge app property that has the specified key.
   * DELETE /rest/forge/1/app/properties/{propertyKey}
   */
  async deleteForgeProperty(propertyKey: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.forgeBaseUrl}/app/properties/${encodePathSegment(propertyKey, 'propertyKey')}`,
    });
  }
}
