/**
 * ProviderFactory - Factory for creating and managing payment providers
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');
const StripeProvider = require('./StripeProvider');
const PayPalProvider = require('./PayPalProvider');
const RazorpayProvider = require('./RazorpayProvider');
const CODProvider = require('./CODProvider');

class ProviderFactory {
  constructor() {
    this.providers = new Map();
    this.providerClasses = new Map();
    this.defaultConfig = {};

    // Register built-in providers
    this.registerProvider('stripe', StripeProvider);
    this.registerProvider('paypal', PayPalProvider);
    this.registerProvider('razorpay', RazorpayProvider);
    this.registerProvider('cod', CODProvider);
  }

  /**
   * Register a provider class
   * @param {string} id - Provider ID
   * @param {class} ProviderClass - Provider class extending PaymentProviderInterface
   */
  registerProvider(id, ProviderClass) {
    if (!ProviderClass.prototype instanceof PaymentProviderInterface &&
        ProviderClass !== PaymentProviderInterface) {
      throw new Error(`Provider class must extend PaymentProviderInterface`);
    }

    this.providerClasses.set(id.toLowerCase(), ProviderClass);
  }

  /**
   * Create a provider instance
   * @param {string} id - Provider ID
   * @param {Object} config - Provider configuration
   * @returns {PaymentProviderInterface} Provider instance
   */
  createProvider(id, config = {}) {
    const ProviderClass = this.providerClasses.get(id.toLowerCase());

    if (!ProviderClass) {
      throw new Error(`Unknown provider: ${id}. Available: ${Array.from(this.providerClasses.keys()).join(', ')}`);
    }

    const mergedConfig = {
      ...this.defaultConfig,
      ...config,
    };

    const provider = new ProviderClass(mergedConfig);

    // Initialize if the provider has an initialize method
    if (typeof provider.initialize === 'function') {
      provider.initialize(mergedConfig);
    }

    return provider;
  }

  /**
   * Get a provider instance (singleton per config)
   * @param {string} id - Provider ID
   * @param {Object} config - Provider configuration
   * @returns {PaymentProviderInterface} Provider instance
   */
  getProvider(id, config = {}) {
    const configKey = `${id}:${JSON.stringify(config)}`;

    if (!this.providers.has(configKey)) {
      const provider = this.createProvider(id, config);
      this.providers.set(configKey, provider);
    }

    return this.providers.get(configKey);
  }

  /**
   * Get provider by payment method ID
   * @param {string} methodId - Payment method ID (e.g., 'card', 'paypal', 'upi', 'cod')
   * @param {Object} context - Context (country, currency, etc.)
   * @returns {PaymentProviderInterface|null} Provider instance or null
   */
  getProviderForMethod(methodId, context = {}) {
    const { country, currency } = context;

    // Map payment method IDs to providers
    const methodToProvider = {
      // Stripe methods
      'card': 'stripe',
      'us_bank_account': 'stripe',
      'link': 'stripe',
      'apple_pay': 'stripe',
      'google_pay': 'stripe',
      'cashapp': 'stripe',
      'afterpay_clearpay': 'stripe',
      'bacs_debit': 'stripe',
      'sepa_debit': 'stripe',
      'ideal': 'stripe',
      'sofort': 'stripe',
      'bancontact': 'stripe',
      'giropay': 'stripe',
      'eps': 'stripe',
      'p24': 'stripe',
      'blik': 'stripe',
      'konbini': 'stripe',
      'grabpay': 'stripe',
      'alipay_hk': 'stripe',

      // PayPal methods
      'paypal': 'paypal',
      'paylater': 'paypal',
      'venmo': 'paypal',

      // Razorpay methods
      'upi': 'razorpay',
      'netbanking': 'razorpay',
      'wallet': 'razorpay',
      'emi': 'razorpay',
      'paylater': 'razorpay',
      'cardless_emi': 'razorpay',

      // COD
      'cod': 'cod',
    };

    const providerId = methodToProvider[methodId.toLowerCase()];

    if (!providerId) {
      return null;
    }

    // Check if provider supports the country/currency
    const provider = this.getProvider(providerId);

    if (country && !provider.constructor.supportedCountries.includes(country.toUpperCase())) {
      return null;
    }

    if (currency && !provider.constructor.supportedCurrencies.includes(currency.toUpperCase())) {
      return null;
    }

    return provider;
  }

  /**
   * Get all available providers for a context
   * @param {Object} context - Context (country, currency, etc.)
   * @returns {Array<PaymentProviderInterface>} Available providers
   */
  getAvailableProviders(context = {}) {
    const { country, currency } = context;
    const available = [];

    for (const [id, ProviderClass] of this.providerClasses) {
      // Check country support
      if (country && !ProviderClass.supportedCountries.includes(country.toUpperCase())) {
        continue;
      }

      // Check currency support
      if (currency && !ProviderClass.supportedCurrencies.includes(currency.toUpperCase())) {
        continue;
      }

      // Create instance with default config
      try {
        const provider = this.getProvider(id);
        available.push(provider);
      } catch (error) {
        // Provider not configured, skip
        console.warn(`Provider ${id} not configured: ${error.message}`);
      }
    }

    return available;
  }

  /**
   * Get all registered provider IDs
   * @returns {Array<string>} Provider IDs
   */
  getRegisteredProviderIds() {
    return Array.from(this.providerClasses.keys());
  }

  /**
   * Get provider metadata
   * @param {string} id - Provider ID
   * @returns {Object|null} Provider metadata
   */
  getProviderMetadata(id) {
    const ProviderClass = this.providerClasses.get(id.toLowerCase());

    if (!ProviderClass) {
      return null;
    }

    return {
      id: ProviderClass.providerId,
      name: ProviderClass.providerName,
      supportedCurrencies: ProviderClass.supportedCurrencies,
      supportedCountries: ProviderClass.supportedCountries,
      supportsRefunds: ProviderClass.supportsRefunds,
      supportsSavedMethods: ProviderClass.supportsSavedMethods,
      configSchema: ProviderClass.getConfigSchema?.(),
    };
  }

  /**
   * Set default configuration for all providers
   * @param {Object} config - Default configuration
   */
  setDefaultConfig(config) {
    this.defaultConfig = { ...this.defaultConfig, ...config };
  }

  /**
   * Validate all configured providers
   * @returns {Object} Validation results
   */
  validateAllProviders() {
    const results = {};

    for (const [id, ProviderClass] of this.providerClasses) {
      try {
        const provider = this.getProvider(id);
        const validation = ProviderClass.validateConfig?.(provider.config || {});
        results[id] = {
          configured: true,
          valid: validation?.valid ?? true,
          errors: validation?.errors ?? [],
        };
      } catch (error) {
        results[id] = {
          configured: false,
          valid: false,
          errors: [error.message],
        };
      }
    }

    return results;
  }

  /**
   * Clear all cached providers
   */
  clearCache() {
    this.providers.clear();
  }
}

// Export singleton instance
module.exports = new ProviderFactory();

// Also export the class for testing
module.exports.ProviderFactory = ProviderFactory;