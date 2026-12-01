import type { ClientConfig, Transport } from '../core/types.js';
import { resolveConfig } from '../core/config.js';
import { HttpTransport } from '../core/transport.js';
import { PagesResource } from './resources/pages.js';
import { SpacesResource } from './resources/spaces.js';
import { BlogPostsResource } from './resources/blog-posts.js';
import { CommentsResource } from './resources/comments.js';
import { AttachmentsResource } from './resources/attachments.js';
import { LabelsResource } from './resources/labels.js';
import { CustomContentResource } from './resources/custom-content.js';
import { WhiteboardsResource } from './resources/whiteboards.js';
import { TasksResource } from './resources/tasks.js';
import { VersionsResource } from './resources/versions.js';
import { AdminKeyResource } from './resources/admin-key.js';
import { AppResource } from './resources/app.js';
import { ClassificationLevelsResource } from './resources/classification-levels.js';
import { ContentResource } from './resources/content.js';
import { DataPoliciesResource } from './resources/data-policies.js';
import { DatabasesResource } from './resources/databases.js';
import { EmbedsResource } from './resources/embeds.js';
import { FoldersResource } from './resources/folders.js';
import { FooterCommentsResource } from './resources/footer-comments.js';
import { InlineCommentsResource } from './resources/inline-comments.js';
import { SpacePermissionsResource } from './resources/space-permissions.js';
import { SpaceRoleModeResource } from './resources/space-role-mode.js';
import { SpaceRolesResource } from './resources/space-roles.js';
import { UsersResource } from './resources/users.js';
import { UsersBulkResource } from './resources/users-bulk.js';

/**
 * The client for the Atlassian Confluence Cloud REST API v2.
 *
 * @example
 * ```ts
 * import { ConfluenceClient } from 'atlassian-api-client';
 *
 * const client = new ConfluenceClient({
 *   baseUrl: 'https://mycompany.atlassian.net',
 *   auth: { type: 'basic', email: 'user@example.com', apiToken: 'token' },
 * });
 * const page = await client.pages.get('123');
 * ```
 */
export class ConfluenceClient {
  /**
   * The resource for Confluence pages. Its methods create, get, update, and delete a page. Other
   * methods work with the sub-resources of a page.
   */
  readonly pages: PagesResource;
  /** The resource for Confluence spaces. Its methods get lists of spaces and manage spaces. */
  readonly spaces: SpacesResource;
  /**
   * The resource for Confluence blog posts. Its methods create, get, update, and delete a blog
   * post. Other methods work with the sub-resources of a blog post.
   */
  readonly blogPosts: BlogPostsResource;
  /** The resource for the footer comments and the inline comments of pages and blog posts. */
  readonly comments: CommentsResource;
  /**
   * The resource for attachments. Its methods get lists of attachments, get one attachment, upload
   * an attachment, and delete an attachment. Other methods work with the properties, the versions,
   * the footer comments, the labels, and the operations of an attachment. One method downloads a
   * thumbnail. The resource has no method that downloads the content of an attachment.
   */
  readonly attachments: AttachmentsResource;
  /**
   * The resource for labels. It is read-only. Its methods get lists of labels and get the pages,
   * blog posts, and attachments that have a label.
   */
  readonly labels: LabelsResource;
  /** The resource for custom content. */
  readonly customContent: CustomContentResource;
  /** The resource for whiteboards. */
  readonly whiteboards: WhiteboardsResource;
  /** The resource for tasks. */
  readonly tasks: TasksResource;
  /** The resource for versions. */
  readonly versions: VersionsResource;
  /** The resource for the admin key. */
  readonly adminKey: AdminKeyResource;
  /**
   * The resource for the Forge `asApp()` property storage. A Forge-aware transport is necessary.
   * @experimental Atlassian marks all the operations in this group as experimental.
   */
  readonly app: AppResource;
  /** The resource for classification levels. */
  readonly classificationLevels: ClassificationLevelsResource;
  /** The resource for content. Its method converts content IDs from v1 to content types of v2. */
  readonly content: ContentResource;
  /**
   * The resource for data policies. It sends requests to the URL paths `/data-policies/metadata`
   * and `/data-policies/spaces`.
   */
  readonly dataPolicies: DataPoliciesResource;
  /** The resource for databases. It covers the v2 `/databases` endpoints. */
  readonly databases: DatabasesResource;
  /**
   * The resource for embeds (Smart Links). It covers the v2 `/embeds` endpoints: the
   * lifecycle, the hierarchy, and the properties of an embed.
   */
  readonly embeds: EmbedsResource;
  /**
   * The resource for folders. It covers the v2 `/folders` endpoints: the lifecycle, the
   * hierarchy, and the properties of a folder.
   */
  readonly folders: FoldersResource;
  /**
   * The resource for footer comments. It has methods for tenant-wide lists of footer comments and
   * methods for the data of one comment (`/footer-comments`,
   * `/footer-comments/{id}/{children,likes,operations,versions}`).
   */
  readonly footerComments: FooterCommentsResource;
  /**
   * The resource for inline comments. Its methods get the tenant-wide list of inline comments and
   * the children, likes, operations, and version history of an inline comment
   * (`/wiki/api/v2/inline-comments/…`). {@link CommentsResource} has the methods that get the
   * list for one page and the methods for the comment lifecycle (create, get, update, and
   * delete).
   */
  readonly inlineComments: InlineCommentsResource;
  /** The resource for the available space permissions. */
  readonly spacePermissions: SpacePermissionsResource;
  /** The resource for the space role mode. */
  readonly spaceRoleMode: SpaceRoleModeResource;
  /**
   * The resource for space roles (`/space-roles`). Its methods create, get, update, and delete a
   * space role. Other methods get the list of space roles.
   */
  readonly spaceRoles: SpaceRolesResource;
  /**
   * The resource for the access of users to the site. Its methods check the access of users and
   * invite users. Each method uses a list of email addresses.
   */
  readonly users: UsersResource;
  /** The resource for the bulk lookup of users. */
  readonly usersBulk: UsersBulkResource;

