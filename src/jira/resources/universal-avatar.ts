import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';
import type { Avatar } from './avatar.js';

// Re-export Avatar so consumers of this module only need one import.
export type { Avatar };

/**
 * The system avatars and the custom avatars for a project, an issue type, or a priority. This type
 * is the same as `Avatars` in the Jira REST v3 OpenAPI spec.
 *
 * The spec makes the two arrays optional. The Avatars schema has no necessary property.
 */
export interface Avatars {
  readonly system?: Avatar[];
  readonly custom?: Avatar[];
}

/**
 * The query parameters for the crop region of {@link UniversalAvatarResource.storeAvatar}.
 * `size` is necessary. The server uses the default 0 for `x` and `y`.
 */
export interface StoreAvatarParams {
  /** The length (px) of each side of the crop region. This property is necessary. */
  readonly size: number;
  /** The X coordinate of the top-left corner of the crop region. */
  readonly x?: number;
  /** The Y coordinate of the top-left corner of the crop region. */
  readonly y?: number;
}

/** The values that the `type` path parameter accepts in all the universal-avatar endpoints. */
export type AvatarEntityType = 'project' | 'issuetype' | 'priority';

/** The values that the `size` query parameter accepts on the image-view endpoints. */
export type AvatarViewSize = 'xsmall' | 'small' | 'medium' | 'large' | 'xlarge';

/** The values that the `format` query parameter accepts on the image-view endpoints. */
export type AvatarViewFormat = 'png' | 'svg';

/** The optional query parameters for the three avatar-image-view endpoints. */
export interface GetAvatarImageParams {
  /**
   * The size that the caller wants for the image. If the caller does not give a size, the server
   * uses its default size.
   */
  readonly size?: AvatarViewSize;
  /**
   * The format that the caller wants for the image. If the caller does not give a format, the
   * server returns the image in its initial format.
   */
  readonly format?: AvatarViewFormat;
}

function asAvatarEntityType(value: string): AvatarEntityType {
  if (value === 'project' || value === 'issuetype' || value === 'priority') {
    return value;
  }
  throw new ValidationError(`type must be one of: project, issuetype, priority. Got: ${value}`);
}

function asAvatarViewSize(value: string): AvatarViewSize {
  if (
    value === 'xsmall' ||
    value === 'small' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'xlarge'
  ) {
    return value;
  }
  throw new ValidationError(
    `size must be one of: xsmall, small, medium, large, xlarge. Got: ${value}`,
  );
}

function asAvatarViewFormat(value: string): AvatarViewFormat {
  if (value === 'png' || value === 'svg') return value;
  throw new ValidationError(`format must be one of: png, svg. Got: ${value}`);
}

/**
 * The Jira universal avatar resource. It gets, uploads, and deletes the avatars of projects, issue
 * types, and priorities, and it gets the avatar images. Its URL paths start with
 * `/rest/api/3/universal_avatar`.
 *
 * It includes B791–B796.
 */
