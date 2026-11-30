import type { Transport } from '../../core/types.js';

/**
 * The analysis result of one expression. POST /expression/analyse returns it
 * (`JiraExpressionAnalysis` schema).
 *
 * The entries are in the same sequence as the `expressions` array of the input. If `valid` is
 * false, the `errors` array has the line, the column, and the type of each error. If `valid` is
 * true, the `type` and `complexity` properties give the type that the analysis finds for the
 * expression and the complexity of the expression.
 */
export interface AnalysedExpression {
  /** The spec makes this property necessary (`required: [expression, valid]`). */
  readonly expression: string;
  readonly errors?: AnalysedExpressionError[];
  /** The spec makes this property necessary (`required: [expression, valid]`). */
  readonly valid: boolean;
  readonly type?: string;
  readonly complexity?: AnalysedExpressionComplexity;
}

/**
 * An error entry in the analysis result of an expression that has errors
 * (`JiraExpressionValidationError` schema).
 *
 * The spec makes `message` and `type` necessary. The `type` property is a string enum.
 */
export interface AnalysedExpressionError {
  readonly line?: number;
  readonly column?: number;
  readonly expression?: string;
  /** The spec makes this property necessary. */
  readonly message: string;
  /**
   * The spec makes this property necessary.
   * Enum: `syntax` | `type` | `other`.
   */
  readonly type: 'syntax' | 'type' | 'other';
}

/**
 * The complexity data in the analysis result of an expression that has no errors
 * (`JiraExpressionComplexity` schema).
 *
 * The spec makes `expensiveOperations` necessary.
 */
export interface AnalysedExpressionComplexity {
  /**
   * The spec makes this property necessary. The value can be a formula string (for example `N`) or
   * a number string.
   */
  readonly expensiveOperations: string;
  readonly variables?: Record<string, string>;
}

/** The response body of POST /expression/analyse. */
export interface AnalyseExpressionsResponse {
  readonly results: AnalysedExpression[];
}

/** The request body of POST /expression/analyse. */
export interface AnalyseExpressionsData {
  /** The array of Jira expressions to analyse. */
  readonly expressions: string[];
  /** An optional map of the variables that the expressions can use. */
  readonly contextVariables?: Record<string, string>;
}

/** The query parameters of POST /expression/analyse. */
export interface AnalyseExpressionsParams {
  /**
   * The check that the server does on the expressions.
   * The Atlassian documentation gives these values: `syntax`, `type`, and `complexity`.
   * The default is the syntax check. With the type check, the server also checks the types of the
   * expressions.
   */
  readonly check?: 'syntax' | 'type' | 'complexity';
}

/**
 * The JQL context bean for the `issues` context variable in the deprecated POST
 * /expression/eval (`JexpJqlIssues` schema). POST /expression/evaluate uses
 * {@link ExpressionEvaluateJqlContext} and not this type.
 *
 * These properties are in the REQUEST context. They are not in the response JQL metadata.
 */
export interface ExpressionEvalJqlContext {
  readonly query?: string;
  readonly startAt?: number;
  readonly maxResults?: number;
  readonly validation?: 'strict' | 'warn' | 'none';
}

/**
 * A custom context variable (`CustomContextVariable` schema). The `type` property is the
 * discriminator. In the spec, `custom` is an array of these, and not a `Record`.
 * The properties `accountId` (user), `id`/`key` (issue), and `value` (json) are for one type only.
 */
export interface CustomContextVariable {
  readonly type: 'user' | 'issue' | 'json';
  /** For type `user`: the Atlassian account ID. */
  readonly accountId?: string;
  /**
   * For type `issue`: the ID of the issue (integer, int64).
   * Spec: `IdOrKeyBean.id` is `type: integer, format: int64`.
   */
  readonly id?: number;
  /** For type `issue`: the key of the issue (string). */
  readonly key?: string;
  /** For type `json`: a JSON object. */
  readonly value?: unknown;
}

/**
 * The context for the deprecated POST /expression/eval
 * (`JiraExpressionEvalContextBean` schema). POST /expression/evaluate uses
 * {@link ExpressionEvaluateContext} and not this type.
 *
 * In `IdOrKeyBean`, `issue.id` and `project.id` are integers (int64).
 */
