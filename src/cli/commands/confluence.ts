import type { GlobalOptions, ParsedCommand } from '../types.js';
import { validateInt64Ids } from '../../confluence/resources/query.js';
import { ConfluenceClient } from '../../confluence/client.js';
import { buildClientConfig } from '../config.js';
import type {
  AttachmentSortOrder,
  AttachmentStatus,
  BlogPostBodyRepresentation,
  BlogPostLookupStatus,
  BlogPostSortOrder,
  ChildCustomContentSortOrder,
  ChildPageSortOrder,
  CommentSortOrder,
  CommentStatus,
  ContentPermissionOperation,
  ContentPermissionPrincipalType,
  ContentPermissionsRequest,
  ContentPermissionWriteParams,
  ContentRestrictionState,
  ContentSortOrder,
  CreatePageRequest,
  CreateSpaceData,
  CustomContentSortOrder,
  DataPolicySpaceSortOrder,
  DatabaseEntryFilter,
  GetBlogPostParams,
  GetPageParams,
  GetSpaceParams,
  InlineCommentResolutionStatus,
  LabelPrefix,
  LabelSortOrder,
  PageBodyWrite,
  PageBodyWriteRepresentation,
  PageNestedBodyWrite,
  PageSortOrder,
  SpaceDescriptionFormat,
  SpaceSortOrder,
  SpaceStatus,
  SpaceType,
  SpaceRolePrincipalType,
  VersionSortOrder,
  WhiteboardLocale,
  WhiteboardTemplateKey,
} from '../../confluence/index.js';

/** Runs a Confluence CLI command. Returns the data that the CLI prints. */
export async function executeConfluenceCommand(
  cmd: ParsedCommand,
  globals: GlobalOptions,
): Promise<unknown> {
  const client = new ConfluenceClient(buildClientConfig(globals));

  switch (cmd.resource) {
    case 'pages':
      return executePages(client, cmd);
    case 'spaces':
      return executeSpaces(client, cmd);
    case 'blog-posts':
      return executeBlogPosts(client, cmd);
    case 'comments':
      return executeComments(client, cmd);
    case 'attachments':
      return executeAttachments(client, cmd);
    case 'labels':
      return executeLabels(client, cmd);
    case 'admin-key':
      return executeAdminKey(client, cmd);
    case 'app':
      return executeApp(client, cmd);
    case 'classification-levels':
      return executeClassificationLevels(client, cmd);
    case 'content':
      return executeContent(client, cmd);
    case 'custom-content':
      return executeCustomContent(client, cmd);
    case 'data-policies':
      return executeDataPolicies(client, cmd);
    case 'databases':
      return executeDatabases(client, cmd);
    case 'embeds':
      return executeEmbeds(client, cmd);
    case 'folders':
      return executeFolders(client, cmd);
    case 'footer-comments':
      return executeFooterComments(client, cmd);
    case 'inline-comments':
      return executeInlineComments(client, cmd);
    case 'space-permissions':
      return executeSpacePermissions(client, cmd);
    case 'space-role-mode':
      return executeSpaceRoleMode(client, cmd);
    case 'space-roles':
      return executeSpaceRoles(client, cmd);
    case 'tasks':
      return executeTasks(client, cmd);
    case 'users':
      return executeUsers(client, cmd);
    case 'users-bulk':
      return executeUsersBulk(client, cmd);
    case 'whiteboards':
      return executeWhiteboards(client, cmd);
    default:
      throw new Error(`Unknown Confluence resource: ${cmd.resource}. Use --help for usage.`);
  }
}

