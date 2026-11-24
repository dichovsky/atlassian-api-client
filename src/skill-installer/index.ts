import {
  readFileSync,
  mkdirSync,
  statSync,
  lstatSync,
  realpathSync,
  unlinkSync,
  readdirSync,
  existsSync,
  openSync,
  writeSync,
  closeSync,
  constants as fsConstants,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { resolvePackageVersion as resolveVersionFromPackage } from '../cli/version.js';

export const SKILL_NAME = 'atlassian-api-client-cli';

export interface InstallSkillOptions {
  readonly target: string;
  readonly force: boolean;
  readonly dryRun: boolean;
  readonly print: boolean;
}

export interface InstallSkillResult {
  readonly action: 'copied' | 'noop-same-version' | 'printed' | 'dry-run';
  readonly source: string;
  readonly target: string;
  readonly files: readonly string[];
  readonly version: string;
}

export class InstallSkillError extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode: number) {
    super(message);
    this.name = 'InstallSkillError';
    this.exitCode = exitCode;
  }
}

export interface FilesystemDeps {
  readonly readFile: (path: string) => string;
  readonly writeFile: (path: string, content: string) => void;
  readonly mkdir: (path: string) => void;
  readonly exists: (path: string) => boolean;
  readonly readDir: (path: string) => readonly string[];
  readonly isDirectory: (path: string) => boolean;
  /**
   * Returns `true` if the path exists AND is a symbolic link. During file writes,
   * {@link runInstall} uses it to refuse to follow symlinks that an attacker planted (B030).
   *
   * This property is optional, for backward compatibility with custom fs adapters. If it is
   * absent, the symlink guard does nothing, and the install behaves as it did before B030.
   */
  readonly isSymlink?: (path: string) => boolean;
  /**
   * Removes a path. The installer uses it to unlink a refused symlink before the write to the
   * destination.
   */
  readonly unlink?: (path: string) => void;
  /**
   * Resolves a path to its canonical absolute form (it follows the symlinks in the parent chain).
   * The installer uses it to make sure that each destination resolves to a path inside the
   * install target. This protects against an escape through a symlinked parent directory (the PR
   * review of B030 found this problem). This property is optional, for backward compatibility.
   */
  readonly realpath?: (path: string) => string;
}

/**
 * Opens `path` for writing in a way that REFUSES to follow a final-component symlink. This closes
 * the TOCTOU window between the `assertDestUnderTarget` check before the write and the actual
 * write (PR review of round 3).
 *
 * **Platform guarantee (PR review of round 4 → round 5):**
 *
 * - **POSIX (Linux/macOS/etc.):** The kernel `open(2)` call obeys `O_NOFOLLOW`. If a symlink
 *   replaces the final component between the pre-check and this open, the open fails with `ELOOP`.
 *   The code maps this error to `InstallSkillError` below. In practice, the final-component
 *   TOCTOU window is closed.
 *
 * - **Windows:** `O_NOFOLLOW` is NOT a Win32 concept. The libuv mapping of the `openSync` flags
 *   ignores it without an error. The kernel `CreateFileW` call has no built-in equivalent that
 *   refuses to follow a reparse point at the leaf. Because of this, the defense-in-depth chain on
 *   Windows has these parts:
 *     1. `assertDestUnderTarget` confirms that the canonical parent stays inside the install
 *        root. This catches symlinked PARENT directories.
 *     2. The `fs.isSymlink?.(dest)` pre-check in `runInstall` catches a leaf symlink that
 *        someone planted before the install starts.
 *     3. The code opens the file with `O_TRUNC`, so that it overwrites a regular file in place
 *        and does not write through a symlink.
 *
 *   On Windows, a local attacker can still cause the write to follow a leaf reparse point. For
 *   this, the attacker must win a race of less than one millisecond between the `isSymlink`
 *   pre-check and this open call. To close this window completely, the code needs a
 *   `CreateFileW` wrapper with `FILE_FLAG_OPEN_REPARSE_POINT` in a native add-on. This is out of
 *   scope for the install-skill threat model (the user's own `~/.claude/skills/` directory). This
 *   comment documents the limitation, so that it does not overstate the guarantee.
 *
 * The POSIX TOCTOU window that remains is only for swaps of a PARENT directory. For this, an
 * attacker must swap an entire ancestor directory between the containment check and this open.
 * This class is much harder to exploit. It is documented on `runInstall`.
 */
