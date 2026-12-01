import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import { ValidationError } from '../../core/errors.js';

// ── B946/B947: GET/POST /migration/{connectKey}/{jiraIssueFieldsKey}/task ────

/** The task status that GET migration task (B946) returns. */
export interface MigrationTaskProgress {
  readonly id: string;
  readonly self: string;
  readonly status:
    | 'ENQUEUED'
    | 'RUNNING'
    | 'COMPLETE'
    | 'FAILED'
    | 'CANCEL_REQUESTED'
    | 'CANCELLED'
    | 'DEAD';
  readonly elapsedRuntime: number;
  readonly lastUpdate: string;
  readonly progress: number;
  readonly submittedBy: number;
  readonly description?: string;
  readonly finished?: string;
  readonly message?: string;
  readonly result?: unknown;
  readonly started?: string;
  readonly submitted?: string;
}

/** The query parameters of the request that sends a Connect-to-Forge field migration task. */
export interface SubmitMigrationTaskParams {
  /** If true, the server starts a completed task again. The default is false. */
  readonly retriggerCompletedMigration?: boolean;
}

// ── B948: PUT /migration/field ────────────────────────────────────────────────

/** The discriminated union type of an update value of a Connect custom field (B948). */
export type ConnectCustomFieldValueType =
  | 'StringIssueField'
  | 'NumberIssueField'
  | 'RichTextIssueField'
  | 'SingleSelectIssueField'
  | 'MultiSelectIssueField'
  | 'TextIssueField';

/** One update of a custom field value (B948). */
export interface ConnectCustomFieldValue {
  readonly _type: ConnectCustomFieldValueType;
  readonly fieldID: number;
  readonly issueID: number;
  readonly number?: number;
  readonly optionID?: string;
  readonly richText?: string;
  readonly string?: string;
  readonly text?: string;
}

/** The request body of the bulk request that updates custom field values (B948). */
export interface UpdateCustomFieldValuesBody {
  readonly updateValueList?: ConnectCustomFieldValue[];
}

// ── B949: PUT /migration/properties/{entityType} ─────────────────────────────

/** The entity types that a migration property update accepts (B949). */
export type MigrationEntityType =
  | 'IssueProperty'
  | 'CommentProperty'
  | 'DashboardItemProperty'
  | 'IssueTypeProperty'
  | 'ProjectProperty'
  | 'UserProperty'
  | 'WorklogProperty'
  | 'BoardProperty'
  | 'SprintProperty';

/** One update of an entity property (B949). */
export interface EntityPropertyDetails {
  readonly entityId: number;
  readonly key: string;
  readonly value: string;
}

// ── B950: POST /migration/workflow/rule/search ────────────────────────────────

/** The request body of the workflow rule search (B950). */
export interface WorkflowRulesSearch {
  readonly workflowEntityId: string;
  readonly ruleIds: string[];
  readonly expand?: string;
}

/**
 * The configuration of a workflow transition rule (B950).
 * Spec: RuleConfiguration. The spec makes the value property necessary.
 */
export interface RuleConfiguration {
  /** The configuration value that the Connect or Forge app stores. */
  readonly value: string;
  /** If true, the rule is disabled. The default is false. */
  readonly disabled?: boolean;
  /** A tag to filter the rules in the workflow transition rule configurations. */
  readonly tag?: string;
}

/**
 * A workflow transition that the server returns with rules (B950).
 * Spec: WorkflowTransition. The spec makes the id (int32) and the name properties necessary.
 * The name is MigrationWorkflowTransition. This name makes sure that the type does not have the
 * same name as WorkflowTransition in workflows.ts.
 */
export interface MigrationWorkflowTransition {
  /** The transition ID (int32). */
  readonly id: number;
  /** The transition name. */
  readonly name: string;
}

/**
 * One app workflow transition rule (B950).
 * Spec: AppWorkflowTransitionRule. The spec makes the configuration, id, and key properties
 * necessary.
 */
export interface AppWorkflowTransitionRule {
  readonly id: string;
  readonly key: string;
  readonly configuration: RuleConfiguration;
  readonly transition?: MigrationWorkflowTransition;
}

/** A workflow with transition rules (B950). */
export interface WorkflowTransitionRules {
  /** Spec: WorkflowId. The spec makes the name property necessary. */
  readonly workflowId: { readonly name: string; readonly draft?: boolean };
  readonly conditions?: AppWorkflowTransitionRule[];
  readonly postFunctions?: AppWorkflowTransitionRule[];
  readonly validators?: AppWorkflowTransitionRule[];
}

/** The response of the workflow rule search (B950). */
export interface WorkflowRulesSearchDetails {
  readonly workflowEntityId?: string;
  readonly invalidRules?: string[];
  readonly validRules?: WorkflowTransitionRules[];
}

