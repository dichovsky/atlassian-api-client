import type { ClientConfig, Transport } from '../core/types.js';
import { resolveConfig } from '../core/config.js';
import { HttpTransport } from '../core/transport.js';
import { ValidationError } from '../core/errors.js';
import { hostMatchesExact } from '../core/atlassian-hosts.js';
import { encodePathSegment } from '../core/path.js';
import { IssuesResource } from './resources/issues.js';
import { ProjectsResource } from './resources/projects.js';
import { SearchResource } from './resources/search.js';
import { UsersResource } from './resources/users.js';
import { IssueTypesResource } from './resources/issue-types.js';
import { IssueTypeResource } from './resources/issuetype.js';
import { PrioritiesResource } from './resources/priorities.js';
import { StatusesResource } from './resources/statuses.js';
import { IssueCommentsResource } from './resources/issue-comments.js';
import { IssueAttachmentsResource } from './resources/issue-attachments.js';
import { LabelsResource } from './resources/labels.js';
import { BoardsResource } from './resources/boards.js';
import { SprintsResource } from './resources/sprints.js';
import { WorkflowsResource } from './resources/workflows.js';
import { DashboardsResource } from './resources/dashboards.js';
import { FiltersResource } from './resources/filters.js';
import { FieldsResource } from './resources/fields.js';
import { WebhooksResource } from './resources/webhooks.js';
import { JqlResource } from './resources/jql.js';
import { BulkResource } from './resources/bulk.js';
import { EpicResource } from './resources/epic.js';
import { BacklogResource } from './resources/backlog.js';
import { AnnouncementBannerResource } from './resources/announcement-banner.js';
import { ApplicationRoleResource } from './resources/application-role.js';
import { DataPolicyResource } from './resources/data-policy.js';
import { StatusResource } from './resources/status.js';
import { StatusCategoryResource } from './resources/status-category.js';
import { ServerInfoResource } from './resources/server-info.js';
import { InstanceResource } from './resources/instance.js';
import { MyPermissionsResource } from './resources/mypermissions.js';
import { MyPreferencesResource } from './resources/mypreferences.js';
import { AuditingResource } from './resources/auditing.js';
import { EventsResource } from './resources/events.js';
import { ChangelogResource } from './resources/changelog.js';
import { ForgeResource } from './resources/forge.js';
import { PoliciesResource } from './resources/policies.js';
import { AgentsResource } from './resources/agents.js';
import { IncidentsResource } from './resources/incidents.js';
import { PostIncidentReviewsResource } from './resources/post-incident-reviews.js';
import { VulnerabilityResource } from './resources/vulnerability.js';
import { DevopscomponentsResource } from './resources/devopscomponents.js';
import { GroupsResource } from './resources/groups.js';
import { GroupUserPickerResource } from './resources/group-user-picker.js';
import { SecurityLevelResource } from './resources/security-level.js';
import { LicenseResource } from './resources/license.js';
import { SettingsResource } from './resources/settings.js';
import { RedactResource } from './resources/redact.js';
import { FlagResource } from './resources/flag.js';
import { TaskResource } from './resources/task.js';
import { AvatarResource } from './resources/avatar.js';
import { CustomFieldOptionResource } from './resources/custom-field-option.js';
import { ClassificationLevelsResource } from './resources/classification-levels.js';
import { LatestResource } from './resources/latest.js';
import { RemoteLinkResource } from './resources/remote-link.js';
import { ServiceRegistryResource } from './resources/service-registry.js';
import { ExistsByPropertiesResource } from './resources/exists-by-properties.js';
import { AppResource } from './resources/app.js';
import { ComponentResource } from './resources/component.js';
import { ApplicationPropertiesResource } from './resources/application-properties.js';
import { ConfigurationResource } from './resources/configuration.js';
import { IssueTypeScreenSchemeResource } from './resources/issuetypescreenscheme.js';
import { PermissionSchemeResource } from './resources/permissionscheme.js';
import { IssueTypeSchemeResource } from './resources/issuetypescheme.js';
import { RoleResource } from './resources/role.js';
import { ResolutionResource } from './resources/resolution.js';
import { ExpressionResource } from './resources/expression.js';
import { FieldConfigurationResource } from './resources/fieldconfiguration.js';
import { NotificationSchemeResource } from './resources/notificationscheme.js';
import { PrioritySchemeResource } from './resources/priorityscheme.js';
import { VersionResource } from './resources/version.js';
import { ConfigResource } from './resources/config.js';
import { IssueSecuritySchemesResource } from './resources/issuesecurityschemes.js';
import { ScreensResource } from './resources/screens.js';
import { ScreenSchemeResource } from './resources/screenscheme.js';
import { PlansResource } from './resources/plans.js';
import { WorkflowSchemeResource } from './resources/workflowscheme.js';
import { IssueLinkTypeResource } from './resources/issuelinktype.js';
import { IssueLinkResource } from './resources/issuelink.js';
import { ProjectTemplateResource } from './resources/project-template.js';
import { UniversalAvatarResource } from './resources/universal-avatar.js';
import { WorklogResource } from './resources/worklog.js';
import { UiModificationsResource } from './resources/uimodifications.js';
import { PermissionsResource } from './resources/permissions.js';
import { RepositoryResource } from './resources/repository.js';
import { PipelinesResource } from './resources/pipelines.js';
import { LinkedWorkspacesResource } from './resources/linked-workspaces.js';
import { BulkByPropertiesResource } from './resources/bulk-by-properties.js';
import { MigrationResource } from './resources/migration.js';
import { AddonsResource } from './resources/addons.js';

