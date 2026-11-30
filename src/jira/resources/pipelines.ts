import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * The build state values that the Jira Software Builds API schema specifies.
 * These values agree with the `BuildState` enum in jira-software.json.
 */
export type BuildState =
  | 'pending'
  | 'in_progress'
  | 'successful'
  | 'failed'
  | 'cancelled'
  | 'unknown';

/**
 * The deployment state values that the Jira Software Deployments API schema specifies.
 * These values agree with the `DeploymentData.state` enum in jira-software.json.
 */
export type DeploymentState =
  | 'unknown'
  | 'pending'
  | 'in_progress'
  | 'cancelled'
  | 'failed'
  | 'rolled_back'
  | 'successful';

/**
 * The environment type values that the Jira Software Deployments API schema specifies.
 * These values agree with the `Environment.type` enum in jira-software.json.
 */
export type DeploymentEnvironmentType =
  | 'unmapped'
  | 'development'
  | 'testing'
  | 'staging'
  | 'production';

/**
 * A commit reference for a build entity.
 * This type agrees with the `BuildCommitReference` schema in jira-software.json.
 */
export interface BuildCommitReference {
  readonly id: string;
  readonly repositoryUri: string;
}

/**
 * A branch or tag ref reference for a build entity.
 * This type agrees with the `BuildRefReference` schema in jira-software.json.
 */
export interface BuildRefReference {
  readonly name: string;
  readonly uri: string;
}

/**
 * A Jira Software build entity that the Builds API stores.
 *
 * NOTE: The URL paths do not start with the standard `/rest/api/3/…`. This resource uses
 * `/rest/builds/0.1/…` (the Jira Software Builds integration API).
 *
 * The necessary fields agree with the `BuildData` schema in jira-software.json.
 */
export interface Build {
  readonly schemaVersion?: '1.0';
  readonly pipelineId: string;
  readonly buildNumber: number;
  readonly updateSequenceNumber: number;
  readonly displayName: string;
  readonly description?: string;
  readonly label?: string;
  readonly url: string;
  readonly state: BuildState;
  readonly lastUpdated: string;
  readonly issueKeys?: readonly string[];
  readonly associations?: readonly BuildAssociation[];
  readonly testInfo?: BuildTestInfo;
  readonly references?: readonly BuildReference[];
}

/**
 * An association entry for a build entity.
 * It agrees with the `IssueIdOrKeysAssociation` schema in jira-software.json. Build associations
 * use this schema.
 */
export interface BuildAssociation {
  readonly associationType: string;
  readonly values: readonly string[];
}

/**
 * A summary of the test results of a build.
 * The necessary fields agree with the `TestInfo` schema in jira-software.json.
 */
export interface BuildTestInfo {
  readonly totalNumber: number;
  readonly numberPassed: number;
  readonly numberFailed: number;
  readonly numberSkipped?: number;
}

/** A reference entry for a build, for example a commit or a branch ref. */
export interface BuildReference {
  readonly commit?: BuildCommitReference;
  readonly ref?: BuildRefReference;
}

/**
 * An association entry for a deployment entity.
 * It includes IssueIdOrKeysAssociation and ServiceIdOrKeysAssociation (string values), and
 * EntityAssociation (object values: Commit, Repository).
 * It agrees with the association schemas in jira-software.json.
 */
export interface DeploymentAssociation {
  readonly associationType: string;
  readonly values: readonly (string | Record<string, string>)[];
}

/** The pipeline metadata of a deployment. */
export interface DeploymentPipeline {
  readonly id: string;
  readonly displayName: string;
  readonly url: string;
}

/** The environment metadata of a deployment. */
export interface DeploymentEnvironment {
  readonly id: string;
  readonly displayName: string;
  readonly type: DeploymentEnvironmentType;
}

/** A command that is related to a deployment. */
export interface DeploymentCommand {
  readonly command?: string;
}

/**
 * A Jira Software deployment entity that the Deployments API stores.
 *
 * NOTE: The URL paths do not start with the standard `/rest/api/3/…`. This resource uses
 * `/rest/deployments/0.1/…` (the Jira Software Deployments integration API).
 *
 * The necessary fields agree with the `DeploymentData` schema in jira-software.json.
 */
export interface Deployment {
  readonly deploymentSequenceNumber: number;
  readonly updateSequenceNumber: number;
  readonly displayName: string;
  readonly url: string;
  readonly description: string;
  readonly lastUpdated: string;
  readonly state: DeploymentState;
  readonly pipeline: DeploymentPipeline;
  readonly environment: DeploymentEnvironment;
  readonly issueKeys?: readonly string[];
  readonly associations?: readonly DeploymentAssociation[];
  readonly label?: string;
  readonly duration?: number;
  readonly commands?: readonly DeploymentCommand[];
  readonly schemaVersion?: '1.0';
}

