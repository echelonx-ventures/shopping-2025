/**
 * SMS Provider Factory
 *
 * Factory for creating and managing SMS provider instances
 */

const SMSProviderInterface = require('./SMSProviderInterface');
const TwilioProvider = require('./TwilioProvider');
const VonageProvider = require('./VonageProvider');
const PlivoProvider = require('./PlivoProvider');

class SMSProviderFactory {
  constructor() {
    this.providers = new Map();
    this.defaultProvider = null;
    this.providerConfigs = new Map();

    // Register built-in providers
    this._registerBuiltInProviders();
  }

  _registerBuiltInProviders() {
    this.registerProvider('twilio', TwilioProvider);
    this.registerProvider('vonage', VonageProvider);
    this.registerProvider('plivo', PlivoProvider);
  }

  /**
   * Register a custom SMS provider
   * @param {string} name - Provider name
   * @param {class} ProviderClass - Provider class extending SMSProviderInterface
   */
  registerProvider(name, ProviderClass) {
    if (!ProviderClass.prototype instanceof SMSProviderInterface &&
        ProviderClass !== SMSProviderInterface) {
      throw new Error(`Provider ${name} must extend SMSProviderInterface`);
    }
    this.providerConfigs.set(name.toLowerCase(), ProviderClass);
  }

  /**
   * Create and initialize a provider instance
   * @param {string} name - Provider name
   * @param {Object} config - Provider configuration
   * @returns {Promise<SMSProviderInterface>} Initialized provider instance
   */
  async createProvider(name, config) {
    const providerName = name.toLowerCase();
    const ProviderClass = this.providerConfigs.get(providerName);

    if (!ProviderClass) {
      throw new Error(`Unknown SMS provider: ${name}. Available: ${Array.from(this.providerConfigs.keys()).join(', ')}`);
    }

    const provider = new ProviderClass(config);
    await provider.initialize();

    // Cache the provider instance
    this.providers.set(providerName, provider);

    return provider;
  }

  /**
   * Get an existing provider instance or create a new one
   * @param {string} name - Provider name
   * @param {Object} config - Provider configuration (required if not cached)
   * @returns {Promise<SMSProviderInterface>} Provider instance
   */
  async getProvider(name, config) {
    const providerName = name.toLowerCase();

    if (this.providers.has(providerName)) {
      return this.providers.get(providerName);
    }

    if (!config) {
      throw new Error(`Provider ${name} not initialized. Provide config to create it.`);
    }

    return this.createProvider(name, config);
  }

  /**
   * Set the default provider
   * @param {string} name - Provider name
   */
  setDefaultProvider(name) {
    const providerName = name.toLowerCase();
    if (!this.providerConfigs.has(providerName) && !this.providers.has(providerName)) {
      throw new Error(`Provider ${name} is not registered`);
    }
    this.defaultProvider = providerName;
  }

  /**
   * Get the default provider
   * @param {Object} config - Config if default provider needs to be created
   * @returns {Promise<SMSProviderInterface>} Default provider instance
   */
  async getDefaultProvider(config) {
    if (!this.defaultProvider) {
      throw new Error('No default provider set. Call setDefaultProvider() first.');
    }
    return this.getProvider(this.defaultProvider, config);
  }

  /**
   * Send SMS using a specific provider
   * @param {string} providerName - Provider to use
   * @param {Object} params - Message parameters
   * @param {Object} config - Provider config (if not already initialized)
   * @returns {Promise<Object>} Send result
   */
  async sendSMS(providerName, params, config) {
    const provider = await this.getProvider(providerName, config);
    return provider.sendSMS(params);
  }

  /**
   * Send SMS using the default provider
   * @param {Object} params - Message parameters
   * @param {Object} config - Provider config (if not already initialized)
   * @returns {Promise<Object>} Send result
   */
  async sendSMSDefault(params, config) {
    const provider = await this.getDefaultProvider(config);
    return provider.sendSMS(params);
  }

  /**
   * Send SMS with automatic failover to backup providers
   * @param {Array<string>} providerNames - Ordered list of providers to try
   * @param {Object} params - Message parameters
   * @param {Object} configs - Map of provider configs
   * @returns {Promise<Object>} Send result from first successful provider
   */
  async sendSMSWithFailover(providerNames, params, configs = {}) {
    const errors = [];

    for (const providerName of providerNames) {
      try {
        const config = configs[providerName] || configs[providerName.toLowerCase()];
        const result = await this.sendSMS(providerName, params, config);

        if (result.success) {
          return { ...result, failover: false, attemptedProviders: [providerName] };
        }

        errors.push({ provider: providerName, error: result.error });
      } catch (error) {
        errors.push({ provider: providerName, error: error.message });
      }
    }

    // All providers failed
    return {
      success: false,
      error: 'All providers failed',
      failover: true,
      attemptedProviders: providerNames,
      errors
    };
  }

  /**
   * Get all available provider names
   * @returns {Array<string>} Array of registered provider names
   */
  getAvailableProviders() {
    return Array.from(this.providerConfigs.keys());
  }

  /**
   * Get capabilities of a provider
   * @param {string} name - Provider name
   * @param {Object} config - Provider config (if not initialized)
   * @returns {Promise<Object>} Provider capabilities
   */
  async getProviderCapabilities(name, config) {
    const provider = await this.getProvider(name, config);
    return provider.getCapabilities();
  }

  /**
   * Health check for all providers
   * @returns {Promise<Object>} Health status for each provider
   */
  async healthCheckAll() {
    const results = {};

    for (const [name, provider] of this.providers) {
      try {
        results[name] = await provider.healthCheck();
      } catch (error) {
        results[name] = false;
      }
    }

    return results;
  }

  /**
   * Cleanup all providers
   * @returns {Promise<void>}
   */
  async cleanupAll() {
    for (const [name, provider] of this.providers) {
      try {
        await provider.cleanup();
      } catch (error) {
        console.error(`Error cleaning up provider ${name}:`, error);
      }
    }
    this.providers.clear();
  }

  /**
   * Remove a provider from cache
   * @param {string} name - Provider name
   */
  removeProvider(name) {
    const providerName = name.toLowerCase();
    this.providers.delete(providerName);
  }
}

// Export singleton instance
const smsProviderFactory = new SMSProviderFactory();

module.exports = {
  SMSProviderFactory,
  smsProviderFactory
};