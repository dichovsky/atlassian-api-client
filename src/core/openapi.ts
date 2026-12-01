/**
 * Generates TypeScript types from an OpenAPI 3.x spec.
 *
 * This module parses the `components.schemas` section of an OpenAPI 3.x spec object. It generates
 * TypeScript `interface` and `type` declarations as a source string.
 *
 * The module handles only a subset of OpenAPI 3.x, the part that is useful in practice:
 * - Object schemas → `interface`
 * - Primitive schemas → `type` alias
 * - Enum schemas → string/number union `type`
 * - `allOf` → intersection `type`
 * - `oneOf` / `anyOf` → union `type`
 * - `$ref` → resolved type name
 * - `additionalProperties` → index signature or `Record<string, T>`
 */

/** The minimal structure of an OpenAPI 3.x document that is necessary to generate types. */
export interface OpenApiSpec {
  readonly openapi: string;
  readonly info: { readonly title: string; readonly version: string };
  readonly components?: {
    readonly schemas?: Readonly<Record<string, OpenApiSchemaObject>>;
  };
}

/** An OpenAPI 3.x Schema Object (the subset that the code uses to generate types). */
export interface OpenApiSchemaObject {
  readonly type?: string;
  readonly format?: string;
  readonly description?: string;
  readonly properties?: Readonly<Record<string, OpenApiSchemaObject>>;
  readonly required?: readonly string[];
  readonly items?: OpenApiSchemaObject;
  readonly $ref?: string;
  readonly enum?: readonly unknown[];
  readonly allOf?: readonly OpenApiSchemaObject[];
  readonly oneOf?: readonly OpenApiSchemaObject[];
  readonly anyOf?: readonly OpenApiSchemaObject[];
  readonly nullable?: boolean;
  readonly additionalProperties?: boolean | OpenApiSchemaObject;
}

/** The result that {@link generateTypes} returns. */
export interface GeneratedTypes {
  /** A string of TypeScript source code that has all the generated declarations. */
  readonly source: string;
  /** The sorted list of the names of all the generated types and interfaces. */
  readonly typeNames: readonly string[];
}

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Returns true if `value` is a valid TypeScript / JavaScript identifier.
 * The code uses this function to reject a schema name or a schema reference name that can cause
 * code injection. If a property name is not a valid identifier, the code writes the name as an
 * escaped string literal.
 */
function isValidIdentifier(value: string): boolean {
  return IDENTIFIER_RE.test(value);
}

/**
 * Escapes a string value, so that it is safe inside a single-quoted TypeScript literal.
 * This stops an enum string value from leaving its literal context.
 */
