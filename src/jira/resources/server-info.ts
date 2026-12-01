import type { Transport } from '../../core/types.js';

/** Jira server information. */
export interface ServerInfo {
  readonly baseUrl?: string;
  readonly version?: string;
  readonly versionNumbers?: readonly number[];
  readonly deploymentType?: string;
  readonly buildNumber?: number;
  readonly buildDate?: string;
  readonly displayUrl?: string;
  readonly displayUrlConfluence?: string;
  readonly displayUrlServicedeskHelpCenter?: string;
  readonly serverTime?: string;
  readonly serverTimeZone?: string;
  readonly scmInfo?: string;
  readonly serverTitle?: string;
  /** @deprecated This property is deprecated. The server no longer returns it. */
  readonly healthChecks?: readonly ServerHealthCheck[];
}

/** A server health check result. */
export interface ServerHealthCheck {
  readonly name: string;
  readonly description: string;
  readonly passed: boolean;
}

/** The Jira Server Info resource for GET /rest/api/3/serverInfo. */
export class ServerInfoResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the Jira server information. */
  async get(): Promise<ServerInfo> {
    const response = await this.transport.request<ServerInfo>({
      method: 'GET',
      path: `${this.baseUrl}/serverInfo`,
    });
    return response.data;
  }
}
