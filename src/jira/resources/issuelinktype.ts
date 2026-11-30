import type { Transport } from '../../core/types.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * A Jira issue link type (for example "Blocks", "Clones", "Duplicate").
 *
 * `IssueLinkType` fields: id, inward, name, outward, self.
 *
 * When this code was written, grep found no collision of type names in src/jira/types.ts or in
 * src/jira/resources/*.ts (the result was empty).
 */
export interface IssueLinkType {
  readonly id?: string;
  readonly inward?: string;
  readonly name?: string;
  readonly outward?: string;
  readonly self?: string;
}

/** The response envelope of GET /rest/api/3/issueLinkType. */
export interface IssueLinkTypes {
  readonly issueLinkTypes: IssueLinkType[];
}

/** The request body for POST /rest/api/3/issueLinkType (B534). */
export interface CreateIssueLinkTypeData {
  readonly name: string;
  readonly inward: string;
  readonly outward: string;
}

/** The request body for PUT /rest/api/3/issueLinkType/{issueLinkTypeId} (B537). */
export interface UpdateIssueLinkTypeData {
  readonly name?: string;
  readonly inward?: string;
  readonly outward?: string;
}

/**
 * The Jira Issue Link Type resource. Its resource methods get, create, update, and delete issue
 * link types. The endpoints start with `/rest/api/3/issueLinkType` (B533-B537).
 *
 * Issue link types give the relationships between issues, and the relationships have a direction.
 * For example: "Blocks" / "is blocked by" and "Clones" / "is cloned by".
 */
export class IssueLinkTypeResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * B533: Gets all the issue link types.
   * The route is GET /rest/api/3/issueLinkType.
   *
   * Returns the array without the envelope (the `issueLinkTypes` property of the response
   * envelope). This is the same pattern as the other list endpoints that do not use pagination
   * (for example `PrioritiesResource.list`, `StatusCategoryResource.list`).
   */
  async list(): Promise<IssueLinkType[]> {
    const response = await this.transport.request<IssueLinkTypes>({
      method: 'GET',
      path: `${this.baseUrl}/issueLinkType`,
    });
    // `issueLinkTypes` is not in the spec `required` array — guard against absent field.
    return response.data.issueLinkTypes ?? [];
  }

  /**
   * B534: Creates an issue link type.
   * The route is POST /rest/api/3/issueLinkType.
   *
   * The server assigns `id` and `self`. The request body must NOT contain them, and this method
   * does not send them.
   */
  async create(data: CreateIssueLinkTypeData): Promise<IssueLinkType> {
    const response = await this.transport.request<IssueLinkType>({
      method: 'POST',
      path: `${this.baseUrl}/issueLinkType`,
      body: {
        name: data.name,
        inward: data.inward,
        outward: data.outward,
      },
    });
    return response.data;
  }

  /**
   * B536: Gets the issue link type that has the specified ID.
   * The route is GET /rest/api/3/issueLinkType/{issueLinkTypeId}.
   */
  async get(issueLinkTypeId: string): Promise<IssueLinkType> {
    const response = await this.transport.request<IssueLinkType>({
      method: 'GET',
      path: `${this.baseUrl}/issueLinkType/${encodePathSegment(issueLinkTypeId)}`,
    });
    return response.data;
  }

  /**
   * B537: Updates an issue link type.
   * The route is PUT /rest/api/3/issueLinkType/{issueLinkTypeId}.
   *
   * All the fields are optional in the spec `IssueLinkType` schema. The schema has no `required`
   * array.
   */
  async update(issueLinkTypeId: string, data: UpdateIssueLinkTypeData): Promise<IssueLinkType> {
    const body: Record<string, unknown> = {};
    if (data.name !== undefined) body['name'] = data.name;
    if (data.inward !== undefined) body['inward'] = data.inward;
    if (data.outward !== undefined) body['outward'] = data.outward;

    const response = await this.transport.request<IssueLinkType>({
      method: 'PUT',
      path: `${this.baseUrl}/issueLinkType/${encodePathSegment(issueLinkTypeId)}`,
      body,
    });
    return response.data;
  }

  /**
   * B535: Deletes an issue link type.
   * The route is DELETE /rest/api/3/issueLinkType/{issueLinkTypeId}.
   */
  async delete(issueLinkTypeId: string): Promise<void> {
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/issueLinkType/${encodePathSegment(issueLinkTypeId)}`,
    });
  }
}