function writeFileNoFollow(path: string, content: string): void {
  // O_NOFOLLOW = refuse if the LAST component is a symlink (POSIX-only;
  //              silently ignored on Windows — see function doc-comment).
  // O_TRUNC ensures we overwrite atomically when the file already exists
  //         (matches `writeFileSync` semantics for non-symlink targets).
  const flags =
    fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_TRUNC | fsConstants.O_NOFOLLOW;
  let fd: number;
  try {
    fd = openSync(path, flags, 0o644);
  } catch (err) {
    /* c8 ignore start — only reachable via a genuine race-condition swap
       between the pre-check (`assertDestUnderTarget`) and this open call,
       which is the precise TOCTOU window this branch exists to close. The
       happy path never hits it because the pre-check catches a symlink
       (and unlinks under --force) before we reach openSync. */
    const code = (err as { code?: unknown }).code;
    if (code === 'ELOOP') {
      throw new InstallSkillError(
        `Refusing to follow symlink at ${path} during write (TOCTOU guard). ` +
          `Remove the symlink and re-run.`,
        2,
      );
    }
    throw err;
    /* c8 ignore stop */
  }
  try {
    // PR review (round 4): `writeSync` is NOT guaranteed to flush the
    // whole buffer in one call (the return value is the number of bytes
    // actually written). On short writes — possible for very large
    // files or when the underlying file is a pipe/socket — the
    // un-written tail would be silently dropped, leaving the installed
    // skill file truncated. Loop until the byte count matches.
    const buffer = Buffer.from(content, 'utf8');
    let offset = 0;
    while (offset < buffer.length) {
      const written = writeSync(fd, buffer, offset, buffer.length - offset);
      /* c8 ignore start — defensive: a 0-byte write would otherwise spin
         forever. Not reachable through any documented Node fs behaviour;
         this protects against a misbehaving custom filesystem driver. */
      if (written <= 0) {
        throw new InstallSkillError(
          `writeSync stalled at offset ${offset}/${buffer.length} for ${path}.`,
          1,
        );
      }
      /* c8 ignore stop */
      offset += written;
    }
  } finally {
    closeSync(fd);
  }
}

const realFs: FilesystemDeps = {
  readFile: (path) => readFileSync(path, 'utf8'),
  writeFile: (path, content) => writeFileNoFollow(path, content),
  mkdir: (path) => mkdirSync(path, { recursive: true }),
  exists: (path) => existsSync(path),
  readDir: (path) => readdirSync(path),
  isDirectory: (path) => statSync(path).isDirectory(),
  isSymlink: (path) => {
    try {
      return lstatSync(path).isSymbolicLink();
    } catch {
      return false;
    }
  },
  unlink: (path) => unlinkSync(path),
  realpath: (path) => {
    try {
      return realpathSync(path);
    } catch {
      // Path may not exist or be unreadable (e.g. EACCES on the parent
      // chain). Callers always pass an existing path in the happy flow, so
      // this branch is defensive — return the input unchanged so containment
      // checks fall back to a literal comparison.
      /* c8 ignore next */
      return path;
    }
  },
};

/**
 * Gets the directory of the bundled skill source, relative to the specified module URL.
 *
 * **Anchor:** The caller MUST pass the URL of the CLI shim module
 * (`dist/cli/commands/install-skill.js`). From that location, the `skill/` directory is exactly 3
 * levels up (commands → cli → dist → <packageRoot>). A different module URL (for example the URL
 * of this file, `dist/skill-installer/install-skill.js`) needs only 2 levels up, so it gives an
 * incorrect path. Do not change the anchor unless you also change the depth to agree with it.
 */
export function resolveSkillSource(moduleUrl: string): string {
  // From dist/cli/commands/install-skill.js the skill/ dir sits 3 levels up.
  // From src/cli/commands/install-skill.ts (in tests) it also sits 3 levels up.
  return resolve(dirname(fileURLToPath(moduleUrl)), '..', '..', '..', 'skill');
}

