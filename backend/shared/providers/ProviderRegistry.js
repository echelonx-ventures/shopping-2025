/**
 * ProviderRegistry - Singleton registry for managing all service providers
 *
 * Provides a centralized registry for registering, retrieving, and managing
 * service providers (database, cache, message queue, HTTP clients, etc.)
 * with lifecycle management and health monitoring.
 */

const ProviderInterface = require('./ProviderInterface');

class ProviderRegistry {
  constructor() {
    if (ProviderRegistry.instance) {
      return ProviderRegistry.instance;
    }

    this.providers = new Map();
    this.providerConfigs = new Map();
    this.initialized = false;
    this.initializationOrder = [];
    this.shutdownOrder = [];

    ProviderRegistry.instance = this;
  }

  /**
   * Get the singleton instance
   * @returns {ProviderRegistry}
   */
  static getInstance() {
    if (!ProviderRegistry.instance) {
      ProviderRegistry.instance = new ProviderRegistry();
    }
    return ProviderRegistry.instance;
  }

  /**
   * Register a provider instance
   * @param {string} name - Unique provider name
   * @param {ProviderInterface} provider - Provider instance
   * @param {Object} [config] - Provider configuration
   * @returns {ProviderRegistry} - Returns this for chaining
   */
  register(name, provider, config = {}) {
    if (!(provider instanceof ProviderInterface)) {
      throw new Error(`Provider ${name} must extend ProviderInterface`);
    }

    if (this.providers.has(name)) {
      console.warn(`[ProviderRegistry] Provider '${name}' already registered, overwriting`);
    }

    this.providers.set(name, provider);
    this.providerConfigs.set(name, config);
    this.initializationOrder.push(name);

    console.log(`[ProviderRegistry] Registered provider: ${name} (${provider.getProviderName()})`);
    return this;
  }

  /**
   * Register a provider class (lazy initialization)
   * @param {string} name - Unique provider name
   * @param {class} ProviderClass - Provider class (extends ProviderInterface)
   * @param {Object} [config] - Provider configuration
   * @returns {ProviderRegistry} - Returns this for chaining
   */
  registerClass(name, ProviderClass, config = {}) {
    if (this.providers.has(name)) {
      console.warn(`[ProviderRegistry] Provider '${name}' already registered, overwriting`);
    }

    // Store the class and config for lazy initialization
    this.providerConfigs.set(name, { ...config, _providerClass: ProviderClass });
    this.initializationOrder.push(name);

    console.log(`[ProviderRegistry] Registered provider class: ${name}`);
    return this;
  }

  /**
   * Get a provider by name
   * @param {string} name - Provider name
   * @returns {ProviderInterface|null} - Provider instance or null if not found
   */
  get(name) {
    return this.providers.get(name) || null;
  }

