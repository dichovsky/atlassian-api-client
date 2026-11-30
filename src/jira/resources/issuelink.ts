import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira issue link type that the link requests use.
 * Spec: `IssueLinkType` schema (id, inward, name, outward, self).
 */
export interface IssueLinkTypeRef {
  readonly id?: string;
  readonly inward?: string;
  readonly name?: string;
  readonly outward?: string;
  readonly self?: string;
}

/**
 * The key fields of a linked issue. They are in responses only.
 * Spec: `Fields` schema. The `LinkedIssue.fields` property has this schema in GET responses.
 *
 * The type of all the sub-object fields (assignee, issueType, priority, status, timetracking) is
 * `unknown`. The cause is that the sub-schemas of these fields (UserDetails, IssueTypeDetails,
 * Priority, StatusDetails, TimeTrackingDetails) are in the shared Jira types. These shared types
 * are outside the scope of this resource.
 */
export interface LinkedIssueFields {
  /** The summary description of the linked issue. */
  readonly summary?: string;
  /** The assignee of the linked issue. */
  readonly assignee?: unknown;
  /** The type of the linked issue. */
  readonly issueType?: unknown;
  /** @deprecated Use `issueType`. */
  readonly issuetype?: unknown;
  /** The priority of the linked issue. */
  readonly priority?: unknown;
  /** The status of the linked issue. */
  readonly status?: unknown;
  /** The time tracking information of the linked issue. */
  readonly timetracking?: unknown;
}

/**
 * The linked issue on the inward side or on the outward side of a link.
 * Spec: `LinkedIssue` schema (fields, id, key, self).
 */
export interface LinkedIssue {
  readonly id?: string;
  readonly key?: string;
  readonly self?: string;
  /** The key fields of the linked issue. They are in responses only. Requests do not have them. */
  readonly fields?: LinkedIssueFields;
}

/**
 * An optional comment to add to the outward issue of a new link.
 * Spec: `Comment` schema (additionalProperties: true, so the schema allows more fields).
 *
 * This interface lists only the writable fields. It does not list the read-only response fields
 * (for example author, created, and id).
 */
export interface IssueLinkComment {
  /**
   * The comment body in Atlassian Document Format.
   * @see https://developer.atlassian.com/cloud/jira/platform/apis/document/structure/
   */
  readonly body?: unknown;
  /** The visibility restriction of the comment. */
  readonly visibility?: {
    readonly type?: string;
    readonly value?: string;
    readonly identifier?: string;
  };
  /** The optional properties of the comment. */
  readonly properties?: readonly { readonly key: string; readonly value: unknown }[];
  /** This index signature allows the other fields that the server accepts. */
  readonly [key: string]: unknown;
}

/**
 * An issue link that GET /rest/api/3/issueLink/{linkId} returns.
 * Spec: `IssueLink` schema.
 */
export interface IssueLink {
  readonly id?: string;
  readonly self?: string;
  readonly type: IssueLinkTypeRef;
  readonly inwardIssue: LinkedIssue;
  readonly outwardIssue: LinkedIssue;
}

/**
 * The request body for POST /rest/api/3/issueLink (B530).
 * Spec: `LinkIssueRequestJsonBean` schema.
 */
export interface CreateIssueLinkData {
  /** The type of link between the issues. This property is necessary. */
  readonly type: IssueLinkTypeRef;
  /** The inward issue of the link. This property is necessary. */
  readonly inwardIssue: LinkedIssue;
  /** The outward issue of the link. This property is necessary. */
  readonly outwardIssue: LinkedIssue;
  /** An optional comment to add to the outward issue. */
  readonly comment?: IssueLinkComment;
}

/**
 * The Jira Issue Link resource. Its resource methods create, get, and delete issue links. The
 * endpoints start with `/rest/api/3/issueLink` (B530-B532).
 *
 * Issue links give the relationship between two issues (for example "TEST-1 blocks TEST-2"). This
 * resource is different from `IssueLinkTypeResource`, which manages the definitions of the link
 * types (B533-B537).
 */
export class IssueLinkResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B530: Creates an issue link.
   * The route is POST /rest/api/3/issueLink.
   *
   * Returns void. The 201 response in the spec has an empty body. To get the ID of the created
   * link, read the `issuelinks` field of the linked issue.
   */
  async create(data: CreateIssueLinkData): Promise<void> {
    const body: Record<string, unknown> = {
      type: data.type,
      inwardIssue: data.inwardIssue,
      outwardIssue: data.outwardIssue,
    };
    if (data.comment !== undefined) {
      body['comment'] = data.comment;
    }
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.baseUrl}/issueLink`,
      body,
    });
  }

  /**
   * B532: Gets the issue link that has the specified ID.
   * The route is GET /rest/api/3/issueLink/{linkId}.
   */
  async get(linkId: string): Promise<IssueLink> {
    const response = await this.transport.request<IssueLink>({
      method: 'GET',
      path: `${this.baseUrl}/issueLink/${encodePathSegment(linkId)}`,
    });
    return response.data;
  }

  /**
   * B531: Deletes an issue link.
   * The route is DELETE /rest/api/3/issueLink/{linkId}.
   *
   * Returns void. On success, the server returns 204 No Content.
   */
  async delete(linkId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issueLink/${encodePathSegment(linkId)}`,
    });
  }
}