/**
 * Gets the package version. The function calls the shared CLI helper and maps each failure to an
 * {@link InstallSkillError}. This keeps the exit-code contract of the installer (1 = setup error).
 *
 * The shared resolver (and its tests) are in `src/cli/version.ts`. This function is a thin
 * adapter. It stays so that the installer keeps one file-local error type for its callers.
 */
export function resolvePackageVersion(moduleUrl: string, fs: FilesystemDeps = realFs): string {
  try {
    return resolveVersionFromPackage(moduleUrl, {
      exists: fs.exists,
      readFile: fs.readFile,
    });
  } catch (err) {
    // `resolveVersionFromPackage` normalises every failure mode into a
    // `VersionResolutionError`, so we can wrap unconditionally and preserve
    // the installer's exit-code-1 contract for setup failures. The
    // `instanceof Error` check is a defensive fallback against a future
    // shared-helper change that surfaces a non-Error rejection.
    /* c8 ignore next — defensive ternary fallback. */
    const message = err instanceof Error ? err.message : String(err);
    throw new InstallSkillError(message, 1);
  }
}

/** Gets the install target. The result depends on the combination of flags. */
export function resolveInstallTarget(
  options: Record<string, string | boolean | undefined>,
  env: NodeJS.ProcessEnv,
  cwd: string,
): string {
  const envHome = env['HOME'];
  const home = typeof envHome === 'string' && envHome.length > 0 ? envHome : homedir();

  const explicit = options['path'];
  if (typeof explicit === 'string' && explicit.length > 0) {
    return resolve(cwd, expandTilde(explicit, home));
  }
  if (options['local'] === true) {
    return resolve(cwd, '.claude', 'skills', SKILL_NAME);
  }
  return resolve(home, '.claude', 'skills', SKILL_NAME);
}

/** Replaces a leading `~` or `~/` in a path with the home directory. */
function expandTilde(input: string, home: string): string {
  if (input === '~') return home;
  if (input.startsWith('~/')) return join(home, input.slice(2));
  return input;
}

/** Lists each file path under a directory and its subdirectories, relative to the root. */
function listFilesRecursive(root: string, fs: FilesystemDeps): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of fs.readDir(dir)) {
      const abs = join(dir, entry);
      const rel = prefix === '' ? entry : `${prefix}/${entry}`;
      if (fs.isDirectory(abs)) {
        walk(abs, rel);
      } else {
        out.push(rel);
      }
    }
  };
  walk(root, '');
  return out.sort();
}

/**
 * Sets the `version:` value in the frontmatter of the destination SKILL.md to the specified version.
 */
export function stampVersion(content: string, version: string): string {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (!match) {
    throw new InstallSkillError('SKILL.md is missing frontmatter delimiters', 1);
  }
  const frontmatter = match[1] as string;
  if (!/^version:\s*\S/m.test(frontmatter)) {
    throw new InstallSkillError('SKILL.md frontmatter is missing a version: field', 1);
  }
  const updatedFrontmatter = frontmatter.replace(/^version:\s*\S.*$/m, `version: ${version}`);
  return `---\n${updatedFrontmatter}\n---\n${content.slice(match[0].length)}`;
}

/** Reads the version field from a SKILL.md frontmatter string. */
export function readSkillVersion(content: string): string | null {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (!match) return null;
  const versionMatch = /^version:\s*(\S.*)$/m.exec(match[1] as string);
  return versionMatch ? (versionMatch[1] as string).trim() : null;
}

/**
 * Does the install. The function does all its filesystem operations through the filesystem
 * parameter. It has no other side effects.
 *
 * Security model (B030 + PR review of round 3):
 * - The install target itself MUST NOT be a symlink. `resolveTargetRealpath` refuses it at the
 *   start.
 * - The function makes the path of each destination file canonical and compares it with
 *   `targetRealpath` (`assertDestUnderTarget`). Because of this, a symlinked parent component
 *   cannot redirect the write outside the install root.
 * - The actual write uses `O_NOFOLLOW` (`writeFileNoFollow`). If a TOCTOU swap changes the FINAL
 *   path to a symlink between the check and the write, the write fails with ELOOP. It does not
 *   follow the symlink.
 *
 * Remaining risk: A local attacker can, in theory, swap an entire ancestor in the install path
 * between `assertDestUnderTarget` and the open call. The attacker must have write access to a
 * PARENT directory. To close this, the code must use `openat()` with `O_DIRECTORY | O_NOFOLLOW`
 * on each path component. The high-level `fs` of Node does not give access to this function at
 * this time. The project considers this risk out of scope for the install-skill threat model
 * (the user's own `~/.claude/skills/` directory).
 */