export class UniversalAvatarResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Gets the system avatars and the custom avatars for a project, an issue type, or a priority.
   *
   * B791 — `GET /rest/api/3/universal_avatar/type/{type}/owner/{entityId}`
   * @param type - The avatar entity type (`project`, `issuetype`, `priority`).
   * @param entityId - The ID of the entity that owns the avatar.
   */
  async getAvatars(type: AvatarEntityType, entityId: string): Promise<Avatars> {
    asAvatarEntityType(type); // validate
    const response = await this.transport.request<Avatars>({
      method: 'GET',
      path: `${this.baseUrl}/universal_avatar/type/${encodePathSegment(type)}/owner/${encodePathSegment(entityId)}`,
    });
    return response.data;
  }

  /**
   * Uploads a custom avatar for a project, an issue type, or a priority.
   *
   * The SDK sends the image bytes as a raw binary request body with the content-type `image/*`
   * (NOT multipart/FormData). The `size` crop parameter is necessary. The server uses the default 0
   * for `x` and `y`.
   *
   * B792 — POST /rest/api/3/universal_avatar/type/{type}/owner/{entityId}
   * @param type - The avatar entity type.
   * @param entityId - The ID of the entity that owns the avatar.
   * @param content - The raw image bytes as a `Blob`.
   * @param params - The crop parameters: `size` is necessary, and `x` and `y` are optional.
   */
  async storeAvatar(
    type: AvatarEntityType,
    entityId: string,
    content: Blob,
    params: StoreAvatarParams,
  ): Promise<Avatar> {
    asAvatarEntityType(type); // validate
    if (!Number.isInteger(params.size)) {
      throw new ValidationError('size must be an integer');
    }
    const query: Record<string, string | number> = { size: params.size };
    if (params.x !== undefined) {
      if (!Number.isInteger(params.x)) {
        throw new ValidationError('x must be an integer');
      }
      query['x'] = params.x;
    }
    if (params.y !== undefined) {
      if (!Number.isInteger(params.y)) {
        throw new ValidationError('y must be an integer');
      }
      query['y'] = params.y;
    }

    const response = await this.transport.request<Avatar>({
      method: 'POST',
      path: `${this.baseUrl}/universal_avatar/type/${encodePathSegment(type)}/owner/${encodePathSegment(entityId)}`,
      query,
      binaryBody: content,
      headers: { 'X-Atlassian-Token': 'no-check' },
    });
    return response.data;
  }

  /**
   * Deletes a custom avatar for a project, an issue type, or a priority.
   *
   * B793 — `DELETE /rest/api/3/universal_avatar/type/{type}/owner/{owningObjectId}/avatar/{id}`
   * @param type - The avatar entity type.
   * @param owningObjectId - The ID of the entity that owns the avatar.
   * @param id - The avatar ID (a number).
   */
  async deleteAvatar(type: AvatarEntityType, owningObjectId: string, id: number): Promise<void> {
    asAvatarEntityType(type); // validate
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.baseUrl}/universal_avatar/type/${encodePathSegment(type)}/owner/${encodePathSegment(owningObjectId)}/avatar/${encodePathSegment(String(id))}`,
    });
  }

  /**
   * Gets the default avatar image for the specified entity type.
   *
   * The method returns binary image bytes (`ArrayBuffer`). It works as
   * {@link IssueAttachmentsResource.downloadContent} does.
   *
   * B794 — `GET /rest/api/3/universal_avatar/view/type/{type}`
   * @param type - The avatar icon type (`issuetype`, `project`, `priority`).
   * @param params - The optional `size` and `format` query parameters.
   */
  async getAvatarImageByType(
    type: AvatarEntityType,
    params?: GetAvatarImageParams,
  ): Promise<ArrayBuffer> {
    asAvatarEntityType(type); // validate
    const query: Record<string, string> = {};
    if (params?.size !== undefined) {
      asAvatarViewSize(params.size); // validate
      query.size = params.size;
    }
    if (params?.format !== undefined) {
      asAvatarViewFormat(params.format); // validate
      query.format = params.format;
    }
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/universal_avatar/view/type/${encodePathSegment(type)}`,
      ...(Object.keys(query).length > 0 && { query }),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }

  /**
   * Gets the avatar image that has the specified ID for an entity type.
   *
   * The method returns binary image bytes (`ArrayBuffer`).
   *
   * B795 — `GET /rest/api/3/universal_avatar/view/type/{type}/avatar/{id}`
   * @param type - The avatar icon type.
   * @param id - The avatar ID (a number).
   * @param params - The optional `size` and `format` query parameters.
   */
  async getAvatarImageByID(
    type: AvatarEntityType,
    id: number,
    params?: GetAvatarImageParams,
  ): Promise<ArrayBuffer> {
    asAvatarEntityType(type); // validate
    const query: Record<string, string> = {};
    if (params?.size !== undefined) {
      asAvatarViewSize(params.size); // validate
      query.size = params.size;
    }
    if (params?.format !== undefined) {
      asAvatarViewFormat(params.format); // validate
      query.format = params.format;
    }
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/universal_avatar/view/type/${encodePathSegment(type)}/avatar/${encodePathSegment(String(id))}`,
      ...(Object.keys(query).length > 0 && { query }),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }

  /**
   * Gets the avatar image of the owner entity that has the specified entityId.
   *
   * The method returns binary image bytes (`ArrayBuffer`).
   *
   * B796 — `GET /rest/api/3/universal_avatar/view/type/{type}/owner/{entityId}`
   * @param type - The avatar icon type.
   * @param entityId - The ID of the entity that owns the avatar.
   * @param params - The optional `size` and `format` query parameters.
   */
  async getAvatarImageByOwner(
    type: AvatarEntityType,
    entityId: string,
    params?: GetAvatarImageParams,
  ): Promise<ArrayBuffer> {
    asAvatarEntityType(type); // validate
    const query: Record<string, string> = {};
    if (params?.size !== undefined) {
      asAvatarViewSize(params.size); // validate
      query.size = params.size;
    }
    if (params?.format !== undefined) {
      asAvatarViewFormat(params.format); // validate
      query.format = params.format;
    }
    const response = await this.transport.request<ArrayBuffer>({
      method: 'GET',
      path: `${this.baseUrl}/universal_avatar/view/type/${encodePathSegment(type)}/owner/${encodePathSegment(entityId)}`,
      ...(Object.keys(query).length > 0 && { query }),
      responseType: 'arrayBuffer',
    });
    return response.data;
  }
}