async function executePages(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const id = parseCsvIdList(asString(opts['id']), '--id');
      const status = asEnumArray(opts['status'], SPACE_PAGE_STATUSES, 'status');
      const sort = asEnum(opts['sort'], PAGE_SORT_ORDERS, 'sort');
      const subtype = asEnum(opts['subtype'], PAGE_LIST_SUBTYPES, 'subtype');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.pages.list({
        ...(id !== undefined ? { id } : {}),
        spaceId: singleSpaceId(opts),
        title: asString(opts['title']),
        ...(status !== undefined ? { status } : {}),
        ...(subtype !== undefined ? { subtype } : {}),
        ...(sort !== undefined ? { sort } : {}),
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'get': {
      const pageId = requireArg(cmd.positionalArgs[0], 'page ID');
      const getParams = buildGetPageParams(opts);
      return getParams !== undefined
        ? client.pages.get(pageId, getParams)
        : client.pages.get(pageId);
    }
    case 'create': {
      const parentId = asString(opts['parent-id']);
      const rootLevel = opts['root-level'] === true;
      if (rootLevel && parentId !== undefined) {
        throw new Error('--root-level cannot be used with --parent-id');
      }
      const createParams = {
        ...(opts['embedded'] === true ? { embedded: true } : {}),
        ...(opts['private'] === true ? { private: true } : {}),
        ...(rootLevel ? { 'root-level': true } : {}),
      };
      const status = asEnum(opts['status'], PAGE_CREATE_STATUSES, 'status');
      const title = asString(opts['title']);
      const subtype = asEnum(opts['subtype'], PAGE_CREATE_SUBTYPES, 'subtype');
      const body = makePageCreateBody(opts);
      const common = {
        spaceId: requireOpt(opts['space-id'], '--space-id'),
        ...(parentId === undefined ? {} : { parentId }),
        ...(subtype === undefined ? {} : { subtype }),
        ...(body === undefined ? {} : { body }),
      };
      const data: CreatePageRequest =
        status === 'draft'
          ? { ...common, status, ...(title === undefined ? {} : { title }) }
          : {
              ...common,
              ...(status === undefined ? {} : { status }),
              title: requireOpt(title, '--title'),
            };
      return Object.keys(createParams).length > 0
        ? client.pages.create(data, createParams)
        : client.pages.create(data);
    }
    case 'update': {
      const pageId = requireArg(cmd.positionalArgs[0], 'page ID');
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      // `body` is required by the spec (PageUpdateRequest required array).
      const body = requireBody(makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS));
      // Spec: parentId re-parents within the same space; ownerId transfers ownership.
      const parentId = asString(opts['parent-id']);
      const ownerId = asString(opts['owner-id']);
      return client.pages.update(pageId, {
        id: pageId,
        title: requireOpt(opts['title'], '--title'),
        status: asEnum(opts['status'], PAGE_CREATE_STATUSES, 'status') ?? 'current',
        version: versionData(versionNum, opts),
        body,
        ...(parentId !== undefined && { parentId }),
        ...(ownerId !== undefined && { ownerId }),
      });
    }
    case 'delete':
      await client.pages.delete(requireArg(cmd.positionalArgs[0], 'page ID'), {
        purge: opts['purge'] === true ? true : undefined,
        draft: opts['draft'] === true ? true : undefined,
      });
      return { deleted: true };

    // ── hierarchy (B170, B175, B176, B895) ────────────────────────────────
    case 'ancestors':
      return client.pages.listAncestors(requireArg(cmd.positionalArgs[0], 'page ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'descendants':
      return client.pages.listDescendants(requireArg(cmd.positionalArgs[0], 'page ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        depth: asDepth(opts['depth']),
        cursor: asString(opts['cursor']),
      });
    case 'direct-children': {
      const sort = asEnum(opts['sort'], CONTENT_SORT_ORDERS, 'sort');
      return client.pages.listDirectChildren(requireArg(cmd.positionalArgs[0], 'page ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ...(sort !== undefined ? { sort } : {}),
      });
    }
    case 'children': {
      const sort = asEnum(opts['sort'], CHILD_PAGE_SORT_ORDERS, 'sort');
      return client.pages.listChildren(requireArg(cmd.positionalArgs[0], 'page ID'), {
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
        ...(sort !== undefined ? { sort } : {}),
      });
    }

    // ── classification level (B171-B173) ──────────────────────────────────
    case 'get-classification-level': {
      const clStatus = asEnum(opts['status'], CLASSIFICATION_STATUS, 'status');
      return client.pages.getClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        clStatus !== undefined ? { status: clStatus } : undefined,
      );
    }
    case 'update-classification-level': {
      const pageStatus =
        asEnum(opts['status'], PAGE_CLASSIFICATION_STATUSES, 'status') ?? 'current';
      await client.pages.updateClassificationLevel(requireArg(cmd.positionalArgs[0], 'page ID'), {
        id: requireOpt(opts['level-id'], '--level-id'),
        status: pageStatus,
      });
      return { updated: true };
    }
    case 'reset-classification-level': {
      const pageStatus =
        asEnum(opts['status'], PAGE_CLASSIFICATION_STATUSES, 'status') ?? 'current';
      await client.pages.resetClassificationLevel(requireArg(cmd.positionalArgs[0], 'page ID'), {
        status: pageStatus,
      });
      return { reset: true };
    }

    // ── custom content (B174) ─────────────────────────────────────────────
    case 'custom-content': {
      const ccSort = asEnum(opts['sort'], CUSTOM_CONTENT_SORT_ORDERS, 'sort');
      const ccBodyFormat = asEnum(opts['body-format'], CUSTOM_CONTENT_BODY_FORMATS, 'body-format');
      return client.pages.listCustomContent(requireArg(cmd.positionalArgs[0], 'page ID'), {
        type: requireOpt(opts['type'], '--type'),
        ...(ccSort !== undefined ? { sort: ccSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
        ...(ccBodyFormat !== undefined ? { 'body-format': ccBodyFormat } : {}),
      });
    }

    // ── likes (B177-B178) ─────────────────────────────────────────────────
    case 'likes-count':
      return client.pages.getLikeCount(requireArg(cmd.positionalArgs[0], 'page ID'));
    case 'likes-users':
      return client.pages.listLikeUsers(requireArg(cmd.positionalArgs[0], 'page ID'), {
        cursor: asString(opts['cursor']),
        limit: asNonNegativeInt(opts['limit'], '--limit'),
      });

    // ── operations (B179) ─────────────────────────────────────────────────
    case 'operations':
      return client.pages.getOperations(requireArg(cmd.positionalArgs[0], 'page ID'));

    // ── redact (B180) ─────────────────────────────────────────────────────
    case 'redact': {
      // Body shape is non-trivial (`RedactPageData`), so the CLI accepts the
      // full payload as a single JSON value through `--value`. Mirrors the
      // blog-posts redact dispatch — convenience overrides `--created-at` /
      // `--clean-history` (including an explicit `--clean-history false`)
      // merge into the parsed `--value` payload and win over its matching
      // top-level keys.
      const rawPayload = requireOpt(opts['value'], '--value');
      const parsed = parseJsonValue(rawPayload);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('--value must be a JSON object describing the RedactPageData payload');
      }
      const payload: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
      if (typeof opts['created-at'] === 'string') {
        payload['createdAt'] = opts['created-at'];
      }
      if (typeof opts['clean-history'] === 'boolean') {
        payload['cleanHistory'] = opts['clean-history'];
      }
      if (typeof payload['createdAt'] !== 'string' || payload['createdAt'].length === 0) {
        throw new Error(
          '--value must include a "createdAt" timestamp (or supply --created-at on the command line)',
        );
      }
      return client.pages.redact(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        payload as unknown as Parameters<typeof client.pages.redact>[1],
      );
    }

    // ── title (B181) ──────────────────────────────────────────────────────
    case 'update-title': {
      const titleStatus = asEnum(opts['status'], PAGE_TITLE_STATUSES, 'status') ?? 'current';
      return client.pages.updateTitle(requireArg(cmd.positionalArgs[0], 'page ID'), {
        status: titleStatus,
        title: requireOpt(opts['title'], '--title'),
      });
    }

    // ── content properties (B182-B187, CLI+skill for B184-B187) ────────────
    case 'list-properties':
      return client.pages.listProperties(requireArg(cmd.positionalArgs[0], 'page ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.pages.createProperty(requireArg(cmd.positionalArgs[0], 'page ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.pages.getProperty(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const propVersionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.pages.updateProperty(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(propVersionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.pages.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── versions (B188 single version — CLI+skill only) ───────────────────
    case 'version': {
      const singleVerNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.versions.getForPage(requireArg(cmd.positionalArgs[0], 'page ID'), singleVerNum);
    }

    // ── B1020: versions list ──────────────────────────────────────────────
    case 'versions': {
      const versionSort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      const versionBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.versions.listForPage(requireArg(cmd.positionalArgs[0], 'page ID'), {
        ...(versionBodyFormat !== undefined ? { 'body-format': versionBodyFormat } : {}),
        ...(versionSort !== undefined ? { sort: versionSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── B1019: footer / inline comments ──────────────────────────────────
    case 'footer-comments': {
      const fcSort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const fcBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      const fcStatus = asEnumArray(opts['status'], PAGE_COMMENT_STATUSES, 'status');
      return client.pages.listFooterComments(requireArg(cmd.positionalArgs[0], 'page ID'), {
        ...(fcBodyFormat !== undefined ? { 'body-format': fcBodyFormat } : {}),
        ...(fcStatus !== undefined ? { status: fcStatus } : {}),
        ...(fcSort !== undefined ? { sort: fcSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'inline-comments': {
      const icSort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const icBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      const icStatus = asEnumArray(opts['status'], PAGE_COMMENT_STATUSES, 'status');
      const icResolution = asEnumArray(
        opts['resolution-status'],
        INLINE_COMMENT_RESOLUTION_STATUSES,
        'resolution-status',
      );
      return client.pages.listInlineComments(requireArg(cmd.positionalArgs[0], 'page ID'), {
        ...(icBodyFormat !== undefined ? { 'body-format': icBodyFormat } : {}),
        ...(icStatus !== undefined ? { status: icStatus } : {}),
        ...(icResolution !== undefined ? { 'resolution-status': icResolution } : {}),
        ...(icSort !== undefined ? { sort: icSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── attachments upload (B893 — CLI+skill only) ────────────────────────
    case 'upload-attachment': {
      // Uses the existing `AttachmentsResource.upload(pageId, filename, blob, mime?)`
      // SDK method. The CLI reads the file from disk so callers don't have to
      // hand-roll a Blob — `--file <path>` is required, `--filename` overrides
      // the on-disk name when supplied, and `--media-type` overrides the
      // server-side MIME sniffing.
      const filePath = requireOpt(opts['file'], '--file');
      const { readFile } = await import('node:fs/promises');
      const { basename } = await import('node:path');
      const buffer = await readFile(filePath);
      const filename = asString(opts['filename']) ?? basename(filePath);
      const mimeType = asString(opts['media-type']);
      const blob = new Blob([new Uint8Array(buffer)]);
      return client.attachments.upload(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        filename,
        blob,
        mimeType,
      );
    }

    // ── restriction state & direct permissions ──────────────────────────────

    case 'get-restriction-state':
      return client.pages.getRestrictionState(requireArg(cmd.positionalArgs[0], 'page ID'));
    case 'set-restriction-state':
      return client.pages.setRestrictionState(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        { state: requireEnum(opts['state'], CONTENT_RESTRICTION_STATES, '--state') },
        selfLockoutParams(opts),
      );
    case 'list-permissions':
      return client.pages.listPermissions(requireArg(cmd.positionalArgs[0], 'page ID'), {
        ...permissionFilterParams(opts),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'add-permissions':
      return client.pages.addPermissions(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'set-permissions':
      return client.pages.setPermissions(
        requireArg(cmd.positionalArgs[0], 'page ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'delete-permissions':
      await client.pages.deletePermissions(requireArg(cmd.positionalArgs[0], 'page ID'), {
        ...permissionFilterParams(opts),
        ...selfLockoutParams(opts),
      });
      return { deleted: true };

    default:
      throw new Error(
        `Unknown pages action: ${cmd.action}. Actions: list, get, create, update, delete, ancestors, descendants, direct-children, children, get-classification-level, update-classification-level, reset-classification-level, custom-content, likes-count, likes-users, operations, redact, update-title, list-properties, create-property, get-property, update-property, delete-property, version, versions, footer-comments, inline-comments, upload-attachment, get-restriction-state, set-restriction-state, list-permissions, add-permissions, set-permissions, delete-permissions`,
      );
  }
}

async function executeSpaces(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const type = asEnum(opts['type'], SPACE_TYPES, 'type');
      const status = asEnum(opts['status'], SPACE_STATUSES, 'status');
      const sort = asEnum(opts['sort'], SPACE_SORT_ORDERS, 'sort');
      const descriptionFormat = asEnum(
        opts['description-format'],
        SPACE_DESCRIPTION_FORMATS,
        'description-format',
      );
      return client.spaces.list({
        ids: parseCsvIdList(asString(opts['ids']), '--ids'),
        keys: parseCsvList(asString(opts['keys'])),
        ...(type !== undefined ? { type } : {}),
        ...(status !== undefined ? { status } : {}),
        labels: parseCsvList(asString(opts['labels'])),
        'favorited-by': asString(opts['favorited-by']),
        'not-favorited-by': asString(opts['not-favorited-by']),
        ...(sort !== undefined ? { sort } : {}),
        ...(descriptionFormat !== undefined ? { 'description-format': descriptionFormat } : {}),
        'include-icon': opts['include-icon'] === true ? true : undefined,
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'get': {
      const spaceId = requireArg(cmd.positionalArgs[0], 'space ID');
      const params = buildGetSpaceParams(opts);
      return params !== undefined ? client.spaces.get(spaceId, params) : client.spaces.get(spaceId);
    }

    // ── lifecycle (B196) ──────────────────────────────────────────────────
    case 'create': {
      const description = asString(opts['description']);
      const copyFrom = asPositiveInt(
        opts['copy-space-access-configuration'],
        '--copy-space-access-configuration',
      );
      // The spec note on `description.representation` says: "only the 'plain'
      // representation is currently supported." We surface `--description` as
      // a plain string and fix `representation: 'plain'` here rather than
      // exposing an unsupported knob through the CLI surface.
      // `--value` carries the optional role-assignment grant set: the same
      // JSON array as `spaces set-role-assignments --value`.
      const rawRoleAssignments = asString(opts['value']);
      const roleAssignments =
        rawRoleAssignments === undefined ? undefined : parseRoleAssignments(rawRoleAssignments);
      const data: Partial<CreateSpaceData> & { name: string } = {
        name: requireOpt(opts['name'], '--name'),
        ...(typeof opts['key'] === 'string' ? { key: opts['key'] } : {}),
        ...(typeof opts['alias'] === 'string' ? { alias: opts['alias'] } : {}),
        ...(description !== undefined
          ? { description: { value: description, representation: 'plain' } }
          : {}),
        ...(opts['private'] === true ? { createPrivateSpace: true } : {}),
        ...(typeof opts['template-key'] === 'string' ? { templateKey: opts['template-key'] } : {}),
        ...(copyFrom !== undefined ? { copySpaceAccessConfiguration: copyFrom } : {}),
        ...(roleAssignments !== undefined
          ? { roleAssignments: roleAssignments as CreateSpaceData['roleAssignments'] }
          : {}),
      };
      return client.spaces.create(data);
    }

    // ── blog posts in space (B197) ────────────────────────────────────────
    case 'blog-posts': {
      const bpSort = asEnum(opts['sort'], BLOG_POST_SORT_ORDERS, 'sort');
      const bpStatus = asEnumArray(opts['status'], SPACE_BLOG_POST_STATUSES, 'status');
      const bpBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.spaces.listBlogPosts(requireArg(cmd.positionalArgs[0], 'space ID'), {
        ...(bpSort !== undefined ? { sort: bpSort } : {}),
        ...(bpStatus !== undefined ? { status: bpStatus } : {}),
        title: asString(opts['title']),
        ...(bpBodyFormat !== undefined ? { 'body-format': bpBodyFormat } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── default classification level (B198-B200) ──────────────────────────
    case 'get-default-classification-level':
      return client.spaces.getDefaultClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'space ID'),
      );
    case 'update-default-classification-level':
      await client.spaces.updateDefaultClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'space ID'),
        { id: requireOpt(opts['level-id'], '--level-id') },
      );
      return { updated: true };
    case 'delete-default-classification-level':
      await client.spaces.deleteDefaultClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'space ID'),
      );
      return { deleted: true };

    // ── content labels (B201) ─────────────────────────────────────────────
    case 'content-labels': {
      const clSort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const clPrefix = asEnum(opts['prefix'], SPACE_CONTENT_LABEL_PREFIXES, 'prefix');
      return client.spaces.listContentLabels(requireArg(cmd.positionalArgs[0], 'space ID'), {
        ...(clPrefix !== undefined ? { prefix: clPrefix } : {}),
        ...(clSort !== undefined ? { sort: clSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── custom content in space (B202) ────────────────────────────────────
    case 'custom-content': {
      const ccBodyFormat = asEnum(opts['body-format'], CUSTOM_CONTENT_BODY_FORMATS, 'body-format');
      return client.spaces.listCustomContent(requireArg(cmd.positionalArgs[0], 'space ID'), {
        type: requireOpt(opts['type'], '--type'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
        ...(ccBodyFormat !== undefined ? { 'body-format': ccBodyFormat } : {}),
      });
    }

    // ── labels on space entity (B203 — CLI+skill only) ────────────────────
    case 'labels': {
      const lblSort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const lblPrefix = asEnum(opts['prefix'], SPACE_CONTENT_LABEL_PREFIXES, 'prefix');
      return client.spaces.listLabels(requireArg(cmd.positionalArgs[0], 'space ID'), {
        ...(lblPrefix !== undefined ? { prefix: lblPrefix } : {}),
        ...(lblSort !== undefined ? { sort: lblSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── operations (B204) ─────────────────────────────────────────────────
    case 'operations':
      return client.spaces.getOperations(requireArg(cmd.positionalArgs[0], 'space ID'));

    // ── pages in space (B205) ─────────────────────────────────────────────
    case 'pages': {
      const pgSort = asEnum(opts['sort'], PAGE_SORT_ORDERS, 'sort');
      const pgDepth = asEnum(opts['depth'], SPACE_PAGE_DEPTHS, 'depth');
      const pgStatus = asEnumArray(opts['status'], SPACE_PAGE_STATUSES, 'status');
      const pgBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.spaces.listPages(requireArg(cmd.positionalArgs[0], 'space ID'), {
        ...(pgDepth !== undefined ? { depth: pgDepth } : {}),
        ...(pgSort !== undefined ? { sort: pgSort } : {}),
        ...(pgStatus !== undefined ? { status: pgStatus } : {}),
        title: asString(opts['title']),
        ...(pgBodyFormat !== undefined ? { 'body-format': pgBodyFormat } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── permission assignments (B206) ─────────────────────────────────────
    case 'permissions':
      return client.spaces.listPermissions(requireArg(cmd.positionalArgs[0], 'space ID'), {
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });

    // ── role assignments (B207-B208) ──────────────────────────────────────
    case 'role-assignments': {
      // The spec types `role-type` as an open string (SYSTEM, CUSTOM or tenant-defined).
      const raRoleType = trimmedFilter(opts, 'role-type');
      const raPrincipalType = asEnum(
        opts['principal-type'],
        SPACE_ROLE_PRINCIPAL_TYPES,
        'principal-type',
      );
      return client.spaces.listRoleAssignments(requireArg(cmd.positionalArgs[0], 'space ID'), {
        'role-id': asString(opts['role-id']),
        ...(raRoleType !== undefined ? { 'role-type': raRoleType } : {}),
        'principal-id': asString(opts['principal-id']),
        ...(raPrincipalType !== undefined ? { 'principal-type': raPrincipalType } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'set-role-assignments': {
      // The wire format is a JSON array of `{ principal, roleId }` entries.
      // The CLI accepts the array verbatim through `--value` (same JSON-or-fall-back
      // semantics as `blog-posts redact` and `app upsert-property`).
      // The server returns 200 with a `MultiEntityResult<SpaceRoleAssignment>`
      // envelope — the confirmed, normalised assignment set after the replace.
      // We surface the body verbatim so callers can diff request vs response
      // and detect server-side principal/role canonicalisation.
      const parsed = parseRoleAssignments(requireOpt(opts['value'], '--value'));
      return client.spaces.setRoleAssignments(
        requireArg(cmd.positionalArgs[0], 'space ID'),
        parsed as Parameters<typeof client.spaces.setRoleAssignments>[1],
      );
    }

    // ── space properties (B209-B213) ──────────────────────────────────────
    case 'list-properties': {
      // GET /spaces/{space-id}/properties defines no `sort` parameter.
      if (opts['sort'] !== undefined) {
        throw new Error(
          '--sort is not supported by spaces list-properties (the API defines no sort for space properties)',
        );
      }
      return client.spaces.listProperties(requireArg(cmd.positionalArgs[0], 'space ID'), {
        key: asString(opts['key']),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'create-property':
      return client.spaces.createProperty(requireArg(cmd.positionalArgs[0], 'space ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.spaces.getProperty(
        requireArg(cmd.positionalArgs[0], 'space ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.spaces.updateProperty(
        requireArg(cmd.positionalArgs[0], 'space ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(versionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.spaces.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'space ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    default:
      throw new Error(
        `Unknown spaces action: ${cmd.action}. Actions: list, get, create, blog-posts, get-default-classification-level, update-default-classification-level, delete-default-classification-level, content-labels, custom-content, labels, operations, pages, permissions, role-assignments, set-role-assignments, list-properties, create-property, get-property, update-property, delete-property`,
      );
  }
}

async function executeBlogPosts(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const bpListSort = asEnum(opts['sort'], BLOG_POST_SORT_ORDERS, 'sort');
      const bpListBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      const bpListStatus = asEnumArray(opts['status'], SPACE_BLOG_POST_STATUSES, 'status');
      const bpListId = parseCsvIdList(asString(opts['id']), '--id');
      return client.blogPosts.list({
        ...(bpListId !== undefined ? { id: bpListId } : {}),
        spaceId: singleSpaceId(opts),
        title: asString(opts['title']),
        ...(bpListStatus !== undefined ? { status: bpListStatus } : {}),
        ...(bpListBodyFormat !== undefined ? { 'body-format': bpListBodyFormat } : {}),
        ...(bpListSort !== undefined ? { sort: bpListSort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'get': {
      const getBlogId = requireArg(cmd.positionalArgs[0], 'blog post ID');
      const getParams = buildGetBlogPostParams(opts);
      return getParams !== undefined
        ? client.blogPosts.get(getBlogId, getParams)
        : client.blogPosts.get(getBlogId);
    }
    case 'create': {
      // Spec: title is required for a current post, optional for a draft.
      const status = asEnum(opts['status'], PAGE_CREATE_STATUSES, 'status');
      const title = asString(opts['title']);
      const body = makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS);
      const createdAt = asString(opts['created-at']);
      const common = {
        spaceId: requireOpt(opts['space-id'], '--space-id'),
        ...(body !== undefined ? { body } : {}),
        ...(createdAt !== undefined ? { createdAt } : {}),
      };
      return client.blogPosts.create(
        status === 'draft'
          ? { ...common, status, ...(title !== undefined ? { title } : {}) }
          : {
              ...common,
              ...(status !== undefined ? { status } : {}),
              title: requireOpt(title, '--title'),
            },
        { private: opts['private'] === true ? true : undefined },
      );
    }
    case 'update': {
      const blogId = requireArg(cmd.positionalArgs[0], 'blog post ID');
      const blogVersionNum = requirePositiveInt(opts['version-number'], '--version-number');
      // `body` is required by the spec (BlogPostUpdateRequest required array).
      const blogBody = requireBody(makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS));
      const createdAt = asString(opts['created-at']);
      return client.blogPosts.update(blogId, {
        id: blogId,
        title: requireOpt(opts['title'], '--title'),
        status: asEnum(opts['status'], PAGE_CREATE_STATUSES, 'status') ?? 'current',
        version: versionData(blogVersionNum, opts),
        body: blogBody,
        ...(createdAt !== undefined ? { createdAt } : {}),
      });
    }
    case 'delete':
      await client.blogPosts.delete(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        purge: opts['purge'] === true ? true : undefined,
        draft: opts['draft'] === true ? true : undefined,
      });
      return { deleted: true };

    // ── content properties (B066-B070) ────────────────────────────────────
    case 'list-properties':
      return client.blogPosts.listProperties(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.blogPosts.createProperty(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.blogPosts.getProperty(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const propVersionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.blogPosts.updateProperty(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(propVersionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.blogPosts.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── attachments (B072) ────────────────────────────────────────────────
    case 'attachments': {
      const attSort = asEnum(opts['sort'], ATTACHMENT_SORT_ORDERS, 'sort');
      const attStatus = asEnumArray(opts['status'], ATTACHMENT_STATUSES, 'status');
      return client.blogPosts.listAttachments(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...(attSort !== undefined ? { sort: attSort } : {}),
        ...(attStatus !== undefined ? { status: attStatus } : {}),
        cursor: asString(opts['cursor']),
        mediaType: asString(opts['media-type']),
        filename: asString(opts['filename']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── classification level (B073-B075) ──────────────────────────────────
    case 'get-classification-level': {
      const clStatus = asEnum(opts['status'], CLASSIFICATION_STATUS, 'status');
      return client.blogPosts.getClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        clStatus !== undefined ? { status: clStatus } : undefined,
      );
    }
    case 'update-classification-level':
      await client.blogPosts.updateClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        {
          id: requireOpt(opts['level-id'], '--level-id'),
          status: asEnum(opts['status'], PAGE_CLASSIFICATION_STATUSES, 'status') ?? 'current',
        },
      );
      return { updated: true };
    case 'reset-classification-level':
      await client.blogPosts.resetClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        { status: asEnum(opts['status'], PAGE_CLASSIFICATION_STATUSES, 'status') ?? 'current' },
      );
      return { reset: true };

    // ── custom content (B076) ─────────────────────────────────────────────
    case 'custom-content': {
      const ccSort = asEnum(opts['sort'], CUSTOM_CONTENT_SORT_ORDERS, 'sort');
      const ccBodyFormat = asEnum(opts['body-format'], CUSTOM_CONTENT_BODY_FORMATS, 'body-format');
      return client.blogPosts.listCustomContent(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        type: requireOpt(opts['type'], '--type'),
        ...(ccSort !== undefined ? { sort: ccSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
        ...(ccBodyFormat !== undefined ? { 'body-format': ccBodyFormat } : {}),
      });
    }

    // ── footer / inline comments (B077-B078) ──────────────────────────────
    case 'footer-comments': {
      const fcSort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const fcBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      const fcStatus = asEnumArray(opts['status'], COMMENT_STATUSES, 'status');
      return client.blogPosts.listFooterComments(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        {
          ...(fcBodyFormat !== undefined ? { 'body-format': fcBodyFormat } : {}),
          ...(fcStatus !== undefined ? { status: fcStatus } : {}),
          ...(fcSort !== undefined ? { sort: fcSort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }
    case 'inline-comments': {
      const icSort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const icBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      const icStatus = asEnumArray(opts['status'], COMMENT_STATUSES, 'status');
      const icResolution = asEnumArray(
        opts['resolution-status'],
        INLINE_COMMENT_RESOLUTION_STATUSES,
        'resolution-status',
      );
      return client.blogPosts.listInlineComments(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        {
          ...(icBodyFormat !== undefined ? { 'body-format': icBodyFormat } : {}),
          ...(icStatus !== undefined ? { status: icStatus } : {}),
          ...(icResolution !== undefined ? { 'resolution-status': icResolution } : {}),
          ...(icSort !== undefined ? { sort: icSort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }

    // ── labels (B079, CLI+skill only — SDK method already shipped) ────────
    case 'labels': {
      const lblSort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const lblPrefix = asEnum(opts['prefix'], LABEL_PREFIXES, 'prefix');
      return client.blogPosts.listLabels(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...(lblPrefix !== undefined ? { prefix: lblPrefix } : {}),
        ...(lblSort !== undefined ? { sort: lblSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }

    // ── likes (B080-B081) ─────────────────────────────────────────────────
    case 'likes-count':
      return client.blogPosts.getLikeCount(requireArg(cmd.positionalArgs[0], 'blog post ID'));
    case 'likes-users':
      return client.blogPosts.listLikeUsers(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        cursor: asString(opts['cursor']),
        limit: asNonNegativeInt(opts['limit'], '--limit'),
      });

    // ── operations (B082) ─────────────────────────────────────────────────
    case 'operations':
      return client.blogPosts.getOperations(requireArg(cmd.positionalArgs[0], 'blog post ID'));

    // ── redact (B083) ─────────────────────────────────────────────────────
    case 'redact': {
      // Body shape is non-trivial (`RedactBlogPostData`), so the CLI accepts
      // the full payload as a single JSON value through `--value`. The
      // parser falls back to a string if the input isn't valid JSON, mirroring
      // `app upsert-property` / `*-property` semantics.
      const rawPayload = requireOpt(opts['value'], '--value');
      const parsed = parseJsonValue(rawPayload);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('--value must be a JSON object describing the RedactBlogPostData payload');
      }
      // Merge convenience overrides BEFORE the required-field check so the
      // user can satisfy `createdAt` via either `--value` or `--created-at`.
      // The router declares both `--clean-history` (boolean) and `--created-at`
      // (string) — overrides win over `--value` when both are present, which
      // matches CLI norms ("more specific flag wins"); an explicit
      // `--clean-history false` therefore clears a `cleanHistory: true` body.
      const payload: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
      if (typeof opts['created-at'] === 'string') {
        payload['createdAt'] = opts['created-at'];
      }
      if (typeof opts['clean-history'] === 'boolean') {
        payload['cleanHistory'] = opts['clean-history'];
      }
      // `createdAt` is required by the spec; fail fast at the CLI boundary
      // with a clear message instead of round-tripping to the server.
      if (typeof payload['createdAt'] !== 'string' || payload['createdAt'].length === 0) {
        throw new Error(
          '--value must include a "createdAt" timestamp (or supply --created-at on the command line)',
        );
      }
      return client.blogPosts.redact(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        payload as unknown as Parameters<typeof client.blogPosts.redact>[1],
      );
    }

    // ── versions (B084 list, B071 single — CLI+skill only) ────────────────
    case 'versions': {
      const verSort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      const verBodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.blogPosts.listVersions(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...(verBodyFormat !== undefined ? { 'body-format': verBodyFormat } : {}),
        ...(verSort !== undefined ? { sort: verSort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'version': {
      const singleVerNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.versions.getForBlogPost(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        singleVerNum,
      );
    }

    // ── restriction state & direct permissions ──────────────────────────────

    case 'get-restriction-state':
      return client.blogPosts.getRestrictionState(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
      );
    case 'set-restriction-state':
      return client.blogPosts.setRestrictionState(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        { state: requireEnum(opts['state'], CONTENT_RESTRICTION_STATES, '--state') },
        selfLockoutParams(opts),
      );
    case 'list-permissions':
      return client.blogPosts.listPermissions(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...permissionFilterParams(opts),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'add-permissions':
      return client.blogPosts.addPermissions(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'set-permissions':
      return client.blogPosts.setPermissions(
        requireArg(cmd.positionalArgs[0], 'blog post ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'delete-permissions':
      await client.blogPosts.deletePermissions(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...permissionFilterParams(opts),
        ...selfLockoutParams(opts),
      });
      return { deleted: true };

    default:
      throw new Error(
        `Unknown blog-posts action: ${cmd.action}. Actions: list, get, create, update, delete, list-properties, create-property, get-property, update-property, delete-property, attachments, get-classification-level, update-classification-level, reset-classification-level, custom-content, footer-comments, inline-comments, labels, likes-count, likes-users, operations, redact, versions, version, get-restriction-state, set-restriction-state, list-permissions, add-permissions, set-permissions, delete-permissions`,
      );
  }
}

async function executeComments(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;
  const commentType = asEnum(opts['comment-type'], COMMENT_TYPES, 'comment-type') ?? 'footer';

  switch (cmd.action) {
    case 'list': {
      const commentPageId = requireOpt(opts['page-id'], '--page-id');
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const status = asEnumArray(opts['status'], PAGE_COMMENT_STATUSES, 'status');
      const resolution = asEnumArray(
        opts['resolution-status'],
        INLINE_COMMENT_RESOLUTION_STATUSES,
        'resolution-status',
      );
      const commentListParams = {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        'body-format': asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format'),
        ...(sort !== undefined ? { sort } : {}),
        ...(status !== undefined ? { status } : {}),
      };
      if (commentType === 'inline') {
        return client.comments.listInline(commentPageId, {
          ...commentListParams,
          ...(resolution !== undefined ? { 'resolution-status': resolution } : {}),
        });
      }
      if (resolution !== undefined) {
        throw new Error(
          '--resolution-status applies only to inline comments (--comment-type inline)',
        );
      }
      return client.comments.listFooter(commentPageId, commentListParams);
    }
    case 'get': {
      const commentId = requireArg(cmd.positionalArgs[0], 'comment ID');
      const bodyFormat = asEnum(opts['body-format'], PAGE_BODY_REPRESENTATIONS, 'body-format');
      const getParams = {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        version: asPositiveInt(opts['version-number'], '--version-number'),
        'include-properties': opts['include-properties'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-likes': opts['include-likes'] === true ? true : undefined,
        'include-versions': opts['include-versions'] === true ? true : undefined,
        'include-version': includeVersionFlag(opts),
      };
      return commentType === 'inline'
        ? client.comments.getInline(commentId, getParams)
        : client.comments.getFooter(commentId, getParams);
    }
    case 'create': {
      const commentPageId2 = asString(opts['page-id']);
      const commentBlogPostId = asString(opts['blog-post-id']);
      // Spec: attachmentId/customContentId exist only on the footer-comment body.
      const attachmentId = asString(opts['attachment-id']);
      const customContentId = asString(opts['custom-content-id']);
      const parentCommentId = asString(opts['parent-comment-id']);
      const isReply = parentCommentId !== undefined;
      if (
        commentType === 'inline' &&
        (attachmentId !== undefined || customContentId !== undefined)
      ) {
        throw new Error('--attachment-id and --custom-content-id apply only to footer comments');
      }
      const containers = [commentPageId2, commentBlogPostId, attachmentId, customContentId].filter(
        (id) => id !== undefined,
      ).length;
      const containerFlags =
        commentType === 'inline'
          ? '--page-id or --blog-post-id'
          : '--page-id, --blog-post-id, --attachment-id or --custom-content-id';
      if (isReply && containers > 0) {
        // Spec: a reply's container comes from its parent comment.
        throw new Error(`--parent-comment-id (a reply) cannot be combined with ${containerFlags}`);
      }
      if (!isReply && containers === 0) {
        throw new Error(
          `One of ${containerFlags} (or --parent-comment-id for a reply) is required`,
        );
      }
      if (containers > 1) {
        throw new Error(`Specify only one of ${containerFlags}`);
      }
      // Spec: inlineCommentProperties is required for a top-level inline
      // comment (it anchors the highlighted text) and only applies there.
      const textSelection = asString(opts['text-selection']);
      const textSelectionMatchCount = asPositiveInt(
        opts['text-selection-match-count'],
        '--text-selection-match-count',
      );
      const textSelectionMatchIndex = asNonNegativeInt(
        opts['text-selection-match-index'],
        '--text-selection-match-index',
      );
      let inlineCommentProperties:
        | {
            textSelection: string;
            textSelectionMatchCount: number;
            textSelectionMatchIndex: number;
          }
        | undefined;
      if (commentType === 'inline' && !isReply) {
        if (
          textSelection === undefined ||
          textSelectionMatchCount === undefined ||
          textSelectionMatchIndex === undefined
        ) {
          throw new Error(
            'A top-level inline comment requires --text-selection, --text-selection-match-count and --text-selection-match-index',
          );
        }
        if (textSelectionMatchCount <= textSelectionMatchIndex) {
          throw new Error(
            '--text-selection-match-count must be greater than --text-selection-match-index',
          );
        }
        inlineCommentProperties = {
          textSelection,
          textSelectionMatchCount,
          textSelectionMatchIndex,
        };
      } else if (
        textSelection !== undefined ||
        textSelectionMatchCount !== undefined ||
        textSelectionMatchIndex !== undefined
      ) {
        throw new Error(
          '--text-selection* flags apply only to a top-level inline comment (--comment-type inline without --parent-comment-id)',
        );
      }
      const payload = {
        ...(commentPageId2 !== undefined ? { pageId: commentPageId2 } : {}),
        ...(commentBlogPostId !== undefined ? { blogPostId: commentBlogPostId } : {}),
        ...(parentCommentId !== undefined ? { parentCommentId } : {}),
        body: requireBody(makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS)),
      };
      return commentType === 'inline'
        ? client.comments.createInline({
            ...payload,
            ...(inlineCommentProperties !== undefined && { inlineCommentProperties }),
          })
        : client.comments.createFooter({
            ...payload,
            ...(attachmentId !== undefined && { attachmentId }),
            ...(customContentId !== undefined && { customContentId }),
          });
    }
    case 'delete':
      if (commentType === 'inline') {
        await client.comments.deleteInline(requireArg(cmd.positionalArgs[0], 'comment ID'));
      } else {
        await client.comments.deleteFooter(requireArg(cmd.positionalArgs[0], 'comment ID'));
      }
      return { deleted: true };
    case 'update': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      const body = requireBody(makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS));
      const version = versionData(versionNum, opts);
      if (commentType === 'inline') {
        if (opts['resolved'] === true && opts['no-resolved'] === true) {
          throw new Error('Cannot specify both --resolved and --no-resolved');
        }
        const resolved =
          opts['resolved'] === true ? true : opts['no-resolved'] === true ? false : undefined;
        return client.comments.updateInline(requireArg(cmd.positionalArgs[0], 'comment ID'), {
          version,
          body,
          ...(resolved !== undefined && { resolved }),
        });
      }
      if (opts['resolved'] !== undefined || opts['no-resolved'] !== undefined) {
        throw new Error('--resolved applies only to inline comments (--comment-type inline)');
      }
      return client.comments.updateFooter(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        version,
        body,
      });
    }
    case 'list-properties':
      return client.comments.listProperties(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.comments.createProperty(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.comments.getProperty(
        requireArg(cmd.positionalArgs[0], 'comment ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.comments.updateProperty(
        requireArg(cmd.positionalArgs[0], 'comment ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(versionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.comments.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'comment ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };
    default:
      throw new Error(
        `Unknown comments action: ${cmd.action}. Actions: list, get, create, update, delete, list-properties, create-property, get-property, update-property, delete-property`,
      );
  }
}

async function executeAttachments(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const sort = asEnum(opts['sort'], ATTACHMENT_SORT_ORDERS, 'sort');
      const status = parseAttachmentStatuses(asString(opts['status']));
      return client.attachments.listForPage(requireOpt(opts['page-id'], '--page-id'), {
        ...(sort !== undefined ? { sort } : {}),
        ...(status !== undefined ? { status } : {}),
        mediaType: asString(opts['media-type']),
        filename: asString(opts['filename']),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'list-all': {
      const sort = asEnum(opts['sort'], ATTACHMENT_SORT_ORDERS, 'sort');
      const status = parseAttachmentStatuses(asString(opts['status']));
      return client.attachments.list({
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        ...(status !== undefined ? { status } : {}),
        mediaType: asString(opts['media-type']),
        filename: asString(opts['filename']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'get':
      return client.attachments.get(requireArg(cmd.positionalArgs[0], 'attachment ID'), {
        version: asPositiveInt(opts['version-number'], '--version-number'),
        'include-labels': opts['include-labels'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-versions': opts['include-versions'] === true ? true : undefined,
        'include-version': includeVersionFlag(opts),
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
      });
    case 'delete': {
      const purge = opts['purge'] === true ? true : undefined;
      await client.attachments.delete(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        purge === undefined ? undefined : { purge },
      );
      return { deleted: true };
    }
    case 'list-properties':
      return client.attachments.listProperties(requireArg(cmd.positionalArgs[0], 'attachment ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.attachments.createProperty(requireArg(cmd.positionalArgs[0], 'attachment ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.attachments.getProperty(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.attachments.updateProperty(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(versionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.attachments.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };
    case 'versions': {
      const sort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      return client.attachments.listVersions(requireArg(cmd.positionalArgs[0], 'attachment ID'), {
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'get-version': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.attachments.getVersion(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        versionNum,
      );
    }
    case 'footer-comments': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.attachments.listFooterComments(
        requireArg(cmd.positionalArgs[0], 'attachment ID'),
        {
          ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
          ...(sort !== undefined ? { sort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
          version: asPositiveInt(opts['version-number'], '--version-number'),
        },
      );
    }
    case 'labels': {
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const prefix = asEnum(opts['prefix'], LABEL_PREFIXES, 'prefix');
      return client.attachments.listLabels(requireArg(cmd.positionalArgs[0], 'attachment ID'), {
        ...(prefix !== undefined ? { prefix } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'operations':
      return client.attachments.getOperations(requireArg(cmd.positionalArgs[0], 'attachment ID'));
    case 'thumbnail': {
      const attachmentId = requireArg(cmd.positionalArgs[0], 'attachment ID');
      const thumbnailParams = {
        version: asPositiveInt(opts['version-number'], '--version-number'),
        width: asPositiveInt(opts['width'], '--width'),
        height: asPositiveInt(opts['height'], '--height'),
      };
      // The thumbnail body is binary, so it never goes to stdout: `--file`
      // writes the bytes (refusing to overwrite unless `--force`, checked
      // before the download too), and the JSON confirmation reports the byte length.
      const file = asString(opts['file']);
      if (file === undefined) {
        const buffer = await client.attachments.downloadThumbnail(attachmentId, thumbnailParams);
        return { downloaded: true, byteLength: buffer.byteLength };
      }
      if (file.trim() === '') throw new Error('--file must not be empty');
      const { access, writeFile } = await import('node:fs/promises');
      const exists = await access(file).then(
        () => true,
        () => false,
      );
      if (exists && opts['force'] !== true) {
        throw new Error(`${file} already exists; pass --force to overwrite`);
      }
      const buffer = await client.attachments.downloadThumbnail(attachmentId, thumbnailParams);
      try {
        await writeFile(file, new Uint8Array(buffer), {
          flag: opts['force'] === true ? 'w' : 'wx',
        });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          throw new Error(`${file} already exists; pass --force to overwrite`, { cause: error });
        }
        throw error;
      }
      return { downloaded: true, byteLength: buffer.byteLength, file };
    }
    default:
      throw new Error(
        `Unknown attachments action: ${cmd.action}. Actions: list, list-all, get, delete, list-properties, create-property, get-property, update-property, delete-property, versions, get-version, footer-comments, labels, operations, thumbnail`,
      );
  }
}

/**
 * Parses the `--status` flag into a non-empty list of {@link AttachmentStatus} values. The flag
 * accepts a single value (`current`) or a comma-separated list (`current,archived`). The function
 * rejects unknown values with the standard `must be one of` error, so it agrees with the other
 * enum flags. It removes duplicate values, so the request never has `status=a,a`.
 */
function parseAttachmentStatuses(raw: string | undefined): readonly AttachmentStatus[] | undefined {
  if (raw === undefined) return undefined;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length === 0) return undefined;
  for (const part of parts) {
    if (!(ATTACHMENT_STATUSES as readonly string[]).includes(part)) {
      throw new Error(`--status must be one of: ${ATTACHMENT_STATUSES.join(', ')}, got: ${part}`);
    }
  }
  const deduped = Array.from(new Set(parts));
  return deduped as readonly AttachmentStatus[];
}

async function executeAdminKey(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'get':
      return client.adminKey.get();
    case 'create': {
      const durationRaw = opts['duration-minutes'];
      const durationInMinutes = asPositiveInt(durationRaw, '--duration-minutes');
      return client.adminKey.create(
        durationInMinutes !== undefined ? { durationInMinutes } : undefined,
      );
    }
    case 'delete':
      await client.adminKey.delete();
      return { deleted: true };
    default:
      throw new Error(`Unknown admin-key action: ${cmd.action}. Actions: get, create, delete`);
  }
}

async function executeLabels(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const prefix = asEnum(opts['prefix'], LABEL_PREFIXES, 'prefix');
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      return client.labels.listForPage(requireOpt(opts['page-id'], '--page-id'), {
        ...(prefix !== undefined ? { prefix } : {}),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'list-all': {
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      return client.labels.list({
        'label-id': parseCsvIdList(asString(opts['label-id']), '--label-id'),
        prefix: parseCsvList(asString(opts['prefix'])),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'attachments': {
      const sort = asEnum(opts['sort'], ATTACHMENT_SORT_ORDERS, 'sort');
      return client.labels.listAttachments(requireArg(cmd.positionalArgs[0], 'label ID'), {
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'blog-posts': {
      const sort = asEnum(opts['sort'], BLOG_POST_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.labels.listBlogPosts(requireArg(cmd.positionalArgs[0], 'label ID'), {
        'space-id': parseCsvIdList(asString(opts['space-id']), '--space-id'),
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'pages': {
      const sort = asEnum(opts['sort'], PAGE_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.labels.listPages(requireArg(cmd.positionalArgs[0], 'label ID'), {
        'space-id': parseCsvIdList(asString(opts['space-id']), '--space-id'),
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }

    // ── B1018: list labels FOR a space / blog post ────────────────────────
    case 'list-for-space': {
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      // GET /spaces/{id}/labels allows only my|team (unlike the content label lists).
      const prefix = asEnum(opts['prefix'], SPACE_CONTENT_LABEL_PREFIXES, 'prefix');
      return client.labels.listForSpace(requireArg(cmd.positionalArgs[0], 'space ID'), {
        ...(prefix !== undefined ? { prefix } : {}),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'list-for-blog-post': {
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const prefix = asEnum(opts['prefix'], LABEL_PREFIXES, 'prefix');
      return client.labels.listForBlogPost(requireArg(cmd.positionalArgs[0], 'blog post ID'), {
        ...(prefix !== undefined ? { prefix } : {}),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }

    default:
      throw new Error(
        `Unknown labels action: ${cmd.action}. Actions: list, list-all, attachments, blog-posts, pages, list-for-space, list-for-blog-post`,
      );
  }
}

async function executeApp(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list-properties':
      return client.app.listProperties({
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    case 'get-property':
      return client.app.getProperty(requireArg(cmd.positionalArgs[0], 'property key'));
    case 'upsert-property': {
      const propertyKey = requireArg(cmd.positionalArgs[0], 'property key');
      const rawValue = requireOpt(opts['value'], '--value');
      await client.app.upsertProperty(propertyKey, { value: parseJsonValue(rawValue) });
      return { upserted: true };
    }
    case 'delete-property':
      await client.app.deleteProperty(requireArg(cmd.positionalArgs[0], 'property key'));
      return { deleted: true };
    default:
      throw new Error(
        `Unknown app action: ${cmd.action}. Actions: list-properties, get-property, upsert-property, delete-property`,
      );
  }
}

/**
 * Parses `--value` from the CLI as JSON if it is valid JSON. If not, the function returns the raw
 * string. Confluence app properties accept all JSON values, so the recommended input is JSON (for
 * example `--value '{"enabled":true}'`). A bare unquoted string such as `--value hello` stays the
 * string `"hello"`.
 */
function parseJsonValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

async function executeClassificationLevels(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  switch (cmd.action) {
    case 'list':
      return client.classificationLevels.list();
    default:
      throw new Error(`Unknown classification-levels action: ${cmd.action}. Actions: list`);
  }
}

async function executeContent(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  switch (cmd.action) {
    case 'convert-ids-to-types': {
      const idsRaw = requireOpt(cmd.options['ids'], '--ids');
      const contentIds = parseContentIds(idsRaw);
      return client.content.convertIdsToTypes({ contentIds });
    }
    default:
      throw new Error(`Unknown content action: ${cmd.action}. Actions: convert-ids-to-types`);
  }
}

/**
 * Parses the `--ids` flag into a non-empty array of content IDs. The flag accepts a JSON array
 * (`'["1","2",3]'`) or a comma-separated string (`"1,2,3"`). The function parses a value that
 * starts with a left bracket as a JSON array. It throws an error if this JSON is not valid. It
 * splits all other values on commas. Numeric strings stay strings. The server accepts an ID as a
 * string or as a number. So the function does not change an ID that has only digits into a
 * number.
 */
function parseContentIds(raw: string): readonly (string | number)[] {
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`--ids: invalid JSON array: ${raw}`);
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('--ids: expected a non-empty array of content ids');
    }
    for (const item of parsed) {
      if (typeof item !== 'string' && typeof item !== 'number') {
        throw new Error('--ids: array items must be strings or numbers');
      }
    }
    return parsed as readonly (string | number)[];
  }
  const parts = trimmed
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length === 0) {
    throw new Error('--ids: expected a non-empty list of content ids');
  }
  return parts;
}

async function executeCustomContent(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    // ── lifecycle ─────────────────────────────────────────────────────────
    case 'list': {
      const bodyFormat = asEnum(opts['body-format'], CUSTOM_CONTENT_BODY_FORMATS, 'body-format');
      const sort = asEnum(opts['sort'], CUSTOM_CONTENT_SORT_ORDERS, 'sort');
      // Container filters belong to `pages|blog-posts custom-content`; this
      // collection has none, so reject them instead of returning everything.
      for (const flag of ['page-id', 'blog-post-id', 'status'] as const) {
        if (opts[flag] !== undefined) {
          throw new Error(
            `--${flag} is not a custom-content list filter; use pages custom-content or blog-posts custom-content`,
          );
        }
      }
      const id = parseCsvIdList(asString(opts['id']), '--id');
      const spaceId = parseCsvIdList(asString(opts['space-id']), '--space-id');
      return client.customContent.list({
        type: requireOpt(opts['type'], '--type'),
        ...(id !== undefined ? { id } : {}),
        ...(spaceId !== undefined ? { 'space-id': spaceId } : {}),
        ...(sort !== undefined ? { sort } : {}),
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'get': {
      const bodyFormat = asEnum(
        opts['body-format'],
        CUSTOM_CONTENT_BODY_FORMATS_SINGLE,
        'body-format',
      );
      return client.customContent.get(requireArg(cmd.positionalArgs[0], 'custom content ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        version: asPositiveInt(opts['version-number'], '--version-number'),
        'include-labels': opts['include-labels'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-versions': opts['include-versions'] === true ? true : undefined,
        'include-version': includeVersionFlag(opts),
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
      });
    }
    case 'create': {
      const status = asEnum(opts['status'], PAGE_CREATE_STATUSES, 'status');
      const body = requireBody(makeWriteBody(opts, CUSTOM_CONTENT_BODY_FORMATS, true));
      return client.customContent.create({
        type: requireOpt(opts['type'], '--type'),
        title: requireOpt(opts['title'], '--title'),
        body: body as Parameters<typeof client.customContent.create>[0]['body'],
        ...(status !== undefined ? { status } : {}),
        spaceId: asString(opts['space-id']),
        pageId: asString(opts['page-id']),
        blogPostId: asString(opts['blog-post-id']),
        customContentId: asString(opts['custom-content-id']),
      });
    }
    case 'update': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      const id = requireArg(cmd.positionalArgs[0], 'custom content ID');
      const body = requireBody(makeWriteBody(opts, CUSTOM_CONTENT_BODY_FORMATS, true));
      return client.customContent.update(id, {
        id,
        type: requireOpt(opts['type'], '--type'),
        // The update endpoint accepts only `current` (drafts are create-only).
        status: asEnum(opts['status'], CUSTOM_CONTENT_UPDATE_STATUSES, 'status') ?? 'current',
        title: requireOpt(opts['title'], '--title'),
        body: body as Parameters<typeof client.customContent.update>[1]['body'],
        version: versionData(versionNum, opts),
        spaceId: asString(opts['space-id']),
        pageId: asString(opts['page-id']),
        blogPostId: asString(opts['blog-post-id']),
        customContentId: asString(opts['custom-content-id']),
      });
    }
    case 'delete': {
      const purge = opts['purge'] === true ? true : undefined;
      await client.customContent.delete(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        purge === undefined ? undefined : { purge },
      );
      return { deleted: true };
    }

    // ── content properties (B094-B098) ────────────────────────────────────
    case 'list-properties':
      return client.customContent.listProperties(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          key: asString(opts['key']),
          sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    case 'create-property':
      return client.customContent.createProperty(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
        },
      );
    case 'get-property':
      return client.customContent.getProperty(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.customContent.updateProperty(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version: versionData(versionNum, opts),
        },
      );
    }
    case 'delete-property':
      await client.customContent.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── versions (B099-B100) ──────────────────────────────────────────────
    case 'versions': {
      const sort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CUSTOM_CONTENT_BODY_FORMATS, 'body-format');
      return client.customContent.listVersions(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
          ...(sort !== undefined ? { sort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }
    case 'version': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.customContent.getVersion(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        versionNum,
      );
    }

    // ── attachments (B104) ────────────────────────────────────────────────
    case 'attachments': {
      const sort = asEnum(opts['sort'], ATTACHMENT_SORT_ORDERS, 'sort');
      const status = asEnumArray(opts['status'], ATTACHMENT_STATUSES, 'status');
      return client.customContent.listAttachments(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          ...(sort !== undefined ? { sort } : {}),
          ...(status !== undefined ? { status } : {}),
          cursor: asString(opts['cursor']),
          mediaType: asString(opts['media-type']),
          filename: asString(opts['filename']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }

    // ── children (B105) ───────────────────────────────────────────────────
    case 'children': {
      const sort = asEnum(opts['sort'], CHILD_CUSTOM_CONTENT_SORT_ORDERS, 'sort');
      return client.customContent.listChildren(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          ...(sort !== undefined ? { sort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }

    // ── footer comments (B106) ────────────────────────────────────────────
    case 'footer-comments': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.customContent.listFooterComments(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
          ...(sort !== undefined ? { sort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }

    // ── labels (B107) ─────────────────────────────────────────────────────
    case 'labels': {
      const sort = asEnum(opts['sort'], LABEL_SORT_ORDERS, 'sort');
      const prefix = asEnum(opts['prefix'], LABEL_PREFIXES, 'prefix');
      return client.customContent.listLabels(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
        {
          ...(prefix !== undefined ? { prefix } : {}),
          ...(sort !== undefined ? { sort } : {}),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    }

    // ── operations (B108) ─────────────────────────────────────────────────
    case 'operations':
      return client.customContent.getOperations(
        requireArg(cmd.positionalArgs[0], 'custom content ID'),
      );

    default:
      throw new Error(
        `Unknown custom-content action: ${cmd.action}. Actions: list, get, create, update, delete, list-properties, create-property, get-property, update-property, delete-property, versions, version, attachments, children, footer-comments, labels, operations`,
      );
  }
}

async function executeDataPolicies(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'get-metadata':
      return client.dataPolicies.getMetadata();
    case 'list-spaces': {
      const sort = asEnum(opts['sort'], DATA_POLICY_SPACE_SORT_ORDERS, 'sort');
      return client.dataPolicies.listSpaces({
        ids: parseCsvIdList(nonEmptyFilter(opts, 'ids'), '--ids'),
        keys: parseCsvList(nonEmptyFilter(opts, 'keys')),
        ...(sort !== undefined ? { sort } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    default:
      throw new Error(
        `Unknown data-policies action: ${cmd.action}. Actions: get-metadata, list-spaces`,
      );
  }
}

/**
 * Splits a comma-separated CLI flag into a trimmed, non-empty array. Returns `undefined` if the
 * input is not set or if all the entries are empty. Then a spread-omit at the call site does not
 * include the optional query parameters.
 */
function parseCsvList(raw: string | undefined): readonly string[] | undefined {
  if (raw === undefined) return undefined;
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return items.length > 0 ? items : undefined;
}

/**
 * Splits a comma-separated flag of spec `int64` IDs into decimal strings, for SDK parameters that
 * have the type string. The IDs stay strings. Then an ID above `Number.MAX_SAFE_INTEGER` keeps
 * its correct value. The function throws an error for a malformed value (`abc`, `12abc`,
 * `0x10`). It does not widen or change the filter.
 */
function parseCsvIdList(raw: string | undefined, flag: string): readonly string[] | undefined {
  const ids = parseCsvList(raw);
  validateInt64Ids(flag, ids);
  return ids;
}

/**
 * Returns the space ID for `pages list` / `blog-posts list --space-id`. The result is one decimal
 * space ID, trimmed. The SDK sends it as one `space-id` value. A value such as `1,2` matches no
 * space, so the function rejects it. Multi-space listing is not available at this time. The
 * function rejects a blank value.
 */
function singleSpaceId(opts: ParsedCommand['options']): string | undefined {
  const spaceId = trimmedFilter(opts, 'space-id');
  if (spaceId === undefined) return undefined;
  if (spaceId.includes(',')) throw new Error(`--space-id takes one space ID, got: ${spaceId}`);
  if (!/^-?\d+$/.test(spaceId)) {
    throw new Error(`--space-id must be a decimal integer ID, got: ${spaceId}`);
  }
  validateInt64Ids('--space-id', [spaceId]);
  return spaceId;
}

/**
 * Returns the trimmed value of a single-value filter flag (`--role-type`, `--space-id`). The
 * function rejects a flag that has a blank value. Without this check, the request sends the blank
 * value and the listing widens.
 */
function trimmedFilter(opts: ParsedCommand['options'], flag: string): string | undefined {
  const value = asString(opts[flag])?.trim();
  if (value === '') throw new Error(`--${flag} must not be empty`);
  return value;
}

/**
 * Returns the raw value of a list filter flag. The function rejects a flag that is given but has
 * no entries after trimming (`--page-id ,`, an empty shell variable). Without this check, the
 * request does not include the flag, or the request sends it blank. In each case the listing
 * widens and does not narrow.
 */
function nonEmptyFilter(opts: ParsedCommand['options'], flag: string): string | undefined {
  const raw = asString(opts[flag]);
  if (raw !== undefined && parseCsvList(raw) === undefined) {
    throw new Error(`--${flag} must not be empty`);
  }
  return raw;
}

async function executeSpacePermissions(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list':
      return client.spacePermissions.list({
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });

    // ── Transition API (B1031–B1035) ─────────────────────────────────────────

    case 'transition-remove-access': {
      const raw = requireOpt(opts['body'], '--body');
      const parsed = parseJsonValue(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('--body must be a JSON object (BulkRemoveAccessRequest)');
      }
      return client.spacePermissions.bulkRemoveAccess(
        parsed as Parameters<typeof client.spacePermissions.bulkRemoveAccess>[0],
      );
    }

    case 'transition-list-combinations':
      return client.spacePermissions.listCombinations({
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });

    case 'transition-generate-combinations':
      return client.spacePermissions.generateCombinations();

    case 'transition-assign-roles': {
      const raw = requireOpt(opts['body'], '--body');
      const parsed = parseJsonValue(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('--body must be a JSON object (BulkAssignRolesRequest)');
      }
      return client.spacePermissions.bulkAssignRoles(
        parsed as Parameters<typeof client.spacePermissions.bulkAssignRoles>[0],
      );
    }

    case 'transition-task-status':
      return client.spacePermissions.getTransitionTaskStatus(
        requireArg(cmd.positionalArgs[0], 'taskId'),
      );

    default:
      throw new Error(
        `Unknown space-permissions action: ${cmd.action}. Actions: list, transition-remove-access, transition-list-combinations, transition-generate-combinations, transition-assign-roles, transition-task-status`,
      );
  }
}

async function executeSpaceRoleMode(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  switch (cmd.action) {
    case 'get':
      return client.spaceRoleMode.get();
    default:
      throw new Error(`Unknown space-role-mode action: ${cmd.action}. Actions: get`);
  }
}

async function executeSpaceRoles(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      // `role-type` is an open string in the spec (SYSTEM, CUSTOM or tenant-defined).
      const principalType = asEnum(
        opts['principal-type'],
        SPACE_ROLE_PRINCIPAL_TYPES,
        'principal-type',
      );
      return client.spaceRoles.list({
        // A blank `space-id` reads as "every role on the tenant", so it is refused.
        'space-id': trimmedFilter(opts, 'space-id'),
        'role-type': trimmedFilter(opts, 'role-type'),
        'principal-id': asString(opts['principal-id']),
        ...(principalType !== undefined ? { 'principal-type': principalType } : {}),
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
      });
    }
    case 'get':
      return client.spaceRoles.get(requireArg(cmd.positionalArgs[0], 'role ID'));
    case 'create':
      return client.spaceRoles.create({
        name: requireOpt(opts['name'], '--name'),
        description: requireOpt(opts['description'], '--description'),
        spacePermissions: parseSpacePermissions(
          requireOpt(opts['space-permissions'], '--space-permissions'),
        ),
      });
    case 'update': {
      const anonId = asString(opts['anonymous-reassignment-role-id']);
      const guestId = asString(opts['guest-reassignment-role-id']);
      return client.spaceRoles.update(requireArg(cmd.positionalArgs[0], 'role ID'), {
        name: requireOpt(opts['name'], '--name'),
        description: requireOpt(opts['description'], '--description'),
        spacePermissions: parseSpacePermissions(
          requireOpt(opts['space-permissions'], '--space-permissions'),
        ),
        ...(anonId !== undefined ? { anonymousReassignmentRoleId: anonId } : {}),
        ...(guestId !== undefined ? { guestReassignmentRoleId: guestId } : {}),
      });
    }
    case 'delete':
      return client.spaceRoles.delete(requireArg(cmd.positionalArgs[0], 'role ID'));
    default:
      throw new Error(
        `Unknown space-roles action: ${cmd.action}. Actions: list, get, create, update, delete`,
      );
  }
}

const SPACE_ROLE_PRINCIPAL_TYPES: readonly SpaceRolePrincipalType[] = [
  'USER',
  'GROUP',
  'ACCESS_CLASS',
];

// ── spaces sub-resource enums (B196-B213) ─────────────────────────────────
//
// The OpenAPI spec narrows several enums on the `/spaces/{id}/…` collections
// compared with their tenant-wide counterparts — e.g. `GET /spaces/{id}/blogposts`
// only accepts `current,deleted,trashed` for `status`, whereas the standalone
// `/blogposts` collection also accepts `historical,draft`. We mirror the
// narrower enums here so the CLI fails fast on out-of-band values instead of
// round-tripping to a 400.

const SPACE_BLOG_POST_STATUSES = ['current', 'deleted', 'trashed'] as const;

const SPACE_CONTENT_LABEL_PREFIXES = ['my', 'team'] as const;

const SPACE_PAGE_DEPTHS = ['all', 'root'] as const;

const SPACE_PAGE_STATUSES = ['current', 'archived', 'deleted', 'trashed'] as const;

const SPACE_TYPES: readonly SpaceType[] = [
  'global',
  'collaboration',
  'knowledge_base',
  'personal',
  'system',
  'onboarding',
  'xflow_sample_space',
];

const SPACE_STATUSES: readonly SpaceStatus[] = ['current', 'archived', 'trashed'];

const SPACE_SORT_ORDERS: readonly SpaceSortOrder[] = ['id', '-id', 'key', '-key', 'name', '-name'];

const SPACE_DESCRIPTION_FORMATS: readonly SpaceDescriptionFormat[] = ['plain', 'view'];

/**
 * Splits `--space-permissions` from the CLI into a non-empty array. The flag accepts a
 * comma-separated list of permission IDs (for example `read/space,write/space`). The function
 * trims the white space around each entry and removes the empty entries. It rejects a value in
 * which all the entries are empty, with a clear error. Then callers fail fast, before the HTTP
 * request.
 */
function parseSpacePermissions(raw: string): readonly string[] {
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (items.length === 0) {
    throw new Error('--space-permissions must contain at least one non-empty permission id');
  }
  return items;
}

async function executeTasks(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list':
      return client.tasks.list({
        'body-format': asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format'),
        // Defaults to true on the wire, so an explicit false must be sent.
        includeBlankTasks:
          typeof opts['include-blank-tasks'] === 'boolean'
            ? opts['include-blank-tasks']
            : undefined,
        status: asEnum(opts['status'], TASK_STATUSES, 'status'),
        taskId: parseCsvIdList(nonEmptyFilter(opts, 'task-id'), '--task-id'),
        spaceId: parseCsvIdList(nonEmptyFilter(opts, 'space-id'), '--space-id'),
        pageId: parseCsvIdList(nonEmptyFilter(opts, 'page-id'), '--page-id'),
        blogPostId: parseCsvIdList(nonEmptyFilter(opts, 'blog-post-id'), '--blog-post-id'),
        createdBy: parseCsvList(nonEmptyFilter(opts, 'created-by')),
        assignedTo: parseCsvList(nonEmptyFilter(opts, 'assigned-to')),
        completedBy: parseCsvList(nonEmptyFilter(opts, 'completed-by')),
        createdAtFrom: asPositiveInt(opts['created-at-from'], '--created-at-from'),
        createdAtTo: asPositiveInt(opts['created-at-to'], '--created-at-to'),
        dueAtFrom: asPositiveInt(opts['due-at-from'], '--due-at-from'),
        dueAtTo: asPositiveInt(opts['due-at-to'], '--due-at-to'),
        completedAtFrom: asNonNegativeInt(opts['completed-at-from'], '--completed-at-from'),
        completedAtTo: asNonNegativeInt(opts['completed-at-to'], '--completed-at-to'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'get':
      return client.tasks.get(requireArg(cmd.positionalArgs[0], 'task ID'), {
        'body-format': asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format'),
      });
    case 'update': {
      const taskId = requireArg(cmd.positionalArgs[0], 'task ID');
      const data = { status: requireEnum(opts['status'], TASK_STATUSES, '--status') };
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return bodyFormat !== undefined
        ? client.tasks.update(taskId, data, { 'body-format': bodyFormat })
        : client.tasks.update(taskId, data);
    }
    default:
      throw new Error(`Unknown tasks action: ${cmd.action}. Actions: list, get, update`);
  }
}

const TASK_STATUSES = ['incomplete', 'complete'] as const;

async function executeUsers(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  switch (cmd.action) {
    case 'check-access-by-email': {
      const emails = parseEmailList(requireOpt(cmd.options['emails'], '--emails'));
      return client.users.checkAccessByEmail({ emails });
    }
    case 'invite-by-email': {
      const emails = parseEmailList(requireOpt(cmd.options['emails'], '--emails'));
      await client.users.inviteByEmail({ emails });
      return { invited: true };
    }
    default:
      throw new Error(
        `Unknown users action: ${cmd.action}. Actions: check-access-by-email, invite-by-email`,
      );
  }
}

/**
 * Splits a required comma-separated CLI flag into a non-empty, trimmed list. The function trims
 * the white space around each entry and removes the empty entries. If all the entries are empty,
 * it throws `emptyError`, so callers fail fast before the HTTP request. `--emails` (users) and
 * `--account-ids` (users-bulk) share this function. Then the two flags have the same
 * comma-separated batch behavior.
 */
function parseRequiredCsvList(raw: string, emptyError: string): readonly string[] {
  const items = raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  if (items.length === 0) {
    throw new Error(emptyError);
  }
  return items;
}

/**
 * Parses `--emails` from the CLI into a non-empty list. It matches the `--account-ids` parsing
 * that `users-bulk` uses. Then callers get the same handling of a comma-separated batch in the two
 * user resources. The function trims the white space around each entry and removes the empty
 * entries.
 */
function parseEmailList(raw: string): readonly string[] {
  return parseRequiredCsvList(raw, '--emails must contain at least one non-empty email address');
}

async function executeUsersBulk(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  switch (cmd.action) {
    case 'lookup': {
      const raw = requireOpt(cmd.options['account-ids'], '--account-ids');
      const accountIds = parseRequiredCsvList(
        raw,
        '--account-ids must contain at least one non-empty account ID',
      );
      return client.usersBulk.lookup({ accountIds });
    }
    default:
      throw new Error(`Unknown users-bulk action: ${cmd.action}. Actions: lookup`);
  }
}

/**
 * Returns the `version` of an update body. The `--version-number` flag is required. If the user
 * gives the `--message` flag, the result also has `version.message`. All the Confluence update
 * actions use this one flag name for the version message and not a different flag. The
 * `update-property` actions of databases, embeds, folders, and whiteboards, and the
 * `footer-comments update` action, share this function.
 */
function newVersion(opts: ParsedCommand['options']): { number: number; message?: string } {
  const number = requirePositiveInt(opts['version-number'], '--version-number');
  const message = asString(opts['message']);
  return message !== undefined ? { number, message } : { number };
}

/**
 * Throws an error if the user gives `--private` to `POST /folders` or `POST /embeds`. These
 * requests have no `private` parameter. Without this check, the request ignores the flag silently
 * and creates content that is not private.
 */
function rejectPrivate(opts: ParsedCommand['options'], resource: string): void {
  if (opts['private'] === true) {
    throw new Error(
      `--private is not supported by ${resource} create (POST /${resource} has no private parameter)`,
    );
  }
}

async function executeDatabases(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'create': {
      const params = opts['private'] === true ? { private: true } : undefined;
      return client.databases.create(
        {
          spaceId: requireOpt(opts['space-id'], '--space-id'),
          title: asString(opts['title']),
          parentId: asString(opts['parent-id']),
        },
        params,
      );
    }
    case 'get':
      return client.databases.get(requireArg(cmd.positionalArgs[0], 'database ID'), {
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
        'include-direct-children': opts['include-direct-children'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
      });
    case 'delete':
      await client.databases.delete(requireArg(cmd.positionalArgs[0], 'database ID'));
      return { deleted: true };
    case 'ancestors':
      return client.databases.listAncestors(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'descendants':
      return client.databases.listDescendants(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        depth: asDepth(opts['depth']),
        cursor: asString(opts['cursor']),
      });
    case 'direct-children': {
      const sort = asEnum(opts['sort'], CONTENT_SORT_ORDERS, 'sort');
      return client.databases.listDirectChildren(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ...(sort !== undefined ? { sort } : {}),
      });
    }
    case 'operations':
      return client.databases.getOperations(requireArg(cmd.positionalArgs[0], 'database ID'));
    case 'get-classification-level':
      return client.databases.getClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'database ID'),
      );
    case 'update-classification-level':
      await client.databases.updateClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        { id: requireOpt(opts['level-id'], '--level-id'), status: 'current' },
      );
      return { updated: true };
    case 'reset-classification-level':
      await client.databases.resetClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'database ID'),
      );
      return { reset: true };
    case 'list-properties':
      return client.databases.listProperties(requireArg(cmd.positionalArgs[0], 'database ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.databases.createProperty(requireArg(cmd.positionalArgs[0], 'database ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.databases.getProperty(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const version = newVersion(opts);
      return client.databases.updateProperty(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version,
        },
      );
    }
    case 'delete-property':
      await client.databases.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── restriction state & direct permissions ──────────────────────────────

    case 'get-restriction-state':
      return client.databases.getRestrictionState(requireArg(cmd.positionalArgs[0], 'database ID'));
    case 'set-restriction-state':
      return client.databases.setRestrictionState(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        { state: requireEnum(opts['state'], CONTENT_RESTRICTION_STATES, '--state') },
        selfLockoutParams(opts),
      );
    case 'list-permissions':
      return client.databases.listPermissions(requireArg(cmd.positionalArgs[0], 'database ID'), {
        ...permissionFilterParams(opts),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'add-permissions':
      return client.databases.addPermissions(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'set-permissions':
      return client.databases.setPermissions(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'delete-permissions':
      await client.databases.deletePermissions(requireArg(cmd.positionalArgs[0], 'database ID'), {
        ...permissionFilterParams(opts),
        ...selfLockoutParams(opts),
      });
      return { deleted: true };

    // ── data: fields, views, entries (experimental) ─────────────────────────

    case 'fields':
      return client.databases.listFields(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ifNoneMatch: asString(opts['if-none-match']),
      });
    case 'views':
      return client.databases.listViews(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ifNoneMatch: asString(opts['if-none-match']),
      });
    case 'entries':
      return client.databases.listEntries(requireArg(cmd.positionalArgs[0], 'database ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        sort: asString(opts['sort']),
        filter: parseEntryFilter(asString(opts['filter'])),
        ifNoneMatch: asString(opts['if-none-match']),
      });
    case 'get-entry':
      return client.databases.getEntry(
        requireArg(cmd.positionalArgs[0], 'database ID'),
        requireOpt(opts['entry-id'], '--entry-id'),
        { ifNoneMatch: asString(opts['if-none-match']) },
      );

    default:
      throw new Error(
        `Unknown databases action: ${cmd.action}. Actions: create, get, delete, ancestors, descendants, direct-children, operations, get-classification-level, update-classification-level, reset-classification-level, list-properties, create-property, get-property, update-property, delete-property, get-restriction-state, set-restriction-state, list-permissions, add-permissions, set-permissions, delete-permissions, fields, views, entries, get-entry`,
      );
  }
}

async function executeEmbeds(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'create':
      rejectPrivate(opts, 'embeds');
      return client.embeds.create({
        spaceId: requireOpt(opts['space-id'], '--space-id'),
        title: asString(opts['title']),
        parentId: asString(opts['parent-id']),
        embedUrl: asString(opts['embed-url']),
      });
    case 'get':
      return client.embeds.get(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
        'include-direct-children': opts['include-direct-children'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
      });
    case 'delete':
      await client.embeds.delete(requireArg(cmd.positionalArgs[0], 'embed ID'));
      return { deleted: true };
    case 'ancestors':
      return client.embeds.listAncestors(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'descendants':
      return client.embeds.listDescendants(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        depth: asDepth(opts['depth']),
        cursor: asString(opts['cursor']),
      });
    case 'direct-children': {
      const sort = asEnum(opts['sort'], CONTENT_SORT_ORDERS, 'sort');
      return client.embeds.listDirectChildren(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ...(sort !== undefined ? { sort } : {}),
      });
    }
    case 'operations':
      return client.embeds.getOperations(requireArg(cmd.positionalArgs[0], 'embed ID'));
    case 'list-properties':
      return client.embeds.listProperties(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.embeds.createProperty(requireArg(cmd.positionalArgs[0], 'embed ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.embeds.getProperty(
        requireArg(cmd.positionalArgs[0], 'embed ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const version = newVersion(opts);
      return client.embeds.updateProperty(
        requireArg(cmd.positionalArgs[0], 'embed ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version,
        },
      );
    }
    case 'delete-property':
      await client.embeds.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'embed ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };
    default:
      throw new Error(
        `Unknown embeds action: ${cmd.action}. Actions: create, get, delete, ancestors, descendants, direct-children, operations, list-properties, create-property, get-property, update-property, delete-property`,
      );
  }
}

async function executeFolders(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'create':
      rejectPrivate(opts, 'folders');
      return client.folders.create({
        spaceId: requireOpt(opts['space-id'], '--space-id'),
        title: asString(opts['title']),
        parentId: asString(opts['parent-id']),
      });
    case 'get':
      return client.folders.get(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
        'include-direct-children': opts['include-direct-children'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
      });
    case 'delete':
      await client.folders.delete(requireArg(cmd.positionalArgs[0], 'folder ID'));
      return { deleted: true };
    case 'ancestors':
      return client.folders.listAncestors(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'descendants':
      return client.folders.listDescendants(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        depth: asDepth(opts['depth']),
        cursor: asString(opts['cursor']),
      });
    case 'direct-children': {
      const sort = asEnum(opts['sort'], CONTENT_SORT_ORDERS, 'sort');
      return client.folders.listDirectChildren(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
        cursor: asString(opts['cursor']),
        ...(sort !== undefined ? { sort } : {}),
      });
    }
    case 'operations':
      return client.folders.getOperations(requireArg(cmd.positionalArgs[0], 'folder ID'));
    case 'list-properties':
      return client.folders.listProperties(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.folders.createProperty(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.folders.getProperty(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const version = newVersion(opts);
      return client.folders.updateProperty(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version,
        },
      );
    }
    case 'delete-property':
      await client.folders.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── restriction state & direct permissions ──────────────────────────────

    case 'get-restriction-state':
      return client.folders.getRestrictionState(requireArg(cmd.positionalArgs[0], 'folder ID'));
    case 'set-restriction-state':
      return client.folders.setRestrictionState(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        { state: requireEnum(opts['state'], CONTENT_RESTRICTION_STATES, '--state') },
        selfLockoutParams(opts),
      );
    case 'list-permissions':
      return client.folders.listPermissions(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        ...permissionFilterParams(opts),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'add-permissions':
      return client.folders.addPermissions(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'set-permissions':
      return client.folders.setPermissions(
        requireArg(cmd.positionalArgs[0], 'folder ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'delete-permissions':
      await client.folders.deletePermissions(requireArg(cmd.positionalArgs[0], 'folder ID'), {
        ...permissionFilterParams(opts),
        ...selfLockoutParams(opts),
      });
      return { deleted: true };

    default:
      throw new Error(
        `Unknown folders action: ${cmd.action}. Actions: create, get, delete, ancestors, descendants, direct-children, operations, list-properties, create-property, get-property, update-property, delete-property, get-restriction-state, set-restriction-state, list-permissions, add-permissions, set-permissions, delete-permissions`,
      );
  }
}

async function executeFooterComments(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.footerComments.list({
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'get': {
      // GET /footer-comments/{id} takes the wider PrimaryBodyRepresentationSingle.
      const bodyFormat = asEnum(opts['body-format'], PAGE_BODY_REPRESENTATIONS, 'body-format');
      return client.footerComments.get(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        version: asPositiveInt(opts['version-number'], '--version-number'),
        'include-properties': opts['include-properties'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-likes': opts['include-likes'] === true ? true : undefined,
        'include-versions': opts['include-versions'] === true ? true : undefined,
        'include-version': includeVersionFlag(opts),
      });
    }
    case 'update': {
      const version = newVersion(opts);
      // NOTE: deliberate cross-resource call — see CommentsResource.updateFooter for single source of truth
      return client.comments.updateFooter(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        version,
        body: {
          representation: 'storage',
          value: requireOpt(opts['body'], '--body'),
        },
      });
    }
    case 'children': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.footerComments.listChildren(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'likes-count':
      return client.footerComments.getLikeCount(requireArg(cmd.positionalArgs[0], 'comment ID'));
    case 'likes-users':
      return client.footerComments.listLikeUsers(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        cursor: asString(opts['cursor']),
        limit: asNonNegativeInt(opts['limit'], '--limit'),
      });
    case 'operations':
      return client.footerComments.getOperations(requireArg(cmd.positionalArgs[0], 'comment ID'));
    case 'versions': {
      const sort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.footerComments.listVersions(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'version': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.footerComments.getVersion(
        requireArg(cmd.positionalArgs[0], 'comment ID'),
        versionNum,
      );
    }
    default:
      throw new Error(
        `Unknown footer-comments action: ${cmd.action}. Actions: list, get, update, children, likes-count, likes-users, operations, versions, version`,
      );
  }
}

async function executeInlineComments(
  client: ConfluenceClient,
  cmd: ParsedCommand,
): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'list': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.inlineComments.list({
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'children': {
      const sort = asEnum(opts['sort'], COMMENT_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.inlineComments.listChildren(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'likes-count':
      return client.inlineComments.getLikesCount(requireArg(cmd.positionalArgs[0], 'comment ID'));
    case 'likes-users':
      return client.inlineComments.listLikeUsers(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        cursor: asString(opts['cursor']),
        limit: asNonNegativeInt(opts['limit'], '--limit'),
      });
    case 'operations':
      return client.inlineComments.getOperations(requireArg(cmd.positionalArgs[0], 'comment ID'));
    case 'versions': {
      const sort = asEnum(opts['sort'], VERSION_SORT_ORDERS, 'sort');
      const bodyFormat = asEnum(opts['body-format'], CONTENT_BODY_FORMATS, 'body-format');
      return client.inlineComments.listVersions(requireArg(cmd.positionalArgs[0], 'comment ID'), {
        ...(bodyFormat !== undefined ? { 'body-format': bodyFormat } : {}),
        ...(sort !== undefined ? { sort } : {}),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    }
    case 'version': {
      const versionNum = requirePositiveInt(opts['version-number'], '--version-number');
      return client.inlineComments.getVersion(
        requireArg(cmd.positionalArgs[0], 'comment ID'),
        versionNum,
      );
    }
    default:
      throw new Error(
        `Unknown inline-comments action: ${cmd.action}. Actions: list, children, likes-count, likes-users, operations, versions, version`,
      );
  }
}

async function executeWhiteboards(client: ConfluenceClient, cmd: ParsedCommand): Promise<unknown> {
  const opts = cmd.options;

  switch (cmd.action) {
    case 'create': {
      const params = opts['private'] === true ? { private: true } : undefined;
      const templateKey = asEnum(opts['template-key'], WHITEBOARD_TEMPLATE_KEYS, 'template-key');
      const locale = asEnum(opts['locale'], WHITEBOARD_LOCALES, 'locale');
      return client.whiteboards.create(
        {
          spaceId: requireOpt(opts['space-id'], '--space-id'),
          title: asString(opts['title']),
          parentId: asString(opts['parent-id']),
          ...(templateKey !== undefined ? { templateKey } : {}),
          ...(locale !== undefined ? { locale } : {}),
        },
        params,
      );
    }
    case 'get':
      return client.whiteboards.get(requireArg(cmd.positionalArgs[0], 'whiteboard ID'), {
        'include-collaborators': opts['include-collaborators'] === true ? true : undefined,
        'include-direct-children': opts['include-direct-children'] === true ? true : undefined,
        'include-operations': opts['include-operations'] === true ? true : undefined,
        'include-properties': opts['include-properties'] === true ? true : undefined,
      });
    case 'delete':
      await client.whiteboards.delete(requireArg(cmd.positionalArgs[0], 'whiteboard ID'));
      return { deleted: true };
    case 'ancestors':
      return client.whiteboards.listAncestors(requireArg(cmd.positionalArgs[0], 'whiteboard ID'), {
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'descendants':
      return client.whiteboards.listDescendants(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        {
          limit: asPositiveInt(opts['limit'], '--limit'),
          depth: asDepth(opts['depth']),
          cursor: asString(opts['cursor']),
        },
      );
    case 'direct-children': {
      const sort = asEnum(opts['sort'], CONTENT_SORT_ORDERS, 'sort');
      return client.whiteboards.listDirectChildren(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        {
          limit: asPositiveInt(opts['limit'], '--limit'),
          cursor: asString(opts['cursor']),
          ...(sort !== undefined ? { sort } : {}),
        },
      );
    }
    case 'operations':
      return client.whiteboards.getOperations(requireArg(cmd.positionalArgs[0], 'whiteboard ID'));
    case 'get-classification-level':
      return client.whiteboards.getClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
      );
    case 'update-classification-level':
      await client.whiteboards.updateClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        { id: requireOpt(opts['level-id'], '--level-id'), status: 'current' },
      );
      return { updated: true };
    case 'reset-classification-level':
      await client.whiteboards.resetClassificationLevel(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
      );
      return { reset: true };
    case 'list-properties':
      return client.whiteboards.listProperties(requireArg(cmd.positionalArgs[0], 'whiteboard ID'), {
        key: asString(opts['key']),
        sort: asEnum(opts['sort'], PROPERTY_SORT_ORDERS, 'sort'),
        cursor: asString(opts['cursor']),
        limit: asPositiveInt(opts['limit'], '--limit'),
      });
    case 'create-property':
      return client.whiteboards.createProperty(requireArg(cmd.positionalArgs[0], 'whiteboard ID'), {
        key: requireOpt(opts['key'], '--key'),
        value: parseJsonValue(requireOpt(opts['value'], '--value')),
      });
    case 'get-property':
      return client.whiteboards.getProperty(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
    case 'update-property': {
      const version = newVersion(opts);
      return client.whiteboards.updateProperty(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        requireOpt(opts['property-id'], '--property-id'),
        {
          key: requireOpt(opts['key'], '--key'),
          value: parseJsonValue(requireOpt(opts['value'], '--value')),
          version,
        },
      );
    }
    case 'delete-property':
      await client.whiteboards.deleteProperty(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        requireOpt(opts['property-id'], '--property-id'),
      );
      return { deleted: true };

    // ── restriction state & direct permissions ──────────────────────────────

    case 'get-restriction-state':
      return client.whiteboards.getRestrictionState(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
      );
    case 'set-restriction-state':
      return client.whiteboards.setRestrictionState(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        { state: requireEnum(opts['state'], CONTENT_RESTRICTION_STATES, '--state') },
        selfLockoutParams(opts),
      );
    case 'list-permissions':
      return client.whiteboards.listPermissions(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        {
          ...permissionFilterParams(opts),
          cursor: asString(opts['cursor']),
          limit: asPositiveInt(opts['limit'], '--limit'),
        },
      );
    case 'add-permissions':
      return client.whiteboards.addPermissions(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'set-permissions':
      return client.whiteboards.setPermissions(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        permissionsRequestBody(opts),
        selfLockoutParams(opts),
      );
    case 'delete-permissions':
      await client.whiteboards.deletePermissions(
        requireArg(cmd.positionalArgs[0], 'whiteboard ID'),
        {
          ...permissionFilterParams(opts),
          ...selfLockoutParams(opts),
        },
      );
      return { deleted: true };

    default:
      throw new Error(
        `Unknown whiteboards action: ${cmd.action}. Actions: create, get, delete, ancestors, descendants, direct-children, operations, get-classification-level, update-classification-level, reset-classification-level, list-properties, create-property, get-property, update-property, delete-property, get-restriction-state, set-restriction-state, list-permissions, add-permissions, set-permissions, delete-permissions`,
      );
  }
}

function requireArg(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing required argument: ${name}`);
  return value;
}

function requireOpt(value: string | boolean | undefined, name: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`Missing required option: ${name}`);
  return value;
}

function asString(value: string | boolean | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asPositiveInt(value: string | boolean | undefined, name: string): number | undefined {
  if (typeof value !== 'string') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${name} must be a positive integer, got: ${value}`);
  }
  return n;
}

/**
 * Parses an optional non-negative integer flag (`--limit`, an epoch-millisecond bound, or a match
 * index). The value 0 is valid. The function rejects a blank value and does not read it as 0
 * (`Number('')` is 0).
 */
function asNonNegativeInt(value: string | boolean | undefined, name: string): number | undefined {
  if (typeof value !== 'string') return undefined;
  const n = value.trim() === '' ? NaN : Number(value);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${name} must be a non-negative integer, got: ${value}`);
  }
  return n;
}

/**
 * Works like {@link asPositiveInt}, but it rejects a missing value. It requires the flag, then
 * validates that the value is a positive integer. Returns the parsed number. The error message
 * matches the message of the hand-written checks that this function replaces
 * (`<name> must be a positive integer, got: <value>`).
 */
function requirePositiveInt(value: string | boolean | undefined, name: string): number {
  const raw = requireOpt(value, name);
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${name} must be a positive integer, got: ${raw}`);
  }
  return n;
}

/**
 * Validates the depth parameter for the descendant and child queries. The spec says that the value
 * must be 1–10. Returns `undefined` if the value is not set. If the value is set, the function
 * validates it and returns the integer.
 */
function asDepth(value: string | boolean | undefined): number | undefined {
  if (typeof value !== 'string') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 10) {
    throw new Error(`--depth must be between 1 and 10 (per API spec), got: ${value}`);
  }
  return n;
}

/**
 * Narrows a free-form CLI string to a typed enum. The function rejects each value that is not in
 * the allowlist, with an error message for the user. Returns `undefined` if the flag is not set,
 * so callers can use a spread-omit on optional query keys.
 */
function asEnum<T extends string>(
  value: string | boolean | undefined,
  allowed: readonly T[],
  flagName: string,
): T | undefined {
  if (typeof value !== 'string') return undefined;
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`--${flagName} must be one of: ${allowed.join(', ')}, got: ${value}`);
  }
  return value as T;
}

/**
 * Parses a comma-separated CLI value into a typed enum array. The function validates each value
 * in the input against the allowlist. An empty or missing input returns `undefined`, so callers
 * can use a spread-omit for the key. Use it for query parameters that the spec models as
 * `array<enum>` (for example the attachment `status`).
 */
function asEnumArray<T extends string>(
  value: string | boolean | undefined,
  allowed: readonly T[],
  flagName: string,
): readonly T[] | undefined {
  if (typeof value !== 'string' || value.length === 0) return undefined;
  const tokens = value
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  if (tokens.length === 0) return undefined;
  const allowedList = allowed as readonly string[];
  for (const token of tokens) {
    if (!allowedList.includes(token)) {
      throw new Error(`--${flagName} must be one of: ${allowed.join(', ')}, got: ${token}`);
    }
  }
  return tokens as unknown as readonly T[];
}

/**
 * Works like `asEnum`, but it rejects a missing value. Use it when the flag is required and the
 * value must come from a fixed allowlist (for example `tasks update --status`).
 */
function requireEnum<T extends string>(
  value: string | boolean | undefined,
  allowed: readonly T[],
  flagName: string,
): T {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing required option: ${flagName} (one of: ${allowed.join(', ')})`);
  }
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`${flagName} must be one of: ${allowed.join(', ')}, got: ${value}`);
  }
  return value as T;
}

const CONTENT_RESTRICTION_STATES: readonly ContentRestrictionState[] = [
  'OPEN',
  'EDIT_RESTRICTED',
  'VIEW_RESTRICTED',
];

const PERMISSION_OPERATIONS: readonly ContentPermissionOperation[] = ['read', 'update'];

const PERMISSION_PRINCIPAL_TYPES: readonly ContentPermissionPrincipalType[] = ['user', 'group'];

/**
 * The CLI sends `--allow-self-lockout` only if the user gives the flag. The API default (`false`)
 * prevents a caller from removing its own access, so the CLI must never enable the option
 * implicitly.
 */
function selfLockoutParams(
  opts: ParsedCommand['options'],
): ContentPermissionWriteParams | undefined {
  return opts['allow-self-lockout'] === true ? { 'allow-self-lockout': true } : undefined;
}

/**
 * Returns the `--operation` / `--principal-type` / `--principal-id` filters for the list
 * permissions and delete permissions CLI actions.
 */
function permissionFilterParams(opts: ParsedCommand['options']) {
  const operation = asEnum(opts['operation'], PERMISSION_OPERATIONS, 'operation');
  const principalType = asEnum(
    opts['principal-type'],
    PERMISSION_PRINCIPAL_TYPES,
    'principal-type',
  );
  const principalId = asString(opts['principal-id']);
  return {
    ...(operation !== undefined ? { operation } : {}),
    ...(principalType !== undefined ? { 'principal-type': principalType } : {}),
    ...(principalId !== undefined ? { 'principal-id': principalId } : {}),
  };
}

/**
 * Parses `--body` as the `{ "permissions": [...] }` request for the add permissions and set
 * permissions CLI actions.
 */
function permissionsRequestBody(opts: ParsedCommand['options']): ContentPermissionsRequest {
  const parsed = parseJsonValue(requireOpt(opts['body'], '--body'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(
      '--body must be a JSON object (ContentPermissionsRequest), e.g. \'{"permissions":[{"operation":"read","principals":[{"principalType":"user","principalId":"<accountId>"}]}]}\'',
    );
  }
  return parsed as ContentPermissionsRequest;
}

/**
 * Parses `--filter` as a JSON object that maps database field IDs to filter conditions.
 */
function parseEntryFilter(raw: string | undefined): DatabaseEntryFilter | undefined {
  if (raw === undefined) return undefined;
  const parsed = parseJsonValue(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(
      '--filter must be a JSON object mapping field IDs to conditions, e.g. \'{"<fieldId>":"eq:foo","<dateFieldId>":{"gte":"2026-01-01"}}\'',
    );
  }
  return parsed as DatabaseEntryFilter;
}

const CONTENT_SORT_ORDERS: readonly ContentSortOrder[] = [
  'created-date',
  '-created-date',
  'id',
  '-id',
  'modified-date',
  '-modified-date',
  'child-position',
  '-child-position',
  'title',
  '-title',
];

const PROPERTY_SORT_ORDERS = ['key', '-key'] as const;

const COMMENT_SORT_ORDERS: readonly CommentSortOrder[] = [
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
];

const VERSION_SORT_ORDERS: readonly VersionSortOrder[] = ['modified-date', '-modified-date'];

const DATA_POLICY_SPACE_SORT_ORDERS: readonly DataPolicySpaceSortOrder[] = [
  'id',
  '-id',
  'key',
  '-key',
  'name',
  '-name',
];

const LABEL_SORT_ORDERS: readonly LabelSortOrder[] = [
  'created-date',
  '-created-date',
  'id',
  '-id',
  'name',
  '-name',
];

const ATTACHMENT_SORT_ORDERS: readonly AttachmentSortOrder[] = [
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
];

const ATTACHMENT_STATUSES: readonly AttachmentStatus[] = ['current', 'archived', 'trashed'];

const LABEL_PREFIXES: readonly LabelPrefix[] = ['my', 'team', 'global', 'system'];

const BLOG_POST_SORT_ORDERS: readonly BlogPostSortOrder[] = [
  'id',
  '-id',
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
];

const PAGE_SORT_ORDERS: readonly PageSortOrder[] = [
  'id',
  '-id',
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
  'title',
  '-title',
];

const PAGE_LOOKUP_STATUSES = [
  'current',
  'archived',
  'trashed',
  'deleted',
  'historical',
  'draft',
] as const;

const PAGE_BODY_REPRESENTATIONS = [
  'storage',
  'atlas_doc_format',
  'view',
  'export_view',
  'anonymous_export_view',
  'styled_view',
  'editor',
] as const;

const CONTENT_BODY_FORMATS = ['storage', 'atlas_doc_format'] as const;

const WHITEBOARD_TEMPLATE_KEYS: readonly WhiteboardTemplateKey[] = [
  '2x2-prioritization',
  '4ls-retro',
  'annual-calendar',
  'brainwriting',
  'concept-map',
  'crazy-8s',
  'daily-sync',
  'disruptive-brainstorm',
  'dot-voting',
  'elevator-pitch',
  'flow-chart',
  'gap-analysis',
  'ice-breakers',
  'incident-postmortem',
  'journey-mapping-kit',
  'kanban-board',
  'lean-coffee',
  'network-of-teams',
  'org-chart',
  'pi-planning',
  'prioritization',
  'prioritization-experiment',
  'product-roadmap',
  'product-vision-board',
  'rice',
  'sailboat-retro',
  'service-blueprint',
  'simple-retrospective',
  'sprint-planning',
  'sticky-note-pack',
  'swimlanes',
  'team-formation-guide',
  'timeline',
  'timeline-workflow',
  'user-story-map',
  'workflow',
  'vision-board',
  'venn-diagram',
  'storyboard',
  'action-plan',
  'root-cause-analysis',
  'executive-summary',
  'stakeholder-mapping',
  'annual-calendar-2025-2026',
  'health-monitor',
  'okr-planning',
  'swot-analysis',
  'poker-planning',
  'fishbone-diagram',
  'risk-assessment',
  'bounded-context',
  'hopes-and-fears',
  'swimlane-vertical',
];

const WHITEBOARD_LOCALES: readonly WhiteboardLocale[] = [
  'de-DE',
  'cs-CZ',
  'ko-KR',
  'fr-FR',
  'it-IT',
  'ja-JP',
  'nl-NL',
  'nb-NO',
  'da-DK',
  'sv-SE',
  'fi-FI',
  'ru-RU',
  'pl-PL',
  'tr-TR',
  'hu-HU',
  'en-GB',
  'en-US',
  'pt-BR',
  'zh-CN',
  'zh-TW',
  'es-ES',
];

const CUSTOM_CONTENT_BODY_FORMATS = ['raw', 'storage', 'atlas_doc_format'] as const;

/**
 * The extended body-format values that only `GET /custom-content/{id}` accepts. They add the
 * read-only `view`, `export_view`, and `anonymous_export_view` projections from the
 * `CustomContentBodyRepresentationSingle` enum of the spec.
 */
const CUSTOM_CONTENT_BODY_FORMATS_SINGLE = [
  'raw',
  'storage',
  'atlas_doc_format',
  'view',
  'export_view',
  'anonymous_export_view',
] as const;

const CUSTOM_CONTENT_SORT_ORDERS: readonly CustomContentSortOrder[] = [
  'id',
  '-id',
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
  'title',
  '-title',
];

const CHILD_CUSTOM_CONTENT_SORT_ORDERS: readonly ChildCustomContentSortOrder[] = [
  'id',
  '-id',
  'created-date',
  '-created-date',
  'modified-date',
  '-modified-date',
];

/** The status filter for lists of blog post comments (the spec has no `archived` value). */
const COMMENT_STATUSES: readonly CommentStatus[] = [
  'current',
  'deleted',
  'trashed',
  'historical',
  'draft',
];

/** The status filter for lists of page comments (`GET /pages/{id}/*-comments`). */
const PAGE_COMMENT_STATUSES: readonly CommentStatus[] = [
  'current',
  'archived',
  'trashed',
  'deleted',
  'historical',
  'draft',
];

const COMMENT_TYPES = ['footer', 'inline'] as const;

const INLINE_COMMENT_RESOLUTION_STATUSES: readonly InlineCommentResolutionStatus[] = [
  'resolved',
  'open',
  'dangling',
  'reopened',
];

const CLASSIFICATION_STATUS = ['current', 'draft', 'archived'] as const;

/**
 * The status enum that `PUT /pages/{id}/classification-level` and the matching reset endpoint
 * accept. For a page, these endpoints accept `current` and `draft`. The blog post variant accepts
 * only `current`.
 */
const PAGE_CLASSIFICATION_STATUSES = ['current', 'draft'] as const;

/**
 * The status enum that `PUT /pages/{id}/title` accepts. The endpoint targets the published
 * (`current`) revision or the `draft` revision that is in progress.
 */
const PAGE_TITLE_STATUSES = ['current', 'draft'] as const;
const PAGE_CREATE_STATUSES = ['current', 'draft'] as const;
const PAGE_CREATE_SUBTYPES = ['live'] as const;
/** The `subtype` filter that `GET /pages` accepts. */
const PAGE_LIST_SUBTYPES = ['live', 'page'] as const;
/** `PUT /custom-content/{id}` accepts only `current`. */
const CUSTOM_CONTENT_UPDATE_STATUSES = ['current'] as const;
const PAGE_BODY_WRITE_REPRESENTATIONS: readonly PageBodyWriteRepresentation[] = [
  'storage',
  'atlas_doc_format',
  'wiki',
];

/**
 * The sort values that `GET /pages/{id}/children` accepts. They are the values of the OpenAPI
 * `ChildPageSortOrder` enum. This enum is narrower than `ContentSortOrder`: it has no `title`
 * sort, because the child page rows do not always have a title field.
 */
const CHILD_PAGE_SORT_ORDERS: readonly ChildPageSortOrder[] = [
  'created-date',
  '-created-date',
  'id',
  '-id',
  'child-position',
  '-child-position',
  'modified-date',
  '-modified-date',
];

const BLOG_POST_LOOKUP_STATUSES: readonly BlogPostLookupStatus[] = [
  'current',
  'trashed',
  'deleted',
  'historical',
  'draft',
];

const BLOG_POST_BODY_REPRESENTATIONS: readonly BlogPostBodyRepresentation[] = [
  'storage',
  'atlas_doc_format',
  'view',
  'export_view',
  'anonymous_export_view',
  'styled_view',
  'editor',
];

function makePageCreateBody(
  opts: Record<string, string | boolean | undefined>,
): PageBodyWrite | PageNestedBodyWrite | undefined {
  return makeWriteBody(opts, PAGE_BODY_WRITE_REPRESENTATIONS, true) as
    | PageBodyWrite
    | PageNestedBodyWrite
    | undefined;
}

/** Flat `{ representation, value }` content write body. */
interface FlatWriteBody<R extends string> {
  readonly representation: R;
  readonly value: string;
}

/**
 * Makes a content write body from `--body` (it can be empty) and `--body-representation` (one of
 * `representations`). The default is `storage`. If `nested` is true, `--body-json` gives a flat or
 * nested body object, and the function uses it without a change. If not, the function rejects
 * `--body-json` and does not ignore it silently. Returns `undefined` if no body flag is given.
 */
function makeWriteBody<R extends string>(
  opts: Record<string, string | boolean | undefined>,
  representations: readonly R[],
): FlatWriteBody<R> | undefined;
function makeWriteBody<R extends string>(
  opts: Record<string, string | boolean | undefined>,
  representations: readonly R[],
  nested: true,
): FlatWriteBody<R> | Record<string, unknown> | undefined;
function makeWriteBody<R extends string>(
  opts: Record<string, string | boolean | undefined>,
  representations: readonly R[],
  nested = false,
): FlatWriteBody<R> | Record<string, unknown> | undefined {
  const value = asString(opts['body']);
  const json = asString(opts['body-json']);
  const representation = asEnum(
    opts['body-representation'],
    representations,
    'body-representation',
  );
  if (json !== undefined && !nested) {
    throw new Error(
      '--body-json is not supported by this action; use --body with --body-representation',
    );
  }
  if (value !== undefined && json !== undefined) {
    throw new Error('--body and --body-json cannot be used together');
  }
  if (json !== undefined) {
    if (representation !== undefined) {
      throw new Error('--body-representation cannot be used with --body-json');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(json) as unknown;
    } catch {
      throw new Error('--body-json must be a valid JSON object');
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('--body-json must be a valid JSON object');
    }
    return parsed as Record<string, unknown>;
  }
  if (value === undefined) {
    if (representation !== undefined) {
      throw new Error('--body-representation requires --body');
    }
    return undefined;
  }
  // Every caller's representation list includes `storage`.
  return { representation: representation ?? ('storage' as R), value };
}

/** Requires a body that {@link makeWriteBody} makes. */
function requireBody<B>(body: B | undefined): B {
  if (body === undefined) throw new Error('Missing required option: --body');
  return body;
}

/** Makes the `version` write object from `--version-number` and the optional `--message`. */
function versionData(
  number: number,
  opts: Record<string, string | boolean | undefined>,
): { readonly number: number; readonly message?: string } {
  const message = asString(opts['message']);
  return message === undefined ? { number } : { number, message };
}

/** Parses `--value` as a JSON array of `{ principal, roleId }` role assignments. */
function parseRoleAssignments(raw: string): readonly unknown[] {
  const parsed = parseJsonValue(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(
      '--value must be a JSON array of `{ principal: { principalType, principalId }, roleId }` entries',
    );
  }
  return parsed;
}

/**
 * The API default of `include-version` is true. The router reports an explicit false
 * (`--no-include-version`, `--include-version false`) as `no-include-version`. The function
 * returns false for this value, because the request must send the explicit false.
 */
function includeVersionFlag(
  opts: Record<string, string | boolean | undefined>,
): boolean | undefined {
  if (opts['include-version'] === true) return true;
  return opts['no-include-version'] === true ? false : undefined;
}

/**
 * Maps the CLI flags to a `GetBlogPostParams` query object. Returns `undefined` if no flag that
 * the spec maps is set. Then the caller can use the overload `blogPosts.get(id)`, which has no
 * query argument. Then the transport does not get an empty `query={}` object.
 *
 * `--historical-version` maps to the `version` query parameter. The server default is false for
 * `--get-draft` and for each `--include-*` flag, but not for `--include-version`. So the function
 * sends these flags only if they are true. It does not send an explicit false. The default of
 * `include-version` is true. So the function sends an explicit false (`--no-include-version` or
 * `--include-version false`) as `false` (see {@link includeVersionFlag}).
 */
function buildGetBlogPostParams(
  opts: Record<string, string | boolean | undefined>,
): GetBlogPostParams | undefined {
  const params: Record<string, unknown> = {};
  const bodyFormat = asEnum(opts['body-format'], BLOG_POST_BODY_REPRESENTATIONS, 'body-format');
  if (bodyFormat !== undefined) params['body-format'] = bodyFormat;
  if (opts['get-draft'] === true) params['get-draft'] = true;
  const status = asEnumArray(opts['status'], BLOG_POST_LOOKUP_STATUSES, 'status');
  if (status !== undefined) params['status'] = status;
  const historicalVersion = asPositiveInt(opts['historical-version'], '--historical-version');
  if (historicalVersion !== undefined) params['version'] = historicalVersion;
  if (opts['include-labels'] === true) params['include-labels'] = true;
  if (opts['include-properties'] === true) params['include-properties'] = true;
  if (opts['include-operations'] === true) params['include-operations'] = true;
  if (opts['include-likes'] === true) params['include-likes'] = true;
  if (opts['include-versions'] === true) params['include-versions'] = true;
  const includeVersion = includeVersionFlag(opts);
  if (includeVersion !== undefined) params['include-version'] = includeVersion;
  if (opts['include-favorited-by-current-user-status'] === true) {
    params['include-favorited-by-current-user-status'] = true;
  }
  if (opts['include-webresources'] === true) params['include-webresources'] = true;
  if (opts['include-collaborators'] === true) params['include-collaborators'] = true;
  return Object.keys(params).length === 0 ? undefined : (params as GetBlogPostParams);
}

/** Maps the current `GET /pages/{id}` flags to its query contract. */
function buildGetPageParams(
  opts: Record<string, string | boolean | undefined>,
): GetPageParams | undefined {
  if (opts['include-version'] === true && opts['no-include-version'] === true) {
    throw new Error('Cannot specify both --include-version and --no-include-version');
  }
  const params: Record<string, unknown> = {};
  const bodyFormat = asEnum(opts['body-format'], PAGE_BODY_REPRESENTATIONS, 'body-format');
  if (bodyFormat !== undefined) params['body-format'] = bodyFormat;
  if (opts['get-draft'] === true) params['get-draft'] = true;
  const status = asEnumArray(opts['status'], PAGE_LOOKUP_STATUSES, 'status');
  if (status !== undefined) params['status'] = status;
  const historicalVersion = asPositiveInt(opts['historical-version'], '--historical-version');
  if (historicalVersion !== undefined) params['version'] = historicalVersion;
  if (opts['include-labels'] === true) params['include-labels'] = true;
  if (opts['include-properties'] === true) params['include-properties'] = true;
  if (opts['include-operations'] === true) params['include-operations'] = true;
  if (opts['include-likes'] === true) params['include-likes'] = true;
  if (opts['include-versions'] === true) params['include-versions'] = true;
  if (opts['include-version'] === true) {
    params['include-version'] = true;
  } else if (opts['no-include-version'] === true) {
    params['include-version'] = false;
  }
  if (opts['include-favorited-by-current-user-status'] === true) {
    params['include-favorited-by-current-user-status'] = true;
  }
  if (opts['include-webresources'] === true) params['include-webresources'] = true;
  if (opts['include-collaborators'] === true) params['include-collaborators'] = true;
  if (opts['include-direct-children'] === true) params['include-direct-children'] = true;
  return Object.keys(params).length === 0 ? undefined : (params as GetPageParams);
}

/**
 * Maps the `GET /spaces/{id}` flags to its query parameters. The function keeps the overload that
 * has no parameters.
 */
function buildGetSpaceParams(
  opts: Record<string, string | boolean | undefined>,
): GetSpaceParams | undefined {
  const params: Record<string, unknown> = {};
  const descriptionFormat = asEnum(
    opts['description-format'],
    SPACE_DESCRIPTION_FORMATS,
    'description-format',
  );
  if (descriptionFormat !== undefined) params['description-format'] = descriptionFormat;
  if (opts['include-icon'] === true) params['include-icon'] = true;
  if (opts['include-operations'] === true) params['include-operations'] = true;
  if (opts['include-properties'] === true) params['include-properties'] = true;
  if (opts['include-permissions'] === true) params['include-permissions'] = true;
  if (opts['include-role-assignments'] === true) params['include-role-assignments'] = true;
  if (opts['include-labels'] === true) params['include-labels'] = true;
  return Object.keys(params).length === 0 ? undefined : (params as GetSpaceParams);
}
