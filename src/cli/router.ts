import { parseArgs } from 'node:util';
import type { ParsedCommand } from './types.js';

const GLOBAL_OPTIONS = {
  'base-url': { type: 'string' as const, short: 'u' },
  'auth-type': { type: 'string' as const },
  email: { type: 'string' as const, short: 'e' },
  token: { type: 'string' as const, short: 't' },
  format: { type: 'string' as const, short: 'f' },
  // PR review (round 3): self-hosted CLI users need an opt-in for hosts
  // outside the default `*.atlassian.{net,com}` / `*.jira.{com,-dev.com}`
  // suffix allowlist enforced by `resolveConfig`. The flag accepts a
  // comma-separated list of bare hostnames (no port — same policy as
  // `ClientConfig.allowedHosts`).
  'allowed-hosts': { type: 'string' as const },
  // Jira-only opt-in for the OAuth proxy used by on-premises Development
  // Information, Builds, Deployments, and Feature Flag ingestion integrations.
  'software-cloud-id': { type: 'string' as const },
  help: { type: 'boolean' as const, short: 'h' },
  version: { type: 'boolean' as const },
  // Resource-specific options
  'space-id': { type: 'string' as const },
  'page-id': { type: 'string' as const },
  'blog-post-id': { type: 'string' as const },
  'custom-content-id': { type: 'string' as const },
  id: { type: 'string' as const },
  limit: { type: 'string' as const },
  cursor: { type: 'string' as const },
  title: { type: 'string' as const },
  status: { type: 'string' as const },
  body: { type: 'string' as const },
  'body-json': { type: 'string' as const },
  'body-representation': { type: 'string' as const },
  'body-format': { type: 'string' as const },
  subtype: { type: 'string' as const },
  purge: { type: 'boolean' as const },
  jql: { type: 'string' as const },
  project: { type: 'string' as const },
  type: { type: 'string' as const },
  summary: { type: 'string' as const },
  'transition-id': { type: 'string' as const },
  // issues transition/create/update/delete + users create write-body flags
  resolution: { type: 'string' as const },
  parent: { type: 'string' as const },
  'delete-subtasks': { type: 'boolean' as const },
  'return-issue': { type: 'boolean' as const },
  products: { type: 'string' as const },
  // comments create: replies + inline-comment text anchor
  'parent-comment-id': { type: 'string' as const },
  'text-selection': { type: 'string' as const },
  'text-selection-match-count': { type: 'string' as const },
  'text-selection-match-index': { type: 'string' as const },
  query: { type: 'string' as const },
  'max-results': { type: 'string' as const },
  'start-at': { type: 'string' as const },
  state: { type: 'string' as const },
  fields: { type: 'string' as const },
  expand: { type: 'string' as const },
  'version-number': { type: 'string' as const },
  'comment-type': { type: 'string' as const },
  'duration-minutes': { type: 'string' as const },
  value: { type: 'string' as const },
  'account-ids': { type: 'string' as const },
  emails: { type: 'string' as const },
  ids: { type: 'string' as const },
  keys: { type: 'string' as const },
  // databases-specific options
  private: { type: 'boolean' as const },
  depth: { type: 'string' as const },
  sort: { type: 'string' as const },
  key: { type: 'string' as const },
  'property-id': { type: 'string' as const },
  'level-id': { type: 'string' as const },
  'label-id': { type: 'string' as const },
  prefix: { type: 'string' as const },
  'include-collaborators': { type: 'boolean' as const },
  'include-direct-children': { type: 'boolean' as const },
  'include-labels': { type: 'boolean' as const },
  'include-operations': { type: 'boolean' as const },
  'include-properties': { type: 'boolean' as const },
  // footer-comments include-* flags
  'include-likes': { type: 'boolean' as const },
  'include-versions': { type: 'boolean' as const },
  'include-version': { type: 'boolean' as const },
  'no-include-version': { type: 'boolean' as const },
  'parent-id': { type: 'string' as const },
  // inline-comments resolve / unresolve (PUT /inline-comments/{id}). Boolean
  // flag-pair: `--resolved` marks the thread resolved, `--no-resolved` reopens
  // it. Omitting both leaves the server-side state untouched.
  resolved: { type: 'boolean' as const },
  'no-resolved': { type: 'boolean' as const },
  // tasks-specific options
  'task-id': { type: 'string' as const },
  'include-blank-tasks': { type: 'boolean' as const },
  'assigned-to': { type: 'string' as const },
  'created-by': { type: 'string' as const },
  'completed-by': { type: 'string' as const },
  'created-at-from': { type: 'string' as const },
  'created-at-to': { type: 'string' as const },
  'due-at-from': { type: 'string' as const },
  'due-at-to': { type: 'string' as const },
  'completed-at-from': { type: 'string' as const },
  'completed-at-to': { type: 'string' as const },
  // sprint/epic options
  name: { type: 'string' as const },
  goal: { type: 'string' as const },
  'board-id': { type: 'string' as const },
  'start-date': { type: 'string' as const },
  'end-date': { type: 'string' as const },
  issues: { type: 'string' as const },
  with: { type: 'string' as const },
  // epic options
  color: { type: 'string' as const },
  // Tri-state filter (B1063): `--done true|false` filters epics that are
  // done / not-done (`list-epics`) or sets the epic's `done` body field
  // (`epic update`); omit for all. Registered `string` so `--done false`
  // reaches `asBoolFlag` instead of being swallowed as a positional.
  done: { type: 'string' as const },
  before: { type: 'string' as const },
  after: { type: 'string' as const },
  'custom-field': { type: 'string' as const },
  // space-roles-specific options
  description: { type: 'string' as const },
  'space-permissions': { type: 'string' as const },
  'principal-id': { type: 'string' as const },
  'principal-type': { type: 'string' as const },
  'role-type': { type: 'string' as const },
  'anonymous-reassignment-role-id': { type: 'string' as const },
  'guest-reassignment-role-id': { type: 'string' as const },
  // whiteboards-specific options
  'template-key': { type: 'string' as const },
  locale: { type: 'string' as const },
  // embeds-specific options
  'embed-url': { type: 'string' as const },
  // confluence content-permissions + database options
  operation: { type: 'string' as const },
  'allow-self-lockout': { type: 'boolean' as const },
  'entry-id': { type: 'string' as const },
  'if-none-match': { type: 'string' as const },
  // boards-specific options
  'filter-id': { type: 'string' as const },
  'account-id-location': { type: 'string' as const },
  'project-location': { type: 'string' as const },
  'project-type-location': { type: 'string' as const },
  // Tri-state board filters; the explicit value preserves `false`.
  'include-private': { type: 'string' as const },
  'negate-location-filtering': { type: 'string' as const },
  'location-type': { type: 'string' as const },
  'location-project-key-or-id': { type: 'string' as const },
  feature: { type: 'string' as const },
  enabling: { type: 'string' as const },
  released: { type: 'boolean' as const },
  // enhanced (JSIS) board issue options (B1023-B1027)
  'reconcile-issues': { type: 'string' as const },
  // Tri-state filter (B1063): `validateQuery` defaults to `true` on the wire,
  // so disabling validation is only reachable via `--validate-query false`.
  // Registered `string` so the `false` case isn't lost to positionals.
  'validate-query': { type: 'string' as const },
  // Enhanced GET /search/jql returns partial results by default; opt in to
  // failing on the first search error.
  'fail-fast': { type: 'boolean' as const },
  // Current GET/POST /search/jql can include issues from archived projects.
  'include-archived-projects': { type: 'boolean' as const },
  // blog-posts sub-resource flags (B066-B084)
  'resolution-status': { type: 'string' as const },
  // `redact` convenience overrides — when set, these merge into the
  // `--value` JSON payload before the request is dispatched. The full
  // payload may still be supplied entirely through `--value`; convenience
  // flags only override the matching top-level keys.
  'clean-history': { type: 'boolean' as const },
  'created-at': { type: 'string' as const },
  // `get` include-* flags — each asks the server to inline an extra
  // sub-resource block on the response. See `GetBlogPostParams` for the
  // full enumeration mirrored from the v2 OpenAPI spec.
  'get-draft': { type: 'boolean' as const },
  'include-favorited-by-current-user-status': { type: 'boolean' as const },
  'include-webresources': { type: 'boolean' as const },
  // Historical-version selector for `blog-posts get` (renamed from the
  // spec's `version` query parameter to avoid clobbering the global
  // `--version` boolean flag).
  'historical-version': { type: 'string' as const },
  // install-skill options
  local: { type: 'boolean' as const },
  path: { type: 'string' as const },
  force: { type: 'boolean' as const },
  'dry-run': { type: 'boolean' as const },
  print: { type: 'boolean' as const },
  // attachments-specific options
  'media-type': { type: 'string' as const },
  filename: { type: 'string' as const },
  width: { type: 'string' as const },
  height: { type: 'string' as const },
  // Upload-attachment file path (B893 — `atlas confluence pages upload-attachment`).
  // Local filesystem path read into a Blob before the multipart POST.
  file: { type: 'string' as const },
  // spaces sub-resource options (B196-B213)
  alias: { type: 'string' as const },
  labels: { type: 'string' as const },
  'favorited-by': { type: 'string' as const },
  'not-favorited-by': { type: 'string' as const },
  'description-format': { type: 'string' as const },
  'include-icon': { type: 'boolean' as const },
  'include-permissions': { type: 'boolean' as const },
  'include-role-assignments': { type: 'boolean' as const },
  embedded: { type: 'boolean' as const },
  'root-level': { type: 'boolean' as const },
  'role-id': { type: 'string' as const },
  'copy-space-access-configuration': { type: 'string' as const },
  // announcement-banner options (B324-B325)
  message: { type: 'string' as const },
  visibility: { type: 'string' as const },
  dismissible: { type: 'boolean' as const },
  enabled: { type: 'boolean' as const },
  // mypermissions options (B600)
  'project-id': { type: 'string' as const },
  'project-key': { type: 'string' as const },
  'issue-id': { type: 'string' as const },
  'issue-key': { type: 'string' as const },
  permissions: { type: 'string' as const },
  'project-uuid': { type: 'string' as const },
  'project-configuration-uuid': { type: 'string' as const },
  'comment-id': { type: 'string' as const },
  // auditing options (B343)
  offset: { type: 'string' as const },
  filter: { type: 'string' as const },
  from: { type: 'string' as const },
  to: { type: 'string' as const },
  // changelog options (B354)
  'field-ids': { type: 'string' as const },
  // groups/picker + groupuserpicker options (B474, B475)
  exclude: { type: 'string' as const },
  'exclude-account-ids': { type: 'string' as const },
  'exclude-connect-users': { type: 'boolean' as const },
  'exclude-id': { type: 'string' as const },
  'show-avatar': { type: 'boolean' as const },
  'case-insensitive': { type: 'boolean' as const },
  'include-ai-agents': { type: 'boolean' as const },
  'include-global-statuses': { type: 'boolean' as const },
  'retrigger-completed-migration': { type: 'boolean' as const },
  'user-name': { type: 'string' as const },
  // groups CRUD options (B468-B473, B923)
  'group-name': { type: 'string' as const },
  'group-id': { type: 'string' as const },
  'group-names': { type: 'string' as const },
  'group-ids': { type: 'string' as const },
  'swap-group': { type: 'string' as const },
  'swap-group-id': { type: 'string' as const },
  'account-id': { type: 'string' as const },
  'access-type': { type: 'string' as const },
  'application-key': { type: 'string' as const },
  'include-inactive-users': { type: 'boolean' as const },
  // settings/columns options (B772)
  columns: { type: 'string' as const },
  clear: { type: 'boolean' as const },
  // exists-by-properties options (B963)
  'entity-id': { type: 'string' as const },
  'entity-type': { type: 'string' as const },
  // repository options (B964-B966)
  'update-sequence-id': { type: 'string' as const },
  // app options (B326-B330, B943-B945, B975-B978)
  configuration: { type: 'string' as const },
  schema: { type: 'string' as const },
  'alternative-id': { type: 'string' as const },
  size: { type: 'string' as const },
  'image-format': { type: 'string' as const },
  x: { type: 'string' as const },
  y: { type: 'string' as const },
  // universal-avatar view-by-*, issue-attachments download-*: file to write the
  // downloaded bytes to (scoped in parseCommand)
  output: { type: 'string' as const },
  // bulk options (B345-B353 + DevOps bulk POST variants)
  // Tri-state filter (B1063): `sendBulkNotification` defaults to `true` on the
  // wire, so suppressing notifications is only reachable via
  // `--send-notification false`. Registered `string` to carry the `false` case.
  'send-notification': { type: 'string' as const },
  'search-text': { type: 'string' as const },
  'ending-before': { type: 'string' as const },
  'starting-after': { type: 'string' as const },
  actions: { type: 'string' as const },
  // issue-attachments options (B336, B338-B342). `redirect` controls whether
  // the server replies with a 303 to a media-CDN URL (default) or the binary
  // body directly; `fallback-to-default` only applies to the thumbnail
  // endpoint and asks the server to return a generic placeholder instead of
  // 404 when no preview is renderable. `width`, `height`, `file`, `filename`,
  // and `media-type` reuse existing global flags above.
  // Both are tri-state filters (B1063): each defaults to `true` on the wire,
  // so the useful override (`false`) is only reachable via the value form
  // (`--redirect false`). Registered `string` so `false` isn't lost to positionals.
  redirect: { type: 'string' as const },
  'fallback-to-default': { type: 'string' as const },
  // component options (B361-B366)
  'project-ids-or-keys': { type: 'string' as const },
  'order-by': { type: 'string' as const },
  'lead-account-id': { type: 'string' as const },
  'lead-user-name': { type: 'string' as const },
  'assignee-type': { type: 'string' as const },
  'move-issues-to': { type: 'string' as const },
  // application-properties options (B331-B333)
  'permission-level': { type: 'string' as const },
  'key-filter': { type: 'string' as const },
  // configuration / timetracking options (B384, B387)
  url: { type: 'string' as const },
  'working-hours-per-day': { type: 'string' as const },
  'working-days-per-week': { type: 'string' as const },
  'time-format': { type: 'string' as const },
  'default-unit': { type: 'string' as const },
  // permissionscheme options (B616-B624)
  'holder-type': { type: 'string' as const },
  'holder-parameter': { type: 'string' as const },
  'holder-value': { type: 'string' as const },
  permission: { type: 'string' as const },
  // roles options (B737-B745)
  user: { type: 'string' as const },
  group: { type: 'string' as const },
  swap: { type: 'string' as const },
  // workflows options (B837-B840, B841-B850, B935-B938)
  'is-active': { type: 'string' as const },
  'workflow-id': { type: 'string' as const },
  'issue-type-id': { type: 'string' as const },
  'workflow-names': { type: 'string' as const },
  'with-tags': { type: 'string' as const },
  draft: { type: 'boolean' as const },
  workflows: { type: 'string' as const },
  types: { type: 'string' as const },
  // resolution options (B931, B712-B718)
  'query-string': { type: 'string' as const },
  'only-default': { type: 'boolean' as const },
  'replace-with': { type: 'string' as const },
  // statuses extended options (B777-B784)
  'next-page-token': { type: 'string' as const },
  names: { type: 'string' as const },
  'search-string': { type: 'string' as const },
  'status-category': { type: 'string' as const },
  // filters options (B452-B466)
  'share-scope': { type: 'string' as const },
  'share-type': { type: 'string' as const },
  'include-favourites': { type: 'boolean' as const },
  rights: { type: 'string' as const },
  favourite: { type: 'boolean' as const },
  'edit-permissions': { type: 'string' as const },
  'share-permissions': { type: 'string' as const },
  'filter-name': { type: 'string' as const },
  'is-substring-match': { type: 'boolean' as const },
  'override-share-permissions': { type: 'boolean' as const },
  // issue-type-screen-schemes options (B576-B586)
  mappings: { type: 'string' as const },
  'scheme-id': { type: 'string' as const },
  'screen-scheme-id': { type: 'string' as const },
  'scheme-ids': { type: 'string' as const },
  'issue-type-ids': { type: 'string' as const },
  'project-ids': { type: 'string' as const },
  // issue-type-schemes options (B566-B575)
  'default-issue-type-id': { type: 'string' as const },
  position: { type: 'string' as const },
  // expression options (B409, B410, B904)
  expression: { type: 'string' as const },
  expressions: { type: 'string' as const },
  context: { type: 'string' as const },
  'context-variables': { type: 'string' as const },
  check: { type: 'string' as const },
  // fieldconfiguration options (B908-B913)
  'is-default': { type: 'boolean' as const },
  'field-configuration-items': { type: 'string' as const },
  // notification-schemes options (B605-B612)
  'notification-scheme-events': { type: 'string' as const },
  // priorityscheme options (B644-B651)
  'priority-ids': { type: 'string' as const },
  'default-priority-id': { type: 'string' as const },
  'scheme-name': { type: 'string' as const },
  priorities: { type: 'string' as const },
  projects: { type: 'string' as const },
  // version options (B820-B831, B933)
  'move-unfixed-issues-to': { type: 'string' as const },
  'release-date': { type: 'string' as const },
  'move-fix-issues-to': { type: 'string' as const },
  'move-affected-issues-to': { type: 'string' as const },
  archived: { type: 'boolean' as const },
  category: { type: 'string' as const },
  driver: { type: 'string' as const },
  'related-work-id': { type: 'string' as const },
  // config field association schemes options (B367-B381)
  'field-id': { type: 'string' as const },
  // screens options (B746-B761)
  scope: { type: 'string' as const },
  'skip-field-association': { type: 'boolean' as const },
  'tab-ids': { type: 'string' as const },
  // screenscheme options (B762-B765)
  'default-screen': { type: 'string' as const },
  'view-screen': { type: 'string' as const },
  'edit-screen': { type: 'string' as const },
  'create-screen': { type: 'string' as const },
  // plans options (B625-B640)
  'include-trashed': { type: 'boolean' as const },
  'include-archived': { type: 'boolean' as const },
  'use-group-id': { type: 'boolean' as const },
  'issue-sources': { type: 'string' as const },
  scheduling: { type: 'string' as const },
  'cross-project-releases': { type: 'string' as const },
  'custom-fields': { type: 'string' as const },
  'exclusion-rules': { type: 'string' as const },
  'plan-permissions': { type: 'string' as const },
  'atlassian-team-id': { type: 'string' as const },
  'planning-style': { type: 'string' as const },
  capacity: { type: 'string' as const },
  'issue-source-id': { type: 'string' as const },
  'sprint-length': { type: 'string' as const },
  'member-account-ids': { type: 'string' as const },
  // projects CRUD options (B929, B652, B661, B662, B696-B700)
  'project-type-key': { type: 'string' as const },
  'type-key': { type: 'string' as const },
  // Retained only so group-user-picker can fail with migration guidance
  // instead of a generic parseArgs unknown-option error.
  'project-role': { type: 'string' as const },
  recent: { type: 'string' as const },
  'category-id': { type: 'string' as const },
  'property-query': { type: 'string' as const },
  'avatar-id': { type: 'string' as const },
  'permission-scheme': { type: 'string' as const },
  'notification-scheme': { type: 'string' as const },
  'enable-undo': { type: 'string' as const },
  action: { type: 'string' as const },
  // projects sub-resource options (B658-B680)
  'email-address': { type: 'string' as const },
  'component-source': { type: 'string' as const },
  'classification-id': { type: 'string' as const },
  // projects get-role-details / get-projects-fields (release 5.0.0)
  'exclude-other-service-roles': { type: 'boolean' as const },
  'work-type-ids': { type: 'string' as const },
  // issues get/get-agile/create/transitions query flags (release 5.0.0)
  'include-unavailable-transitions': { type: 'boolean' as const },
  'skip-remote-only-condition': { type: 'boolean' as const },
  'sort-by-ops-bar-and-status': { type: 'boolean' as const },
  'update-history': { type: 'boolean' as const },
  // issue sub-resource options (B478-B504)
  'global-id': { type: 'string' as const },
  // worklog options (B505-B515)
  'notify-users': { type: 'boolean' as const },
  'adjust-estimate': { type: 'string' as const },
  'new-estimate': { type: 'string' as const },
  'reduce-by': { type: 'string' as const },
  'increase-by': { type: 'string' as const },
  'override-editable-flag': { type: 'boolean' as const },
  'started-after': { type: 'string' as const },
  'started-before': { type: 'string' as const },
  'target-issue': { type: 'string' as const },
  // bulk-fetch options (B519)
  'fields-by-keys': { type: 'boolean' as const },
  // shared: bulk-fetch property keys (CSV) + set-properties-by-entity-ids payload (JSON object)
  properties: { type: 'string' as const },
  // watch-issues-bulk options (B529)
  'issue-ids': { type: 'string' as const },
  // set-properties-by-entity-ids options (B524)
  'entity-ids': { type: 'string' as const },
  // issue picker options (B523)
  'current-jql': { type: 'string' as const },
  'current-issue-key': { type: 'string' as const },
  'current-project-id': { type: 'string' as const },
  'show-sub-tasks': { type: 'boolean' as const },
  'show-sub-task-parent': { type: 'boolean' as const },
  // issue limit report options
  'is-returning-keys': { type: 'boolean' as const },
  'field-type': { type: 'string' as const },
  // archive export options (B538)
  // Retained so removed archive-export selectors receive migration guidance.
  'export-type': { type: 'string' as const },
  'archived-by': { type: 'string' as const },
  'date-after': { type: 'string' as const },
  'date-before': { type: 'string' as const },
  'issue-types': { type: 'string' as const },
  reporters: { type: 'string' as const },
  // createmeta options (B520, B521)
  'issuetype-ids': { type: 'string' as const },
  'issuetype-names': { type: 'string' as const },
  // users options (B797-B819)
  'project-keys': { type: 'string' as const },
  'display-name': { type: 'string' as const },
  'avatar-size': { type: 'string' as const },
  'user-key': { type: 'string' as const },
  // projects roles / meta options (B681-B709)
  'exclude-inactive-users': { type: 'boolean' as const },
  'current-member': { type: 'boolean' as const },
  'exclude-connect-addons': { type: 'boolean' as const },
  // issuesecurityschemes options (B539-B555)
  levels: { type: 'string' as const },
  members: { type: 'string' as const },
  'default-values': { type: 'string' as const },
  'old-to-new-mappings': { type: 'string' as const },
  'issue-security-level-id': { type: 'string' as const },
  'issue-security-scheme-id': { type: 'string' as const },
  // workflowscheme options (B855-B886 live; B860, B864-B876, B887-B889 draft+bulk)
  all: { type: 'boolean' as const },
  'return-draft-if-exists': { type: 'boolean' as const },
  'update-draft-if-needed': { type: 'boolean' as const },
  'workflow-name': { type: 'string' as const },
  'validate-only': { type: 'boolean' as const },
  // Retained only so removed transition-property commands reach dispatch and
  // receive actionable migration guidance instead of parseArgs' unknown-option error.
  'workflow-mode': { type: 'string' as const },
  'include-reserved-keys': { type: 'boolean' as const },
  // fields context options (B415-B418)
  'context-id': { type: 'string' as const },
  // Tri-state filters (B1063): `--is-any-issue-type`/`--is-global-context`
  // are 3-valued context filters (true / false / unset all distinct). Registered
  // `string` so `--flag false` reaches `asBoolFlag` instead of a positional.
  'is-any-issue-type': { type: 'string' as const },
  'is-global-context': { type: 'string' as const },
  // fields context option options (B421-B426)
  'option-id': { type: 'string' as const },
  'option-ids': { type: 'string' as const },
  'only-options': { type: 'boolean' as const },
  // fields context issuetype + default options (B419-B420, B429, B905-B906)
  'default-values-json': { type: 'string' as const },
  // fields context project mapping options (B427-B428, B430-B431)
  'mappings-json': { type: 'string' as const },
  // fields key option options (B433-B440)
  'field-key': { type: 'string' as const },
  'override-screen-security': { type: 'boolean' as const },
  // jql options (B587-B596)
  'include-collapsed-fields': { type: 'boolean' as const },
  'field-name': { type: 'string' as const },
  'field-value': { type: 'string' as const },
  'predicate-name': { type: 'string' as const },
  'predicate-value': { type: 'string' as const },
  'function-key': { type: 'string' as const },
  values: { type: 'string' as const },
  'skip-not-found': { type: 'boolean' as const },
  'precomputation-ids': { type: 'string' as const },
  jqls: { type: 'string' as const },
  queries: { type: 'string' as const },
  'query-strings': { type: 'string' as const },
  validation: { type: 'string' as const },
  // webhooks options (B833, B834, B836)
  webhooks: { type: 'string' as const },
  'webhook-ids': { type: 'string' as const },
  // issuelinktype options (B533-B537)
  inward: { type: 'string' as const },
  outward: { type: 'string' as const },
  // worklog options (B890-B892)
  since: { type: 'string' as const },
  // issue-link options (B530-B532)
  'inward-issue': { type: 'string' as const },
  'outward-issue': { type: 'string' as const },
  'link-type': { type: 'string' as const },
  'link-type-id': { type: 'string' as const },
  // project-template options (B653-B657)
  template: { type: 'string' as const },
  'template-name': { type: 'string' as const },
  'template-description': { type: 'string' as const },
  'template-type': { type: 'string' as const },
  'access-level': { type: 'string' as const },
  'enable-components': { type: 'boolean' as const },
  'additional-properties': { type: 'string' as const },
  'enable-screen-delegated-admin': { type: 'boolean' as const },
  'enable-workflow-delegated-admin': { type: 'boolean' as const },
  language: { type: 'string' as const },
  // ui-modifications options (B787-B790)
  data: { type: 'string' as const },
  contexts: { type: 'string' as const },
  // permissions options (B613-B615)
  'global-permissions': { type: 'string' as const },
  'project-permissions': { type: 'string' as const },
  // linked-workspaces options (B984-B986, B995-B998)
  'workspace-ids': { type: 'string' as const },
  // migration options (B946-B950)
  'transfer-id': { type: 'string' as const },
  'update-value-list': { type: 'string' as const },
  'workflow-entity-id': { type: 'string' as const },
  'rule-ids': { type: 'string' as const },
  // dashboards options (B391-B405)
  'module-key': { type: 'string' as const },
  uri: { type: 'string' as const },
  row: { type: 'string' as const },
  column: { type: 'string' as const },
  'ignore-uri-and-module-key-validation': { type: 'boolean' as const },
  'new-owner': { type: 'string' as const },
  'autofix-name': { type: 'boolean' as const },
  'extend-admin-permissions': { type: 'boolean' as const },
  'gadget-id': { type: 'string' as const },
  'module-keys': { type: 'string' as const },
  'dashboard-name': { type: 'string' as const },
  owner: { type: 'string' as const },
  'max-pages': { type: 'string' as const },
  // priorities create/update/search options
  'icon-url': { type: 'string' as const },
  'status-color': { type: 'string' as const },
  'priority-name': { type: 'string' as const },
  // issuetype create option
  'hierarchy-level': { type: 'string' as const },
  // issuetype list-for-project (hierarchy-level filter)
  level: { type: 'string' as const },
  // app list-field-context-configurations options
  'field-ids-or-keys': { type: 'string' as const },
  'context-ids': { type: 'string' as const },
  // forge bulk-panel-action option (moduleId of the Forge panel to pin/unpin)
  'module-id': { type: 'string' as const },
  // service-registry options (B1047)
  'service-ids': { type: 'string' as const },
  // confluence comments create (attachment / custom-content footer target),
  // pages update (owner transfer)
  'attachment-id': { type: 'string' as const },
  'owner-id': { type: 'string' as const },
  // users assignable (issue-scoped search)
  'session-id': { type: 'string' as const },
  'action-descriptor-id': { type: 'string' as const },
  recommend: { type: 'boolean' as const },
  'account-type': { type: 'string' as const },
  'app-type': { type: 'string' as const },
  // users search (user-property query)
  property: { type: 'string' as const },
  // issue-link create (JSON comment object)
  comment: { type: 'string' as const },
  // `notifyUsers` defaults to true. Legacy alias: parseCommand reports any
  // explicit false for `--notify-users` as `'no-notify-users': true`.
  'no-notify-users': { type: 'boolean' as const },
  // version delete-and-replace (JSON array of {customFieldId, moveTo})
  'custom-field-replacement-list': { type: 'string' as const },
  // Tri-state (B1063): app (bulk-)update-field-value; both default to true on
  // the wire, so registered `string` to carry `--generate-changelog false`.
  'generate-changelog': { type: 'string' as const },
  'generate-app-events': { type: 'string' as const },
  // jira 2026-11 refresh options
  'rule-type-ids': { type: 'string' as const },
  'user-account-id': { type: 'string' as const },
  'default-value-json': { type: 'string' as const },
};

