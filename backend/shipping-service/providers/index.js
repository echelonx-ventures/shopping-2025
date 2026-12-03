/**
 * Shipping Providers - Main entry point
 *
 * Exports all shipping provider implementations and a factory function
 * to create provider instances based on configuration.
 */

const ShippingProviderInterface = require('./ShippingProviderInterface');
const FedExProvider = require('./FedExProvider');
const UPSProvider = require('./UPSProvider');
const DHLProvider = require('./DHLProvider');
const LocalProvider = require('./LocalProvider');

/**
 * Provider types enum
 */
const ProviderType = {
  FEDEX: 'fedex',
  UPS: 'ups',
  DHL: 'dhl',
  LOCAL: 'local'
};

/**
 * Create a shipping provider instance
 * @param {string} type - Provider type (fedex, ups, dhl, local)
 * @param {Object} config - Provider configuration
 * @returns {ShippingProviderInterface} Provider instance
 */
function createProvider(type, config = {}) {
  const normalizedType = type.toLowerCase();

  switch (normalizedType) {
    case ProviderType.FEDEX:
      return new FedExProvider(config);
    case ProviderType.UPS:
      return new UPSProvider(config);
    case ProviderType.DHL:
      return new DHLProvider(config);
    case ProviderType.LOCAL:
      return new LocalProvider(config);
    default:
      throw new Error(`Unknown shipping provider: ${type}. Supported providers: ${Object.values(ProviderType).join(', ')}`);
  }
}

/**
 * Get all available provider types
 * @returns {Array<string>} Array of provider type strings
 */
function getAvailableProviders() {
  return Object.values(ProviderType);
}

/**
 * Validate provider configuration
 * @param {string} type - Provider type
 * @param {Object} config - Provider configuration
 * @returns {Object} Validation result
 */
