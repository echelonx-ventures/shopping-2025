/**
 * PaymentProviderInterface - Abstract base class for payment providers
 * All payment providers must implement this interface
 */

class PaymentProviderInterface {
  /**
   * Provider identifier (e.g., 'stripe', 'paypal', 'razorpay', 'cod')
   * @type {string}
   */
  static get providerId() {
    throw new Error('providerId must be implemented by subclass');
  }

  /**
   * Human-readable provider name
   * @type {string}
   */
  static get providerName() {
    throw new Error('providerName must be implemented by subclass');
  }

  /**
   * Supported currencies for this provider
   * @type {string[]}
   */
  static get supportedCurrencies() {
    return [];
  }

  /**
   * Supported countries for this provider
   * @type {string[]}
   */
  static get supportedCountries() {
    return [];
  }

  /**
   * Whether this provider supports refunds
   * @type {boolean}
   */
  static get supportsRefunds() {
    return false;
  }

  /**
   * Whether this provider supports saving payment methods
   * @type {boolean}
   */
  static get supportsSavedMethods() {
    return false;
  }

  /**
   * Create a payment intent/authorization
   * @param {Object} params - Payment parameters
   * @param {number} params.amount - Amount in smallest currency unit (e.g., cents for USD)
   * @param {string} params.currency - ISO 4217 currency code
   * @param {string} params.paymentMethod - Payment method ID or token
   * @param {Object} params.metadata - Additional metadata
   * @param {Object} params.options - Provider-specific options
   * @returns {Promise<Object>} Payment result
   */
  async createPayment(params) {
    throw new Error('createPayment must be implemented by subclass');
  }

  /**
   * Confirm a payment (for providers that require confirmation)
   * @param {Object} params - Confirmation parameters
   * @param {string} params.paymentIntentId - Payment intent ID
   * @param {string} params.paymentMethod - Payment method ID
   * @param {Object} params.options - Provider-specific options
   * @returns {Promise<Object>} Confirmation result
   */
  async confirmPayment(params) {
    throw new Error('confirmPayment must be implemented by subclass');
  }

  /**
   * Process a refund
   * @param {Object} params - Refund parameters
   * @param {string} params.paymentIntentId - Original payment intent ID
   * @param {number} params.amount - Amount to refund (in smallest currency unit)
   * @param {string} params.currency - ISO 4217 currency code
   * @param {string} params.reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processRefund(params) {
    throw new Error('processRefund must be implemented by subclass');
  }

  /**
   * Cancel a payment intent
   * @param {Object} params - Cancellation parameters
   * @param {string} params.paymentIntentId - Payment intent ID
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelPayment(params) {
    throw new Error('cancelPayment must be implemented by subclass');
  }

  /**
   * Get payment status
   * @param {Object} params - Status check parameters
   * @param {string} params.paymentIntentId - Payment intent ID
   * @returns {Promise<Object>} Payment status
   */
  async getPaymentStatus(params) {
    throw new Error('getPaymentStatus must be implemented by subclass');
  }

  /**
   * Validate webhook signature
   * @param {Object} params - Webhook validation parameters
   * @param {string} params.payload - Raw webhook payload
   * @param {string} params.signature - Webhook signature header
   * @param {string} params.secret - Webhook secret
   * @returns {Promise<Object>} Validated webhook event
   */
  async validateWebhook(params) {
    throw new Error('validateWebhook must be implemented by subclass');
  }

  /**
   * Handle webhook event
   * @param {Object} event - Validated webhook event
   * @returns {Promise<Object>} Processing result
   */
  async handleWebhook(event) {
    throw new Error('handleWebhook must be implemented by subclass');
  }

  /**
   * Get available payment methods for a country/currency
   * @param {Object} params - Method query parameters
   * @param {string} params.country - ISO 3166-1 alpha-2 country code
   * @param {string} params.currency - ISO 4217 currency code
   * @returns {Promise<Array>} Available payment methods
   */
  async getAvailableMethods(params) {
    throw new Error('getAvailableMethods must be implemented by subclass');
  }

  /**
   * Create a customer (for providers that support it)
   * @param {Object} params - Customer parameters
   * @param {string} params.email - Customer email
   * @param {string} params.name - Customer name
   * @param {Object} params.metadata - Additional metadata
   * @returns {Promise<Object>} Customer object
   */
  async createCustomer(params) {
    throw new Error('createCustomer not supported by this provider');
  }

  /**
   * Save a payment method to customer
   * @param {Object} params - Save method parameters
   * @param {string} params.customerId - Customer ID
   * @param {string} params.paymentMethod - Payment method token
   * @returns {Promise<Object>} Saved payment method
   */
  async savePaymentMethod(params) {
    throw new Error('savePaymentMethod not supported by this provider');
  }

  /**
   * Get provider-specific configuration schema
   * @returns {Object} Configuration schema
   */
  static getConfigSchema() {
    return {
      type: 'object',
      properties: {},
      required: []
    };
  }

  /**
   * Validate provider configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Validation result { valid: boolean, errors: string[] }
   */
  static validateConfig(config) {
    return { valid: true, errors: [] };
  }
}

module.exports = PaymentProviderInterface;