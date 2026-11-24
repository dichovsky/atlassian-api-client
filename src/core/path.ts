import { ValidationError } from './errors.js';

const DOT_SEGMENT_VALUES = new Set(['.', '..']);
const MAX_DECODE_ROUNDS = 3;

/**
 * Encodes a URL path segment that the caller controls. The function also rejects a dot-segment
 * value that causes path traversal.
 */
export function encodePathSegment(value: string, paramName = 'path parameter'): string {
  if (isDotSegment(value)) {
    throw new ValidationError(`${paramName} must not be "." or ".."`);
  }
  return encodeURIComponent(value);
}

/**
 * Removes each trailing `/` from a string in linear time.
 *
 * This function replaces `value.replace(/\/+$/, '')`. That code backtracks quadratically on a long
 * run of `/` followed by a different character (CodeQL js/polynomial-redos). A run of 80,000
 * slashes made the code run for 12 s.
 */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') end--;
  return value.slice(0, end);
}

function isDotSegment(value: string): boolean {
  if (DOT_SEGMENT_VALUES.has(value)) {
    return true;
  }

  let decoded = value;

  for (let i = 0; i < MAX_DECODE_ROUNDS; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) {
        break;
      }
      decoded = next;
      if (DOT_SEGMENT_VALUES.has(decoded)) {
        return true;
      }
    } catch {
      break;
    }
  }

  return false;
}
