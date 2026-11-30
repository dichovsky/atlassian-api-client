import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** The rollout configuration of a feature flag. Spec: `FeatureFlagRollout`. */
export interface FeatureFlagRollout {
  readonly percentage?: number;
  readonly text?: string;
  readonly rules?: number;
}

/** The status of a feature flag in one environment. Spec: `FeatureFlagStatus`. */
export interface FeatureFlagStatus {
  readonly enabled: boolean;
  readonly defaultValue?: string;
  readonly rollout?: FeatureFlagRollout;
}

/** The summary information of a feature flag. Spec: `FeatureFlagSummary`. */
export interface FeatureFlagSummary {
  readonly url?: string;
  readonly status: FeatureFlagStatus;
  readonly lastUpdated: string;
}

/** The details of one environment. Spec: `EnvironmentDetails`. */
export interface EnvironmentDetails {
  readonly name: string;
  readonly type?: 'development' | 'testing' | 'staging' | 'production';
}

/** The details of a feature flag in one environment. Spec: `FeatureFlagDetails`. */
export interface FeatureFlagDetails {
  readonly url: string;
  readonly lastUpdated: string;
  readonly environment: EnvironmentDetails;
  readonly status: FeatureFlagStatus;
}

/** An association that gives issue IDs or issue keys. Spec: `IssueIdOrKeysAssociation`. */
export interface IssueIdOrKeysAssociation {
  readonly associationType: 'issueKeys' | 'issueIdOrKeys';
  readonly values: readonly string[];
}

/**
 * A Jira feature flag.
 * Spec: `FeatureFlagData` (GET /rest/featureflags/0.1/flag/{featureFlagId}).
 */
export interface FeatureFlag {
  readonly id: string;
  /** The identifier that users refer to in source code. The spec makes this property necessary. */
  readonly key: string;
  readonly updateSequenceId: number;
  readonly displayName?: string;
  readonly schemaVersion?: '1.0';
  /** @deprecated The spec says to use `associations` and not this property. */
  readonly issueKeys?: readonly string[];
  readonly associations?: readonly IssueIdOrKeysAssociation[];
  /** The summary information of the flag. The spec type is `FeatureFlagSummary` (not `string`). */
  readonly summary: FeatureFlagSummary;
  /** The details for each environment. The spec type is `FeatureFlagDetails[]`. */
  readonly details: readonly FeatureFlagDetails[];
}

/**
 * The resource for Jira Feature Flags. Its methods send GET and DELETE requests to
 * /rest/featureflags/0.1/flag/{featureFlagId}.
 *
 * The URL paths start with /rest/featureflags/0.1. This is the Jira Software DevInfo API. The URL
 * paths do not start with /rest/api/3.
 */
export class FlagResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the feature flag that has the specified ID.
   * Returns the feature flag details that are in the DevInfo storage of Jira.
   */
  async get(featureFlagId: string): Promise<FeatureFlag> {
    const response = await this.transport.request<FeatureFlag>({
      method: 'GET',
      path: `${this.baseUrl}/flag/${encodePathSegment(featureFlagId)}`,
    });
    return response.data;
  }

  /**
   * Deletes the feature flag that has the specified ID.
   * Removes the flag from the DevInfo storage of Jira.
   */
  async delete(featureFlagId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/flag/${encodePathSegment(featureFlagId)}`,
    });
  }
}
