import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';
import type { IssueType } from '../types.js';

export class IssueTypesResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets all the issue types. */
  async list(): Promise<IssueType[]> {
    const response = await this.transport.request<IssueType[]>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype`,
    });
    return response.data;
  }

  /** Gets the issue type that has the specified ID. */
  async get(id: string): Promise<IssueType> {
    const response = await this.transport.request<IssueType>({
      method: 'GET',
      path: `${this.baseUrl}/issuetype/${encodePathSegment(id)}`,
    });
    return response.data;
  }
}
