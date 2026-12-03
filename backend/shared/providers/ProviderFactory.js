/**
 * ProviderFactory - Factory for creating provider instances
 *
 * Provides a centralized factory for creating provider instances based on
 * configuration. Supports built-in provider types and custom provider classes.
 */

const ProviderInterface = require('./ProviderInterface');

class ProviderFactory {
  constructor() {
    this.providerTypes = new Map();
    this.defaultConfigs = new Map();

    // Register built-in provider types
    this._registerBuiltInProviders();
  }

  /**
   * Register built-in provider types
   * @private
   */
  _registerBuiltInProviders() {
    // These will be loaded dynamically when needed
    this.providerTypes.set('cache:memory', () => require('../cache/MemoryCacheProvider'));
    this.providerTypes.set('cache:redis', () => require('../cache/RedisCacheProvider'));
    // Additional provider types can be registered here
  }

  /**
   * Register a custom provider type
   * @param {string} type - Provider type identifier (e.g., 'database:postgres')
   * @param {Function} factoryFn - Factory function that returns the provider class
   * @returns {ProviderFactory} - Returns this for chaining
   */
  registerProviderType(type, factoryFn) {
    this.providerTypes.set(type, factoryFn);
    return this;
  }

  /**
   * Register a provider class directly
   * @param {string} type - Provider type identifier
   * @param {class} ProviderClass - Provider class (extends ProviderInterface)
   * @returns {ProviderFactory} - Returns this for chaining
   */
  registerProviderClass(type, ProviderClass) {
    // Check if ProviderClass has required methods (duck typing to avoid module identity issues)
    const requiredMethods = ['initialize', 'healthCheck', 'shutdown', 'getProviderName'];
    for (const method of requiredMethods) {
      if (typeof ProviderClass.prototype[method] !== 'function') {
        throw new Error(`ProviderClass must implement ${method}() method`);
      }
    }
    this.providerTypes.set(type, () => ProviderClass);
    return this;
  }

  /**
   * Set default configuration for a provider type
   * @param {string} type - Provider type identifier
   * @param {Object} config - Default configuration
   * @returns {ProviderFactory} - Returns this for chaining
   */
  setDefaultConfig(type, config) {
    this.defaultConfigs.set(type, config);
    return this;
  }

  /**
   * Create a provider instance
   * @param {string} type - Provider type identifier
   * @param {Object} [config] - Provider configuration
   * @returns {Promise<ProviderInterface>} - Initialized provider instance
   */
  async create(type, config = {}) {
    const factoryFn = this.providerTypes.get(type);

    if (!factoryFn) {
      throw new Error(`Unknown provider type: ${type}. Available types: ${Array.from(this.providerTypes.keys()).join(', ')}`);
    }

    // Get the provider class
    const ProviderClass = await factoryFn();

    // Create instance
    const provider = new ProviderClass();

    // Merge default config with provided config
    const defaultConfig = this.defaultConfigs.get(type) || {};
    const mergedConfig = { ...defaultConfig, ...config };

    // Initialize the provider
    await provider.initialize(mergedConfig);

    return provider;
  }

  /**
   * Create multiple providers at once
   * @param {Array<{type: string, name: string, config?: Object}>} providerSpecs - Array of provider specifications
   * @returns {Promise<Object>} - Map of provider name to provider instance
   */
  async createMultiple(providerSpecs) {
    const providers = {};

    for (const spec of providerSpecs) {
      const { type, name, config = {} } = spec;
      providers[name] = await this.create(type, config);
    }

    return providers;
  }

  /**
   * Create providers from configuration object
   * @param {Object} config - Configuration object with provider specs
   * @returns {Promise<Object>} - Map of provider name to provider instance
   */
  async createFromConfig(config) {
    const providers = {};

    for (const [name, spec] of Object.entries(config)) {
      if (typeof spec === 'string') {
        // Simple type string
        providers[name] = await this.create(spec);
      } else if (spec && typeof spec === 'object') {
        // Object with type and config
        const { type, ...providerConfig } = spec;
        providers[name] = await this.create(type, providerConfig);
      }
    }

    return providers;
  }

  /**
   * Get all registered provider types
   * @returns {string[]}
   */
  getRegisteredTypes() {
    return Array.from(this.providerTypes.keys());
  }

  /**
   * Check if a provider type is registered
   * @param {string} type - Provider type identifier
   * @returns {boolean}
   */
  hasType(type) {
    return this.providerTypes.has(type);
  }

  /**
   * Get default configuration for a provider type
   * @param {string} type - Provider type identifier
   * @returns {Object|null} - Default configuration or null
   */
  getDefaultConfig(type) {
    return this.defaultConfigs.get(type) || null;
  }
}

// Export singleton instance
const factoryInstance = new ProviderFactory();
module.exports = factoryInstance;
module.exports.ProviderFactory = ProviderFactory;
module.exports.ProviderInterface = ProviderInterface;