export interface ExpressionEvalContext {
  readonly board?: number;
  /**
   * The custom context variables. Spec schema: an array of `CustomContextVariable`
   * (the discriminator is `type`, with the values `user`, `issue`, and `json`).
   */
  readonly custom?: readonly CustomContextVariable[];
  readonly customerRequest?: number;
  readonly issue?: { readonly key?: string; readonly id?: number };
  readonly issues?: { readonly jql?: ExpressionEvalJqlContext };
  readonly project?: { readonly key?: string; readonly id?: number };
  readonly serviceDesk?: number;
  readonly sprint?: number;
}

/**
 * The request body of the deprecated POST /expression/eval. POST /expression/evaluate
 * uses {@link ExpressionEvaluateData} and not this type.
 */
export interface EvaluateExpressionData {
  /** The Jira expression to evaluate. */
  readonly expression: string;
  /** The optional context for the expression. */
  readonly context?: ExpressionEvalContext;
}

/**
 * The JQL context bean for the `issues` context variable in POST
 * /expression/evaluate (`JexpEvaluateCtxJqlIssues` schema). To get the next page of the issues,
 * send the cursor `nextPageToken` from the `meta.issues.jql` of the previous response. There is
 * no `startAt`.
 */
export interface ExpressionEvaluateJqlContext {
  readonly query?: string;
  readonly maxResults?: number;
  readonly nextPageToken?: string;
}

/**
 * The context for POST /expression/evaluate (`JiraExpressionEvaluateContextBean` schema).
 * It is {@link ExpressionEvalContext} with the `issues.jql` of this endpoint, which uses cursor
 * pagination.
 */
export interface ExpressionEvaluateContext extends Omit<ExpressionEvalContext, 'issues'> {
  readonly issues?: { readonly jql?: ExpressionEvaluateJqlContext };
}

/** The request body of POST /expression/evaluate (`JiraExpressionEvaluateRequestBean`). */
export interface ExpressionEvaluateData {
  /** The Jira expression to evaluate. */
  readonly expression: string;
  /** The optional context for the expression. */
  readonly context?: ExpressionEvaluateContext;
}

/** The query parameters of POST /expression/eval and /expression/evaluate. */
export interface EvaluateExpressionParams {
  /** A string of expansion keys with commas between them (for example `meta.complexity`). */
  readonly expand?: string;
}

/**
 * A complexity sub-metric: a pair of a value and a limit
 * (`JiraExpressionsComplexityValueBean` schema).
 *
 * The spec makes `value` and `limit` necessary.
 */
export interface ExpressionMetric {
  /** The spec makes this property necessary. */
  readonly value: number;
  /** The spec makes this property necessary. */
  readonly limit: number;
}

/**
 * The complexity object in the response of an eval or evaluate request
 * (`JiraExpressionsComplexityBean` schema).
 *
 * The spec makes all 4 sub-metrics necessary.
 */
export interface ExpressionComplexity {
  /** The spec makes this property necessary. */
  readonly steps: ExpressionMetric;
  /** The spec makes this property necessary. */
  readonly expensiveOperations: ExpressionMetric;
  /** The spec makes this property necessary. */
  readonly beans: ExpressionMetric;
  /** The spec makes this property necessary. */
  readonly primitiveValues: ExpressionMetric;
}

/**
 * The JQL metadata in the response of the deprecated POST /expression/eval (legacy search API)
 * (`IssuesJqlMetaDataBean` schema).
 *
 * Spec: the 4 numeric properties are necessary. The property `validationWarnings` is optional.
 * This endpoint uses offset pagination (startAt/maxResults) and NOT cursor pagination.
 */
export interface ExpressionEvalJqlMeta {
  /** The spec makes this property necessary. */
  readonly count: number;
  /** The spec makes this property necessary. */
  readonly maxResults: number;
  /** The spec makes this property necessary. */
  readonly startAt: number;
  /** The spec makes this property necessary. */
  readonly totalCount: number;
  readonly validationWarnings?: string[];
}

/**
 * The JQL metadata in the response of POST /expression/evaluate (enhanced search API)
 * (`JExpEvaluateIssuesJqlMetaDataBean` schema).
 *
 * Spec: this endpoint uses cursor pagination. The spec makes `nextPageToken` necessary, and
 * `isLast` is optional. The endpoint does NOT return startAt, maxResults, count, totalCount, or
 * validationWarnings.
 */
export interface ExpressionEvaluateJqlMeta {
  /** The spec makes this property necessary. */
  readonly nextPageToken: string;
  readonly isLast?: boolean;
}