const SOFTWARE_INTEGRATION_PROXY_HOST = 'api.atlassian.com';

/**
 * The configuration of the Atlassian API proxy for the on-premises integrations of Jira Software.
 *
 * The proxy is a system-to-system OAuth route to the ingestion APIs of Atlassian for Development
 * Information, Builds, Deployments, and Feature Flags. You can get the tenant `cloudId` from
 * `https://your-domain.atlassian.net/_edge/tenant_info`.
 *
 * @see https://developer.atlassian.com/cloud/jira/software/integrate-jsw-cloud-with-onpremises-tools/
 */
export interface JiraSoftwareIntegrationProxyConfig {
  /**
   * The ID of the Jira Cloud tenant. The client puts this ID in the proxy URL path. The ID cannot
   * be empty.
   */
  readonly cloudId: string;
}

/** The configuration that {@link JiraClient} accepts. */
export interface JiraClientConfig extends ClientConfig {
  /**
   * The option to use the Jira Software OAuth integration proxy of Atlassian.
   *
   * If you set this property, the requests for Development Information, Builds, Deployments, and
   * bulk Feature Flag ingestion use
   * `https://api.atlassian.com/jira/{type}/{version}/cloud/{cloudId}`. For Development Information,
   * the proxy uses version `0.1`. The site route stays at version `0.10`. Deployment gating-status
   * requests and non-ingest Feature Flag requests do not go through the proxy. They use
   * {@link ClientConfig.baseUrl}, and so do the requests of all the other Jira resources.
   *
   * If you set this property, you must use `auth.type: 'bearer'` with an OAuth 2.0
   * system-to-system access token. If you do not set this property, bearer authentication does not
   * enable proxy routing.
   */
  readonly softwareIntegrationProxy?: JiraSoftwareIntegrationProxyConfig;
}

function resolveSoftwareIntegrationProxy(
  config: JiraClientConfig,
): JiraSoftwareIntegrationProxyConfig | undefined {
  const proxy = config.softwareIntegrationProxy;
  if (proxy === undefined) return undefined;

  if (proxy === null || typeof proxy !== 'object' || Array.isArray(proxy)) {
    throw new ValidationError(
      'softwareIntegrationProxy must be an object with a non-empty cloudId',
    );
  }
  if (typeof proxy.cloudId !== 'string' || proxy.cloudId.trim().length === 0) {
    throw new ValidationError('softwareIntegrationProxy requires a non-empty cloudId');
  }
  if (config.auth.type !== 'bearer') {
    throw new ValidationError(
      "softwareIntegrationProxy requires bearer OAuth authentication (auth.type: 'bearer')",
    );
  }

  return { cloudId: proxy.cloudId.trim() };
}

