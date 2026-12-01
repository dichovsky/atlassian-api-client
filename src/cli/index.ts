#!/usr/bin/env node

import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseCommand } from './router.js';
import { resolveGlobalOptions } from './config.js';
import { printOutput, printError } from './output.js';
import { getHelpText } from './help.js';
import { executeConfluenceCommand } from './commands/confluence.js';
import { executeJiraCommand } from './commands/jira.js';
import { executeInstallSkill } from './commands/install-skill.js';
import { executeScopesCommand } from './commands/scopes.js';
import { resolvePackageVersion } from './version.js';

/**
 * A function that writes one line. A caller gives {@link runCli} one writer for stdout and one for
 * stderr.
 */
export type CliWriter = (line: string) => void;

/**
 * A function that resolves the package version. A caller can give {@link runCli} a different
 * resolver. The default resolver reads the bundled package.json.
 */
export type VersionResolver = () => string;

const defaultVersionResolver: VersionResolver = () => resolvePackageVersion(import.meta.url);

/**
 * Runs the CLI. This function is not part of the bin entry. Then tests can run it with captured
 * stdout and stderr and a stubbed version resolver. A test does not have to start a subprocess.
 *
 * B1042: `runCli` never rejects. It catches each error that code in it throws. These errors
 * include `parseCommand` and `parseArgs` TypeErrors for bad flags, missing-credential errors from
 * `resolveGlobalOptions`, and command-execution errors. The function prints the error with
 * `printError` and returns exit code 1.
 */
export async function runCli(
  argv: readonly string[],
  stdout: CliWriter,
  stderr: CliWriter,
  resolveVersion: VersionResolver = defaultVersionResolver,
): Promise<number> {
  try {
    const cmd = parseCommand([...argv]);

    if (cmd.options['version']) {
      stdout(`atlas v${resolveVersion()}`);
      return 0;
    }

    if (cmd.options['help'] || !cmd.api) {
      stdout(getHelpText(cmd.api || undefined));
      return 0;
    }

    if (cmd.api === 'install-skill') {
      return executeInstallSkill(cmd, stdout, stderr);
    }

    if (cmd.api === 'scopes') {
      return executeScopesCommand(cmd, stdout, stderr);
    }

    if (cmd.api !== 'confluence' && cmd.api !== 'jira') {
      printError(`Unknown API: ${cmd.api}. Use 'confluence' or 'jira'.`);
      stdout(getHelpText());
      return 1;
    }

    const globals = resolveGlobalOptions(cmd.options);
    let result: unknown;

    switch (cmd.api) {
      case 'confluence':
        result = await executeConfluenceCommand(cmd, globals);
        break;
      case 'jira':
        result = await executeJiraCommand(cmd, globals);
        break;
    }

    // printOutput writes directly to process.stdout to preserve existing
    // formatting (JSON / table / minimal). Tests that need the formatted
    // payload should assert against the command result returned upstream.
    printOutput(result, globals.format);
    return 0;
  } catch (error: unknown) {
    const raw = error instanceof Error ? error.message : String(error);
    // Provide a friendlier prefix for parseArgs-originated errors (e.g.
    // `--start-at -5` triggers an `ERR_PARSE_ARGS_*` code) so the user sees a
    // plain message rather than a bare Node.js parse error. The code lives on
    // the error's `.code` property, not its human-readable `.message`.
    const code = (error as { code?: unknown }).code;
    const message =
      typeof code === 'string' && code.startsWith('ERR_PARSE_ARGS')
        ? `Invalid arguments: ${raw}`
        : raw;
    printError(message);
    return 1;
  }
}

/**
 * The bin entry. It runs {@link runCli} on `argv` with the stdout and stderr of the process. If the
 * command fails, it sets `process.exitCode`.
 */
export async function main(argv: readonly string[]): Promise<void> {
  const code = await runCli(
    argv,
    (line) => process.stdout.write(line + '\n'),
    (line) => process.stderr.write(line + '\n'),
  );
  if (code !== 0) process.exitCode = code;
}

/**
 * The standard ESM "is this module the entry point?" check. If a user starts `node` with this file
 * as `process.argv[1]`, `main()` runs and the CLI operates as a bin. If a test or other code
 * imports the module, `main()` does not run. Then tests can run {@link runCli} directly.
 *
 * `realpathSync` resolves the `atlas` bin symlink that npm creates. Then the check passes if the
 * user runs `dist/cli/index.js` directly or if the user runs the symlinked
 * `node_modules/.bin/atlas` shim.
 */
/* c8 ignore start */
function isEntryPoint(): boolean {
  const entryArg = process.argv[1];
  if (typeof entryArg !== 'string' || entryArg.length === 0) return false;
  try {
    const resolved = realpathSync(entryArg);
    return import.meta.url === pathToFileURL(resolved).href;
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  main(process.argv).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    printError(message);
    process.exitCode = 1;
  });
}
/* c8 ignore stop */