/**
 * The Jira Connect migration resource.
 *
 * It has the resource methods for the Connect-to-Forge migration endpoints and for the app
 * migration endpoints in `/rest/atlassian-connect/1/migration` (B946–B950).
 *
 * @devnotes The URL paths start with `/rest/atlassian-connect/1` (not `/rest/api/3`).
 *   The `Atlassian-Transfer-Id` header (UUID) is REQUIRED for B948, B949,
 *   and B950. The header identifies the migration transfer.
 */
export class MigrationResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the status of the Connect-to-Forge issue field migration task.
   * GET /rest/atlassian-connect/1/migration/{connectKey}/{jiraIssueFieldsKey}/task
   * B946
   */
  async getMigrationTask(
    connectKey: string,
    jiraIssueFieldsKey: string,
  ): Promise<MigrationTaskProgress> {
    if (!connectKey) throw new ValidationError('connectKey is required');
    if (!jiraIssueFieldsKey) throw new ValidationError('jiraIssueFieldsKey is required');
    const response = await this.transport.request<MigrationTaskProgress>({
      method: 'GET',
      path: `${this.baseUrl}/migration/${encodePathSegment(connectKey, 'connectKey')}/${encodePathSegment(jiraIssueFieldsKey, 'jiraIssueFieldsKey')}/task`,
    });
    return response.data;
  }

  /**
   * Sends a Connect-to-Forge issue field migration task to the Jira site.
   * POST /rest/atlassian-connect/1/migration/{connectKey}/{jiraIssueFieldsKey}/task
   * B947 — returns void (202 Accepted)
   */
  async submitMigrationTask(
    connectKey: string,
    jiraIssueFieldsKey: string,
    params?: SubmitMigrationTaskParams,
  ): Promise<void> {
    if (!connectKey) throw new ValidationError('connectKey is required');
    if (!jiraIssueFieldsKey) throw new ValidationError('jiraIssueFieldsKey is required');
    const query: Record<string, boolean | undefined> = {};
    if (params?.retriggerCompletedMigration !== undefined) {
      query['retriggerCompletedMigration'] = params.retriggerCompletedMigration;
    }
    await this.transport.request<unknown>({
      method: 'POST',
      path: `${this.baseUrl}/migration/${encodePathSegment(connectKey, 'connectKey')}/${encodePathSegment(jiraIssueFieldsKey, 'jiraIssueFieldsKey')}/task`,
      query: Object.keys(query).length === 0 ? undefined : query,
    });
  }

  /**
   * Updates custom field values on issues in bulk (Connect app migration).
   * PUT /rest/atlassian-connect/1/migration/field
   * B948 — the `Atlassian-Transfer-Id` header (UUID) is necessary
   */
  async updateIssueFields(transferId: string, body: UpdateCustomFieldValuesBody): Promise<unknown> {
    if (!transferId) throw new ValidationError('transferId is required');
    const response = await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/migration/field`,
      body,
      headers: { 'Atlassian-Transfer-Id': transferId },
    });
    return response.data;
  }

  /**
   * Updates entity properties in bulk (Connect app migration).
   * PUT /rest/atlassian-connect/1/migration/properties/{entityType}
   * B949 — the `Atlassian-Transfer-Id` header (UUID) is necessary
   */
  async updateEntityProperties(
    transferId: string,
    entityType: MigrationEntityType,
    properties: EntityPropertyDetails[],
  ): Promise<void> {
    if (!transferId) throw new ValidationError('transferId is required');
    if (!entityType) throw new ValidationError('entityType is required');
    await this.transport.request<unknown>({
      method: 'PUT',
      path: `${this.baseUrl}/migration/properties/${encodePathSegment(entityType, 'entityType')}`,
      body: properties,
      headers: { 'Atlassian-Transfer-Id': transferId },
    });
  }

  /**
   * Searches the workflow transition rule configurations of migrated Connect app rules.
   * POST /rest/atlassian-connect/1/migration/workflow/rule/search
   * B950 — the `Atlassian-Transfer-Id` header (UUID) is necessary
   */
  async searchWorkflowRules(
    transferId: string,
    body: WorkflowRulesSearch,
  ): Promise<WorkflowRulesSearchDetails> {
    if (!transferId) throw new ValidationError('transferId is required');
    if (!body.workflowEntityId) throw new ValidationError('workflowEntityId is required');
    if (!body.ruleIds || body.ruleIds.length === 0)
      throw new ValidationError('ruleIds is required');
    if (body.ruleIds.length > 10) throw new ValidationError('ruleIds accepts at most 10 rule IDs');
    const response = await this.transport.request<WorkflowRulesSearchDetails>({
      method: 'POST',
      path: `${this.baseUrl}/migration/workflow/rule/search`,
      body,
      headers: { 'Atlassian-Transfer-Id': transferId },
    });
    return response.data;
  }
}
