/**
 * ShippingProviderInterface - Abstract base class for shipping providers
 *
 * All shipping providers (FedEx, UPS, DHL, Local) must extend this class
 * and implement the required methods.
 */

class ShippingProviderInterface {
  /**
   * Create a new shipping provider instance
   * @param {Object} config - Provider configuration
   * @param {string} config.apiKey - API key for the shipping provider
   * @param {string} config.apiSecret - API secret for the shipping provider
   * @param {string} config.accountNumber - Account number for the shipping provider
   * @param {boolean} config.sandbox - Whether to use sandbox/test environment
   * @param {Object} config.additionalConfig - Additional provider-specific configuration
   */
  constructor(config = {}) {
    if (this.constructor === ShippingProviderInterface) {
      throw new Error('ShippingProviderInterface is an abstract class and cannot be instantiated directly');
    }

    this.config = {
      apiKey: config.apiKey || '',
      apiSecret: config.apiSecret || '',
      accountNumber: config.accountNumber || '',
      sandbox: config.sandbox !== undefined ? config.sandbox : true,
      additionalConfig: config.additionalConfig || {}
    };

    this.providerName = this.constructor.name.replace('Provider', '');
  }

  /**
   * Get the provider name
   * @returns {string} Provider name (e.g., 'FedEx', 'UPS', 'DHL', 'Local')
   */
  getProviderName() {
    return this.providerName;
  }

  /**
   * Check if the provider is properly configured
   * @returns {boolean} True if provider is configured correctly
   */
  isConfigured() {
    return Boolean(this.config.apiKey && this.config.apiSecret);
  }

  /**
   * Calculate shipping rates for a shipment
   * @param {Object} shipment - Shipment details
   * @param {Object} shipment.from - Origin address
   * @param {string} shipment.from.name - Sender name
   * @param {string} shipment.from.company - Sender company (optional)
   * @param {string} shipment.from.street1 - Sender street address
   * @param {string} shipment.from.street2 - Sender street address line 2 (optional)
   * @param {string} shipment.from.city - Sender city
   * @param {string} shipment.from.state - Sender state/province
   * @param {string} shipment.from.postalCode - Sender postal code
   * @param {string} shipment.from.country - Sender country code (ISO 3166-1 alpha-2)
   * @param {string} shipment.from.phone - Sender phone number (optional)
   * @param {string} shipment.from.email - Sender email (optional)
   * @param {Object} shipment.to - Destination address
   * @param {string} shipment.to.name - Recipient name
   * @param {string} shipment.to.company - Recipient company (optional)
   * @param {string} shipment.to.street1 - Recipient street address
   * @param {string} shipment.to.street2 - Recipient street address line 2 (optional)
   * @param {string} shipment.to.city - Recipient city
   * @param {string} shipment.to.state - Recipient state/province
   * @param {string} shipment.to.postalCode - Recipient postal code
   * @param {string} shipment.to.country - Recipient country code (ISO 3166-1 alpha-2)
   * @param {string} shipment.to.phone - Recipient phone number (optional)
   * @param {string} shipment.to.email - Recipient email (optional)
   * @param {Array<Object>} shipment.packages - Array of packages
   * @param {number} shipment.packages[].weight - Package weight
   * @param {string} shipment.packages[].weightUnit - Weight unit (LB, KG, OZ)
   * @param {number} shipment.packages[].length - Package length
   * @param {number} shipment.packages[].width - Package width
   * @param {number} shipment.packages[].height - Package height
   * @param {string} shipment.packages[].dimensionUnit - Dimension unit (IN, CM)
   * @param {string} shipment.serviceType - Service type (optional, e.g., 'GROUND', 'EXPRESS', 'OVERNIGHT')
   * @param {number} shipment.value - Shipment value for insurance (optional)
   * @param {string} shipment.currency - Currency code (optional, default: USD)
   * @returns {Promise<Object>} Shipping rates response
   * @returns {Array<Object>} rates - Array of rate options
   * @returns {string} rates[].serviceName - Service name
   * @returns {string} rates[].serviceCode - Service code
   * @returns {number} rates[].rate - Shipping cost
   * @returns {string} rates[].currency - Currency code
   * @returns {number} rates[].estimatedDays - Estimated transit days
   * @returns {Date} rates[].estimatedDeliveryDate - Estimated delivery date
   * @returns {boolean} rates[].isGuaranteed - Whether delivery is guaranteed
   */
  async calculateRates(shipment) {
    throw new Error('calculateRates() must be implemented by subclass');
  }

  /**
   * Create a shipping label
   * @param {Object} shipment - Shipment details (same as calculateRates)
   * @param {string} shipment.serviceCode - Selected service code
   * @param {Object} shipment.options - Additional options
   * @param {boolean} shipment.options.signatureRequired - Require signature on delivery
   * @param {boolean} shipment.options.adultSignatureRequired - Require adult signature (21+)
   * @param {boolean} shipment.options.saturdayDelivery - Deliver on Saturday
   * @param {boolean} shipment.options.holdAtLocation - Hold at provider location for pickup
   * @param {string} shipment.options.holdAtLocationId - Location ID for hold at location
   * @param {number} shipment.options.insuranceAmount - Insurance amount
   * @param {string} shipment.reference - Reference number for tracking
   * @returns {Promise<Object>} Shipping label response
   * @returns {string} trackingNumber - Tracking number
   * @returns {string} labelUrl - URL to download the label (PDF/PNG/ZPL)
   * @returns {string} labelFormat - Label format (PDF, PNG, ZPL)
   * @returns {number} rate - Actual rate charged
   * @returns {string} currency - Currency code
   * @returns {string} serviceName - Service name used
   * @returns {Date} shipmentDate - Shipment date
   */
  async createLabel(shipment) {
    throw new Error('createLabel() must be implemented by subclass');
  }

