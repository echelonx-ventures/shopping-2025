/**
 * Universal Provider & Adapter Registry
 *
 * Central registry for all external service providers and their adapters.
 * Enables hot-swapping providers without code changes via Admin UI configuration.
 */

const crypto = require('crypto');
const EventEmitter = require('events');
const fs = require('fs').promises;
const path = require('path');

class ProviderRegistry extends EventEmitter {
  constructor(options = {}) {
    super();
    this.providers = new Map(); // providerKey -> provider definition
    this.adapters = new Map(); // adapterKey -> adapter class/instance
    this.capabilities = new Map(); // capability -> [providerKeys]
    this.categories = new Map(); // category -> [providerKeys]
    this.adapterCache = new Map(); // providerKey -> initialized adapter instance
    this.healthChecks = new Map(); // providerKey -> health check function
    this.initializationOrder = []; // For dependency-aware initialization
    this.defaultProviders = new Map(); // capability -> default providerKey
    this.providerConfigs = new Map(); // providerKey -> runtime config

    // Load built-in adapters
    this._loadBuiltinAdapters();
  }

  /**
   * Register a provider
   * @param {string} key - Unique provider key
   * @param {Object} provider - Provider definition
   */
  registerProvider(key, provider) {
    const validated = this._validateProvider(provider);
    const providerDef = {
      ...validated,
      key,
      hash: this._hashProvider(validated),
      registeredAt: new Date().toISOString(),
      status: 'registered'
    };

    this.providers.set(key, providerDef);
    this._indexProvider(key, providerDef);
    this.emit('provider:registered', key, providerDef);
  }

  /**
   * Register an adapter class
   * @param {string} key - Adapter key
   * @param {Class|Function} AdapterClass - Adapter class or factory function
   * @param {Object} metadata - Adapter metadata
   */
  registerAdapter(key, AdapterClass, metadata = {}) {
    this.adapters.set(key, {
      class: AdapterClass,
      metadata: {
        ...metadata,
        key,
        registeredAt: new Date().toISOString()
      }
    });
    this.emit('adapter:registered', key, metadata);
  }

  /**
   * Register provider capability
   * @param {string} capability - Capability name (e.g., 'payment', 'email')
   * @param {string} providerKey - Provider that provides this capability
   * @param {Object} capabilityMeta - Capability-specific metadata
   */
  registerCapability(capability, providerKey, capabilityMeta = {}) {
    if (!this.capabilities.has(capability)) {
      this.capabilities.set(capability, new Map());
    }
    this.capabilities.get(capability).set(providerKey, {
      ...capabilityMeta,
      registeredAt: new Date().toISOString()
    });
    this.emit('capability:registered', capability, providerKey, capabilityMeta);
  }

  /**
   * Set default provider for a capability
   * @param {string} capability - Capability name
   * @param {string} providerKey - Default provider
   */
  setDefaultProvider(capability, providerKey) {
    if (!this.providers.has(providerKey)) {
      throw new Error(`Provider not registered: ${providerKey}`);
    }
    this.defaultProviders.set(capability, providerKey);
    this.emit('default:set', capability, providerKey);
  }

  /**
   * Get provider definition
   * @param {string} key - Provider key
   * @returns {Object|null} Provider definition
   */
  getProvider(key) {
    return this.providers.get(key) || null;
  }

  /**
   * Get all providers for a capability
   * @param {string} capability - Capability name
   * @returns {Object[]} Providers with capability
   */
  getProvidersByCapability(capability) {
    const capabilityMap = this.capabilities.get(capability);
    if (!capabilityMap) return [];

    return Array.from(capabilityMap.entries()).map(([key, meta]) => ({
      key,
      ...this.providers.get(key),
      capabilityMeta: meta
    })).filter(p => p !== undefined);
  }

  /**
   * Get default provider for a capability
   * @param {string} capability - Capability name
   * @returns {Object|null} Default provider
   */
  getDefaultProvider(capability) {
    const defaultKey = this.defaultProviders.get(capability);
    if (!defaultKey) return null;
    return this.getProvider(defaultKey);
  }