/**
 * The client for the Atlassian Jira Cloud Platform REST API v3, the Jira Software/Agile API, and
 * the DevOps integration APIs that the client includes.
 *
 * @example
 * ```ts
 * import { JiraClient } from 'atlassian-api-client';
 *
 * const client = new JiraClient({
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'token' },
 * });
 * const issue = await client.issues.get('PROJ-1');
 * ```
 *
 * @example Jira Software on-premises OAuth integration
 * ```ts
 * const client = new JiraClient({
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'bearer', token: process.env.ATLASSIAN_OAUTH_TOKEN! },
 *   softwareIntegrationProxy: { cloudId: '11111111-2222-3333-4444-555555555555' },
 * });
 * await client.bulk.submitBuilds({ builds: [] });
 * ```
 */
export class JiraClient {
  /**
   * The resource for Jira issues. Its methods get, create, update, delete, and transition an issue.
   */
  readonly issues: IssuesResource;
  /** The resource for Jira projects. Its methods get lists of projects and get one project. */
  readonly projects: ProjectsResource;
  /** The resource for JQL searches of issues. Its methods send POST requests and GET requests. */
  readonly search: SearchResource;
  /**
   * The resource for Jira users. Its methods get information about a user, get the current user,
   * and find users.
   */
  readonly users: UsersResource;
  /**
   * The resource for issue types. Its methods get all the issue types and get one issue type.
   */
  readonly issueTypes: IssueTypesResource;
  /**
   * The singular resource for issue types. Its methods create, update, and delete an issue type.
   * Other methods work with alternatives, avatar2, properties, and the project mapping.
   */
  readonly issueType: IssueTypeResource;
  /** The resource for priorities. Its methods get a list of all the issue priority levels. */
  readonly priorities: PrioritiesResource;
  /**
   * The resource for statuses. Its methods get lists of workflow statuses. Other methods create,
   * update, and delete workflow statuses.
   */
  readonly statuses: StatusesResource;
  /** The resource for issue comments. */
  readonly issueComments: IssueCommentsResource;
  /** The resource for issue attachments. */
  readonly issueAttachments: IssueAttachmentsResource;
  /** The resource for labels. */
  readonly labels: LabelsResource;
  /** The resource for Agile boards. */
  readonly boards: BoardsResource;
  /** The resource for Agile sprints. */
  readonly sprints: SprintsResource;
  /** The resource for workflows. */
  readonly workflows: WorkflowsResource;
  /** The resource for dashboards. */
  readonly dashboards: DashboardsResource;
  /** The resource for filters. */
  readonly filters: FiltersResource;
  /** The resource for fields. */
  readonly fields: FieldsResource;
  /** The resource for webhooks. */
  readonly webhooks: WebhooksResource;
  /** The resource for the methods that work with JQL. */
  readonly jql: JqlResource;
  /** The resource for the bulk methods on issues. */
  readonly bulk: BulkResource;
  /** The resource for Agile epics. */
  readonly epic: EpicResource;
  /** The resource for the Agile backlog. */
  readonly backlog: BacklogResource;
  /** The resource for the announcement banner. */
  readonly announcementBanner: AnnouncementBannerResource;
  /** The resource for application roles. */
  readonly applicationRole: ApplicationRoleResource;
  /** The resource for app data policies. */
  readonly dataPolicy: DataPolicyResource;
  /** The resource for workflow statuses (GET /rest/api/3/status). */
  readonly status: StatusResource;
  /** The resource for workflow status categories (GET /rest/api/3/statuscategory). */
  readonly statusCategory: StatusCategoryResource;
  /** The resource for the server information. */
  readonly serverInfo: ServerInfoResource;
  /** The resource for the instance information. */
  readonly instance: InstanceResource;
  /** The resource for the permissions of the current user. */
  readonly myPermissions: MyPermissionsResource;
  /** The resource for the preferences of the current user (B601-B604, B925). */
  readonly myPreferences: MyPreferencesResource;
  /** The resource for audit log records. */
  readonly auditing: AuditingResource;
  /** The resource for Jira events (issue events). */
  readonly events: EventsResource;
  /** The resource that gets the changelogs of many issues in one request. */
  readonly changelog: ChangelogResource;
  /** The resource for Forge panel actions. */
  readonly forge: ForgeResource;
  /**
   * The resource for Jira policies. It is experimental. Its URL paths start with
   * /rest/api/3/policies.
   */
  readonly policies: PoliciesResource;
  /**
   * The resource that starts Rovo agent sessions on issues in bulk. It is experimental. Its URL
   * paths start with /rest/api/3/agents.
   */
  readonly agents: AgentsResource;
  /** The resource for Jira Operations incidents. Its URL paths start with /rest/operations/1.0. */
  readonly incidents: IncidentsResource;
  /**
   * The resource for Jira Operations post-incident reviews. Its URL paths start with
   * /rest/operations/1.0.
   */
  readonly postIncidentReviews: PostIncidentReviewsResource;
  /**
   * The resource for Jira Security vulnerabilities. Its URL paths start with /rest/security/1.0.
   */
  readonly vulnerability: VulnerabilityResource;
  /**
   * The resource for Jira DevOps components. Its URL paths start with /rest/devopscomponents/1.0.
   */
  readonly devopscomponents: DevopscomponentsResource;
  /** The resource for the group picker autocomplete. */
  readonly groups: GroupsResource;
  /** The resource for the autocomplete of the picker for groups and users together. */
  readonly groupUserPicker: GroupUserPickerResource;
  /** The resource for issue security levels. */
  readonly securityLevel: SecurityLevelResource;
  /**
   * The resource for the approximate license count of Jira. Its methods get the approximate number
   * of users for the licensed Jira products.
   */
  readonly license: LicenseResource;
  /** The resource for the Jira issue navigator settings (columns). */
  readonly settings: SettingsResource;
  /** The resource for Jira issue redaction. Only an administrator can use this resource. */
  readonly redact: RedactResource;
  /** The resource for Jira Feature Flags. Its URL paths start with /rest/featureflags/0.1. */
  readonly flag: FlagResource;
  /** The resource for Jira long-running tasks. */
  readonly task: TaskResource;
  /** The resource for the Jira system avatars. */
  readonly avatar: AvatarResource;
  /** The resource for Jira custom field options. */
  readonly customFieldOption: CustomFieldOptionResource;
  /** The resource for Jira data classification levels. */
  readonly classificationLevels: ClassificationLevelsResource;
  /**
   * The resource for the Jira internal worklog bulk endpoint. Its URL paths start with
   * /rest/internal/api/latest.
   */
  readonly latest: LatestResource;
  /** The resource for Jira remote links. Its URL paths start with /rest/remotelinks/1.0. */
  readonly remoteLink: RemoteLinkResource;
  /**
   * The resource for the Atlassian Connect service registry. Its URL paths start with
   * /rest/atlassian-connect/1.
   */
  readonly serviceRegistry: ServiceRegistryResource;
  /**
   * The resource for the Jira DevInfo exists-by-properties endpoint. It uses version `0.10` on the
   * site route and version `0.1` on the OAuth proxy route.
   */
  readonly existsByProperties: ExistsByPropertiesResource;
  /**
   * The app-scoped resource. Its methods work with Forge custom field context/value, Connect
   * dynamic modules, and Forge app properties. Its URL paths start with one of these 3 values:
   * `/rest/api/3`, `/rest/atlassian-connect/1`, or `/rest/forge/1`.
   */
  readonly app: AppResource;
  /** The resource for Jira project components. It uses the flat `/component` endpoints. */
  readonly component: ComponentResource;
  /** The resource for Jira application properties (B331-B333). */
  readonly applicationProperties: ApplicationPropertiesResource;
  /**
   * The resource for the global configuration and the time-tracking configuration of Jira
   * (B382-B387).
   */
  readonly configuration: ConfigurationResource;
  /** The resource for Jira issue type screen schemes (B576-B586). */
  readonly issueTypeScreenSchemes: IssueTypeScreenSchemeResource;
  /** The resource for Jira permission schemes (B616-B624). */
  readonly permissionSchemes: PermissionSchemeResource;
  /** The resource for Jira issue type schemes (B566-B575). */
  readonly issueTypeSchemes: IssueTypeSchemeResource;
  /** The resource for the global project role definitions of Jira (B737-B745). */
  readonly roles: RoleResource;
  /** The resource for Jira issue resolutions (B931, B712-B718). */
  readonly resolutions: ResolutionResource;
  /** The resource for Jira expressions (B409, B410, B904). */
  readonly expression: ExpressionResource;
  /** The resource for Jira issue field configurations (B908-B913). */
  readonly fieldConfigurations: FieldConfigurationResource;
  /** The resource for Jira notification schemes (B605-B612). */
  readonly notificationSchemes: NotificationSchemeResource;
  /** The resource for Jira priority schemes (B644-B651). */
  readonly prioritySchemes: PrioritySchemeResource;
  /** The resource for Jira project versions (B820-B831, B933). */
  readonly version: VersionResource;
  /** The resource for Jira config field association schemes (B367-B381). */
  readonly config: ConfigResource;
  /** The resource for Jira issue security schemes (B539-B555). */
  readonly issueSecuritySchemes: IssueSecuritySchemesResource;
  /** The resource for Jira screens (B746-B761). */
  readonly screens: ScreensResource;
  /** The resource for Jira screen schemes (B762-B765). */
  readonly screenScheme: ScreenSchemeResource;
  /** The resource for the plans of Jira Advanced Roadmaps (B625-B640). */
  readonly plans: PlansResource;
  /**
   * The resource for Jira workflow schemes (B855-B886). Its methods work with the live workflow
   * schemes and with the draft workflow schemes. It also has the bulk methods.
   */
  readonly workflowScheme: WorkflowSchemeResource;
  /**
   * The resource for Jira issue link types (B533-B537). Its methods get a list of issue link types,
   * get one issue link type, and create, update, and delete an issue link type.
   */
  readonly issueLinkType: IssueLinkTypeResource;
  /**
   * The resource for Jira issue links (B530-B532). Its methods create, get, and delete an issue
   * link.
   */
  readonly issueLink: IssueLinkResource;
  /** The resource for Jira project templates (B653-B657). */
  readonly projectTemplate: ProjectTemplateResource;
  /**
   * The resource for Jira universal avatars (B791-B796). Its methods get a list of avatars, upload
   * an avatar, delete an avatar, and get the image of an avatar.
   */
  readonly universalAvatar: UniversalAvatarResource;
  /**
   * The resource for the global Jira worklogs (B890-B892). Its methods get the deleted worklogs,
   * get the worklogs that have the specified IDs, and get the updated worklogs.
   */
  readonly worklog: WorklogResource;
  /**
   * The resource for Jira UI modifications (B787-B790). Its methods get a list of UI modifications
   * and create, update, and delete a UI modification.
   */
  readonly uiModifications: UiModificationsResource;
  /**
   * The resource for the global permissions of Jira (B613-B615). Its methods get all the
   * permissions, check permissions, and get the permitted projects.
   */
  readonly permissions: PermissionsResource;
  /**
   * The resource for Jira DevInfo repositories. It uses version `0.10` on the site route or version
   * `0.1` on the OAuth proxy route.
   */
  readonly repository: RepositoryResource;
  /**
   * The resource for Jira pipelines. It uses the site routes or the OAuth proxy routes for Builds
   * and Deployments.
   */
  readonly pipelines: PipelinesResource;
  /**
   * The resource for Jira linked workspaces (B984-B986, B995-B998). Its methods work with the
   * Operations API and the Security API.
   */
  readonly linkedWorkspaces: LinkedWorkspacesResource;
  /**
   * The resource for the Jira bulk-by-properties API (B953,B957,B962,B968,B972,B981,B990,B994). Its
   * methods send DELETE requests by properties to 8 DevOps APIs.
   */
  readonly bulkByProperties: BulkByPropertiesResource;
  /**
   * The resource for Jira Connect migration (B946-B950). Its methods work with the migration of
   * fields, properties, and workflows, and with the Connect-to-Forge task. Its URL paths start with
   * /rest/atlassian-connect/1.
   */
  readonly migration: MigrationResource;
  /**
   * The resource for Jira Connect addons properties (B939-B942). Its methods get a list of app
   * properties, get one app property, set an app property, and delete an app property. Its URL
   * paths start with /rest/atlassian-connect/1.
   */
  readonly addons: AddonsResource;

