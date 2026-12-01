import type { Transport } from '../../core/types.js';

/** A Jira column (navigator column configuration) that GET /settings/columns returns. */
export interface Column {
  readonly label?: string;
  readonly value?: string;
}

/** The Jira Settings resource for GET and PUT /rest/api/3/settings/columns. */
export class SettingsResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the default issue navigator columns. */
  async getColumns(): Promise<Column[]> {
    const response = await this.transport.request<Column[]>({
      method: 'GET',
      path: `${this.baseUrl}/settings/columns`,
    });
    return response.data;
  }

  /**
   * Sets the default columns for the issue navigator.
   * Jira admin permissions are necessary.
   *
   * @param columns - An array of column field IDs, for example `['issuekey', 'summary']`.
   *   In the spec, PUT /rest/api/3/settings/columns accepts `multipart/form-data` with
   *   one `columns` form field for each column ID string. An empty
   *   array removes all the default columns.
   */
  async setColumns(columns: string[]): Promise<void> {
    const formData = new FormData();
    for (const col of columns) {
      formData.append('columns', col);
    }
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/settings/columns`,
      formData,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
  }
}