  /**
   * Initialize and get adapter instance for a provider
   * @param {string} providerKey - Provider key
   * @param {Object} config - Runtime configuration
   * @param {Object} context - Initialization context
   * @returns {Object} Initialized adapter instance
   */
  async getAdapter(providerKey, config = {}, context = {}) {
    const provider = this.providers.get(providerKey);
    if (!provider) {
      throw new Error(`Provider not found: ${providerKey}`);
    }

    const adapterDef = this.adapters.get(provider.adapter);
    if (!adapterDef) {
      throw new Error(`Adapter not found for provider: ${provider.adapter}`);
    }

    // Create cache key
    const cacheKey = `${providerKey}:${this._hashConfig(config)}`;

    // Return cached instance if available and not forced refresh
    if (this.adapterCache.has(cacheKey) && !context.forceRefresh) {
      const cached = this.adapterCache.get(cacheKey);
      if (await this._isHealthy(cached, providerKey)) {
        return cached.instance;
      }
    }

    // Initialize new adapter instance
    const AdapterClass = adapterDef.class;
    const instance = typeof AdapterClass === 'function'
      ? new AdapterClass()
      : AdapterClass;

    // Merge configurations
    const mergedConfig = this._mergeConfig(provider.defaultConfig, config, context);

    // Initialize adapter
    if (typeof instance.initialize === 'function') {
      await instance.initialize(mergedConfig, context);
    }

    // Wrap with health monitoring
    const wrappedInstance = this._wrapWithMonitoring(instance, providerKey);

    // Cache instance
    this.adapterCache.set(cacheKey, {
      instance: wrappedInstance,
      providerKey,
      config: mergedConfig,
      createdAt: new Date().toISOString()
    });

    // Store runtime config
    this.providerConfigs.set(providerKey, mergedConfig);

    this.emit('adapter:initialized', providerKey, wrappedInstance);
    return wrappedInstance;
  }

  /**
   * Get adapter for a capability (uses default or routing)
   * @param {string} capability - Capability name
   * @param {Object} config - Runtime configuration
   * @param {Object} context - Resolution context
   * @returns {Object} Initialized adapter instance
   */
  async getAdapterForCapability(capability, config = {}, context = {}) {
    // Determine provider key based on context routing
    let providerKey = context.providerKey;

    if (!providerKey) {
      // Check for routing rules in context
      if (context.routing) {
        providerKey = await this._resolveRouting(capability, context.routing, context);
      }

      // Fall back to default
      if (!providerKey) {
        const defaultProvider = this.getDefaultProvider(capability);
        providerKey = defaultProvider?.key;
      }
    }

    if (!providerKey) {
      throw new Error(`No provider available for capability: ${capability}`);
    }

    return this.getAdapter(providerKey, config, context);
  }