export function runInstall(
  source: string,
  version: string,
  options: InstallSkillOptions,
  fs: FilesystemDeps = realFs,
): InstallSkillResult {
  if (!fs.exists(source) || !fs.isDirectory(source)) {
    throw new InstallSkillError(`Bundled skill directory not found at ${source}`, 1);
  }

  const files = listFilesRecursive(source, fs);
  if (files.length === 0) {
    throw new InstallSkillError(`Bundled skill directory ${source} is empty`, 1);
  }

  if (options.print) {
    return {
      action: 'printed',
      source,
      target: options.target,
      files,
      version,
    };
  }

  // PR review (round 3): the B030 symlink/containment checks MUST run
  // BEFORE the idempotency noop branch. If `target/SKILL.md` is a
  // pre-planted symlink whose target file happens to contain the current
  // version string, the noop branch would return early — leaving the
  // hostile symlink in place. Resolving the target's canonical root up
  // front also rejects a symlinked install target outright (see
  // `resolveTargetRealpath`), which is the strongest guard we have.
  const targetRealpath = resolveTargetRealpath(options.target, fs);
  const destSkillPath = join(options.target, 'SKILL.md');

  // PR review (round 4): the SKILL.md symlink guard MUST fire regardless
  // of `--force`. Under --force the OLD code fell through to readFile,
  // which followed the link — if the target file's content happened to
  // carry the current version, the idempotency branch returned noop and
  // left the hostile symlink in place. B030 says --force never follows a
  // symlink; with the adapter's unlink available we remove the link in
  // place and continue to the install loop (which then writes a regular
  // file). Without unlink, we hard-error so the symlink is never
  // dereferenced.
  //
  // F350: --dry-run runs every check of the real install and skips only the
  // writes and unlinks, so it reports the outcome (and exit code) the real
  // install would have, except a failure only a real write can detect:
  // permission denied (exit 3) or another filesystem error such as a
  // read-only mount, a full disk or a path through a file (exit 1).
  const skillMdIsSymlink = fs.exists(destSkillPath) && fs.isSymlink?.(destSkillPath) === true;
  if (skillMdIsSymlink) {
    if (!options.force) {
      throw new InstallSkillError(
        `Refusing to read symlink at ${destSkillPath} for the idempotency check. ` +
          `A pre-planted symlink would let an attacker hide a sentinel file behind ` +
          `the version probe. Remove the symlink and re-run (or pass --force).`,
        2,
      );
    }
    if (fs.unlink === undefined) {
      throw new InstallSkillError(
        `Refusing to follow symlink at ${destSkillPath}: --force was set but the ` +
          `filesystem adapter does not expose unlink(). Reading through the symlink ` +
          `would defeat the B030 guard.`,
        2,
      );
    }
    const unlinkFn = fs.unlink;
    if (!options.dryRun) {
      writeWithPermissionGuard(destSkillPath, () => {
        unlinkFn(destSkillPath);
      });
    }
  }

  // Idempotency: if SKILL.md exists at target with the same stamped version, no-op.
  // A symlinked SKILL.md was stripped above (or would be, in a dry run), so
  // this branch is only reached for a regular file.
  if (!skillMdIsSymlink && fs.exists(destSkillPath)) {
    const existing = fs.readFile(destSkillPath);
    const existingVersion = readSkillVersion(existing);
    if (existingVersion === version) {
      return {
        action: 'noop-same-version',
        source,
        target: options.target,
        files,
        version,
      };
    }
    if (!options.force) {
      throw new InstallSkillError(
        `Target ${options.target} already exists with a different version (${existingVersion ?? 'unknown'}). Pass --force to overwrite.`,
        2,
      );
    }
  }

  for (const rel of files) {
    const src = join(source, rel);
    const dest = join(options.target, rel);
    if (!options.dryRun) {
      writeWithPermissionGuard(dest, () => {
        fs.mkdir(dirname(dest));
      });
    }

    // B030: refuse to follow a pre-planted symlink at the destination.
    // Without --force this is a hard error; with --force we unlink the
    // symlink itself and write a new regular file, never following the link.
    // Crucially, --force is only honoured when the adapter actually provides
    // `unlink` — silently falling through would still write THROUGH the
    // symlink, which is what we're trying to prevent. (Raised in PR review.)
    if (fs.isSymlink?.(dest) === true) {
      if (!options.force) {
        throw new InstallSkillError(
          `Refusing to overwrite symlink at ${dest}. ` +
            `A pre-planted symlink would cause the install to write into the symlink's target. ` +
            `Remove the symlink (or re-run with --force, which unlinks before writing) and try again.`,
          2,
        );
      }
      if (fs.unlink === undefined) {
        throw new InstallSkillError(
          `Refusing to overwrite symlink at ${dest}: --force was set but the configured ` +
            `filesystem adapter does not expose an unlink(). Writing through the symlink ` +
            `would still hit the symlink's target.`,
          2,
        );
      }
      const unlinkFn = fs.unlink;
      if (!options.dryRun) {
        writeWithPermissionGuard(dest, () => {
          unlinkFn(dest);
        });
      }
    }

    // B030 containment: after any unlink-and-replace, verify the resolved
    // destination (and its parent) still live inside the install target.
    // Catches symlinked parent directories that would write outside the
    // intended root even when `dest` itself is not a symlink. (PR review.)
    assertDestUnderTarget(dest, targetRealpath, fs);
    if (options.dryRun) continue;

    const content = fs.readFile(src);
    const stamped = rel === 'SKILL.md' ? stampVersion(content, version) : content;
    writeWithPermissionGuard(dest, () => {
      fs.writeFile(dest, stamped);
    });
  }

  return {
    action: options.dryRun ? 'dry-run' : 'copied',
    source,
    target: options.target,
    files,
    version,
  };
}

