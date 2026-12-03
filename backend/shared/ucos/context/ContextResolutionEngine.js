/**
 * Universal Context Resolution Engine
 *
 * Resolves configuration across all dimensions:
 * Who (Entity/Identity) · What (Capability/Resource) · Where (Geography)
 * When (Temporal) · Why (Purpose/Intent) · How (Mechanism/Technology)
 * Under which conditions (Rules/Policies) · Under whose authority (Governance)
 */

const ConfigurationRegistry = require('../registry/ConfigurationRegistry');

class ContextResolutionEngine {
  constructor(registry, options = {}) {
    this.registry = registry;
    this.dimensions = options.dimensions || [
      'entity', 'hierarchy', 'geography', 'temporal', 'domain',
      'classification', 'technology', 'environment', 'context',
      'conditions', 'governance', 'operational', 'commercial', 'lifecycle', 'interoperability'
    ];
    this.resolutionStrategies = new Map();
    this.contextCache = new Map();
    this.cacheTTL = options.cacheTTL || 300000; // 5 minutes
    this.maxCacheSize = options.maxCacheSize || 10000;

    // Register default resolution strategies
    this._registerDefaultStrategies();
  }

  /**
   * Register a custom resolution strategy for a dimension
   * @param {string} dimension - Dimension name
   * @param {Function} strategy - Resolution function
   */
  registerStrategy(dimension, strategy) {
    this.resolutionStrategies.set(dimension, strategy);
  }

  /**
   * Resolve configuration for a given context
   * @param {Object} context - Full resolution context
   * @returns {Object} Resolved configuration with metadata
   */
  async resolve(context) {
    const cacheKey = this._generateCacheKey(context);

    // Check cache
    if (this.contextCache.has(cacheKey)) {
      const cached = this.contextCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTTL) {
        return { ...cached.result, fromCache: true };
      }
    }

    // Build resolution plan
    const plan = this._buildResolutionPlan(context);

    // Execute resolution across all applicable dimensions
    const results = {};
    const metadata = {
      resolvedAt: new Date().toISOString(),
      context: this._sanitizeContext(context),
      dimensionsResolved: [],
      conflicts: [],
      warnings: [],
      precedence: []
    };

    for (const step of plan) {
      try {
        const result = await this._resolveDimension(step.dimension, step.context, results);
        results[step.dimension] = result;
        metadata.dimensionsResolved.push(step.dimension);
        metadata.precedence.push({
          dimension: step.dimension,
          source: result.source,
          priority: step.priority
        });
      } catch (error) {
        metadata.warnings.push({
          dimension: step.dimension,
          error: error.message
        });
      }
    }

    // Detect and resolve conflicts
    const conflicts = this._detectConflicts(results);
    if (conflicts.length > 0) {
      const resolved = this._resolveConflicts(conflicts, context);
      Object.assign(results, resolved);
      metadata.conflicts = conflicts.map(c => ({
        dimensions: c.dimensions,
        resolved: c.resolution,
        strategy: c.strategy
      }));
    }

    // Build final merged configuration
    const finalConfig = this._mergeResults(results, context);

    const output = {
      configuration: finalConfig,
      metadata
    };

    // Cache result
    this._setCache(cacheKey, output);

