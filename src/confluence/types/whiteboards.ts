import type { ContentSortOrder } from './common.js';

/**
 * The values that `WhiteboardCreateRequest.templateKey` accepts.
 * The type has the same values as the closed enum (53 values) in the Confluence v2 OpenAPI spec.
 */
export type WhiteboardTemplateKey =
  | '2x2-prioritization'
  | '4ls-retro'
  | 'annual-calendar'
  | 'brainwriting'
  | 'concept-map'
  | 'crazy-8s'
  | 'daily-sync'
  | 'disruptive-brainstorm'
  | 'dot-voting'
  | 'elevator-pitch'
  | 'flow-chart'
  | 'gap-analysis'
  | 'ice-breakers'
  | 'incident-postmortem'
  | 'journey-mapping-kit'
  | 'kanban-board'
  | 'lean-coffee'
  | 'network-of-teams'
  | 'org-chart'
  | 'pi-planning'
  | 'prioritization'
  | 'prioritization-experiment'
  | 'product-roadmap'
  | 'product-vision-board'
  | 'rice'
  | 'sailboat-retro'
  | 'service-blueprint'
  | 'simple-retrospective'
  | 'sprint-planning'
  | 'sticky-note-pack'
  | 'swimlanes'
  | 'team-formation-guide'
  | 'timeline'
  | 'timeline-workflow'
  | 'user-story-map'
  | 'workflow'
  | 'vision-board'
  | 'venn-diagram'
  | 'storyboard'
  | 'action-plan'
  | 'root-cause-analysis'
  | 'executive-summary'
  | 'stakeholder-mapping'
  | 'annual-calendar-2025-2026'
  | 'health-monitor'
  | 'okr-planning'
  | 'swot-analysis'
  | 'poker-planning'
  | 'fishbone-diagram'
  | 'risk-assessment'
  | 'bounded-context'
  | 'hopes-and-fears'
  | 'swimlane-vertical';

/**
 * The values that `WhiteboardCreateRequest.locale` accepts.
 * The type has the same values as the closed enum (21 values) in the Confluence v2 OpenAPI spec.
 */
export type WhiteboardLocale =
  | 'de-DE'
  | 'cs-CZ'
  | 'ko-KR'
  | 'fr-FR'
  | 'it-IT'
  | 'ja-JP'
  | 'nl-NL'
  | 'nb-NO'
  | 'da-DK'
  | 'sv-SE'
  | 'fi-FI'
  | 'ru-RU'
  | 'pl-PL'
  | 'tr-TR'
  | 'hu-HU'
  | 'en-GB'
  | 'en-US'
  | 'pt-BR'
  | 'zh-CN'
  | 'zh-TW'
  | 'es-ES';

/**
 * The version metadata in a `WhiteboardSingle` response.
 * The type has the same shape as the `Version` schema in the Confluence v2 OpenAPI spec.
 */
export interface WhiteboardVersion {
  readonly createdAt?: string;
  readonly message?: string;
  readonly number?: number;
  readonly minorEdit?: boolean;
  readonly authorId?: string;
}

/**
 * A Confluence whiteboard. The type has the same shape as the `WhiteboardSingle` schema in the
 * Confluence v2 OpenAPI spec.
 */
export interface Whiteboard {
  readonly id: string;
  readonly type?: string;
  readonly status?: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly parentType?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
  readonly position?: number | null;
  readonly authorId?: string;
  readonly ownerId?: string;
  readonly createdAt?: string;
  readonly spaceId?: string;
  readonly version?: WhiteboardVersion;
  readonly _links?: Record<string, string>;
}

/** The request body of the request that creates a whiteboard. */
export interface CreateWhiteboardData {
  readonly spaceId: string;
  readonly title?: string;
  readonly parentId?: string;
  readonly templateKey?: WhiteboardTemplateKey;
  readonly locale?: WhiteboardLocale;
}

/** The query parameters of `POST /whiteboards`. */
export interface CreateWhiteboardParams {
  /**
   * If true, the server creates a private whiteboard. Only the user who creates it can see it.
   */
  readonly private?: boolean;
}

/** The query parameters of `GET /whiteboards/{id}`. */
export interface GetWhiteboardParams {
  readonly 'include-collaborators'?: boolean;
  readonly 'include-direct-children'?: boolean;
  readonly 'include-operations'?: boolean;
  readonly 'include-properties'?: boolean;
}

/** One ancestor entry that `GET /whiteboards/{id}/ancestors` returns. */
export interface WhiteboardAncestor {
  readonly id: string;
  readonly type?: 'page' | 'whiteboard' | 'database' | 'embed' | 'folder';
}

/** The parameters of the request that gets the ancestors of a whiteboard. */
export interface ListWhiteboardAncestorsParams {
  readonly limit?: number;
}

/**
 * The response of `GET /whiteboards/{id}/ancestors`.
 *
 * As for databases, the endpoint returns a `{ results }` wrapper object **without** the
 * `_links.next` cursor. A caller gets more pages when it sends the request again with the ID of
 * the highest ancestor. The endpoint does not use a cursor for this.
 */
export interface WhiteboardAncestorsResponse {
  readonly results: readonly WhiteboardAncestor[];
}

/** A descendant entry that `GET /whiteboards/{id}/descendants` returns. */
export interface WhiteboardDescendant {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly parentId?: string;
  readonly depth?: number;
  readonly childPosition?: number;
}

/** The parameters of the request that gets the descendants of a whiteboard. */
export interface ListWhiteboardDescendantsParams {
  readonly limit?: number;
  readonly depth?: number;
  readonly cursor?: string;
}

/** A direct child entry that `GET /whiteboards/{id}/direct-children` returns. */
export interface WhiteboardChild {
  readonly id: string;
  readonly status?: 'current' | 'archived';
  readonly title?: string;
  readonly type?: string;
  readonly spaceId?: string;
  readonly childPosition?: number;
}

/** The parameters of the request that gets the direct children of a whiteboard. */
export interface ListWhiteboardChildrenParams {
  readonly limit?: number;
  readonly cursor?: string;
  /**
   * The sort order. Whiteboards use the same `ContentSortOrder` values as
   * `/databases/{id}/direct-children`.
   */
  readonly sort?: ContentSortOrder;
}

/** A permitted operation entry that `GET /whiteboards/{id}/operations` returns. */
export interface WhiteboardOperation {
  readonly operation?: string;
  readonly targetType?: string;
}

/** The response of `GET /whiteboards/{id}/operations`. */
export interface WhiteboardOperationsResponse {
  readonly operations?: readonly WhiteboardOperation[];
}

/**
 * The request body of `PUT /whiteboards/{id}/classification-level`.
 *
 * `id` identifies the classification level that the request applies. `status` must always be
 * `"current"`. This is the only value that the server accepts.
 */
export interface UpdateWhiteboardClassificationLevelData {
  readonly id: string;
  readonly status: 'current';
}

/**
 * The request body of `POST /whiteboards/{id}/classification-level/reset`.
 *
 * The server requires only `status: "current"`. The request tells the server to use the default
 * classification of the space for the whiteboard.
 */
export interface ResetWhiteboardClassificationLevelData {
  readonly status: 'current';
}