/**
 * Resolves the canonical path of the install target. The target can be missing at this time,
 * because the installer is about to `mkdir -p` it. Because of this, the function goes up to the
 * deepest ancestor that exists, and calls `realpath` on THAT ancestor. Then it adds the tail that
 * does not exist yet. The result is the canonical form that `assertDestUnderTarget` compares
 * with. Without this normalization, systems such as macOS (where `/var` is a symlink to
 * `/private/var`) cause a false result in the comparison.
 */
function resolveTargetRealpath(target: string, fs: FilesystemDeps): string {
  if (fs.realpath === undefined) return target;

  // PR review hardening: if `options.target` itself is a pre-existing
  // symlink, refuse — adopting the link's destination as `targetRealpath`
  // would silently relocate the entire install (and all subsequent
  // `assertDestUnderTarget` checks would happily clear writes inside the
  // attacker-chosen destination because that destination IS the trusted
  // root). Symlinked PARENT components are still tolerated and re-anchored
  // below: that's the normal `/var → /private/var` case on macOS.
  if (fs.exists(target) && fs.isSymlink?.(target) === true) {
    throw new InstallSkillError(
      `Refusing to install into ${target}: the target itself is a symbolic link. ` +
        `A symlinked install target would let writes escape the configured path. ` +
        `Remove the symlink (or point --path at a real directory) and try again.`,
      2,
    );
  }

  return realpathViaExistingAncestor(target, fs.exists, fs.realpath) ?? target;
}

/**
 * Returns the canonical form of `path`, which can be missing at this time. It is `realpath` of the
 * deepest ancestor that exists, plus the tail that is still missing. The result is `undefined` if
 * no ancestor exists within 32 levels.
 */