function validateProviderConfig(type, config) {
  const errors = [];
  const warnings = [];

  switch (type.toLowerCase()) {
    case ProviderType.FEDEX:
      if (!config.apiKey) errors.push('FedEx requires apiKey');
      if (!config.apiSecret) errors.push('FedEx requires apiSecret');
      if (!config.accountNumber) errors.push('FedEx requires accountNumber');
      break;
    case ProviderType.UPS:
      if (!config.apiKey) errors.push('UPS requires apiKey (clientId)');
      if (!config.apiSecret) errors.push('UPS requires apiSecret (clientSecret)');
      if (!config.accountNumber) warnings.push('UPS accountNumber recommended for negotiated rates');
      break;
    case ProviderType.DHL:
      if (!config.apiKey) errors.push('DHL requires apiKey');
      if (!config.apiSecret) errors.push('DHL requires apiSecret');
      if (!config.accountNumber) errors.push('DHL requires accountNumber');
      break;
    case ProviderType.LOCAL:
      // Local provider has minimal required config
      if (!config.baseUrl) warnings.push('Local provider baseUrl not set, using default');
      break;
    default:
      errors.push(`Unknown provider type: ${type}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Multi-provider shipping manager
 * Allows using multiple providers and selecting the best rate
 */
class ShippingManager {
  constructor() {
    this.providers = new Map();
    this.defaultProvider = null;
  }

  /**
   * Register a provider
   * @param {string} name - Provider name/identifier
   * @param {ShippingProviderInterface} provider - Provider instance
   * @param {boolean} isDefault - Whether this is the default provider
   */
  registerProvider(name, provider, isDefault = false) {
    if (!(provider instanceof ShippingProviderInterface)) {
      throw new Error('Provider must extend ShippingProviderInterface');
    }

    this.providers.set(name, provider);

    if (isDefault || !this.defaultProvider) {
      this.defaultProvider = name;
    }
  }

  /**
   * Create and register a provider from config
   * @param {string} name - Provider name/identifier
   * @param {string} type - Provider type (fedex, ups, dhl, local)
   * @param {Object} config - Provider configuration
   * @param {boolean} isDefault - Whether this is the default provider
   */
  addProvider(name, type, config, isDefault = false) {
    const provider = createProvider(type, config);
    this.registerProvider(name, provider, isDefault);
  }

  /**
   * Get a provider by name
   * @param {string} name - Provider name
   * @returns {ShippingProviderInterface|null} Provider instance or null
   */
  getProvider(name) {
    return this.providers.get(name) || null;
  }

  /**
   * Get the default provider
   * @returns {ShippingProviderInterface|null} Default provider instance
   */
  getDefaultProvider() {
    return this.providers.get(this.defaultProvider) || null;
  }

  /**
   * Get all registered providers
   * @returns {Array<{name: string, provider: ShippingProviderInterface}>} Array of providers
   */
  getAllProviders() {
    return Array.from(this.providers.entries()).map(([name, provider]) => ({
      name,
      provider,
      providerName: provider.getProviderName()
    }));
  }

  /**
   * Calculate rates from all providers and return the best options
   * @param {Object} shipment - Shipment details
   * @param {Array<string>} providerNames - Specific providers to use (optional)
   * @returns {Promise<Array<Object>>} Combined rates from all providers
   */
  async calculateAllRates(shipment, providerNames = null) {
    const providers = providerNames
      ? providerNames.map(name => ({ name, provider: this.getProvider(name) })).filter(p => p.provider)
      : this.getAllProviders();

    const allRates = [];

    for (const { name, provider } of providers) {
      try {
        if (!provider.isConfigured()) {
          console.warn(`Provider ${name} (${provider.getProviderName()}) is not properly configured`);
          continue;
        }

        const rates = await provider.calculateRates(shipment);
        allRates.push(...rates.map(rate => ({
          ...rate,
          provider: name,
          providerName: provider.getProviderName()
        })));
      } catch (error) {
        console.error(`Error calculating rates for ${name}:`, error.message);
        // Continue with other providers
      }
    }

    // Sort by rate (cheapest first)
    return allRates.sort((a, b) => a.rate - b.rate);
  }

  /**
   * Get the cheapest rate across all providers
   * @param {Object} shipment - Shipment details
   * @param {Array<string>} providerNames - Specific providers to use (optional)
   * @returns {Promise<Object|null>} Cheapest rate or null
   */
  async getCheapestRate(shipment, providerNames = null) {
    const rates = await this.calculateAllRates(shipment, providerNames);
    return rates.length > 0 ? rates[0] : null;
  }

  /**
   * Create a label using a specific provider
   * @param {string} providerName - Provider name
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Object>} Label response
   */
  async createLabel(providerName, shipment) {
    const provider = this.getProvider(providerName);
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`);
    }
    return provider.createLabel(shipment);
  }

  /**
   * Track a shipment using a specific provider
   * @param {string} providerName - Provider name
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   */
  async trackShipment(providerName, trackingNumber) {
    const provider = this.getProvider(providerName);
    if (!provider) {
      throw new Error(`Provider ${providerName} not found`);
    }
    return provider.trackShipment(trackingNumber);
  }

  /**
   * Auto-detect provider from tracking number and track
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   */
  async trackShipmentAuto(trackingNumber) {
    // Try to detect provider from tracking number format
    const provider = this.detectProviderFromTracking(trackingNumber);
    if (provider) {
      return this.trackShipment(provider, trackingNumber);
    }

    // Try all providers
    for (const { name, provider } of this.getAllProviders()) {
      try {
        return await provider.trackShipment(trackingNumber);
      } catch (error) {
        // Continue to next provider
      }
    }

    throw new Error('Tracking number not found in any provider');
  }

  /**
   * Detect provider from tracking number format
   * @param {string} trackingNumber - Tracking number
   * @returns {string|null} Provider name or null
   */
  detectProviderFromTracking(trackingNumber) {
    // FedEx: 12 digits or 15 digits starting with 96
    if (/^\d{12}$/.test(trackingNumber) || /^96\d{13}$/.test(trackingNumber)) {
      for (const [name, provider] of this.providers) {
        if (provider.getProviderName() === 'FedEx') return name;
      }
    }

    // UPS: 1Z followed by 16 characters
    if (/^1Z[A-Z0-9]{16}$/.test(trackingNumber)) {
      for (const [name, provider] of this.providers) {
        if (provider.getProviderName() === 'UPS') return name;
      }
    }

    // DHL: 10-11 digits or starts with JD/JV/GM
    if (/^\d{10,11}$/.test(trackingNumber) || /^(JD|JV|GM)\d+$/.test(trackingNumber)) {
      for (const [name, provider] of this.providers) {
        if (provider.getProviderName() === 'DHL') return name;
      }
    }

    // Local: LOC prefix
    if (/^LOC[A-Z0-9]+$/.test(trackingNumber)) {
      for (const [name, provider] of this.providers) {
        if (provider.getProviderName() === 'Local') return name;
      }
    }

    return null;
  }
}

module.exports = {
  ShippingProviderInterface,
  FedExProvider,
  UPSProvider,
  DHLProvider,
  LocalProvider,
  ProviderType,
  createProvider,
  getAvailableProviders,
  validateProviderConfig,
  ShippingManager
};