  /**
   * Hot-swap provider for a capability
   * @param {string} capability - Capability name
   * @param {string} newProviderKey - New provider key
   * @param {Object} context - Swap context
   * @returns {Object} Swap result
   */
  async hotSwap(capability, newProviderKey, context = {}) {
    const oldProviderKey = this.defaultProviders.get(capability);

    if (!this.providers.has(newProviderKey)) {
      throw new Error(`New provider not registered: ${newProviderKey}`);
    }

    // Validate compatibility
    const compat = await this._checkCompatibility(newProviderKey, capability, context);
    if (!compat.compatible) {
      throw new Error(`Provider incompatible: ${compat.reason}`);
    }

    // Update default
    this.defaultProviders.set(capability, newProviderKey);

    // Invalidate cached adapters for this capability
    this._invalidateCapabilityCache(capability);

    this.emit('provider:hotswap', { capability, oldProvider: oldProviderKey, newProvider: newProviderKey, context });

    return {
      swapped: true,
      capability,
      oldProvider: oldProviderKey,
      newProvider: newProviderKey,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Health check for a provider
   * @param {string} providerKey - Provider key
   * @returns {Object} Health status
   */
  async healthCheck(providerKey) {
    const provider = this.providers.get(providerKey);
    if (!provider) {
      return { providerKey, status: 'unknown', error: 'Provider not registered' };
    }

    // Check cached instance
    for (const [cacheKey, cached] of this.adapterCache) {
      if (cached.providerKey === providerKey) {
        return this._checkInstanceHealth(cached.instance, providerKey);
      }
    }

    // No cached instance, try to initialize with minimal config
    try {
      const instance = await this.getAdapter(providerKey, {}, { healthCheck: true });
      return this._checkInstanceHealth(instance, providerKey);
    } catch (error) {
      return { providerKey, status: 'unhealthy', error: error.message };
    }
  }

  /**
   * Health check all providers
   * @returns {Object} All health statuses
   */
  async healthCheckAll() {
    const results = {};
    for (const key of this.providers.keys()) {
      results[key] = await this.healthCheck(key);
    }
    return {
      timestamp: new Date().toISOString(),
      providers: results,
      healthy: Object.values(results).filter(r => r.status === 'healthy').length,
      unhealthy: Object.values(results).filter(r => r.status !== 'healthy').length
    };
  }

  /**
   * Register custom health check
   * @param {string} providerKey - Provider key
   * @param {Function} healthCheck - Health check function
   */
  registerHealthCheck(providerKey, healthCheck) {
    this.healthChecks.set(providerKey, healthCheck);
  }

  /**
   * Get provider configuration schema
   * @param {string} providerKey - Provider key
   * @returns {Object} Configuration schema
   */
  getConfigSchema(providerKey) {
    const provider = this.providers.get(providerKey);
    if (!provider) return null;
    return provider.configSchema || { type: 'object', properties: {} };
  }

  /**
   * Validate provider configuration
   * @param {string} providerKey - Provider key
   * @param {Object} config - Configuration to validate
   * @returns {Object} Validation result
   */
  validateConfig(providerKey, config) {
    const schema = this.getConfigSchema(providerKey);
    if (!schema) return { valid: true };

    // Simple validation - in production would use AJV
    const required = schema.required || [];
    const missing = required.filter(field => !(field in config));

    return {
      valid: missing.length === 0,
      missing,
      schema
    };
  }

  /**
   * List all capabilities
   * @returns {string[]} Capability names
   */
  listCapabilities() {
    return Array.from(this.capabilities.keys());
  }

  /**
   * List all providers
   * @param {Object} filter - Filter options
   * @returns {Object[]} Providers
   */
  listProviders(filter = {}) {
    let providers = Array.from(this.providers.values());

    if (filter.capability) {
      const capabilityMap = this.capabilities.get(filter.capability);
      if (capabilityMap) {
        const keys = new Set(capabilityMap.keys());
        providers = providers.filter(p => keys.has(p.key));
      } else {
        return [];
      }
    }

    if (filter.category) {
      providers = providers.filter(p => p.category === filter.category);
    }

    if (filter.status) {
      providers = providers.filter(p => p.status === filter.status);
    }

    return providers;
  }

  /**
   * Export registry state
   */
  export() {
    return {
      providers: Array.from(this.providers.entries()).map(([k, v]) => ({ key: k, ...v })),
      adapters: Array.from(this.adapters.entries()).map(([k, v]) => ({ key: k, metadata: v.metadata })),
      capabilities: Array.from(this.capabilities.entries()).map(([k, v]) => ({
        key: k,
        providers: Array.from(v.entries()).map(([pk, pm]) => ({ key: pk, ...pm }))
      })),
      defaultProviders: Array.from(this.defaultProviders.entries()),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import registry state
   */
  import(data) {
    if (data.providers) {
      for (const item of data.providers) {
        const { key, ...rest } = item;
        this.registerProvider(key, rest);
      }
    }
    if (data.defaultProviders) {
      for (const [capability, providerKey] of data.defaultProviders) {
        this.setDefaultProvider(capability, providerKey);
      }
    }
    this.adapterCache.clear();
  }

  // Private methods

  _validateProvider(provider) {
    return {
      name: provider.name || provider.key,
      type: provider.type || 'generic',
      category: provider.category || 'utility',
      adapter: provider.adapter || provider.key,
      version: provider.version || '1.0.0',
      description: provider.description || '',
      defaultConfig: provider.defaultConfig || {},
      configSchema: provider.configSchema || { type: 'object', properties: {} },
      capabilities: provider.capabilities || [],
      metadata: provider.metadata || {},
      status: provider.status || 'active',
      deprecated: provider.deprecated || false,
      experimental: provider.experimental || false,
      dependencies: provider.dependencies || []
    };
  }

  _hashProvider(provider) {
    return crypto.createHash('sha256').update(JSON.stringify(provider)).digest('hex').substring(0, 16);
  }

  _hashConfig(config) {
    return crypto.createHash('md5').update(JSON.stringify(config)).digest('hex').substring(0, 8);
  }

  _indexProvider(key, provider) {
    // Index by capability
    for (const capability of provider.capabilities) {
      this.registerCapability(capability, key, {});
    }

    // Index by category
    if (!this.categories.has(provider.category)) {
      this.categories.set(provider.category, new Set());
    }
    this.categories.get(provider.category).add(key);
  }

  _mergeConfig(defaultConfig, runtimeConfig, context) {
    return {
      ...defaultConfig,
      ...runtimeConfig,
      ...context.configOverrides,
      // Context-specific overrides
      ...(context.environment ? { environment: context.environment } : {}),
      ...(context.tenantId ? { tenantId: context.tenantId } : {}),
      ...(context.region ? { region: context.region } : {})
    };
  }

  _wrapWithMonitoring(instance, providerKey) {
    const originalMethods = {};

    // Wrap methods with monitoring
    const handler = {
      get(target, prop) {
        const value = target[prop];
        if (typeof value === 'function') {
          return async function(...args) {
            const startTime = Date.now();
            try {
              const result = await value.apply(target, args);
              return result;
            } catch (error) {
              throw error;
            } finally {
              const duration = Date.now() - startTime;
              // Emit metrics (would integrate with monitoring system)
            }
          };
        }
        return value;
      }
    };

    return new Proxy(instance, handler);
  }

  async _isHealthy(cached, providerKey) {
    try {
      if (typeof cached.instance.healthCheck === 'function') {
        const health = await cached.instance.healthCheck();
        return health.status === 'healthy';
      }
      return true;
    } catch {
      return false;
    }
  }

  _checkInstanceHealth(instance, providerKey) {
    try {
      if (typeof instance.healthCheck === 'function') {
        return instance.healthCheck();
      }

      // Custom health check
      const customCheck = this.healthChecks.get(providerKey);
      if (customCheck) {
        return customCheck(instance);
      }

      return { providerKey, status: 'healthy', timestamp: new Date().toISOString() };
    } catch (error) {
      return { providerKey, status: 'unhealthy', error: error.message };
    }
  }

  async _checkCompatibility(providerKey, capability, context) {
    const provider = this.providers.get(providerKey);
    if (!provider) return { compatible: false, reason: 'provider_not_found' };

    // Check capability match
    if (!provider.capabilities.includes(capability)) {
      return { compatible: false, reason: 'capability_mismatch' };
    }

    // Check dependencies
    for (const dep of provider.dependencies) {
      if (!this.providers.has(dep)) {
        return { compatible: false, reason: `missing_dependency: ${dep}` };
      }
    }

    // Check environment compatibility
    if (provider.metadata.environments && context.environment) {
      if (!provider.metadata.environments.includes(context.environment)) {
        return { compatible: false, reason: 'environment_incompatible' };
      }
    }

    return { compatible: true };
  }

  async _resolveRouting(capability, routing, context) {
    // Implement routing logic based on context
    const providers = this.getProvidersByCapability(capability);

    switch (routing.strategy) {
      case 'geo':
        return providers.find(p => p.capabilityMeta?.countries?.includes(context.country))?.key;
      case 'priority':
        return providers.sort((a, b) => (b.priority || 0) - (a.priority || 0))[0]?.key;
      case 'weighted':
        // Weighted random selection
        const totalWeight = providers.reduce((sum, p) => sum + (p.capabilityMeta?.weight || 1), 0);
        let random = Math.random() * totalWeight;
        for (const p of providers) {
          random -= p.capabilityMeta?.weight || 1;
          if (random <= 0) return p.key;
        }
        return providers[0]?.key;
      default:
        return this.getDefaultProvider(capability)?.key;
    }
  }

  _invalidateCapabilityCache(capability) {
    const capabilityMap = this.capabilities.get(capability);
    if (!capabilityMap) return;

    const providerKeys = new Set(capabilityMap.keys());
    for (const [cacheKey, cached] of this.adapterCache) {
      if (providerKeys.has(cached.providerKey)) {
        this.adapterCache.delete(cacheKey);
      }
    }
  }

  _loadBuiltinAdapters() {
    // Register adapter interfaces for built-in provider types
    const adapterTypes = [
      'payment', 'email', 'sms', 'storage', 'cache',
      'search', 'shipping', 'auth', 'analytics', 'notification'
    ];

    for (const type of adapterTypes) {
      this.registerAdapter(`${type}:base`, class BaseAdapter {
        async initialize(config) { this.config = config; }
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }, { type, base: true });
    }
  }

  /**
   * Get registry statistics
   */
  getStats() {
    return {
      providers: this.providers.size,
      adapters: this.adapters.size,
      capabilities: this.capabilities.size,
      categories: this.categories.size,
      cachedInstances: this.adapterCache.size,
      defaultProviders: this.defaultProviders.size
    };
  }

  /**
   * Shutdown all adapters
   */
  async shutdown() {
    for (const [cacheKey, cached] of this.adapterCache) {
      try {
        if (typeof cached.instance.shutdown === 'function') {
          await cached.instance.shutdown();
        }
      } catch (error) {
        console.error(`Error shutting down adapter ${cacheKey}:`, error);
      }
    }
    this.adapterCache.clear();
  }
}

module.exports = ProviderRegistry;