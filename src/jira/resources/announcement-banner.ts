import type { Transport } from '../../core/types.js';

/** The current announcement banner configuration. */
export interface AnnouncementBanner {
  /** The hash of the banner data. The client compares hash IDs to find updates. */
  readonly hashId?: string;
  readonly isDismissible: boolean;
  readonly isEnabled: boolean;
  readonly message: string;
  /** The visibility of the announcement banner. The value is `public` or `private`. */
  readonly visibility: 'public' | 'private';
}

/** The request body to update the announcement banner. */
export interface UpdateAnnouncementBannerData {
  readonly isDismissible?: boolean;
  readonly isEnabled?: boolean;
  readonly message?: string;
  readonly visibility?: string;
}

/**
 * The resource for the Jira announcement banner.
 * Its routes are GET and PUT /rest/api/3/announcementBanner.
 */
export class AnnouncementBannerResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** Gets the current announcement banner configuration. */
  async get(): Promise<AnnouncementBanner> {
    const response = await this.transport.request<AnnouncementBanner>({
      method: 'GET',
      path: `${this.baseUrl}/announcementBanner`,
    });
    return response.data;
  }

  /** Updates the announcement banner configuration. */
  async update(data: UpdateAnnouncementBannerData): Promise<void> {
    await this.transport.request<undefined>({
      method: 'PUT',
      path: `${this.baseUrl}/announcementBanner`,
      body: data,
    });
  }
}
