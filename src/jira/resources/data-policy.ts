import type { Transport } from '../../core/types.js';

/** The data policy status of the workspace. */
export interface WorkspaceDataPolicy {
  readonly anyContentBlocked: boolean;
}

/** One project entry in the data policy list. */
export interface ProjectWithDataPolicy {
  /** The numeric ID of the project. */
  readonly id?: number;
  readonly dataPolicy?: {
    readonly anyContentBlocked?: boolean;
  };
}

/**
 * The response shape of GET /rest/api/3/data-policy/project (`getPolicies`).
 * The spec returns a flat `ProjectDataPolicies` envelope. The response has no pagination. One
 * response includes all the matching projects.
 */
export interface ProjectDataPolicies {
  readonly projectDataPolicies?: readonly ProjectWithDataPolicy[];
}

/** The query parameters of GET /rest/api/3/data-policy/project. */
export interface ListProjectDataPoliciesParams {
  /**
   * The list of project IDs to filter by. The client sends the IDs as a comma-separated list.
   * The spec has only one query parameter (`ids`) and no pagination parameters.
   */
  readonly ids?: string[];
}

/**
 * The resource for Jira app data policies.
 * Its routes are GET /rest/api/3/data-policy and GET /rest/api/3/data-policy/project.
 */
export class DataPolicyResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the data policy status of the workspace. */
  async getWorkspacePolicy(): Promise<WorkspaceDataPolicy> {
    const response = await this.transport.request<WorkspaceDataPolicy>({
      method: 'GET',
      path: `${this.baseUrl}/data-policy`,
    });
    return response.data;
  }

  /**
   * GET /rest/api/3/data-policy/project (`getPolicies`).
   * Returns the data policies of the requested projects in one response. The response has no
   * pagination (`ProjectDataPolicies` schema, with no `total`, `startAt`, or `maxResults`).
   * To get the policies of only some projects, filter by `ids`.
   */
  async getPolicies(params?: ListProjectDataPoliciesParams): Promise<ProjectDataPolicies> {
    const query: Record<string, string | undefined> = {};
    if (params?.ids !== undefined && params.ids.length > 0) {
      query['ids'] = params.ids.join(',');
    }

    const response = await this.transport.request<ProjectDataPolicies>({
      method: 'GET',
      path: `${this.baseUrl}/data-policy/project`,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }
}
