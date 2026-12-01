import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A group name entry that an ApplicationRole contains.
 * Spec: GroupName schema.
 */
export interface ApplicationRoleGroupName {
  /** The name of the group. */
  readonly name?: string;
  /** The URL for these group details. */
  readonly self?: string;
  /** The ID of the group. In all of the Atlassian products, no other group has this ID. */
  readonly groupId?: string | null;
}

/** A Jira application role. */
export interface ApplicationRole {
  readonly key: string;
  /** The groups of the application role, as group name strings. */
  readonly groups: string[];
  /** The groups of the application role, as group detail objects. */
  readonly groupDetails?: ApplicationRoleGroupName[];
  readonly name: string;
  /** The groups that have default access for this application role, as group name strings. */
  readonly defaultGroups: string[];
  /** The groups that have default access for this application role, as group detail objects. */
  readonly defaultGroupsDetails?: ApplicationRoleGroupName[];
  readonly selectedByDefault: boolean;
  readonly defined: boolean;
  readonly numberOfSeats: number;
  readonly remainingSeats: number;
  readonly userCount: number;
  readonly userCountDescription: string;
  readonly hasUnlimitedSeats: boolean;
  readonly platform: boolean;
}

/** The Jira Application Role resource. It uses GET /rest/api/3/applicationrole. */
export class ApplicationRoleResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets all the application roles. */
  async list(): Promise<ApplicationRole[]> {
    const response = await this.transport.request<ApplicationRole[]>({
      method: 'GET',
      path: `${this.baseUrl}/applicationrole`,
    });
    return response.data;
  }

  /** Gets the application role that has the specified key. */
  async get(key: string): Promise<ApplicationRole> {
    const response = await this.transport.request<ApplicationRole>({
      method: 'GET',
      path: `${this.baseUrl}/applicationrole/${encodePathSegment(key, 'key')}`,
    });
    return response.data;
  }
}