/** One entry in the details of a deployment gating-status response. */
export interface DeploymentGatingStatusDetail {
  readonly type: string; // e.g. "issue"
  readonly issueKey: string;
  readonly issueLink: string;
  readonly [key: string]: unknown; // type-specific extra fields
}

/**
 * The gating status of a deployment.
 *
 * This type agrees with the Atlassian Deployments API gating-status schema in
 * jira-software.json (the SubmitDeploymentsResponse schema for GET gating-status).
 */
export interface DeploymentGatingStatus {
  readonly deploymentSequenceNumber?: number;
  readonly pipelineId?: string;
  readonly environmentId?: string;
  readonly gatingStatus?: string; // awaiting | allowed | prevented | invalid
  readonly updatedTimestamp?: string;
  readonly details?: readonly DeploymentGatingStatusDetail[];
}

/**
 * The Jira Software Pipelines resource. It has the resource methods for builds and deployments at
 * the pipeline/build and pipeline/environment/deployment level.
 *
 * @devnotes The URL paths of this resource start with one of two values:
 *   - `buildsBaseUrl`: `/rest/builds/0.1`   — B954, B955
 *   - `deploymentsBaseUrl`: `/rest/deployments/0.1` — B958, B959
 *   - `deploymentGatingBaseUrl`: tenant `/rest/deployments/0.1` — B960
 */
export class PipelinesResource {
  constructor(
    private readonly transport: Transport,
    private readonly buildsBaseUrl: string,
    private readonly deploymentsBaseUrl: string,
    private readonly deploymentGatingBaseUrl: string = deploymentsBaseUrl,
  ) {}

  // ── Builds ────────────────────────────────────────────────────────────────

  /**
   * Gets the build that has the specified number in a pipeline.
   * GET /rest/builds/0.1/pipelines/{pipelineId}/builds/{buildNumber}
   * B955
   */
  async getBuild(pipelineId: string, buildNumber: number): Promise<Build> {
    const response = await this.transport.request<Build>({
      method: 'GET',
      path: `${this.buildsBaseUrl}/pipelines/${encodePathSegment(pipelineId)}/builds/${buildNumber}`,
    });
    return response.data;
  }

  /**
   * Deletes the build that has the specified number in a pipeline. The server returns 202 Accepted
   * and deletes the build at a later time.
   * DELETE /rest/builds/0.1/pipelines/{pipelineId}/builds/{buildNumber}
   * B954
   */
  async deleteBuild(pipelineId: string, buildNumber: number): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.buildsBaseUrl}/pipelines/${encodePathSegment(pipelineId)}/builds/${buildNumber}`,
    });
  }

  // ── Deployments ───────────────────────────────────────────────────────────

  /**
   * Gets the deployment that has the specified sequence number, for a pipeline environment.
   * GET /rest/deployments/0.1/pipelines/{pipelineId}/environments/{environmentId}/deployments/{deploymentSequenceNumber}
   * B959
   */
  async getDeployment(
    pipelineId: string,
    environmentId: string,
    deploymentSequenceNumber: number,
  ): Promise<Deployment> {
    const response = await this.transport.request<Deployment>({
      method: 'GET',
      path: `${this.deploymentsBaseUrl}/pipelines/${encodePathSegment(pipelineId)}/environments/${encodePathSegment(environmentId)}/deployments/${deploymentSequenceNumber}`,
    });
    return response.data;
  }

  /**
   * Deletes the deployment that has the specified sequence number, for a pipeline environment.
   * The server returns 202 Accepted and deletes the deployment at a later time.
   * DELETE /rest/deployments/0.1/pipelines/{pipelineId}/environments/{environmentId}/deployments/{deploymentSequenceNumber}
   * B958
   */
  async deleteDeployment(
    pipelineId: string,
    environmentId: string,
    deploymentSequenceNumber: number,
  ): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.deploymentsBaseUrl}/pipelines/${encodePathSegment(pipelineId)}/environments/${encodePathSegment(environmentId)}/deployments/${deploymentSequenceNumber}`,
    });
  }

  /**
   * Gets the gating status of the specified deployment.
   * GET /rest/deployments/0.1/pipelines/{pipelineId}/environments/{environmentId}/deployments/{deploymentSequenceNumber}/gating-status
   * B960
   */
  async getDeploymentGatingStatus(
    pipelineId: string,
    environmentId: string,
    deploymentSequenceNumber: number,
  ): Promise<DeploymentGatingStatus> {
    const response = await this.transport.request<DeploymentGatingStatus>({
      method: 'GET',
      path: `${this.deploymentGatingBaseUrl}/pipelines/${encodePathSegment(pipelineId)}/environments/${encodePathSegment(environmentId)}/deployments/${deploymentSequenceNumber}/gating-status`,
    });
    return response.data;
  }
}