  /**
   * Track a shipment
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   * @returns {string} trackingNumber - Tracking number
   * @returns {string} status - Current status (e.g., 'IN_TRANSIT', 'DELIVERED', 'EXCEPTION')
   * @returns {string} statusDescription - Human-readable status description
   * @returns {Array<Object>} events - Array of tracking events
   * @returns {Date} events[].date - Event date/time
   * @returns {string} events[].status - Event status
   * @returns {string} events[].description - Event description
   * @returns {string} events[].location - Event location
   * @returns {Date} estimatedDeliveryDate - Estimated delivery date
   * @returns {Date} actualDeliveryDate - Actual delivery date (if delivered)
   */
  async trackShipment(trackingNumber) {
    throw new Error('trackShipment() must be implemented by subclass');
  }

  /**
   * Cancel a shipping label
   * @param {string} trackingNumber - Tracking number to cancel
   * @returns {Promise<Object>} Cancellation response
   * @returns {boolean} success - Whether cancellation was successful
   * @returns {string} message - Cancellation message
   * @returns {number} refundAmount - Refund amount (if applicable)
   * @returns {string} currency - Currency code
   */
  async cancelLabel(trackingNumber) {
    throw new Error('cancelLabel() must be implemented by subclass');
  }

  /**
   * Get available service types for this provider
   * @param {Object} shipment - Shipment details (origin, destination, packages)
   * @returns {Promise<Array<Object>>} Available services
   * @returns {string} serviceCode - Service code
   * @returns {string} serviceName - Service name
   * @returns {string} description - Service description
   * @returns {number} estimatedDays - Estimated transit days
   * @returns {boolean} isGuaranteed - Whether delivery is guaranteed
   */
  async getAvailableServices(shipment) {
    throw new Error('getAvailableServices() must be implemented by subclass');
  }

  /**
   * Validate an address
   * @param {Object} address - Address to validate
   * @returns {Promise<Object>} Validation response
   * @returns {boolean} isValid - Whether address is valid
   * @returns {Object} validatedAddress - Corrected/validated address
   * @returns {Array<string>} warnings - Any warnings about the address
   */
  async validateAddress(address) {
    throw new Error('validateAddress() must be implemented by subclass');
  }

  /**
   * Create a pickup request
   * @param {Object} pickup - Pickup details
   * @param {Object} pickup.address - Pickup address
   * @param {string} pickup.address.name - Contact name
   * @param {string} pickup.address.company - Company name
   * @param {string} pickup.address.street1 - Street address
   * @param {string} pickup.address.street2 - Street address line 2
   * @param {string} pickup.address.city - City
   * @param {string} pickup.address.state - State/province
   * @param {string} pickup.address.postalCode - Postal code
   * @param {string} pickup.address.country - Country code
   * @param {string} pickup.address.phone - Phone number
   * @param {string} pickup.address.email - Email
   * @param {Date} pickup.readyTime - Ready time for pickup
   * @param {Date} pickup.closeTime - Close time for pickup
   * @param {Array<string>} pickup.trackingNumbers - Tracking numbers to pick up
   * @param {string} pickup.location - Pickup location description (e.g., 'Front desk', 'Loading dock')
   * @param {string} pickup.instructions - Special instructions
   * @returns {Promise<Object>} Pickup response
   * @returns {string} confirmationNumber - Pickup confirmation number
   * @returns {Date} scheduledDate - Scheduled pickup date
   * @returns {string} status - Pickup status
   */
  async createPickup(pickup) {
    throw new Error('createPickup() must be implemented by subclass');
  }

  /**
   * Cancel a pickup request
   * @param {string} confirmationNumber - Pickup confirmation number
   * @returns {Promise<Object>} Cancellation response
   * @returns {boolean} success - Whether cancellation was successful
   * @returns {string} message - Cancellation message
   */
  async cancelPickup(confirmationNumber) {
    throw new Error('cancelPickup() must be implemented by subclass');
  }

  /**
   * Get rate for a specific service
   * @param {Object} shipment - Shipment details
   * @param {string} serviceCode - Service code
   * @returns {Promise<Object>} Rate response
   */
  async getRateForService(shipment, serviceCode) {
    const rates = await this.calculateRates(shipment);
    const rate = rates.find(r => r.serviceCode === serviceCode);
    if (!rate) {
      throw new Error(`Service ${serviceCode} not available for this shipment`);
    }
    return rate;
  }

  /**
   * Format address for provider API
   * @param {Object} address - Address object
   * @returns {Object} Formatted address
   */
  formatAddress(address) {
    return {
      name: address.name,
      company: address.company || '',
      street1: address.street1,
      street2: address.street2 || '',
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      phone: address.phone || '',
      email: address.email || ''
    };
  }

  /**
   * Format package for provider API
   * @param {Object} pkg - Package object
   * @returns {Object} Formatted package
   */
  formatPackage(pkg) {
    return {
      weight: pkg.weight,
      weightUnit: pkg.weightUnit || 'LB',
      length: pkg.length || 0,
      width: pkg.width || 0,
      height: pkg.height || 0,
      dimensionUnit: pkg.dimensionUnit || 'IN'
    };
  }

  /**
   * Handle API errors
   * @param {Error} error - Error from provider API
   * @returns {Error} Formatted error
   */
  handleError(error) {
    const message = error.message || 'Unknown error';
    const statusCode = error.statusCode || error.response?.status || 500;

    const providerError = new Error(`[${this.providerName}] ${message}`);
    providerError.statusCode = statusCode;
    providerError.provider = this.providerName;
    providerError.originalError = error;

    return providerError;
  }
}

module.exports = ShippingProviderInterface;