  /**
   * Get a provider by name (throws if not found)
   * @param {string} name - Provider name
   * @returns {ProviderInterface} - Provider instance
   * @throws {Error} If provider not found
   */
  getRequired(name) {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Provider '${name}' not found in registry`);
    }
    return provider;
  }

  /**
   * Check if a provider is registered
   * @param {string} name - Provider name
   * @returns {boolean}
   */
  has(name) {
    return this.providers.has(name);
  }

  /**
   * Get all registered provider names
   * @returns {string[]}
   */
  getProviderNames() {
    return Array.from(this.providers.keys());
  }

  /**
   * Get all registered providers
   * @returns {Map<string, ProviderInterface>}
   */
  getAllProviders() {
    return new Map(this.providers);
  }

  /**
   * Initialize all registered providers
   * @param {Object} [globalConfig] - Global configuration passed to all providers
   * @returns {Promise<void>}
   */
  async initializeAll(globalConfig = {}) {
    if (this.initialized) {
      console.warn('[ProviderRegistry] Already initialized, skipping');
      return;
    }

    console.log('[ProviderRegistry] Initializing all providers...');

    const initPromises = [];

    for (const name of this.initializationOrder) {
      const provider = this.providers.get(name);
      const config = this.providerConfigs.get(name) || {};

      if (!provider) {
        // Lazy initialization for registered classes
        const classConfig = config;
        const ProviderClass = classConfig._providerClass;
        if (ProviderClass) {
          const instance = new ProviderClass();
          this.providers.set(name, instance);
          initPromises.push(this._initializeProvider(name, instance, { ...classConfig, ...globalConfig }));
        } else {
          console.warn(`[ProviderRegistry] No provider instance or class for '${name}', skipping`);
        }
      } else {
        initPromises.push(this._initializeProvider(name, provider, { ...config, ...globalConfig }));
      }
    }

    await Promise.all(initPromises);

    // Reverse initialization order for shutdown
    this.shutdownOrder = [...this.initializationOrder].reverse();
    this.initialized = true;

    console.log('[ProviderRegistry] All providers initialized successfully');
  }

  /**
   * Initialize a single provider
   * @private
   */
  async _initializeProvider(name, provider, config) {
    try {
      console.log(`[ProviderRegistry] Initializing provider: ${name}`);
      await provider.initialize(config);
      console.log(`[ProviderRegistry] Provider ${name} initialized successfully`);
    } catch (error) {
      console.error(`[ProviderRegistry] Failed to initialize provider ${name}:`, error.message);
      throw error;
    }
  }

  /**
   * Shutdown all providers in reverse initialization order
   * @returns {Promise<void>}
   */
  async shutdownAll() {
    if (!this.initialized) {
      console.warn('[ProviderRegistry] Not initialized, skipping shutdown');
      return;
    }

    console.log('[ProviderRegistry] Shutting down all providers...');

    const shutdownPromises = [];

    for (const name of this.shutdownOrder) {
      const provider = this.providers.get(name);
      if (provider) {
        shutdownPromises.push(this._shutdownProvider(name, provider));
      }
    }

    await Promise.all(shutdownPromises);

    this.providers.clear();
    this.providerConfigs.clear();
    this.initializationOrder = [];
    this.shutdownOrder = [];
    this.initialized = false;

    console.log('[ProviderRegistry] All providers shut down successfully');
  }

  /**
   * Shutdown a single provider
   * @private
   */
  async _shutdownProvider(name, provider) {
    try {
      console.log(`[ProviderRegistry] Shutting down provider: ${name}`);
      await provider.shutdown();
      console.log(`[ProviderRegistry] Provider ${name} shut down successfully`);
    } catch (error) {
      console.error(`[ProviderRegistry] Error shutting down provider ${name}:`, error.message);
      // Don't throw, continue shutting down other providers
    }
  }

  /**
   * Run health checks on all providers
   * @returns {Promise<Object>} - Aggregated health status
   */
  async healthCheckAll() {
    const results = {};
    let overallStatus = 'healthy';

    for (const [name, provider] of this.providers) {
      try {
        const health = await provider.healthCheck();
        results[name] = health;

        if (health.status === 'unhealthy' || health.status === 'degraded') {
          overallStatus = 'unhealthy';
        } else if (health.status === 'degraded' && overallStatus === 'healthy') {
          overallStatus = 'degraded';
        }
      } catch (error) {
        results[name] = {
          status: 'unhealthy',
          provider: name,
          error: error.message,
        };
        overallStatus = 'unhealthy';
      }
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      providers: results,
    };
  }

  /**
   * Run health check on a specific provider
   * @param {string} name - Provider name
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck(name) {
    const provider = this.providers.get(name);
    if (!provider) {
      return {
        status: 'unhealthy',
        provider: name,
        error: 'Provider not found',
      };
    }

    try {
      return await provider.healthCheck();
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: name,
        error: error.message,
      };
    }
  }

  /**
   * Get provider configuration
   * @param {string} name - Provider name
   * @returns {Object|null} - Configuration or null if not found
   */
  getConfig(name) {
    return this.providerConfigs.get(name) || null;
  }

  /**
   * Update provider configuration
   * @param {string} name - Provider name
   * @param {Object} config - New configuration
   * @returns {ProviderRegistry} - Returns this for chaining
   */
  updateConfig(name, config) {
    const existingConfig = this.providerConfigs.get(name) || {};
    this.providerConfigs.set(name, { ...existingConfig, ...config });
    return this;
  }

  /**
   * Remove a provider from registry
   * @param {string} name - Provider name
   * @returns {Promise<boolean>} - True if removed
   */
  async remove(name) {
    const provider = this.providers.get(name);
    if (provider) {
      await provider.shutdown();
      this.providers.delete(name);
      this.providerConfigs.delete(name);
      this.initializationOrder = this.initializationOrder.filter(n => n !== name);
      this.shutdownOrder = this.shutdownOrder.filter(n => n !== name);
      console.log(`[ProviderRegistry] Removed provider: ${name}`);
      return true;
    }
    return false;
  }

  /**
   * Clear all providers
   * @returns {Promise<void>}
   */
  async clear() {
    await this.shutdownAll();
  }

  /**
   * Get registry statistics
   * @returns {Object}
   */
  getStats() {
    return {
      totalProviders: this.providers.size,
      initialized: this.initialized,
      providerNames: this.getProviderNames(),
      initializationOrder: this.initializationOrder,
    };
  }
}

// Export singleton instance
module.exports = ProviderRegistry.getInstance();
module.exports.ProviderRegistry = ProviderRegistry;
module.exports.ProviderInterface = ProviderInterface;