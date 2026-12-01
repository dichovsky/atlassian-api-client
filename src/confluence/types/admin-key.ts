/** The Confluence admin key response (`AdminKeyResponse` in the v2 spec). */
export interface AdminKey {
  /** The account ID of the admin who has the key. */
  readonly accountId?: string;
  /**
   * The UTC timestamp at which the admin key expires automatically.
   * Format: `"YYYY-MM-DDTHH:mm:ss.sssZ"` (ISO 8601 / RFC 3339).
   */
  readonly expirationTime?: string;
}

/**
 * The request body of `POST /admin-key`, which enables or rotates an admin key.
 *
 * The Confluence REST API accepts an optional `durationInMinutes` property (1–60).
 * If you do not give the property at all, the server uses its default. The default is 10 minutes.
 */
export interface CreateAdminKeyData {
  /**
   * The time in minutes that you request for the admin key (1–60). The server default is 10.
   * The SDK validates the value before it sends the request. If the value is outside 1–60,
   * the SDK throws a `ValidationError`.
   */
  readonly durationInMinutes?: number;
}
