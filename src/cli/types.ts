export type OutputFormat = 'json' | 'table' | 'minimal';

export type AuthType = 'basic' | 'bearer';

export interface GlobalOptions {
  readonly baseUrl: string;
  readonly authType: AuthType;
  readonly email: string;
  readonly token: string;
  readonly format: OutputFormat;
  /**
   * An optional opt-in for self-hosted deployments and proxy deployments. The value is a list of
   * bare hostnames, which the CLI gets from a comma-separated flag or environment variable. The CLI
   * passes it to `ClientConfig.allowedHosts`. Then users that have a tenant outside the default
   * Atlassian suffix allowlist can send requests to the tenant. PR review (round 3).
   */
  readonly allowedHosts?: readonly string[];
  /**
   * An opt-in for the Software integration OAuth proxy of Atlassian. It is for Jira only. The CLI
   * puts the value in `JiraClientConfig.softwareIntegrationProxy.cloudId`.
   */
  readonly softwareCloudId?: string;
}

export interface ParsedCommand {
  readonly api: string;
  readonly resource: string;
  readonly action: string;
  readonly positionalArgs: string[];
  readonly options: Record<string, string | boolean | undefined>;
}