function escapeStringLiteral(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Changes one enum member into a TypeScript literal. The function generates only safe primitives.
 * It escapes strings. Finite numbers, booleans, and null do not change. The function rejects
 * arrays, objects, and non-finite numbers. It does not insert them in raw form, because
 * `String(["x"])` would inject attacker-controlled text into the type position.
 */
function enumMemberToTs(value: unknown): string {
  if (typeof value === 'string') {
    return `'${escapeStringLiteral(value)}'`;
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  throw new Error(
    `OpenAPI enum member (type ${typeof value}) is not a string, finite number, boolean, or null and cannot be safely represented in generated code`,
  );
}

/**
 * Escapes a description string, so that it is safe inside a JSDoc comment block.
 * This stops a star-slash sequence from ending the comment block at the wrong place.
 */
function escapeJsDocComment(value: string): string {
  return value.replace(/\*\//g, '*\\/');
}

/**
 * Replaces each group of ECMAScript line terminators (LF, CR, U+2028 LINE SEPARATOR,
 * U+2029 PARAGRAPH SEPARATOR) with one space. Because of this, a value cannot leave a single-line
 * `//` comment and inject code on the next line.
 */
function sanitizeCommentLine(value: string): string {
  return value.replace(/[\r\n\u2028\u2029]+/g, ' ');
}

/**
 * Joins the members of a composed (`allOf`/`oneOf`/`anyOf`) schema. The function rejects an empty
 * array, because an empty array would generate invalid TypeScript (`export type X = ;`).
 */
function joinComposed(
  parts: readonly string[],
  separator: string,
  keyword: 'allOf' | 'oneOf' | 'anyOf',
): string {
  if (parts.length === 0) {
    throw new Error(
      `OpenAPI "${keyword}" must contain at least one schema; an empty composition cannot be represented in TypeScript`,
    );
  }
  return parts.join(separator);
}

/**
 * Generates TypeScript type declarations from an OpenAPI 3.x spec.
 *
 * Each schema in `components.schemas` produces one `interface` or `type` declaration.
 * The result is a standalone TypeScript source string that is ready for a `.ts` file.
 *
 * @throws {Error} if a schema name or the last segment of a schema reference is not a valid
 *   TypeScript identifier. The function also throws it if an enum member is not a string, a finite
 *   number, a Boolean, or null. It also throws it if a composed schema has an empty array. A
 *   property name that is not a valid identifier does not cause an error, because the function
 *   escapes it.
 */
export function generateTypes(spec: OpenApiSpec): GeneratedTypes {
  const schemas = spec.components?.schemas ?? {};
  const typeNames: string[] = [];
  const parts: string[] = [
    `// Generated from OpenAPI spec: ${sanitizeCommentLine(spec.info.title)} v${sanitizeCommentLine(spec.info.version)}`,
    '// DO NOT EDIT — regenerate with generateTypes()',
    '',
  ];

  for (const [name, schema] of Object.entries(schemas)) {
    if (!isValidIdentifier(name)) {
      throw new Error(
        `OpenAPI schema name "${name}" is not a valid TypeScript identifier and cannot be used in generated code`,
      );
    }
    typeNames.push(name);
    parts.push(generateTypeDeclaration(name, schema, schemas));
  }

  return { source: parts.join('\n'), typeNames: [...typeNames].sort() };
}

function generateTypeDeclaration(
  name: string,
  schema: OpenApiSchemaObject,
  allSchemas: Readonly<Record<string, OpenApiSchemaObject>>,
): string {
  if (schema.enum !== undefined) {
    return generateEnumType(name, schema);
  }

  if (schema.type === 'object' || schema.properties !== undefined) {
    return generateInterface(name, schema, allSchemas);
  }

  if (schema.allOf !== undefined || schema.oneOf !== undefined || schema.anyOf !== undefined) {
    return generateComposedType(name, schema, allSchemas);
  }

  const tsType = schemaToTsType(schema, allSchemas);
  return `export type ${name} = ${tsType};`;
}

function generateEnumType(name: string, schema: OpenApiSchemaObject): string {
  // schema.enum is guaranteed non-undefined here (checked in generateTypeDeclaration)
  const values = (schema.enum as readonly unknown[]).map(enumMemberToTs);
  return `export type ${name} = ${values.join(' | ')};`;
}

function generateInterface(
  name: string,
  schema: OpenApiSchemaObject,
  allSchemas: Readonly<Record<string, OpenApiSchemaObject>>,
): string {
  const required = new Set(schema.required ?? []);
  const properties = schema.properties ?? {};
  const lines: string[] = [];

  if (schema.description !== undefined) {
    lines.push(`/** ${escapeJsDocComment(schema.description)} */`);
  }

  lines.push(`export interface ${name} {`);

  for (const [propName, propSchema] of Object.entries(properties)) {
    const optional = required.has(propName) ? '' : '?';
    const tsType = schemaToTsType(propSchema, allSchemas);
    const nullable = propSchema.nullable === true ? ' | null' : '';

    if (propSchema.description !== undefined) {
      lines.push(`  /** ${escapeJsDocComment(propSchema.description)} */`);
    }

    // Non-identifier keys (e.g. "body-format", "x-custom") must be quoted and safely escaped.
    // JSON.stringify provides correct escaping for any characters (quotes, backslashes, etc.).
    const propKey = isValidIdentifier(propName) ? propName : JSON.stringify(propName);
    lines.push(`  readonly ${propKey}${optional}: ${tsType}${nullable};`);
  }

  if (schema.additionalProperties === true) {
    lines.push(`  readonly [key: string]: unknown;`);
  } else if (schema.additionalProperties !== undefined && schema.additionalProperties !== false) {
    const addlSchema = schema.additionalProperties;
    const addlType = schemaToTsType(addlSchema, allSchemas);
    const addlNullable = addlSchema.nullable === true ? ' | null' : '';
    lines.push(`  readonly [key: string]: ${addlType}${addlNullable};`);
  }

  lines.push('}');
  return lines.join('\n');
}

function generateComposedType(
  name: string,
  schema: OpenApiSchemaObject,
  allSchemas: Readonly<Record<string, OpenApiSchemaObject>>,
): string {
  if (schema.allOf !== undefined) {
    const parts = schema.allOf.map((s) => schemaToTsType(s, allSchemas));
    return `export type ${name} = ${joinComposed(parts, ' & ', 'allOf')};`;
  }
  if (schema.oneOf !== undefined) {
    const parts = schema.oneOf.map((s) => schemaToTsType(s, allSchemas));
    return `export type ${name} = ${joinComposed(parts, ' | ', 'oneOf')};`;
  }
  // anyOf must be defined here — this function is only reached when at least one of
  // allOf/oneOf/anyOf is set, and allOf/oneOf are handled above.
  const anyOfParts = (schema.anyOf as readonly OpenApiSchemaObject[]).map((s) =>
    schemaToTsType(s, allSchemas),
  );
  return `export type ${name} = ${joinComposed(anyOfParts, ' | ', 'anyOf')};`;
}

function schemaToTsType(
  schema: OpenApiSchemaObject,
  allSchemas: Readonly<Record<string, OpenApiSchemaObject>>,
): string {
  if (schema.$ref !== undefined) {
    return resolveRef(schema.$ref);
  }

  if (schema.allOf !== undefined) {
    return joinComposed(
      schema.allOf.map((s) => schemaToTsType(s, allSchemas)),
      ' & ',
      'allOf',
    );
  }

  if (schema.oneOf !== undefined) {
    return joinComposed(
      schema.oneOf.map((s) => schemaToTsType(s, allSchemas)),
      ' | ',
      'oneOf',
    );
  }
  if (schema.anyOf !== undefined) {
    return joinComposed(
      schema.anyOf.map((s) => schemaToTsType(s, allSchemas)),
      ' | ',
      'anyOf',
    );
  }

  if (schema.enum !== undefined) {
    return schema.enum.map(enumMemberToTs).join(' | ');
  }

  switch (schema.type) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      if (schema.items !== undefined) {
        return `${schemaToTsType(schema.items, allSchemas)}[]`;
      }
      return 'unknown[]';
    case 'object':
      return objectSchemaToTsType(schema, allSchemas);
    default:
      return 'unknown';
  }
}

function objectSchemaToTsType(
  schema: OpenApiSchemaObject,
  allSchemas: Readonly<Record<string, OpenApiSchemaObject>>,
): string {
  if (schema.properties !== undefined) {
    const props = Object.entries(schema.properties).map(([k, v]) => {
      const tsType = schemaToTsType(v, allSchemas);
      const propKey = isValidIdentifier(k) ? k : JSON.stringify(k);
      return `${propKey}: ${tsType}`;
    });
    return `{ ${props.join('; ')} }`;
  }

  if (schema.additionalProperties !== undefined) {
    if (typeof schema.additionalProperties === 'boolean') {
      return schema.additionalProperties ? 'Record<string, unknown>' : '{}';
    }
    return `Record<string, ${schemaToTsType(schema.additionalProperties, allSchemas)}>`;
  }

  return 'Record<string, unknown>';
}

function resolveRef(ref: string): string {
  // '#/components/schemas/TypeName' → 'TypeName'
  const slash = ref.lastIndexOf('/');
  const name = slash >= 0 ? ref.slice(slash + 1) : ref;
  // Refuse to emit a type reference from an untrusted `$ref` whose last segment is
  // not a plain identifier — a newline or stray syntax would inject into the alias.
  if (!isValidIdentifier(name)) {
    throw new Error(
      `OpenAPI $ref "${ref}" resolves to "${name}", which is not a valid TypeScript identifier and cannot be used in generated code`,
    );
  }
  return name;
}
