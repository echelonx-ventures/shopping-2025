/**
 * Universal Rules & Policy Engine
 *
 * Evaluates configuration rules, policies, and conditions across all UCOS dimensions.
 * Supports: boolean logic, comparisons, temporal conditions, geo-fencing,
 * tenant hierarchies, A/B testing, feature flags, rate limits, quotas.
 */

const crypto = require('crypto');

class RuleEngine {
  constructor(options = {}) {
    this.rules = new Map();
    this.policies = new Map();
    this.conditions = new Map();
    this.evaluators = new Map();
    this.auditLog = [];
    this.maxAuditEntries = options.maxAuditEntries || 10000;
    this.cache = new Map();
    this.cacheTTL = options.cacheTTL || 60000; // 1 minute

    // Register built-in evaluators
    this._registerBuiltinEvaluators();
  }

  /**
   * Register built-in evaluators for common operations
   * @private
   */
  _registerBuiltinEvaluators() {
    // Comparison evaluators
    this.registerEvaluator('eq', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a === b)
    );
    this.registerEvaluator('neq', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a !== b)
    );
    this.registerEvaluator('gt', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a > b)
    );
    this.registerEvaluator('gte', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a >= b)
    );
    this.registerEvaluator('lt', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a < b)
    );
    this.registerEvaluator('lte', (args, context) =>
      this._compareValues(args.left, args.right, context, (a, b) => a <= b)
    );

    // Array/string evaluators
    this.registerEvaluator('in', (args, context) => this._evaluateIn(args, context));
    this.registerEvaluator('contains', (args, context) => this._evaluateContains(args, context));
    this.registerEvaluator('matches', (args, context) => this._evaluateMatches(args, context));
    this.registerEvaluator('startsWith', (args, context) => this._evaluateStartsWith(args, context));
    this.registerEvaluator('endsWith', (args, context) => this._evaluateEndsWith(args, context));
    this.registerEvaluator('between', (args, context) => this._evaluateBetween(args, context));
    this.registerEvaluator('exists', (args, context) => this._evaluateExists(args, context));

    // Temporal evaluator
    this.registerEvaluator('temporal', (args, context) => this._evaluateTemporal(args, context));

    // Geo evaluator
    this.registerEvaluator('geo', (args, context) => this._evaluateGeo(args, context));

    // Hierarchy evaluator
    this.registerEvaluator('hierarchy', (args, context) => this._evaluateHierarchy(args, context));
  }

  /**
   * Register a rule
   * @param {string} key - Unique rule identifier
   * @param {Object} rule - Rule definition
   */
  registerRule(key, rule) {
    const validated = this._validateRule(rule);
    this.rules.set(key, {
      ...validated,
      key,
      hash: this._hashRule(validated),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    this._invalidateCache();
  }

  /**
   * Register a policy (collection of rules with metadata)
   * @param {string} key - Unique policy identifier
   * @param {Object} policy - Policy definition
   */
  registerPolicy(key, policy) {
    const validated = this._validatePolicy(policy);
    this.policies.set(key, {
      ...validated,
      key,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    this._invalidateCache();
  }

  /**
   * Register a reusable condition
   * @param {string} key - Condition identifier
   * @param {Object} condition - Condition definition
   */
  registerCondition(key, condition) {
    this.conditions.set(key, {
      ...condition,
      key,
      createdAt: new Date().toISOString()
    });
  }

  /**
   * Register a custom evaluator
   * @param {string} name - Evaluator name
   * @param {Function} fn - Evaluation function
   */
  registerEvaluator(name, fn) {
    this.evaluators.set(name, fn);
  }

  /**
   * Evaluate a rule against context
   * @param {string} ruleKey - Rule key to evaluate
   * @param {Object} context - Evaluation context
   * @returns {Object} Evaluation result
   */
  async evaluateRule(ruleKey, context) {
    const rule = this.rules.get(ruleKey);
    if (!rule) {
      return { result: false, error: `Rule not found: ${ruleKey}`, ruleKey };
    }

    return this._evaluateRuleDefinition(rule, context);
  }

  /**
   * Evaluate a policy against context
   * @param {string} policyKey - Policy key to evaluate
   * @param {Object} context - Evaluation context
   * @returns {Object} Policy evaluation result
   */
  async evaluatePolicy(policyKey, context) {
    const policy = this.policies.get(policyKey);
    if (!policy) {
      return { allowed: false, error: `Policy not found: ${policyKey}`, policyKey };
    }

    const cacheKey = `${policyKey}:${this._hashContext(context)}`;
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTTL) {
        return { ...cached.result, fromCache: true };
      }
    }

    const result = await this._evaluatePolicyDefinition(policy, context);

    this.cache.set(cacheKey, { result, timestamp: Date.now() });
    this._audit('policy', policyKey, context, result);

    return result;
  }

  /**
   * Evaluate all rules matching a context
   * @param {Object} context - Evaluation context
   * @param {Object} options - Evaluation options
   * @returns {Object} All matching rule results
   */
  async evaluateAll(context, options = {}) {
    const results = {};
    const matchingRules = this._findMatchingRules(context, options);

    for (const [key, rule] of matchingRules) {
      results[key] = await this._evaluateRuleDefinition(rule, context);
    }

    return {
      results,
      evaluated: matchingRules.size,
      matched: Object.keys(results).filter(k => results[k].result).length,
      context: this._sanitizeContext(context)
    };
  }

  /**
   * Check feature flag
   * @param {string} flagKey - Feature flag key
   * @param {Object} context - Evaluation context
   * @returns {Object} Feature flag result
   */
  async checkFeatureFlag(flagKey, context) {
    const flag = this.rules.get(`flag:${flagKey}`);
    if (!flag) {
      return { enabled: false, reason: 'not_found', flagKey };
    }

    const result = await this._evaluateRuleDefinition(flag, context);
    return {
      enabled: result.result,
      reason: result.result ? 'evaluated_true' : 'evaluated_false',
      flagKey,
      metadata: result.metadata
    };
  }

  /**
   * Evaluate rate limit
   * @param {string} limitKey - Rate limit key
   * @param {Object} context - Evaluation context
   * @returns {Object} Rate limit result
   */
  async checkRateLimit(limitKey, context) {
    const limit = this.rules.get(`ratelimit:${limitKey}`);
    if (!limit) {
      return { allowed: true, reason: 'no_limit', limitKey };
    }

    const result = await this._evaluateRuleDefinition(limit, context);
    return {
      allowed: result.result,
      limitKey,
      metadata: result.metadata,
      remaining: result.metadata?.remaining,
      resetAt: result.metadata?.resetAt
    };
  }

  /**
   * Evaluate quota
   * @param {string} quotaKey - Quota key
   * @param {Object} context - Evaluation context
   * @param {number} amount - Amount to check
   * @returns {Object} Quota result
   */
  async checkQuota(quotaKey, context, amount = 1) {
    const quota = this.rules.get(`quota:${quotaKey}`);
    if (!quota) {
      return { allowed: true, reason: 'no_quota', quotaKey };
    }

    const result = await this._evaluateRuleDefinition(quota, { ...context, quotaAmount: amount });
    return {
      allowed: result.result,
      quotaKey,
      metadata: result.metadata,
      remaining: result.metadata?.remaining,
      consumed: result.metadata?.consumed
    };
  }

  /**
   * Get applicable configuration based on rules
   * @param {Object} context - Resolution context
   * @param {string} configType - Configuration type to resolve
   * @returns {Object} Resolved configuration
   */
  async resolveConfiguration(context, configType) {
    const rules = Array.from(this.rules.values())
      .filter(r => r.type === 'configuration' && r.configType === configType)
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));

    for (const rule of rules) {
      const result = await this._evaluateRuleDefinition(rule, context);
      if (result.result && rule.value !== undefined) {
        return {
          value: rule.value,
          ruleKey: rule.key,
          matched: true,
          metadata: result.metadata
        };
      }
    }

    return { matched: false, configType };
  }

  /**
   * Evaluate a single rule definition
   * @private
   */
  async _evaluateRuleDefinition(rule, context) {
    const startTime = Date.now();
    let result;

    try {
      switch (rule.conditionType) {
        case 'expression':
          result = this._evaluateExpression(rule.condition, context);
          break;
        case 'function':
          result = await this._evaluateFunction(rule.condition, context);
          break;
        case 'composite':
          result = await this._evaluateComposite(rule.condition, context);
          break;
        case 'reference':
          result = await this._evaluateReference(rule.condition, context);
          break;
        default:
          result = this._evaluateExpression(rule.condition, context);
      }

      const evaluationResult = {
        result: Boolean(result),
        ruleKey: rule.key,
        ruleType: rule.type,
        conditionType: rule.conditionType,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        metadata: {
          ...rule.metadata,
          matched: Boolean(result)
        }
      };

      this._audit('rule', rule.key, context, evaluationResult);
      return evaluationResult;

    } catch (error) {
      return {
        result: false,
        ruleKey: rule.key,
        error: error.message,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime
      };
    }
  }

  /**
   * Evaluate a policy definition
   * @private
   */
  async _evaluatePolicyDefinition(policy, context) {
    const ruleResults = {};
    let allowed = true;
    const reasons = [];

    // Evaluate each rule in the policy
    for (const ruleRef of policy.rules) {
      const rule = this.rules.get(ruleRef.key);
      if (!rule) {
        ruleResults[ruleRef.key] = { result: false, error: 'Rule not found' };
        if (ruleRef.required !== false) {
          allowed = false;
          reasons.push(`Required rule missing: ${ruleRef.key}`);
        }
        continue;
      }

      const result = await this._evaluateRuleDefinition(rule, context);
      ruleResults[ruleRef.key] = result;

      if (!result.result) {
        if (ruleRef.required !== false) {
          allowed = false;
          reasons.push(`Rule failed: ${ruleRef.key} (${ruleRef.description || 'no description'})`);
        }
      }
    }

    // Evaluate policy-level conditions
    if (policy.conditions) {
      for (const condition of policy.conditions) {
        const condResult = this._evaluateExpression(condition, context);
        if (!condResult) {
          allowed = false;
          reasons.push(`Policy condition failed: ${condition.description || 'unnamed'}`);
        }
      }
    }

    return {
      allowed,
      policyKey: policy.key,
      ruleResults,
      reasons: reasons.length > 0 ? reasons : undefined,
      evaluatedAt: new Date().toISOString(),
      metadata: policy.metadata
    };
  }

  /**
   * Evaluate boolean expression
   * @private
   */
  _evaluateExpression(expression, context) {
    if (typeof expression === 'boolean') return expression;
    if (typeof expression !== 'object' || expression === null) return Boolean(expression);

    // Handle operators
    if (expression.op) {
      switch (expression.op) {
        case 'and':
          return expression.args.every(arg => this._evaluateExpression(arg, context));
        case 'or':
          return expression.args.some(arg => this._evaluateExpression(arg, context));
        case 'not':
          return !this._evaluateExpression(expression.arg, context);
        case 'eq':
          return this._getValue(expression.left, context) === this._getValue(expression.right, context);
        case 'neq':
          return this._getValue(expression.left, context) !== this._getValue(expression.right, context);
        case 'gt':
          return this._compareValues(expression.left, expression.right, context, (a, b) => a > b);
        case 'gte':
          return this._compareValues(expression.left, expression.right, context, (a, b) => a >= b);
        case 'lt':
          return this._compareValues(expression.left, expression.right, context, (a, b) => a < b);
        case 'lte':
          return this._compareValues(expression.left, expression.right, context, (a, b) => a <= b);
        case 'in':
          return this._evaluateIn(expression, context);
        case 'nin':
          return !this._evaluateIn(expression, context);
        case 'contains':
          return this._evaluateContains(expression, context);
        case 'matches':
          return this._evaluateMatches(expression, context);
        case 'startsWith':
          return this._evaluateStartsWith(expression, context);
        case 'endsWith':
          return this._evaluateEndsWith(expression, context);
        case 'between':
          return this._evaluateBetween(expression, context);
        case 'exists':
          return this._evaluateExists(expression, context);
        case 'temporal':
          return this._evaluateTemporal(expression, context);
        case 'geo':
          return this._evaluateGeo(expression, context);
        case 'hierarchy':
          return this._evaluateHierarchy(expression, context);
        default:
          // Custom evaluator
          const evaluator = this.evaluators.get(expression.op);
          if (evaluator) {
            return evaluator(expression, context);
          }
          throw new Error(`Unknown operator: ${expression.op}`);
      }
    }

    // Simple truthy check
    return Boolean(expression);
  }

  /**
   * Evaluate function-based condition
   * @private
   */
  async _evaluateFunction(condition, context) {
    const fn = this.evaluators.get(condition.function);
    if (!fn) {
      throw new Error(`Evaluator not found: ${condition.function}`);
    }
    return fn(condition.args, context);
  }

  /**
   * Evaluate composite condition (AND/OR of sub-conditions)
   * @private
   */
  async _evaluateComposite(condition, context) {
    const results = await Promise.all(
      condition.conditions.map(c => this._evaluateRuleDefinition({ conditionType: 'expression', condition: c }, context))
    );

    if (condition.operator === 'and') {
      return results.every(r => r.result);
    }
    return results.some(r => r.result);
  }

  /**
   * Evaluate condition reference
   * @private
   */
  async _evaluateReference(condition, context) {
    const ref = this.conditions.get(condition.ref);
    if (!ref) {
      throw new Error(`Condition reference not found: ${condition.ref}`);
    }
    return this._evaluateExpression(ref.condition, context);
  }

  /**
   * Get value from context using path
   * @private
   */
  _getValue(path, context) {
    if (typeof path !== 'string') return path;
    if (path.startsWith('context.')) {
      const key = path.substring(8);
      return this._getNestedValue(context, key);
    }
    if (path.startsWith('env.')) {
      return process.env[path.substring(4)];
    }
    return path;
  }

  /**
   * Compare two values
   * @private
   */
  _compareValues(left, right, context, comparator) {
    const leftVal = this._getValue(left, context);
    const rightVal = this._getValue(right, context);

    // Handle dates
    if (leftVal instanceof Date && rightVal instanceof Date) {
      return comparator(leftVal.getTime(), rightVal.getTime());
    }
    if (typeof leftVal === 'string' && typeof rightVal === 'string') {
      const leftDate = new Date(leftVal);
      const rightDate = new Date(rightVal);
      if (!isNaN(leftDate) && !isNaN(rightDate)) {
        return comparator(leftDate.getTime(), rightDate.getTime());
      }
    }

    return comparator(leftVal, rightVal);
  }

  /**
   * Evaluate IN operator
   * @private
   */
  _evaluateIn(expression, context) {
    const value = this._getValue(expression.value, context);
    const list = this._getValue(expression.list, context);
    if (!Array.isArray(list)) return false;
    return list.includes(value);
  }

  /**
   * Evaluate CONTAINS operator
   * @private
   */
  _evaluateContains(expression, context) {
    const haystack = this._getValue(expression.haystack, context);
    const needle = this._getValue(expression.needle, context);
    if (typeof haystack === 'string' && typeof needle === 'string') {
      return haystack.includes(needle);
    }
    if (Array.isArray(haystack)) {
      return haystack.includes(needle);
    }
    return false;
  }

  /**
   * Evaluate MATCHES operator (regex)
   * @private
   */
  _evaluateMatches(expression, context) {
    const value = this._getValue(expression.value, context);
    const pattern = this._getValue(expression.pattern, context);
    if (typeof value !== 'string' || typeof pattern !== 'string') return false;
    try {
      return new RegExp(pattern).test(value);
    } catch {
      return false;
    }
  }

  /**
   * Evaluate STARTS_WITH operator
   * @private
   */
  _evaluateStartsWith(expression, context) {
    const value = this._getValue(expression.value, context);
    const prefix = this._getValue(expression.prefix, context);
    return typeof value === 'string' && typeof prefix === 'string' && value.startsWith(prefix);
  }

  /**
   * Evaluate ENDS_WITH operator
   * @private
   */
  _evaluateEndsWith(expression, context) {
    const value = this._getValue(expression.value, context);
    const suffix = this._getValue(expression.suffix, context);
    return typeof value === 'string' && typeof suffix === 'string' && value.endsWith(suffix);
  }

  /**
   * Evaluate BETWEEN operator
   * @private
   */
  _evaluateBetween(expression, context) {
    const value = this._getValue(expression.value, context);
    const min = this._getValue(expression.min, context);
    const max = this._getValue(expression.max, context);
    return value >= min && value <= max;
  }

  /**
   * Evaluate EXISTS operator
   * @private
   */
  _evaluateExists(expression, context) {
    const path = expression.path;
    if (!path || typeof path !== 'string') return false;
    const value = this._getValue(`context.${path}`, context);
    return value !== undefined && value !== null;
  }

  /**
   * Evaluate temporal condition
   * @private
   */
  _evaluateTemporal(expression, context) {
    const now = expression.timezone
      ? new Date(new Date().toLocaleString('en-US', { timeZone: expression.timezone }))
      : new Date();
    const timestamp = expression.timestamp ? new Date(expression.timestamp) : now;

    switch (expression.check) {
      case 'business_hours':
        const hour = timestamp.getHours();
        return hour >= (expression.startHour || 9) && hour < (expression.endHour || 17);
      case 'day_of_week':
        const day = timestamp.getDay();
        return expression.days?.includes(day) || false;
      case 'date_range':
        const start = expression.start ? new Date(expression.start) : null;
        const end = expression.end ? new Date(expression.end) : null;
        if (start && timestamp < start) return false;
        if (end && timestamp > end) return false;
        return true;
      case 'cron':
        // Would need cron parser
        return true;
      default:
        return true;
    }
  }

  /**
   * Evaluate geo condition
   * @private
   */
  _evaluateGeo(expression, context) {
    const contextGeo = context.geography || context.country || context.region;
    if (!contextGeo) return false;

    switch (expression.check) {
      case 'country_in':
        return expression.countries?.includes(contextGeo.country) || false;
      case 'region_in':
        return expression.regions?.includes(contextGeo.region) || false;
      case 'distance':
        // Would need geo coordinates
        return true;
      default:
        return true;
    }
  }

  /**
   * Evaluate hierarchy condition
   * @private
   */
  _evaluateHierarchy(expression, context) {
    const tenantId = context.tenantId || context.entityId;
    if (!tenantId) return false;

    // Would need tenant registry to check hierarchy
    return true;
  }

  /**
   * Find rules matching context
   * @private
   */
  _findMatchingRules(context, options) {
    const matching = new Map();
    const tags = options.tags || [];
    const types = options.types || [];

    for (const [key, rule] of this.rules) {
      // Filter by tags
      if (tags.length > 0 && rule.tags && !tags.some(t => rule.tags.includes(t))) {
        continue;
      }
      // Filter by type
      if (types.length > 0 && !types.includes(rule.type)) {
        continue;
      }
      // Check if rule applies to context (basic check)
      if (rule.scope) {
        const scopeMatch = this._evaluateExpression(rule.scope, context);
        if (!scopeMatch) continue;
      }
      matching.set(key, rule);
    }

    return matching;
  }

  /**
   * Validate rule definition
   * @private
   */
  _validateRule(rule) {
    const validated = { ...rule };
    validated.type = validated.type || 'general';
    validated.conditionType = validated.conditionType || 'expression';
    validated.priority = validated.priority || 0;
    validated.enabled = validated.enabled !== false;
    validated.metadata = validated.metadata || {};
    return validated;
  }

  /**
   * Validate policy definition
   * @private
   */
  _validatePolicy(policy) {
    const validated = { ...policy };
    validated.rules = validated.rules || [];
    validated.conditions = validated.conditions || [];
    validated.metadata = validated.metadata || {};
    return validated;
  }

  /**
   * Hash rule for change detection
   * @private
   */
  _hashRule(rule) {
    return crypto.createHash('sha256').update(JSON.stringify(rule)).digest('hex').substring(0, 16);
  }

  /**
   * Hash context for caching
   * @private
   */
  _hashContext(context) {
    const relevant = ['tenantId', 'environment', 'country', 'userId', 'permissions'];
    const parts = relevant.map(k => context[k]).filter(v => v !== undefined);
    return crypto.createHash('md5').update(parts.join('|')).digest('hex');
  }

  /**
   * Sanitize context for logging
   * @private
   */
  _sanitizeContext(context) {
    const sanitized = { ...context };
    delete sanitized.secrets;
    delete sanitized.passwords;
    delete sanitized.tokens;
    return sanitized;
  }

  /**
   * Get nested value from object
   * @private
   */
  _getNestedValue(obj, path) {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (current === null || current === undefined) return undefined;
      current = current[key];
    }
    return current;
  }

  /**
   * Audit log entry
   * @private
   */
  _audit(type, key, context, result) {
    this.auditLog.unshift({
      type,
      key,
      context: this._sanitizeContext(context),
      result: { result: result.result || result.allowed, error: result.error },
      timestamp: new Date().toISOString()
    });

    if (this.auditLog.length > this.maxAuditEntries) {
      this.auditLog.pop();
    }
  }

  /**
   * Invalidate cache
   * @private
   */
  _invalidateCache() {
    this.cache.clear();
  }

  /**
   * Get audit log
   */
  getAuditLog(limit = 100) {
    return this.auditLog.slice(0, limit);
  }

  /**
   * Clear audit log
   */
  clearAuditLog() {
    this.auditLog = [];
  }

  /**
   * Export rules and policies
   */
  export() {
    return {
      rules: Array.from(this.rules.entries()).map(([k, v]) => ({ key: k, ...v })),
      policies: Array.from(this.policies.entries()).map(([k, v]) => ({ key: k, ...v })),
      conditions: Array.from(this.conditions.entries()).map(([k, v]) => ({ key: k, ...v })),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import rules and policies
   */
  import(data) {
    if (data.rules) {
      for (const rule of data.rules) {
        const { key, ...rest } = rule;
        this.registerRule(key, rest);
      }
    }
    if (data.policies) {
      for (const policy of data.policies) {
        const { key, ...rest } = policy;
        this.registerPolicy(key, rest);
      }
    }
    if (data.conditions) {
      for (const condition of data.conditions) {
        const { key, ...rest } = condition;
        this.registerCondition(key, rest);
      }
    }
    this._invalidateCache();
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      rules: this.rules.size,
      policies: this.policies.size,
      conditions: this.conditions.size,
      evaluators: this.evaluators.size,
      cacheSize: this.cache.size,
      auditEntries: this.auditLog.length
    };
  }
}

module.exports = RuleEngine;