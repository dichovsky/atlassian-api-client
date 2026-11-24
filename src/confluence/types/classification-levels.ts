/**
 * A unit of data classification that an organization defines. A classification
 * level can have its own storage and handling requirements or expectations.
 */
export interface ClassificationLevel {
  readonly id?: string;
  readonly status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  readonly order?: number;
  readonly name?: string;
  readonly description?: string;
  readonly guideline?: string;
  readonly color?:
    | 'RED'
    | 'RED_BOLD'
    | 'ORANGE'
    | 'YELLOW'
    | 'GREEN'
    | 'BLUE'
    | 'NAVY'
    | 'TEAL'
    | 'PURPLE'
    | 'GREY'
    | 'LIME';
}

/**
 * The response shape for `GET /classification-levels`. The endpoint returns a
 * JSON array of {@link ClassificationLevel}, with no wrapper object.
 */
export type ListClassificationLevelsResponse = readonly ClassificationLevel[];