    return output;
  }

  /**
   * Resolve provider for a specific capability
   * @param {string} capability - Capability name (e.g., 'payment', 'email')
   * @param {Object} context - Resolution context
   * @returns {Object} Resolved provider with config
   */
  async resolveProvider(capability, context) {
    // Get active provider from registry
    const provider = await this.registry.getActiveProvider(capability, context);

    if (!provider) {
      // Check for fallback providers
      const fallbacks = await this._getFallbackProviders(capability, context);
      if (fallbacks.length > 0) {
        return this._resolveWithFallback(fallbacks, context);
      }
      return null;
    }

    // Validate provider compatibility with context
    const compatible = await this._checkProviderCompatibility(provider, context);
    if (!compatible.compatible) {
      metadata.warnings.push({
        dimension: 'technology',
        warning: `Provider ${provider.key} may not be fully compatible: ${compatible.reasons.join(', ')}`
      });
    }

    return provider;
  }

  /**
   * Resolve multiple providers with routing rules
   * @param {string} capability - Capability name
   * @param {Object} context - Resolution context
   * @param {Object} routingRules - Routing configuration
   * @returns {Object} Routing result with primary and fallbacks
   */
  async resolveWithRouting(capability, context, routingRules = {}) {
    const providers = await this.registry.getConfigurationsByDimension(capability, context);
    const activeProviders = providers.filter(p => p.isActive);

    if (activeProviders.length === 0) {
      return { primary: null, fallbacks: [], routing: 'none' };
    }

    // Apply routing rules
    const routed = this._applyRoutingRules(activeProviders, routingRules, context);

    return {
      primary: routed.primary,
      fallbacks: routed.fallbacks,
      routing: routingRules.strategy || 'priority',
      metadata: {
        evaluatedProviders: activeProviders.length,
        rulesApplied: Object.keys(routingRules).length
      }
    };
  }

  /**
   * Get effective configuration value for a specific key path
   * @param {string} dimension - Configuration dimension
   * @param {string} keyPath - Dot-notation key path (e.g., 'configData.apiKey')
   * @param {Object} context - Resolution context
   * @param {any} defaultValue - Default if not found
   * @returns {any} Resolved value
   */
  async getValue(dimension, keyPath, context, defaultValue = null) {
    const resolved = await this.resolve({ ...context, dimensions: [dimension] });
    const config = resolved.configuration[dimension];

    if (!config) return defaultValue;

    return this._getNestedValue(config, keyPath, defaultValue);
  }

  /**
   * Check if configuration exists and is active for context
   * @param {string} dimension - Configuration dimension
   * @param {Object} context - Resolution context
   * @returns {boolean} True if active configuration exists
   */
  async hasActiveConfiguration(dimension, context) {
    const configs = await this.registry.getConfigurationsByDimension(dimension, context);
    return configs.some(c => c.status === 'active' && this._isEffectiveForContext(c, context));
  }

  /**
   * Build resolution plan based on context
   * @private
   */
  _buildResolutionPlan(context) {
    // Support both dimension (singular) and dimensions (plural)
    let requestedDimensions = context.dimensions;
    if (!requestedDimensions && context.dimension) {
      requestedDimensions = [context.dimension];
    }
    requestedDimensions = requestedDimensions || this.dimensions;
    const plan = [];

    for (const dimension of requestedDimensions) {
      const strategy = this.resolutionStrategies.get(dimension) || this._defaultStrategy;
      const priority = this._getDimensionPriority(dimension, context);

      plan.push({
        dimension,
        strategy,
        priority,
        context: this._filterContextForDimension(context, dimension)
      });
    }

    // Sort by priority (higher first)
    plan.sort((a, b) => b.priority - a.priority);

    return plan;
  }

  /**
   * Resolve a single dimension
   * @private
   */
  async _resolveDimension(dimension, context, previousResults) {
    const strategy = this.resolutionStrategies.get(dimension) || this._defaultStrategy.bind(this);

    // Build context for this dimension including inherited values
    const enrichedContext = this._enrichContext(context, previousResults, dimension);

    const result = await strategy(enrichedContext, this.registry);

    return {
      dimension,
      ...result,
      source: result.source || 'registry',
      resolvedAt: new Date().toISOString()
    };
  }

  /**
   * Default resolution strategy
   * @private
   */
  async _defaultStrategy(context, registry) {
    const dimension = context.dimension;
    const configs = await registry.getConfigurationsByDimension(dimension, context);

    // Filter effective configurations
    const effective = configs.filter(c => this._isEffectiveForContext(c, context));

    if (effective.length === 0) {
      return { value: null, source: 'none', reason: 'No effective configuration' };
    }

    // Sort by priority and specificity
    effective.sort((a, b) => {
      // Priority first
      if ((b.priority || 0) !== (a.priority || 0)) {
        return (b.priority || 0) - (a.priority || 0);
      }
      // More specific context wins
      const aSpecificity = this._calculateSpecificity(a, context);
      const bSpecificity = this._calculateSpecificity(b, context);
      return bSpecificity - aSpecificity;
    });

    const selected = effective[0];
    // Normalize configData to config for consistent API
    const normalizedValue = {
      ...selected,
      config: selected.configData || selected.config || {}
    };

    return {
      value: normalizedValue,
      source: 'registry',
      candidates: effective.length,
      selectedKey: selected.key
    };
  }

  /**
   * Register default resolution strategies for each dimension
   * @private
   */
  _registerDefaultStrategies() {
    // Entity resolution - tenant, user, organization
    this.registerStrategy('entity', async (context, registry) => {
      const tenantId = context.tenantId || context.entityId;
      if (!tenantId) return { value: null, source: 'none' };

      const tenant = registry.getTenant(tenantId);
      return { value: tenant, source: 'tenant-registry', tenantId };
    });

    // Hierarchy resolution - parent/child relationships
    this.registerStrategy('hierarchy', async (context, registry) => {
      const tenantId = context.tenantId;
      if (!tenantId) return { value: null, source: 'none' };

      const tenant = registry.getTenant(tenantId);
      if (!tenant || !tenant.parentId) return { value: tenant, source: 'tenant' };

      const parent = registry.getTenant(tenant.parentId);
      return {
        value: { tenant, parent },
        source: 'hierarchy',
        inheritance: tenant.inheritance
      };
    });

    // Geography resolution - country, region, location
    this.registerStrategy('geography', async (context, registry) => {
      const geography = context.geography || context.country || context.region;
      if (!geography) return { value: null, source: 'none' };

      // Could resolve from geography-specific configs
      return {
        value: { geography, resolved: true },
        source: 'context',
        geography
      };
    });

    // Temporal resolution - effective dates, schedules
    this.registerStrategy('temporal', async (context, registry) => {
      const timestamp = context.timestamp || new Date().toISOString();
      const timezone = context.timezone || 'UTC';
      const calendar = context.calendar || 'gregorian';

      return {
        value: { timestamp, timezone, calendar },
        source: 'context',
        effectiveAt: timestamp
      };
    });

    // Technology resolution - provider, framework, runtime
    this.registerStrategy('technology', async (context, registry) => {
      const providerKey = context.providerKey;
      if (!providerKey) return { value: null, source: 'none' };

      const provider = registry.providers.get(providerKey);
      return { value: provider, source: 'provider-registry', providerKey };
    });

    // Environment resolution - dev, staging, prod
    this.registerStrategy('environment', async (context, registry) => {
      const environment = context.environment || process.env.NODE_ENV || 'development';
      return { value: { environment }, source: 'context', environment };
    });

    // Conditions resolution - rules, policies, thresholds
    this.registerStrategy('conditions', async (context, registry) => {
      // Evaluate conditional configurations
      return { value: { evaluated: true }, source: 'rules-engine' };
    });

    // Governance resolution - authority, permissions, compliance
    this.registerStrategy('governance', async (context, registry) => {
      const permissions = context.permissions || [];
      const authority = context.authority || 'system';

      return {
        value: { permissions, authority },
        source: 'context',
        authorized: permissions.length > 0
      };
    });

    // Operational resolution - priority, availability, performance
    this.registerStrategy('operational', async (context, registry) => {
      return {
        value: {
          priority: context.priority || 'normal',
          availability: context.availability || 'high',
          performance: context.performance || 'standard'
        },
        source: 'context'
      };
    });
  }

  /**
   * Get priority for a dimension based on context
   * @private
   */
  _getDimensionPriority(dimension, context) {
    // Base priorities for dimensions (higher = more specific/important)
    const basePriorities = {
      entity: 100,
      hierarchy: 90,
      geography: 80,
      temporal: 70,
      domain: 60,
      classification: 50,
      technology: 40,
      environment: 30,
      context: 20,
      conditions: 15,
      governance: 10,
      operational: 5,
      commercial: 3,
      lifecycle: 2,
      interoperability: 1
    };

    let priority = basePriorities[dimension] || 0;

    // Boost priority if context has specific values for this dimension
    switch (dimension) {
      case 'entity':
        if (context.tenantId || context.entityId) priority += 50;
        break;
      case 'geography':
        if (context.geography || context.country || context.region) priority += 40;
        break;
      case 'temporal':
        if (context.timestamp || context.schedule) priority += 30;
        break;
      case 'technology':
        if (context.providerKey) priority += 35;
        break;
      case 'environment':
        if (context.environment) priority += 25;
        break;
      case 'conditions':
        if (context.rules || context.policies) priority += 20;
        break;
      case 'governance':
        if (context.permissions || context.authority) priority += 15;
        break;
    }

    return priority;
  }

  /**
   * Detect conflicts between resolved dimensions
   * @private
   */
  _detectConflicts(results) {
    const conflicts = [];
    const dimensions = Object.keys(results);

    for (let i = 0; i < dimensions.length; i++) {
      for (let j = i + 1; j < dimensions.length; j++) {
        const dimA = dimensions[i];
        const dimB = dimensions[j];
        const resultA = results[dimA];
        const resultB = results[dimB];

        // Check for explicit conflicts
        if (resultA.value?.conflictsWith?.includes(dimB) ||
            resultB.value?.conflictsWith?.includes(dimA)) {
          conflicts.push({ dimensions: [dimA, dimB], type: 'explicit' });
        }

        // Check for provider conflicts (different providers for same capability)
        if (dimA === 'technology' && dimB === 'technology' &&
            resultA.value?.providerKey !== resultB.value?.providerKey) {
          conflicts.push({ dimensions: [dimA, dimB], type: 'provider-mismatch' });
        }
      }
    }

    return conflicts;
  }

  /**
   * Resolve conflicts using precedence rules
   * @private
   */
  _resolveConflicts(conflicts, context) {
    const resolved = {};

    for (const conflict of conflicts) {
      const [dimA, dimB] = conflict.dimensions;
      const resultA = context[dimA];
      const resultB = context[dimB];

      // Higher priority wins
      const priorityA = resultA?.metadata?.priority || 0;
      const priorityB = resultB?.metadata?.priority || 0;

      let resolution, strategy;
      if (priorityA >= priorityB) {
        resolution = dimA;
        strategy = 'priority';
      } else {
        resolution = dimB;
        strategy = 'priority';
      }

      // Explicit conflict resolution from config
      if (conflict.type === 'explicit') {
        const winner = resultA.value?.conflictResolution?.prefer || dimA;
        resolution = winner;
        strategy = 'explicit-preference';
      }

      resolved[resolution] = context[resolution];
      conflict.resolution = resolution;
      conflict.strategy = strategy;
    }

    return resolved;
  }

  /**
   * Merge all resolved dimensions into final configuration
   * @private
   */
  _mergeResults(results, context) {
    const merged = {};

    // Order by precedence
    const sortedDimensions = Object.keys(results).sort((a, b) => {
      const priorityA = results[a].metadata?.priority || 0;
      const priorityB = results[b].metadata?.priority || 0;
      return priorityB - priorityA;
    });

    for (const dimension of sortedDimensions) {
      const result = results[dimension];
      if (result.value) {
        merged[dimension] = result.value;
      }
    }

    return merged;
  }

  /**
   * Get fallback providers for a capability
   * @private
   */
  async _getFallbackProviders(capability, context) {
    const configs = await this.registry.getConfigurationsByDimension(capability, context);
    return configs
      .filter(c => c.isActive && c.providerKey)
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))
      .slice(1); // Exclude primary
  }

  /**
   * Resolve with fallback chain
   * @private
   */
  async _resolveWithFallback(fallbacks, context) {
    for (const fallback of fallbacks) {
      const provider = this.registry.providers.get(fallback.providerKey);
      if (provider) {
        const compatible = await this._checkProviderCompatibility(provider, context);
        if (compatible.compatible) {
          return {
            key: fallback.providerKey,
            adapter: provider.adapter,
            config: fallback,
            metadata: provider.metadata,
            isFallback: true
          };
        }
      }
    }
    return null;
  }

  /**
   * Check provider compatibility with context
   * @private
   */
  async _checkProviderCompatibility(provider, context) {
    const reasons = [];
    const metadata = provider.metadata;

    // Check supported countries
    if (metadata.capabilities?.supportedCountries && context.country) {
      if (!metadata.capabilities.supportedCountries.includes(context.country)) {
        reasons.push(`Country ${context.country} not supported`);
      }
    }

    // Check supported currencies
    if (metadata.capabilities?.supportedCurrencies && context.currency) {
      if (!metadata.capabilities.supportedCurrencies.includes(context.currency)) {
        reasons.push(`Currency ${context.currency} not supported`);
      }
    }

    // Check environment compatibility
    if (metadata.environment && context.environment) {
      if (metadata.environment !== 'all' && metadata.environment !== context.environment) {
        reasons.push(`Environment ${context.environment} not supported`);
      }
    }

    return {
      compatible: reasons.length === 0,
      reasons
    };
  }

  /**
   * Apply routing rules to provider selection
   * @private
   */
  _applyRoutingRules(providers, routingRules, context) {
    const strategy = routingRules.strategy || 'priority';
    let sorted = [...providers];

    switch (strategy) {
      case 'priority':
        sorted.sort((a, b) => (b.priority || 0) - (a.priority || 0));
        break;
      case 'geography':
        // Prefer providers supporting the context geography
        sorted.sort((a, b) => {
          const aSupports = a.supportedCountries?.includes(context.country) || false;
          const bSupports = b.supportedCountries?.includes(context.country) || false;
          return bSupports - aSupports;
        });
        break;
      case 'cost':
        // Sort by cost (lowest first) - would need cost metadata
        sorted.sort((a, b) => (a.costPerTransaction || 0) - (b.costPerTransaction || 0));
        break;
      case 'performance':
        // Sort by latency/performance
        sorted.sort((a, b) => (a.avgLatencyMs || 0) - (b.avgLatencyMs || 0));
        break;
      case 'round-robin':
        // Would need stateful tracking
        break;
      case 'weighted':
        // Weight by configured weights
        sorted.sort((a, b) => (b.weight || 1) - (a.weight || 1));
        break;
    }

    return {
      primary: sorted[0] || null,
      fallbacks: sorted.slice(1)
    };
  }

  /**
   * Calculate configuration specificity for context matching
   * @private
   */
  _calculateSpecificity(config, context) {
    let specificity = 0;

    if (config.tenantId && config.tenantId === context.tenantId) specificity += 100;
    if (config.environment && config.environment === context.environment) specificity += 50;
    if (config.geography && config.geography === context.geography) specificity += 30;
    if (config.providerKey && config.providerKey === context.providerKey) specificity += 20;
    if (config.effectiveFrom) specificity += 10;

    return specificity;
  }

  /**
   * Check if configuration is effective for context
   * @private
   */
  _isEffectiveForContext(config, context) {
    const now = context.timestamp ? new Date(context.timestamp).getTime() : Date.now();
    const effectiveFrom = new Date(config.effectiveFrom).getTime();
    const effectiveTo = config.effectiveTo ? new Date(config.effectiveTo).getTime() : Infinity;

    if (config.status !== 'active') return false;
    if (now < effectiveFrom || now >= effectiveTo) return false;

    // Check environment match
    if (config.environment && config.environment !== 'all' &&
        context.environment && config.environment !== context.environment) {
      return false;
    }

    // Check tenant match
    if (config.tenantId && context.tenantId && config.tenantId !== context.tenantId) {
      // Allow if tenant inherits from this tenant
      const tenant = this.registry.getTenant(context.tenantId);
      if (tenant && tenant.inheritance !== 'parent') return false;
    }

    return true;
  }

  /**
   * Generate cache key from context
   * @private
   */
  _generateCacheKey(context) {
    const relevantKeys = [
      'tenantId', 'entityId', 'environment', 'geography', 'country', 'region',
      'timestamp', 'timezone', 'dimensions', 'providerKey', 'capability',
      'currency', 'language', 'permissions'
    ];

    const keyParts = relevantKeys
      .filter(k => context[k] !== undefined)
      .map(k => `${k}:${context[k]}`)
      .sort();

    return keyParts.join('|');
  }

  /**
   * Sanitize context for metadata (remove sensitive data)
   * @private
   */
  _sanitizeContext(context) {
    const sanitized = { ...context };
    delete sanitized.secrets;
    delete sanitized.passwords;
    delete sanitized.tokens;
    delete sanitized.apiKeys;
    return sanitized;
  }

  /**
   * Filter context for specific dimension
   * @private
   */
  _filterContextForDimension(context, dimension) {
    const dimensionContextMap = {
      entity: ['tenantId', 'entityId', 'userId', 'organizationId'],
      hierarchy: ['tenantId', 'parentId', 'hierarchyLevel'],
      geography: ['geography', 'country', 'region', 'city', 'location'],
      temporal: ['timestamp', 'timezone', 'calendar', 'schedule'],
      domain: ['domain', 'subdomain', 'industry', 'vertical'],
      classification: ['type', 'category', 'subcategory', 'brand', 'model'],
      technology: ['providerKey', 'framework', 'runtime', 'version'],
      environment: ['environment', 'deploymentStage'],
      context: ['userId', 'sessionId', 'requestId', 'correlationId'],
      conditions: ['rules', 'policies', 'thresholds', 'constraints'],
      governance: ['permissions', 'authority', 'compliance', 'audit'],
      operational: ['priority', 'availability', 'performance', 'capacity'],
      commercial: ['cost', 'pricing', 'currency', 'contract'],
      lifecycle: ['stage', 'version', 'deploymentStatus'],
      interoperability: ['standards', 'protocols', 'adapters', 'versions']
    };

    // For capability dimensions (payment, email, sms, etc.) and unknown dimensions,
    // pass through all context keys to allow proper specificity matching
    const relevantKeys = dimensionContextMap[dimension];
    const filtered = { dimension };

    if (relevantKeys) {
      // Known UCOS dimension - filter to relevant keys
      for (const key of relevantKeys) {
        if (context[key] !== undefined) {
          filtered[key] = context[key];
        }
      }
    } else {
      // Capability dimension or unknown - pass all context keys for specificity calculation
      for (const key of Object.keys(context)) {
        if (key !== 'dimension' && key !== 'dimensions') {
          filtered[key] = context[key];
        }
      }
    }

    return filtered;
  }

  /**
   * Enrich context with inherited values from previous resolutions
   * @private
   */
  _enrichContext(context, previousResults, dimension) {
    const enriched = { ...context, dimension };

    // Inherit tenant from entity resolution
    if (previousResults.entity?.value?.id) {
      enriched.tenantId = enriched.tenantId || previousResults.entity.value.id;
    }

    // Inherit geography from hierarchy
    if (previousResults.geography?.value?.geography) {
      enriched.geography = enriched.geography || previousResults.geography.value.geography;
    }

    // Inherit temporal context
    if (previousResults.temporal?.value?.timestamp) {
      enriched.timestamp = enriched.timestamp || previousResults.temporal.value.timestamp;
    }

    return enriched;
  }

  /**
   * Get nested value from object using dot notation
   * @private
   */
  _getNestedValue(obj, path, defaultValue) {
    const keys = path.split('.');
    let current = obj;

    for (const key of keys) {
      if (current === null || current === undefined) return defaultValue;
      current = current[key];
    }

    return current !== undefined ? current : defaultValue;
  }

  /**
   * Set cache entry
   * @private
   */
  _setCache(key, value) {
    // Implement LRU eviction
    if (this.contextCache.size >= this.maxCacheSize) {
      const firstKey = this.contextCache.keys().next().value;
      this.contextCache.delete(firstKey);
    }

    this.contextCache.set(key, {
      result: value,
      timestamp: Date.now()
    });
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.contextCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      size: this.contextCache.size,
      maxSize: this.maxCacheSize,
      ttl: this.cacheTTL,
      hitRate: this._calculateHitRate()
    };
  }

  _calculateHitRate() {
    // Would need hit/miss tracking
    return 'N/A';
  }
}

module.exports = ContextResolutionEngine;