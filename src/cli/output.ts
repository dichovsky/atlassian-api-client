import type { OutputFormat } from './types.js';

/**
 * Replaces the terminal-hijacking control bytes with their `\xNN` literal. Then server-controlled
 * content (for example issue summaries, comment bodies, and error messages) cannot put escape
 * sequences in the output that change the display of the terminal of the operator (B027, B032).
 *
 * The function replaces these control bytes: C0 (0x00–0x1F) but not `\t` and `\n`, DEL (0x7F),
 * and C1 (0x80–0x9F). These ranges contain all the terminal-hijacking escapes (ANSI / OSC / DCS /
 * CSI).
 *
 * The function replaces the bytes only if the target stream is a TTY. If stdout or stderr goes to a
 * file or to a different process, the function keeps the raw bytes. Then the logs show the content
 * as the server sent it.
 */
function isTerminalControl(code: number): boolean {
  return (
    (code <= 0x1f && code !== 0x09 && code !== 0x0a) ||
    code === 0x7f ||
    (code >= 0x80 && code <= 0x9f)
  );
}

export function sanitizeForTerminal(value: string, isTty: boolean): string {
  if (!isTty) return value;

  // Fast path: scan once with a tight loop; if no control bytes are present
  // (the common case for almost every legitimate Atlassian payload), return
  // the input string by reference instead of building a chunk array. Raised
  // in PR review as a perf concern for long error payloads / descriptions.
  let firstControl = -1;
  for (let i = 0; i < value.length; i++) {
    if (isTerminalControl(value.charCodeAt(i))) {
      firstControl = i;
      break;
    }
  }
  if (firstControl === -1) return value;

  // Slow path: build the sanitised form as an array of chunks and `join`
  // once at the end, avoiding O(n²) string concatenation.
  const chunks: string[] = [value.slice(0, firstControl)];
  for (let i = firstControl; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (isTerminalControl(code)) {
      chunks.push(`\\x${code.toString(16).padStart(2, '0').toUpperCase()}`);
    } else {
      chunks.push(value[i] as string);
    }
  }
  return chunks.join('');
}

function stdoutIsTty(): boolean {
  return process.stdout.isTTY === true;
}

function stderrIsTty(): boolean {
  return process.stderr.isTTY === true;
}

/** Prints the data to stdout in the selected format. */
export function printOutput(data: unknown, format: OutputFormat): void {
  switch (format) {
    case 'json':
      printJson(data);
      break;
    case 'table':
      printTable(data);
      break;
    case 'minimal':
      printMinimal(data);
      break;
  }
}

function printJson(data: unknown): void {
  // `JSON.stringify` only escapes C0 controls (0x00–0x1F), backslash and
  // double quote. DEL (0x7F) and C1 bytes (0x80–0x9F) are emitted RAW,
  // so `--format json` on a TTY would still render server-controlled
  // terminal escapes from issue/page bodies, defeating the B027/B032
  // mitigation that already protects table/minimal output.
  //
  // PR review (round 4): `sanitizeForTerminal` emits `\xNN` for those
  // bytes — which is unambiguous in a terminal but produces INVALID
  // JSON (`\x` is not a recognised JSON escape sequence). For the JSON
  // output path we instead use `sanitizeForJson`, which emits the
  // JSON-valid `\u00NN` form so a downstream `JSON.parse` of the
  // captured stdout still works.
  //
  // B1042: `JSON.stringify` returns `undefined` for top-level values of type
  // `undefined`, function, or symbol — which is not valid JSON. Emit `'null'`
  // instead so the output is always valid JSON that a downstream consumer can
  // parse without error (corrects the round-3 fallback that emitted the
  // non-JSON literal `"undefined"`).
  const raw = JSON.stringify(data, null, 2);
  const serialised = raw === undefined ? 'null' : raw;
  process.stdout.write(sanitizeForJson(serialised, stdoutIsTty()) + '\n');
}

/**
 * Makes a string safe for a TTY and keeps the JSON valid. The function escapes the same
 * terminal-control byte ranges as `sanitizeForTerminal` (DEL, C1). It writes them as the JSON
 * escape sequence `\u00NN`, not as the `\xNN` sequence that a person reads easily.
 * `JSON.stringify` escapes the standard C0 range below 0x20 as `\uNNNN`. So the input of this
 * function never has this range in a non-string position. The function also escapes this range as
 * a precaution, because the input can be a string that is not JSON (for example the "undefined"
 * fallback). If stdout is NOT a TTY, the function returns the input without a change. Then the
 * logs keep the content.
 */
export function sanitizeForJson(value: string, isTty: boolean): string {
  if (!isTty) return value;

  let firstControl = -1;
  for (let i = 0; i < value.length; i++) {
    if (isTerminalControl(value.charCodeAt(i))) {
      firstControl = i;
      break;
    }
  }
  if (firstControl === -1) return value;

  const chunks: string[] = [value.slice(0, firstControl)];
  for (let i = firstControl; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (isTerminalControl(code)) {
      chunks.push('\\u' + code.toString(16).padStart(4, '0'));
    } else {
      chunks.push(value[i] as string);
    }
  }
  return chunks.join('');
}

