import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/** A Jira avatar (icon) object. */
export interface Avatar {
  readonly id: string;
  readonly isSystemAvatar?: boolean;
  readonly isSelected?: boolean;
  readonly isDeletable?: boolean;
  readonly fileName?: string;
  readonly urls?: Record<string, string>;
  /**
   * The owner of the avatar. For system avatars, the value is null. For custom avatars, the value
   * is the entity ID.
   */
  readonly owner?: string;
}

/** The response that gives the list of system avatars. */
export interface AvatarSystemResponse {
  readonly system: Avatar[];
}

/**
 * The Jira Avatar resource. It uses GET /rest/api/3/avatar/{type}/system.
 *
 * The resource returns the system avatars for the specified avatar type, for example "issuetype",
 * "project", or "user".
 */
export class AvatarResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets all the system avatars of the specified type.
   * GET /rest/api/3/avatar/{type}/system
   */
  async listSystem(type: string): Promise<AvatarSystemResponse> {
    const response = await this.transport.request<AvatarSystemResponse>({
      method: 'GET',
      path: `${this.baseUrl}/avatar/${encodePathSegment(type, 'type')}/system`,
    });
    return response.data;
  }
}