/**
 * The response body of the deprecated POST /expression/eval (strongly consistent JQL with
 * offset pagination).
 *
 * The JQL metadata uses `IssuesJqlMetaDataBean` (offset pagination).
 * The spec makes `value` necessary.
 */
export interface EvalExpressionResponse {
  /** The spec makes this property necessary. */
  readonly value: unknown;
  readonly meta?: {
    readonly complexity?: ExpressionComplexity;
    readonly issues?: { readonly jql?: ExpressionEvalJqlMeta };
  };
}

/**
 * The response body of POST /expression/evaluate (eventually consistent JQL with cursor
 * pagination).
 *
 * The JQL metadata uses `JExpEvaluateIssuesJqlMetaDataBean` (cursor pagination).
 * The spec makes `value` necessary.
 */
export interface EvaluateExpressionResponse {
  /** The spec makes this property necessary. */
  readonly value: unknown;
  readonly meta?: {
    readonly complexity?: ExpressionComplexity;
    readonly issues?: { readonly jql?: ExpressionEvaluateJqlMeta };
  };
}

/**
 * The Jira Expressions resource.
 *
 * The resource has a method for each of these endpoints:
 * POST `/rest/api/3/expression/{analyse,eval,evaluate}` (B409, B904, B410).
 * All 3 endpoints accept JSON request bodies. The `analyse` endpoint validates expressions and can
 * also type-check them. The `eval` endpoint runs an expression against a context. It uses the
 * legacy JQL view that is strongly consistent and has offset pagination. The `evaluate` endpoint
 * runs an expression against a context. It uses the enhanced search API (a view with the
 * `nextPageToken` cursor).
 */
export class ExpressionResource {
  constructor(
    private readonly transport: Transport,
    private readonly baseUrl: string,
  ) {}

  /** B409: Analyses Jira expressions. POST /expression/analyse */
  async analyse(
    data: AnalyseExpressionsData,
    params?: AnalyseExpressionsParams,
  ): Promise<AnalyseExpressionsResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.check !== undefined) query['check'] = params.check;
    const body: Record<string, unknown> = { expressions: data.expressions };
    if (data.contextVariables !== undefined) body['contextVariables'] = data.contextVariables;
    const response = await this.transport.request<AnalyseExpressionsResponse>({
      method: 'POST',
      path: `${this.baseUrl}/expression/analyse`,
      body,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B904: Evaluates a Jira expression. It uses the legacy search API
   * (a strongly consistent JQL view with offset pagination).
   * POST /expression/eval
   * @deprecated Atlassian will remove this endpoint. Use evaluate().
   *
   * The JQL metadata of the response (`ExpressionEvalJqlMeta`): `startAt`, `maxResults`,
   * `count`, `totalCount` (the spec makes all 4 necessary), and the optional `validationWarnings`.
   */
  async eval(
    data: EvaluateExpressionData,
    params?: EvaluateExpressionParams,
  ): Promise<EvalExpressionResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const body: Record<string, unknown> = { expression: data.expression };
    if (data.context !== undefined) body['context'] = data.context;
    const response = await this.transport.request<EvalExpressionResponse>({
      method: 'POST',
      path: `${this.baseUrl}/expression/eval`,
      body,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }

  /**
   * B410: Evaluates a Jira expression. It uses the enhanced search API
   * (an eventually consistent JQL view with the `nextPageToken` cursor).
   * POST /expression/evaluate
   *
   * The JQL metadata of the response (`ExpressionEvaluateJqlMeta`): `nextPageToken`
   * (the spec makes it necessary) and the optional `isLast`. The endpoint does NOT return the
   * properties of offset pagination.
   */
  async evaluate(
    data: ExpressionEvaluateData,
    params?: EvaluateExpressionParams,
  ): Promise<EvaluateExpressionResponse> {
    const query: Record<string, string | undefined> = {};
    if (params?.expand !== undefined) query['expand'] = params.expand;
    const body: Record<string, unknown> = { expression: data.expression };
    if (data.context !== undefined) body['context'] = data.context;
    const response = await this.transport.request<EvaluateExpressionResponse>({
      method: 'POST',
      path: `${this.baseUrl}/expression/evaluate`,
      body,
      ...(Object.keys(query).length > 0 && { query }),
    });
    return response.data;
  }
}