function realpathViaExistingAncestor(
  path: string,
  exists: (path: string) => boolean,
  realpath: (path: string) => string,
): string | undefined {
  let probe = path;
  const tail: string[] = [];
  for (let i = 0; i < 32; i++) {
    if (exists(probe)) {
      const resolved = realpath(probe);
      return tail.length === 0 ? resolved : join(resolved, ...tail.reverse());
    }
    const parent = dirname(probe);
    if (parent === probe) break;
    tail.push(probe.slice(parent.length + (parent.endsWith(sep) ? 0 : 1)));
    probe = parent;
  }
  return undefined;
}

/**
 * Makes sure that `dest` resolves to a path inside `targetRealpath`, after the function follows
 * the symlinks in its parent chain. The function resolves the deepest ancestor that exists (the
 * file itself usually does not exist yet when the code writes it). It requires that this
 * canonical ancestor is `targetRealpath` itself or a descendant of it.
 *
 * This protects against the "symlinked parent directory" escape that the PR review of B030 found.
 * Even if `dest` is not a symlink, a parent component that is a symlink would put the write
 * outside `options.target`.
 *
 * The function compares the realpath of an existing ancestor. This can be different from the
 * original `dest` path on platforms such as macOS, where `/var` is a symlink to `/private/var`.
 * For this reason, the function deliberately does NOT do a separate string-level `..` check
 * against the original path. That check would give false positives when the host OS rewrites the
 * prefix.
 */
function assertDestUnderTarget(dest: string, targetRealpath: string, fs: FilesystemDeps): void {
  if (fs.realpath === undefined) return;
  // The parent exists after the install's mkdir; a dry run skips the mkdir,
  // so resolve the directories it would create under their existing ancestor.
  const resolvedParent = realpathViaExistingAncestor(dirname(dest), fs.exists, fs.realpath);
  if (resolvedParent === undefined) return;

  // `realpathSync` and our `resolveTargetRealpath` both strip trailing
  // separators on every platform we ship to (POSIX + Windows), so a single
  // appended sep yields a deterministic prefix for the containment check.
  const targetWithSep = targetRealpath + sep;
  if (resolvedParent !== targetRealpath && !resolvedParent.startsWith(targetWithSep)) {
    throw new InstallSkillError(
      `Refusing to write ${dest}: resolved parent ${resolvedParent} is outside the install ` +
        `target ${targetRealpath}. A symlinked parent directory would let the install escape ` +
        `the configured target.`,
      2,
    );
  }
}

function isPermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  return code === 'EACCES' || code === 'EPERM';
}

/**
 * Runs a filesystem write operation and maps EACCES/EPERM to InstallSkillError with exit code 3.
 */
function writeWithPermissionGuard(dest: string, op: () => void): void {
  try {
    op();
  } catch (err) {
    if (isPermissionError(err)) {
      throw new InstallSkillError(`Permission denied writing ${dest}`, 3);
    }
    throw err;
  }
}

export interface InstallSkillRequest {
  readonly moduleUrl: string; // anchor for skill-source + package-version resolution
  readonly env: NodeJS.ProcessEnv;
  readonly cwd: string;
  readonly flags: Record<string, string | boolean | undefined>; // path/local/force/dry-run/print
  readonly fs?: FilesystemDeps;
}

/**
 * Does a full skill install. The function resolves the source, the target, and the version. Then
 * it calls {@link runInstall}. It returns {@link InstallSkillResult}. The exit codes and the
 * stdout/stderr are the responsibility of the caller.
 *
 * `moduleUrl` MUST be the `import.meta.url` of the CLI shim
 * (`dist/cli/commands/install-skill.js`), so that {@link resolveSkillSource} goes exactly 3 levels
 * up to the package root. For the reason for this depth, see {@link resolveSkillSource}.
 */
export function installSkill(req: InstallSkillRequest): InstallSkillResult {
  const fs = req.fs ?? realFs;
  const source = resolveSkillSource(req.moduleUrl);
  const target = resolveInstallTarget(req.flags, req.env, req.cwd);
  const version = resolvePackageVersion(req.moduleUrl, fs);
  return runInstall(
    source,
    version,
    {
      target,
      force: req.flags['force'] === true,
      dryRun: req.flags['dry-run'] === true,
      print: req.flags['print'] === true,
    },
    fs,
  );
}
