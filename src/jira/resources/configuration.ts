import type { Transport } from '../../core/types.js';

/**
 * The time-tracking configuration that the `/configuration/timetracking/options` endpoints
 * return.
 */
export interface TimeTrackingConfiguration {
  /** The number of hours in a working day, for example `8`. */
  readonly workingHoursPerDay: number;
  /** The number of working days in a week, for example `5`. */
  readonly workingDaysPerWeek: number;
  /** The time display format. The value is `pretty`, `days`, or `hours`. */
  readonly timeFormat: 'pretty' | 'days' | 'hours';
  /** The default time unit. The value is `minute`, `hour`, `day`, or `week`. */
  readonly defaultUnit: 'minute' | 'hour' | 'day' | 'week';
}

/**
 * The global configuration of the Jira site that GET /rest/api/3/configuration returns.
 *
 * It shows which optional Jira features are enabled for the Jira site: voting, watching,
 * sub-tasks, time tracking, attachments, and issue linking.
 */
export interface Configuration {
  readonly votingEnabled: boolean;
  readonly watchingEnabled: boolean;
  readonly unassignedIssuesAllowed: boolean;
  readonly subTasksEnabled: boolean;
  readonly issueLinkingEnabled: boolean;
  readonly timeTrackingEnabled: boolean;
  readonly attachmentsEnabled: boolean;
  /** The response has this property if time tracking is enabled. */
  readonly timeTrackingConfiguration?: TimeTrackingConfiguration;
}

/**
 * A registered time-tracking provider. `/configuration/timetracking` returns the current
 * selection. `/configuration/timetracking/list` returns all the installed providers.
 */
export interface TimeTrackingProvider {
  /** The provider key, for example `JIRA` for the built-in provider. */
  readonly key: string;
  /** The name that a person can read. */
  readonly name?: string;
  /** The URL of the provider configuration. */
  readonly url?: string;
}

/** The request body for PUT /rest/api/3/configuration/timetracking. */
export interface SelectTimeTrackingProviderData {
  readonly key: string;
  readonly name?: string;
}

/**
 * The request body for PUT /rest/api/3/configuration/timetracking/options.
 * The spec makes all four properties necessary. The `TimeTrackingConfiguration` schema has a
 * `required` array that lists each property.
 */
export interface UpdateTimeTrackingConfigurationData {
  readonly workingHoursPerDay: number;
  readonly workingDaysPerWeek: number;
  readonly timeFormat: 'pretty' | 'days' | 'hours';
  readonly defaultUnit: 'minute' | 'hour' | 'day' | 'week';
}

/**
 * The Jira global configuration resource. It includes `/rest/api/3/configuration` and the
 * time-tracking sub-tree. It includes B382 (get) and B383-B387 (time-tracking get, select, list,
 * options get, and options put).
 */
export class ConfigurationResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the global configuration of the Jira site.
   * GET /rest/api/3/configuration
   */
  async get(): Promise<Configuration> {
    const response = await this.transport.request<Configuration>({
      method: 'GET',
      path: `${this.baseUrl}/configuration`,
    });
    return response.data;
  }

  /**
   * Gets the time-tracking provider that is selected at this time.
   * GET /rest/api/3/configuration/timetracking
   *
   * Returns `null` if time tracking is disabled (204 No Content).
   */
  async getTimeTracking(): Promise<TimeTrackingProvider | null> {
    const response = await this.transport.request<TimeTrackingProvider | null>({
      method: 'GET',
      path: `${this.baseUrl}/configuration/timetracking`,
    });
    return response.data ?? null;
  }

  /**
   * Selects the installed time-tracking provider that has the specified `key`.
   * PUT /rest/api/3/configuration/timetracking
   */
  async selectTimeTracking(data: SelectTimeTrackingProviderData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/configuration/timetracking`,
      body: data,
    });
  }

  /**
   * Gets all the installed time-tracking providers.
   * GET /rest/api/3/configuration/timetracking/list
   */
  async listTimeTrackingProviders(): Promise<readonly TimeTrackingProvider[]> {
    const response = await this.transport.request<readonly TimeTrackingProvider[]>({
      method: 'GET',
      path: `${this.baseUrl}/configuration/timetracking/list`,
    });
    return response.data;
  }

  /**
   * Gets the global time-tracking settings for how Jira shows and calculates time.
   * GET /rest/api/3/configuration/timetracking/options
   */
  async getTimeTrackingOptions(): Promise<TimeTrackingConfiguration> {
    const response = await this.transport.request<TimeTrackingConfiguration>({
      method: 'GET',
      path: `${this.baseUrl}/configuration/timetracking/options`,
    });
    return response.data;
  }

  /**
   * Updates the global time-tracking settings for how Jira shows and calculates time.
   * PUT /rest/api/3/configuration/timetracking/options
   */
  async updateTimeTrackingOptions(
    data: UpdateTimeTrackingConfigurationData,
  ): Promise<TimeTrackingConfiguration> {
    const response = await this.transport.request<TimeTrackingConfiguration>({
      method: 'PUT',
      path: `${this.baseUrl}/configuration/timetracking/options`,
      body: data,
    });
    return response.data;
  }
}