/** The names of all the flags that the CLI registers as `type: 'boolean'`. */
export const BOOLEAN_FLAGS: ReadonlySet<string> = new Set(
  Object.entries(GLOBAL_OPTIONS).flatMap(([name, opt]) => (opt.type === 'boolean' ? [name] : [])),
);

const BOOLEAN_LITERAL = /^(?:true|false)$/i;
// Recognize common boolean spellings so invalid values fail before dispatch.
const BOOLEAN_WORD = /^(?:true|false|yes|no|y|n|on|off)$/i;

function negatedValueError(rawName: string, flag: string): Error {
  return new Error(
    `${rawName} does not take a value; use --${flag} true|false or ${rawName} alone`,
  );
}

/**
 * Rewrites `--flag=value` for a boolean flag as `--flag value`, because parseArgs rejects inline
 * values on boolean flags. The function stops at the `--` terminator.
 */
function splitBooleanInlineValues(args: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg === '--') {
      out.push(...args.slice(i));
      break;
    }
    const match = /^--([^=]+)=(.*)$/s.exec(arg);
    const name = match?.[1] ?? '';
    const value = match?.[2] ?? '';
    if (name.startsWith('no-') && BOOLEAN_FLAGS.has(name.slice(3))) {
      throw negatedValueError(`--${name}`, name.slice(3));
    }
    if (!BOOLEAN_FLAGS.has(name)) {
      out.push(arg);
    } else if (BOOLEAN_LITERAL.test(value)) {
      out.push(`--${name}`, value);
    } else {
      throw new Error(`--${name} accepts true or false, got: ${value}`);
    }
  }
  return out;
}