/**
 * Reads a column cell from a table row. Returns `undefined` if the row is not a keyed object (a
 * `null` or primitive element in an array in which the other elements are objects). Then the code
 * does not throw an error when it reads `null[key]`. A stray primitive shows as an empty cell. It
 * does not crash the table.
 */
function cellValue(row: unknown, key: string): unknown {
  return row !== null && typeof row === 'object'
    ? (row as Record<string, unknown>)[key]
    : undefined;
}

function printTable(data: unknown): void {
  const isTty = stdoutIsTty();
  if (Array.isArray(data)) {
    if (data.length === 0) {
      process.stdout.write('(empty)\n');
      return;
    }
    // A columnar table can only be derived from keyed objects. When the first
    // element is `null` or a primitive there are no columns: `Object.keys(null)`
    // throws and `Object.keys('ab')` yields per-character indices that render as
    // garbage columns. Fall back to one stringified value per line — matching
    // `printMinimal`/`printJson`, which already handle these inputs gracefully.
    const firstRow = data[0];
    if (firstRow === null || typeof firstRow !== 'object') {
      for (const item of data) {
        process.stdout.write(sanitizeForTerminal(String(item), isTty) + '\n');
      }
      return;
    }
    const keys = Object.keys(firstRow);
    // PR review: column widths must be computed from SANITISED string
    // lengths. If a header key or row value contains control bytes, the
    // sanitised form expands to `\xNN` and would otherwise overflow the
    // column and break alignment.
    const safeKeys = keys.map((k) => sanitizeForTerminal(k, isTty));
    const widths: number[] = [];
    for (let i = 0; i < keys.length; i++) {
      let max = (safeKeys[i] as string).length;
      const key = keys[i] as string;
      for (const row of data) {
        const val = sanitizeForTerminal(String(cellValue(row, key) ?? ''), isTty);
        if (val.length > max) max = val.length;
      }
      widths.push(max);
    }

    const header = safeKeys.map((k, i) => k.padEnd(widths[i] as number)).join('  ');
    const separator = widths.map((w) => '-'.repeat(w)).join('  ');
    process.stdout.write(header + '\n');
    process.stdout.write(separator + '\n');

    for (const row of data) {
      const line = keys
        .map((k, i) => {
          const val = sanitizeForTerminal(String(cellValue(row, k) ?? ''), isTty);
          return val.padEnd(widths[i] as number);
        })
        .join('  ');
      process.stdout.write(line + '\n');
    }
    return;
  }

  if (data !== null && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const entries = Object.entries(obj);
    // PR review: compute column width from the SANITISED key length so a key
    // containing control bytes (which expand to `\xNN`) doesn't break the
    // padding/alignment of the rest of the table.
    const safeEntries = entries.map(
      ([k, v]) => [sanitizeForTerminal(k, isTty), sanitizeForTerminal(String(v), isTty)] as const,
    );
    const maxKey = safeEntries.reduce((max, [k]) => Math.max(max, k.length), 0);
    for (const [safeKey, safeVal] of safeEntries) {
      process.stdout.write(`${safeKey.padEnd(maxKey)}  ${safeVal}\n`);
    }
    return;
  }

  process.stdout.write(sanitizeForTerminal(String(data), isTty) + '\n');
}

const LIST_ENVELOPE_KEYS = ['results', 'values', 'issues'] as const;

/**
 * Returns the records of a list or search envelope (`{ results }`, `{ values }`, `{ issues }`, or
 * an object that has no ID and has only one array property). Returns `undefined` if `data` is a
 * single record or a primitive.
 */
function listEnvelopeItems(data: unknown): unknown[] | undefined {
  if (data === null || typeof data !== 'object' || extractId(data) !== '') return undefined;
  const record = data as Record<string, unknown>;
  for (const key of LIST_ENVELOPE_KEYS) {
    const value = record[key];
    if (Array.isArray(value)) return value;
  }
  const arrays = Object.values(record).filter(Array.isArray);
  return arrays.length === 1 ? arrays[0] : undefined;
}

function printMinimal(data: unknown): void {
  const isTty = stdoutIsTty();
  const records = Array.isArray(data) ? data : listEnvelopeItems(data);
  for (const item of records ?? [data]) {
    process.stdout.write(sanitizeForTerminal(extractId(item), isTty) + '\n');
  }
}

function extractId(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') return String(obj);
  const record = obj as Record<string, unknown>;
  if (typeof record['id'] === 'string' || typeof record['id'] === 'number')
    return String(record['id']);
  if (typeof record['key'] === 'string') return record['key'];
  if (typeof record['name'] === 'string') return record['name'];
  if (typeof record['accountId'] === 'string') return record['accountId'];
  return '';
}

/**
 * Prints an error message to stderr. The function escapes the control bytes in it for TTY safety
 * (B032).
 */
export function printError(message: string): void {
  const safe = sanitizeForTerminal(message, stderrIsTty());
  process.stderr.write(`Error: ${safe}\n`);
}
