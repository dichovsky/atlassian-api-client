import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira issue security level.
 *
 * The BACKLOG gave `securitylevel.ts` as the file name. The file has the name
 * `security-level.ts` because of the kebab-case file name rule in project-jira-pattern.md.
 */
export interface SecurityLevel {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly isDefault?: boolean;
  readonly issueSecuritySchemeId?: string;
  readonly self?: string;
}

/**
 * The Jira Security Level resource for GET /rest/api/3/securitylevel/{id}.
 *
 * It returns the details of an issue security level.
 */
export class SecurityLevelResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the issue security level that has the specified ID.
   * GET /rest/api/3/securitylevel/{id}
   */
  async get(id: string): Promise<SecurityLevel> {
    const response = await this.transport.request<SecurityLevel>({
      method: 'GET',
      path: `${this.baseUrl}/securitylevel/${encodePathSegment(id, 'id')}`,
    });
    return response.data;
  }
}