/**
 * Parses argv into the API, the resource, the action, the positionals, and the options.
 *
 * Boolean flags are tri-state. `--flag`, `--flag true`, and `--flag=true` give `true`.
 * `--flag false`, `--flag=false`, and `--no-flag` give `false`. An omitted flag stays `undefined`.
 * A `true` or `false` token right after a positive boolean flag supplies its value. Put a
 * positional `true` or `false` after `--`. A bare positive flag rejects `0` and `1`. After
 * `--no-flag`, each of these digits is a positional ID. The function rejects conflicting values
 * for one flag. If the CLI registers a legacy `--no-<flag>` option (`no-include-version`,
 * `no-resolved`, `no-notify-users`), the function reports an explicit false as
 * `'no-<flag>': true`, because those handlers read that option.
 */
export function parseCommand(argv: string[]): ParsedCommand & {
  options: Record<string, string | boolean | undefined>;
} {
  const { values, tokens } = parseArgs({
    args: splitBooleanInlineValues(argv.slice(2)),
    options: GLOBAL_OPTIONS,
    allowPositionals: true,
    allowNegative: true,
    tokens: true,
  });

  const positionals: string[] = [];
  const booleans = new Map<string, boolean>();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token?.kind === 'positional') {
      positionals.push(token.value);
      continue;
    }
    if (token?.kind !== 'option' || !BOOLEAN_FLAGS.has(token.name)) continue;
    const negated = token.rawName === `--no-${token.name}`;
    let value = !negated;
    const next = tokens[i + 1];
    if (
      next?.kind === 'positional' &&
      (BOOLEAN_WORD.test(next.value) || (!negated && /^[01]$/.test(next.value)))
    ) {
      if (negated) throw negatedValueError(token.rawName, token.name);
      if (!BOOLEAN_LITERAL.test(next.value)) {
        throw new Error(
          `--${token.name} accepts true or false, got: ${next.value} (a positional ${next.value} goes after --)`,
        );
      }
      value = next.value.toLowerCase() === 'true';
      i++;
    }
    // `--no-no-resolved` reaches here as a negated legacy alias: fold it back.
    const isAlias = token.name.startsWith('no-') && BOOLEAN_FLAGS.has(token.name.slice(3));
    const name = isAlias ? token.name.slice(3) : token.name;
    if (isAlias) value = !value;
    if (booleans.get(name) === !value) {
      throw new Error(`--${name} was given both true and false`);
    }
    booleans.set(name, value);
  }

  const options: Record<string, string | boolean | undefined> = {};
  for (const [name, value] of Object.entries(values)) {
    if (!BOOLEAN_FLAGS.has(name)) options[name] = value as string | undefined;
  }
  for (const [name, value] of booleans) {
    if (!value && BOOLEAN_FLAGS.has(`no-${name}`)) options[`no-${name}`] = true;
    else options[name] = value;
  }

  const api = positionals[0] ?? '';
  const resource = positionals[1] ?? '';
  const action = positionals[2] ?? '';
  const positionalArgs = positionals.slice(3);

  if (api === 'confluence' && options['software-cloud-id'] !== undefined) {
    throw new Error('--software-cloud-id is only supported for Jira commands');
  }

  if (
    options['clear'] !== undefined &&
    !(api === 'jira' && action === 'set-columns' && ['users', 'settings'].includes(resource))
  ) {
    throw new Error(
      '--clear is supported only by jira users set-columns and jira settings set-columns',
    );
  }

  const currentJqlSearchAction = ['', 'search', 'query', 'jql-get', 'jql-post'].includes(action);
  if (
    options['include-archived-projects'] !== undefined &&
    !(api === 'jira' && resource === 'search' && currentJqlSearchAction)
  ) {
    throw new Error(
      '--include-archived-projects is supported only by current Jira JQL search (`search`, `query`, `jql-get`, or `jql-post`)',
    );
  }

  if (
    options['output'] !== undefined &&
    !(
      api === 'jira' &&
      ((resource === 'universal-avatar' && action.startsWith('view-by-')) ||
        (resource === 'issue-attachments' &&
          ['download-content', 'download-thumbnail'].includes(action)))
    )
  ) {
    throw new Error(
      '--output is supported only by Jira universal-avatar view-by-type, view-by-id and view-by-owner, and issue-attachments download-content and download-thumbnail',
    );
  }

  const removedWorkflowAction = [
    'delete-transition-property',
    'get-transition-properties',
    'create-transition-property',
    'update-transition-property',
  ].includes(action);
  for (const flag of ['workflow-mode', 'include-reserved-keys'] as const) {
    if (
      options[flag] !== undefined &&
      !(api === 'jira' && resource === 'workflows' && removedWorkflowAction)
    ) {
      throw new Error(
        `--${flag} is accepted only on removed Jira workflow transition-property actions so the CLI can provide migration guidance`,
      );
    }
  }

  return {
    api,
    resource,
    action,
    positionalArgs,
    options,
  };
}
