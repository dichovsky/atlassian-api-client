import type { Transport } from '../../core/types.js';
import type {
  ConvertContentIdsToTypesData,
  ConvertContentIdsToTypesResponse,
} from '../types/content.js';

/**
 * The resource methods for the Confluence v2 content API.
 *
 * Endpoints:
 *  - `POST /content/convert-ids-to-types` — converts a list of content IDs into the v2 content
 *    types of the content. This helps a caller that moves from v1 to v2. In v1, the `comment` type
 *    is for inline comments and for footer comments. v2 uses the different enum values
 *    `inline-comment` and `footer-comment`. If the caller cannot view the content of an ID, or if
 *    there is no content with that ID, `results` has a `null` value for that ID.
 *
 * See https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-content/
 */
export class ContentResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /**
   * Converts content IDs into their content types.
   *
   * The Confluence API accepts at most 100 IDs in each request. The server validates this limit.
   * If a caller sends more IDs than this limit, the caller gets a 400 response. The SDK does not
   * validate the limit before it sends the request. Only the server has the limit. A copy of the
   * limit in the SDK can become different from the limit on the server.
   */
  async convertIdsToTypes(
    data: ConvertContentIdsToTypesData,
  ): Promise<ConvertContentIdsToTypesResponse> {
    const response = await this.transport.request<ConvertContentIdsToTypesResponse>({
      method: 'POST',
      path: `${this.baseUrl}/content/convert-ids-to-types`,
      body: data,
    });
    return response.data;
  }
}
