import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The file system functions that {@link resolvePackageVersion} uses. The interface is minimal so
 * that unit tests can replace the lookup with a stub. Then the tests get the same result each time
 * and do not read the disk.
 */
export interface VersionFsDeps {
  readonly exists: (path: string) => boolean;
  readonly readFile: (path: string) => string;
}

const realFs: VersionFsDeps = {
  exists: (path) => existsSync(path),
  readFile: (path) => readFileSync(path, 'utf8'),
};

/**
 * The error that the version lookup throws if it cannot resolve the package version. It has the
 * shape of a plain Error. A caller can put it in a domain-specific error (for example
 * {@link InstallSkillError}) and keep the underlying cause.
 */
export class VersionResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VersionResolutionError';
  }
}

/** The maximum number of ancestor directories that the lookup searches before it stops. */
const MAX_WALK_DEPTH = 6;

/**
 * Resolves the package version. The function starts at the URL of a module and goes up the
 * directory tree. It reads the nearest `package.json` and returns its non-empty `version` string.
 *
 * The CLI entry (`--version` output) and the skill installer (frontmatter stamping) use this
 * function. The two uses have the same lookup. One function for both keeps `package.json` as the
 * only source of the version. This prevents the difference that caused B031 (the CLI had the
 * hardcoded version `0.1.0` but the package had the version `0.7.0`).
 *
 * @throws {VersionResolutionError} if the function finds no `package.json` after it searches
 *   {@link MAX_WALK_DEPTH} ancestor directories, or if the nearest `package.json` has no usable
 *   `version` field.
 */
export function resolvePackageVersion(moduleUrl: string, fs: VersionFsDeps = realFs): string {
  const start = dirname(fileURLToPath(moduleUrl));
  let dir = start;
  for (let i = 0; i < MAX_WALK_DEPTH; i++) {
    const candidate = join(dir, 'package.json');
    if (fs.exists(candidate)) {
      return readVersionFrom(candidate, fs);
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new VersionResolutionError(`Could not locate package.json starting from ${start}`);
}

/**
 * Reads and validates one `package.json` candidate. The function throws
 * {@link VersionResolutionError} for a read error and for malformed JSON. It throws the same error
 * for a JSON value that is not an object, and for a missing or invalid `version` field. Then the
 * caller gets the same domain error type for all of these problems. PR #24 review (Copilot).
 */
function readVersionFrom(candidate: string, fs: VersionFsDeps): string {
  let raw: string;
  try {
    raw = fs.readFile(candidate);
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw new VersionResolutionError(`Failed to read package.json at ${candidate}: ${cause}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    /* c8 ignore start — `JSON.parse` always throws `SyntaxError` (an `Error`
       subclass); the `String(err)` fallback is defensive against custom
       engines or polyfills surfacing a non-Error rejection. */
    const cause = err instanceof Error ? err.message : String(err);
    throw new VersionResolutionError(`Failed to parse package.json at ${candidate}: ${cause}`);
    /* c8 ignore stop */
  }

  if (parsed === null || typeof parsed !== 'object') {
    throw new VersionResolutionError(`package.json at ${candidate} is not a JSON object`);
  }

  const version = (parsed as { version?: unknown }).version;
  if (typeof version !== 'string' || version.length === 0) {
    throw new VersionResolutionError(`package.json at ${candidate} has no version field`);
  }
  return version;
}
