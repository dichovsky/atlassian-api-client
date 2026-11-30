import type { Transport } from '../../core/types.js';
import { ValidationError } from '../../core/errors.js';
import { encodePathSegment } from '../../core/path.js';

/**
 * The response of GET /rest/operations/1.0/linkedWorkspaces.
 * It has the list of linked workspace IDs.
 * Spec: OperationsWorkspaceIds. The spec makes workspaceIds necessary.
 */
export interface OperationsLinkedWorkspacesResponse {
  readonly workspaceIds: string[];
}

/**
 * The request body of POST /rest/operations/1.0/linkedWorkspaces/bulk.
 */
export interface BulkCreateOperationsLinkedWorkspacesBody {
  readonly workspaceIds: string[];
}

/**
 * The response of POST /rest/operations/1.0/linkedWorkspaces/bulk.
 */
export interface BulkCreateOperationsLinkedWorkspacesResponse {
  readonly acceptedWorkspaceIds?: string[];
}

/**
 * The response of GET /rest/security/1.0/linkedWorkspaces.
 * It has the list of linked workspace IDs.
 * Spec: SecurityWorkspaceIds. The spec makes workspaceIds necessary.
 */
export interface SecurityLinkedWorkspacesResponse {
  readonly workspaceIds: string[];
}

/**
 * The response of GET /rest/security/1.0/linkedWorkspaces/{workspaceId}.
 * Spec: SecurityWorkspaceResponse. The spec makes workspaceId and updatedAt necessary.
 */
export interface SecurityLinkedWorkspace {
  readonly workspaceId: string;
  readonly updatedAt: string;
}

/**
 * The request body of POST /rest/security/1.0/linkedWorkspaces/bulk.
 */
export interface BulkCreateSecurityLinkedWorkspacesBody {
  readonly workspaceIds: string[];
}

/**
 * The resource for Jira linked workspaces. It has the resource methods for operations/1.0 and
 * security/1.0.
 *
 * Operations endpoints (B984-B986):
 *   GET    /rest/operations/1.0/linkedWorkspaces
 *   DELETE /rest/operations/1.0/linkedWorkspaces/bulk
 *   POST   /rest/operations/1.0/linkedWorkspaces/bulk
 *
 * Security endpoints (B995-B998):
 *   GET    /rest/security/1.0/linkedWorkspaces
 *   GET    /rest/security/1.0/linkedWorkspaces/{workspaceId}
 *   DELETE /rest/security/1.0/linkedWorkspaces/bulk
 *   POST   /rest/security/1.0/linkedWorkspaces/bulk
 *
 * @devnotes The URL paths start with `/rest/operations/1.0` or `/rest/security/1.0` (not
 *   `/rest/api/3`).
 *   Operations spec: https://developer.atlassian.com/cloud/jira/software/rest/api-group-operations/
 *   Security spec:   https://developer.atlassian.com/cloud/jira/software/rest/api-group-security-information/
 */
export class LinkedWorkspacesResource {
  constructor(
    private readonly transport: Transport,
    private readonly operationsBaseUrl: string,
    private readonly securityBaseUrl: string,
  ) {}

  // ── Operations endpoints ────────────────────────────────────────────────────

  /**
   * Gets the linked workspaces from the Operations API.
   * The route is GET /rest/operations/1.0/linkedWorkspaces.
   */
  async listOperations(): Promise<OperationsLinkedWorkspacesResponse> {
    const response = await this.transport.request<OperationsLinkedWorkspacesResponse>({
      method: 'GET',
      path: `${this.operationsBaseUrl}/linkedWorkspaces`,
    });
    return response.data;
  }

  /**
   * Deletes linked workspaces in bulk with the Operations API.
   * The route is DELETE /rest/operations/1.0/linkedWorkspaces/bulk.
   *
   * @param workspaceIds - The workspace IDs to delete, as a comma-separated string.
   */
  async bulkDeleteOperations(workspaceIds: string): Promise<void> {
    if (!workspaceIds || workspaceIds.trim() === '') {
      throw new ValidationError('workspaceIds must be a non-empty comma-separated string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.operationsBaseUrl}/linkedWorkspaces/bulk`,
      query: { workspaceIds },
    });
  }

  /**
   * Creates (links) workspaces in bulk with the Operations API.
   * The route is POST /rest/operations/1.0/linkedWorkspaces/bulk.
   */
  async bulkCreateOperations(
    body: BulkCreateOperationsLinkedWorkspacesBody,
  ): Promise<BulkCreateOperationsLinkedWorkspacesResponse> {
    if (!body.workspaceIds || body.workspaceIds.length === 0) {
      throw new ValidationError('workspaceIds must contain at least one ID');
    }
    const response = await this.transport.request<BulkCreateOperationsLinkedWorkspacesResponse>({
      method: 'POST',
      path: `${this.operationsBaseUrl}/linkedWorkspaces/bulk`,
      body,
    });
    return response.data;
  }

  // ── Security endpoints ──────────────────────────────────────────────────────

  /**
   * Gets the linked workspaces from the Security API.
   * The route is GET /rest/security/1.0/linkedWorkspaces.
   */
  async listSecurity(): Promise<SecurityLinkedWorkspacesResponse> {
    const response = await this.transport.request<SecurityLinkedWorkspacesResponse>({
      method: 'GET',
      path: `${this.securityBaseUrl}/linkedWorkspaces`,
    });
    return response.data;
  }

  /**
   * Gets one linked workspace by ID from the Security API.
   * The route is GET /rest/security/1.0/linkedWorkspaces/{workspaceId}.
   */
  async getSecurity(workspaceId: string): Promise<SecurityLinkedWorkspace> {
    const response = await this.transport.request<SecurityLinkedWorkspace>({
      method: 'GET',
      path: `${this.securityBaseUrl}/linkedWorkspaces/${encodePathSegment(workspaceId, 'workspaceId')}`,
    });
    return response.data;
  }

  /**
   * Deletes linked workspaces in bulk with the Security API.
   * The route is DELETE /rest/security/1.0/linkedWorkspaces/bulk.
   *
   * @param workspaceIds - The workspace IDs to delete, as a comma-separated string.
   */
  async bulkDeleteSecurity(workspaceIds: string): Promise<void> {
    if (!workspaceIds || workspaceIds.trim() === '') {
      throw new ValidationError('workspaceIds must be a non-empty comma-separated string');
    }
    await this.transport.request<undefined>({
      method: 'DELETE',
      path: `${this.securityBaseUrl}/linkedWorkspaces/bulk`,
      query: { workspaceIds },
    });
  }

  /**
   * Creates (links) workspaces in bulk with the Security API.
   * The route is POST /rest/security/1.0/linkedWorkspaces/bulk.
   */
  async bulkCreateSecurity(body: BulkCreateSecurityLinkedWorkspacesBody): Promise<void> {
    if (!body.workspaceIds || body.workspaceIds.length === 0) {
      throw new ValidationError('workspaceIds must contain at least one ID');
    }
    await this.transport.request<undefined>({
      method: 'POST',
      path: `${this.securityBaseUrl}/linkedWorkspaces/bulk`,
      body,
    });
  }
}