  /**
   * Constructs a new Confluence API v2 client.
   *
   * @param config - The client configuration. It has `baseUrl`, `auth`, and the optional transport
   *   and middleware.
   * @throws {ValidationError} if the configuration is not valid.
   */
  constructor(config: ClientConfig) {
    const resolved = resolveConfig(config);
    const baseUrl = `${resolved.baseUrl}/wiki/api/v2`;
    const v1BaseUrl = `${resolved.baseUrl}/wiki/rest/api`;
    const transport: Transport = config.transport ?? new HttpTransport({ ...resolved, baseUrl });

    this.pages = new PagesResource(transport, baseUrl);
    this.spaces = new SpacesResource(transport, baseUrl);
    this.blogPosts = new BlogPostsResource(transport, baseUrl);
    this.comments = new CommentsResource(transport, baseUrl);
    this.attachments = new AttachmentsResource(transport, baseUrl, v1BaseUrl);
    this.labels = new LabelsResource(transport, baseUrl);
    this.customContent = new CustomContentResource(transport, baseUrl);
    this.whiteboards = new WhiteboardsResource(transport, baseUrl);
    this.tasks = new TasksResource(transport, baseUrl);
    this.versions = new VersionsResource(transport, baseUrl);
    this.adminKey = new AdminKeyResource(transport, baseUrl);
    this.app = new AppResource(transport, baseUrl);
    this.classificationLevels = new ClassificationLevelsResource(transport, baseUrl);
    this.content = new ContentResource(transport, baseUrl);
    this.dataPolicies = new DataPoliciesResource(transport, baseUrl);
    this.databases = new DatabasesResource(transport, baseUrl);
    this.embeds = new EmbedsResource(transport, baseUrl);
    this.folders = new FoldersResource(transport, baseUrl);
    this.footerComments = new FooterCommentsResource(transport, baseUrl);
    this.inlineComments = new InlineCommentsResource(transport, baseUrl);
    this.spacePermissions = new SpacePermissionsResource(transport, baseUrl);
    this.spaceRoleMode = new SpaceRoleModeResource(transport, baseUrl);
    this.spaceRoles = new SpaceRolesResource(transport, baseUrl);
    this.users = new UsersResource(transport, baseUrl);
    this.usersBulk = new UsersBulkResource(transport, baseUrl);
  }
}