  /**
   * Constructs a client for the Jira Cloud Platform v3 API, the Jira Software/Agile API, and the
   * DevOps APIs.
   *
   * @param config - The client configuration. It includes `baseUrl`, `auth`, the optional
   *   transport, the optional middleware, and the optional routing through the Jira Software
   *   integration proxy.
   * @throws {ValidationError} if the configuration is not correct.
   */
  constructor(config: JiraClientConfig) {
    const resolved = resolveConfig(config);
    const softwareIntegrationProxy = resolveSoftwareIntegrationProxy(config);
    const baseUrl = `${resolved.baseUrl}/rest/api/3`;
    const agileBaseUrl = `${resolved.baseUrl}/rest/agile/1.0`;
    // Base for the non-deprecated Jira Software "enhanced" (JSIS) endpoints,
    // including board/sprint/epic issue pages and board approximate counts.
    const softwareBaseUrl = `${resolved.baseUrl}/rest/software/1.0`;
    const operationsBaseUrl = `${resolved.baseUrl}/rest/operations/1.0`;
    const securityBaseUrl = `${resolved.baseUrl}/rest/security/1.0`;
    const devopscomponentsBaseUrl = `${resolved.baseUrl}/rest/devopscomponents/1.0`;
    const tenantFeatureFlagsBaseUrl = `${resolved.baseUrl}/rest/featureflags/0.1`;
    const latestBaseUrl = `${resolved.baseUrl}/rest/internal/api/latest`;
    const remoteLinkBaseUrl = `${resolved.baseUrl}/rest/remotelinks/1.0`;
    const serviceRegistryBaseUrl = `${resolved.baseUrl}/rest/atlassian-connect/1`;
    const encodedCloudId =
      softwareIntegrationProxy === undefined
        ? undefined
        : encodePathSegment(softwareIntegrationProxy.cloudId, 'softwareIntegrationProxy.cloudId');
    const integrationProxyRoot =
      encodedCloudId === undefined ? undefined : `https://${SOFTWARE_INTEGRATION_PROXY_HOST}/jira`;
    const devInfoBaseUrl =
      integrationProxyRoot === undefined
        ? `${resolved.baseUrl}/rest/devinfo/0.10`
        : `${integrationProxyRoot}/devinfo/0.1/cloud/${encodedCloudId}`;
    const forgeBaseUrl = `${resolved.baseUrl}/rest/forge/1`;
    const buildsBaseUrl =
      integrationProxyRoot === undefined
        ? `${resolved.baseUrl}/rest/builds/0.1`
        : `${integrationProxyRoot}/builds/0.1/cloud/${encodedCloudId}`;
    const tenantDeploymentsBaseUrl = `${resolved.baseUrl}/rest/deployments/0.1`;
    const deploymentsBaseUrl =
      integrationProxyRoot === undefined
        ? tenantDeploymentsBaseUrl
        : `${integrationProxyRoot}/deployments/0.1/cloud/${encodedCloudId}`;
    // The pinned Jira Software narrative omits Feature Flags from its on-premises
    // list, but Atlassian's live integration guide linked on
    // JiraSoftwareIntegrationProxyConfig explicitly includes `featureflags`.
    const featureFlagsBulkBaseUrl =
      integrationProxyRoot === undefined
        ? tenantFeatureFlagsBaseUrl
        : `${integrationProxyRoot}/featureflags/0.1/cloud/${encodedCloudId}`;
    const allowedHosts =
      integrationProxyRoot !== undefined &&
      !hostMatchesExact(SOFTWARE_INTEGRATION_PROXY_HOST, resolved.allowedHosts)
        ? [...resolved.allowedHosts, SOFTWARE_INTEGRATION_PROXY_HOST]
        : resolved.allowedHosts;
    const transport: Transport =
      config.transport ?? new HttpTransport({ ...resolved, baseUrl, allowedHosts });

    this.issues = new IssuesResource(transport, baseUrl, agileBaseUrl);
    this.projects = new ProjectsResource(transport, baseUrl);
    this.search = new SearchResource(transport, baseUrl);
    this.users = new UsersResource(transport, baseUrl);
    this.issueTypes = new IssueTypesResource(transport, baseUrl);
    this.issueType = new IssueTypeResource(transport, baseUrl);
    this.priorities = new PrioritiesResource(transport, baseUrl);
    this.statuses = new StatusesResource(transport, baseUrl);
    this.issueComments = new IssueCommentsResource(transport, baseUrl);
    this.issueAttachments = new IssueAttachmentsResource(transport, baseUrl);
    this.labels = new LabelsResource(transport, baseUrl);
    this.boards = new BoardsResource(transport, agileBaseUrl, softwareBaseUrl);
    this.sprints = new SprintsResource(transport, agileBaseUrl, softwareBaseUrl);
    this.workflows = new WorkflowsResource(transport, baseUrl);
    this.dashboards = new DashboardsResource(transport, baseUrl);
    this.filters = new FiltersResource(transport, baseUrl);
    this.fields = new FieldsResource(transport, baseUrl);
    this.webhooks = new WebhooksResource(transport, baseUrl);
    this.jql = new JqlResource(transport, baseUrl);
    this.bulk = new BulkResource(transport, baseUrl, {
      builds: buildsBaseUrl,
      deployments: deploymentsBaseUrl,
      devInfo: devInfoBaseUrl,
      devopsComponents: devopscomponentsBaseUrl,
      featureFlags: featureFlagsBulkBaseUrl,
      operations: operationsBaseUrl,
      remoteLinks: remoteLinkBaseUrl,
      security: securityBaseUrl,
    });
    this.epic = new EpicResource(transport, agileBaseUrl, softwareBaseUrl);
    this.backlog = new BacklogResource(transport, agileBaseUrl);
    this.announcementBanner = new AnnouncementBannerResource(transport, baseUrl);
    this.applicationRole = new ApplicationRoleResource(transport, baseUrl);
    this.dataPolicy = new DataPolicyResource(transport, baseUrl);
    this.status = new StatusResource(transport, baseUrl);
    this.statusCategory = new StatusCategoryResource(transport, baseUrl);
    this.serverInfo = new ServerInfoResource(transport, baseUrl);
    this.instance = new InstanceResource(transport, baseUrl);
    this.myPermissions = new MyPermissionsResource(transport, baseUrl);
    this.myPreferences = new MyPreferencesResource(transport, baseUrl);
    this.auditing = new AuditingResource(transport, baseUrl);
    this.events = new EventsResource(transport, baseUrl);
    this.changelog = new ChangelogResource(transport, baseUrl);
    this.forge = new ForgeResource(transport, baseUrl);
    this.policies = new PoliciesResource(transport, baseUrl);
    this.agents = new AgentsResource(transport, baseUrl);
    this.incidents = new IncidentsResource(transport, operationsBaseUrl);
    this.postIncidentReviews = new PostIncidentReviewsResource(transport, operationsBaseUrl);
    this.vulnerability = new VulnerabilityResource(transport, securityBaseUrl);
    this.devopscomponents = new DevopscomponentsResource(transport, devopscomponentsBaseUrl);
    this.groups = new GroupsResource(transport, baseUrl);
    this.groupUserPicker = new GroupUserPickerResource(transport, baseUrl);
    this.securityLevel = new SecurityLevelResource(transport, baseUrl);
    this.license = new LicenseResource(transport, baseUrl);
    this.settings = new SettingsResource(transport, baseUrl);
    this.redact = new RedactResource(transport, baseUrl);
    this.flag = new FlagResource(transport, tenantFeatureFlagsBaseUrl);
    this.task = new TaskResource(transport, baseUrl);
    this.avatar = new AvatarResource(transport, baseUrl);
    this.customFieldOption = new CustomFieldOptionResource(transport, baseUrl);
    this.classificationLevels = new ClassificationLevelsResource(transport, baseUrl);
    this.latest = new LatestResource(transport, latestBaseUrl);
    this.remoteLink = new RemoteLinkResource(transport, remoteLinkBaseUrl);
    this.serviceRegistry = new ServiceRegistryResource(transport, serviceRegistryBaseUrl);
    this.existsByProperties = new ExistsByPropertiesResource(transport, devInfoBaseUrl);
    this.app = new AppResource(transport, baseUrl, serviceRegistryBaseUrl, forgeBaseUrl);
    this.component = new ComponentResource(transport, baseUrl);
    this.applicationProperties = new ApplicationPropertiesResource(transport, baseUrl);
    this.configuration = new ConfigurationResource(transport, baseUrl);
    this.issueTypeScreenSchemes = new IssueTypeScreenSchemeResource(transport, baseUrl);
    this.permissionSchemes = new PermissionSchemeResource(transport, baseUrl);
    this.issueTypeSchemes = new IssueTypeSchemeResource(transport, baseUrl);
    this.roles = new RoleResource(transport, baseUrl);
    this.resolutions = new ResolutionResource(transport, baseUrl);
    this.expression = new ExpressionResource(transport, baseUrl);
    this.fieldConfigurations = new FieldConfigurationResource(transport, baseUrl);
    this.notificationSchemes = new NotificationSchemeResource(transport, baseUrl);
    this.prioritySchemes = new PrioritySchemeResource(transport, baseUrl);
    this.version = new VersionResource(transport, baseUrl);
    this.config = new ConfigResource(transport, baseUrl);
    this.issueSecuritySchemes = new IssueSecuritySchemesResource(transport, baseUrl);
    this.screens = new ScreensResource(transport, baseUrl);
    this.screenScheme = new ScreenSchemeResource(transport, baseUrl);
    this.plans = new PlansResource(transport, baseUrl);
    this.workflowScheme = new WorkflowSchemeResource(transport, baseUrl);
    this.issueLinkType = new IssueLinkTypeResource(transport, baseUrl);
    this.issueLink = new IssueLinkResource(transport, baseUrl);
    this.projectTemplate = new ProjectTemplateResource(transport, baseUrl);
    this.universalAvatar = new UniversalAvatarResource(transport, baseUrl);
    this.worklog = new WorklogResource(transport, baseUrl);
    this.uiModifications = new UiModificationsResource(transport, baseUrl);
    this.permissions = new PermissionsResource(transport, baseUrl);
    this.repository = new RepositoryResource(transport, devInfoBaseUrl);
    this.pipelines = new PipelinesResource(
      transport,
      buildsBaseUrl,
      deploymentsBaseUrl,
      tenantDeploymentsBaseUrl,
    );
    this.linkedWorkspaces = new LinkedWorkspacesResource(
      transport,
      operationsBaseUrl,
      securityBaseUrl,
    );
    this.bulkByProperties = new BulkByPropertiesResource(transport, {
      builds: buildsBaseUrl,
      deployments: deploymentsBaseUrl,
      devinfo: devInfoBaseUrl,
      devopscomponents: devopscomponentsBaseUrl,
      // Atlassian exposes Feature Flag ingestion, but not bulk-by-properties
      // deletion, through the OAuth proxy; keep deletion tenant-routed deliberately.
      featureflags: tenantFeatureFlagsBaseUrl,
      operations: operationsBaseUrl,
      remotelinks: remoteLinkBaseUrl,
      security: securityBaseUrl,
    });
    this.migration = new MigrationResource(transport, serviceRegistryBaseUrl);
    this.addons = new AddonsResource(transport, serviceRegistryBaseUrl);
  }
}
