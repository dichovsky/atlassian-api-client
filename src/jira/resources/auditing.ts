import type { Transport } from '../../core/types.js';
import { validatePageSize } from '../../core/pagination.js';

/** One field change in an audit record. Spec: `ChangedValueBean` (it has no required array). */
export interface AuditRecordChangedValue {
  readonly fieldName?: string;
  readonly changedFrom?: string;
  readonly changedTo?: string;
}

/**
 * An object that is related to an audit record, for example the affected issue or project. Spec:
 * `AssociatedItemBean` (it has no required array).
 */
export interface AuditRecordAssociatedItem {
  readonly id?: string;
  readonly name?: string;
  readonly typeName?: string;
  readonly parentId?: string;
  readonly parentName?: string;
}

/** One Jira audit log record. Spec: `AuditRecordBean` (it has no required array). */
export interface AuditRecord {
  readonly id?: number;
  readonly summary?: string;
  readonly description?: string;
  readonly remoteAddress?: string;
  readonly authorKey?: string;
  readonly created?: string;
  readonly category?: string;
  readonly eventSource?: string;
  readonly objectItem?: AuditRecordAssociatedItem;
  readonly changedValues?: AuditRecordChangedValue[];
  readonly associatedItems?: AuditRecordAssociatedItem[];
}

/** The paginated response of GET /rest/api/3/auditing/record. */
export interface AuditRecordsResponse {
  readonly offset: number;
  readonly limit: number;
  readonly total: number;
  readonly records: AuditRecord[];
}

/** The parameters to get a list of audit records. */
export interface ListAuditRecordsParams {
  /** The offset for pagination. */
  readonly offset?: number;
  /** The maximum number of records that the server returns on each page (1–1000). */
  readonly limit?: number;
  /**
   * A text filter. The server matches the text against the summary, the description, the
   * category, and other audit fields.
   */
  readonly filter?: string;
  /** An ISO-8601 datetime. The server returns the records that were created from this date. */
  readonly from?: string;
  /** An ISO-8601 datetime. The server returns the records that were created until this date. */
  readonly to?: string;
}

/** The Jira Auditing resource. It uses GET /rest/api/3/auditing/record. */
export class AuditingResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets one page of the audit records. The caller can use optional filters. The method uses offset
   * pagination.
   */
  async list(params?: ListAuditRecordsParams): Promise<AuditRecordsResponse> {
    if (params?.limit !== undefined) validatePageSize(params.limit, 'limit');

    const query: Record<string, string | number | undefined> = {};
    if (params?.offset !== undefined) query['offset'] = params.offset;
    if (params?.limit !== undefined) query['limit'] = params.limit;
    if (params?.filter !== undefined) query['filter'] = params.filter;
    if (params?.from !== undefined) query['from'] = params.from;
    if (params?.to !== undefined) query['to'] = params.to;

    const response = await this.transport.request<AuditRecordsResponse>({
      method: 'GET',
      path: `${this.baseUrl}/auditing/record`,
      query,
    });
    return response.data;
  }

  /** Gets each audit record from all the pages. The generator gets the pages automatically. */
  async *listAll(params?: Omit<ListAuditRecordsParams, 'offset'>): AsyncGenerator<AuditRecord> {
    const pageSize = params?.limit ?? 1000;
    validatePageSize(pageSize, 'limit');

    const query: Record<string, string | number | undefined> = {};
    if (params?.filter !== undefined) query['filter'] = params.filter;
    if (params?.from !== undefined) query['from'] = params.from;
    if (params?.to !== undefined) query['to'] = params.to;

    let offset = 0;
    while (true) {
      const response = await this.transport.request<AuditRecordsResponse>({
        method: 'GET',
        path: `${this.baseUrl}/auditing/record`,
        query: { ...query, offset, limit: pageSize },
      });
      const { records, total } = response.data;
      for (const record of records) {
        yield record;
      }
      if (records.length === 0 || offset + records.length >= total) break;
      offset += records.length;
    }
  }
}
