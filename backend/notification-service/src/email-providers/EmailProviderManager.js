/**
 * Email Provider Manager
 * Manages multiple email providers with fallback support
 */

const EmailProviderFactory = require('./EmailProviderFactory');

class EmailProviderManager {
  constructor() {
    this.providers = new Map();
    this.primaryProvider = null;
    this.fallbackProviders = [];
    this._initialized = false;
  }

  /**
   * Initialize the manager with providers
   * @param {Object} config - Configuration object
   * @param {string} config.primary - Primary provider type
   * @param {Object} config.primaryConfig - Primary provider config
   * @param {Array} config.fallbacks - Array of fallback provider configs
   */
  async initialize(config = {}) {
    if (this._initialized) return;

    // Create primary provider
    if (config.primary) {
      this.primaryProvider = EmailProviderFactory.createProvider(config.primary, config.primaryConfig);
      this.providers.set('primary', this.primaryProvider);
    } else {
      // Default to environment-based provider
      this.primaryProvider = EmailProviderFactory.createFromEnv();
      this.providers.set('primary', this.primaryProvider);
    }

    // Create fallback providers
    if (config.fallbacks && Array.isArray(config.fallbacks)) {
      for (let i = 0; i < config.fallbacks.length; i++) {
        const fallbackConfig = config.fallbacks[i];
        const provider = EmailProviderFactory.createProvider(fallbackConfig.type, fallbackConfig.config);
        const name = `fallback_${i}`;
        this.providers.set(name, provider);
        this.fallbackProviders.push({ name, provider });
      }
    }

    this._initialized = true;
  }

  /**
   * Add a provider
   * @param {string} name - Provider name
   * @param {EmailProviderInterface} provider - Provider instance
   */
  addProvider(name, provider) {
    this.providers.set(name, provider);
    if (name !== 'primary') {
      this.fallbackProviders.push({ name, provider });
    }
  }

  /**
   * Set primary provider
   * @param {EmailProviderInterface} provider - Provider instance
   */
  setPrimaryProvider(provider) {
    this.primaryProvider = provider;
    this.providers.set('primary', provider);
  }

  /**
   * Send email with automatic fallback
   * @param {Object} options - Email options
   * @returns {Promise<Object>} Result with success, messageId, provider used, and/or error
   */
  async sendEmail(options) {
    if (!this._initialized) {
      await this.initialize();
    }

    // Try primary provider first
    if (this.primaryProvider) {
      const result = await this.primaryProvider.sendEmail(options);
      if (result.success) {
        return { ...result, provider: this.primaryProvider.getProviderName(), fallback: false };
      }

      console.warn(`Primary provider (${this.primaryProvider.getProviderName()}) failed: ${result.error}. Trying fallbacks...`);
    }

    // Try fallback providers
    for (const { name, provider } of this.fallbackProviders) {
      const result = await provider.sendEmail(options);
      if (result.success) {
        return { ...result, provider: provider.getProviderName(), fallback: true, fallbackName: name };
      }

      console.warn(`Fallback provider ${name} (${provider.getProviderName()}) failed: ${result.error}`);
    }

    // All providers failed
    return {
      success: false,
      error: 'All email providers failed',
      provider: 'none',
      fallback: false
    };
  }

  /**
   * Send email using a specific provider
   * @param {string} providerName - Provider name (primary or fallback name)
   * @param {Object} options - Email options
   * @returns {Promise<Object>} Result
   */
  async sendEmailWithProvider(providerName, options) {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return { success: false, error: `Provider not found: ${providerName}` };
    }

    const result = await provider.sendEmail(options);
    return { ...result, provider: provider.getProviderName() };
  }

  /**
   * Validate all providers
   * @returns {Promise<Object>} Validation results for all providers
   */
  async validateAll() {
    const results = {};

    for (const [name, provider] of this.providers) {
      try {
        results[name] = await provider.validateConfig();
      } catch (error) {
        results[name] = { valid: false, message: error.message };
      }
    }

    return results;
  }

  /**
   * Get provider status
   * @returns {Object} Status of all providers
   */
  getStatus() {
    const status = {};
    for (const [name, provider] of this.providers) {
      status[name] = {
        name: provider.getProviderName(),
        isPrimary: name === 'primary'
      };
    }
    return status;
  }

  /**
   * Close all provider connections
   * @returns {Promise<void>}
   */
  async close() {
    for (const [name, provider] of this.providers) {
      if (typeof provider.close === 'function') {
        await provider.close();
      }
    }
  }
}

// Export singleton instance
const emailProviderManager = new EmailProviderManager();

module.exports = {
  EmailProviderManager,
  emailProviderManager
};