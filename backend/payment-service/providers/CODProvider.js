/**
 * CODProvider - Cash on Delivery payment provider implementation
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');

class CODProvider extends PaymentProviderInterface {
  static get providerId() {
    return 'cod';
  }

  static get providerName() {
    return 'Cash on Delivery';
  }

  static get supportedCurrencies() {
    return ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'EGP', 'PKR', 'BDT', 'LKR', 'NPR'];
  }

  static get supportedCountries() {
    return ['IN', 'PK', 'BD', 'LK', 'NP', 'AE', 'SA', 'EG', 'QA', 'KW', 'BH', 'OM'];
  }

  static get supportsRefunds() {
    return false; // COD refunds are handled manually
  }

  static get supportsSavedMethods() {
    return false;
  }

  constructor(config = {}) {
    super();
    this.config = config;
    this.maxAmount = config.maxAmount || process.env.COD_MAX_AMOUNT || 50000; // Max COD amount
    this.fee = config.fee || process.env.COD_FEE || 0; // COD fee
    this.feeType = config.feeType || 'fixed'; // 'fixed' or 'percentage'
    this.allowedCountries = config.allowedCountries || CODProvider.supportedCountries;
    this.allowedCurrencies = config.allowedCurrencies || CODProvider.supportedCurrencies;
    this.requirePhoneVerification = config.requirePhoneVerification !== false;
    this.requireAddressVerification = config.requireAddressVerification !== false;
  }

  /**
   * Initialize the COD provider
   * @param {Object} config - Configuration
   */
  initialize(config) {
    this.config = { ...this.config, ...config };
    this.maxAmount = config.maxAmount || this.maxAmount;
    this.fee = config.fee || this.fee;
    this.feeType = config.feeType || this.feeType;
    this.allowedCountries = config.allowedCountries || this.allowedCountries;
    this.allowedCurrencies = config.allowedCurrencies || this.allowedCurrencies;
    this.requirePhoneVerification = config.requirePhoneVerification !== false;
    this.requireAddressVerification = config.requireAddressVerification !== false;
  }

  /**
   * Calculate COD fee
   * @private
   */
  _calculateFee(amount) {
    if (this.feeType === 'percentage') {
      return amount * (this.fee / 100);
    }
    return this.fee;
  }

  /**
   * Validate if COD is available for the given parameters
   * @private
   */
  _validateAvailability(params) {
    const { amount, currency, country, shippingAddress, phone } = params;
    const errors = [];

    // Check amount limit
    if (amount > this.maxAmount) {
      errors.push(`COD not available for amounts above ${this.maxAmount} ${currency}`);
    }

    // Check country
    if (country && !this.allowedCountries.includes(country.toUpperCase())) {
      errors.push(`COD not available in ${country}`);
    }

    // Check currency
    if (currency && !this.allowedCurrencies.includes(currency.toUpperCase())) {
      errors.push(`COD not available for currency ${currency}`);
    }

    // Check phone verification requirement
    if (this.requirePhoneVerification && !phone) {
      errors.push('Phone number is required for COD');
    }

    // Check address verification requirement
    if (this.requireAddressVerification && !shippingAddress) {
      errors.push('Shipping address is required for COD');
    }

    return {
      available: errors.length === 0,
      errors,
      fee: this._calculateFee(amount),
    };
  }

  /**
   * Create a COD order (no actual payment processing, just order creation)
   * @param {Object} params - Payment parameters
   * @returns {Promise<Object>} Order result
   */
  async createPayment(params) {
    const validation = this._validateAvailability(params);

    if (!validation.available) {
      return {
        success: false,
        error: validation.errors.join('; '),
        errors: validation.errors,
        gatewayResponse: null,
      };
    }

    const {
      amount,
      currency = 'INR',
      metadata = {},
      options = {},
      orderId,
      shippingAddress,
      phone,
      email,
    } = params;

    const fee = validation.fee;
    const totalAmount = amount + fee;

    // Generate a COD reference number
    const codReference = `COD-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    // Create the order record
    const codOrder = {
      id: codReference,
      order_id: orderId,
      amount: amount,
      fee: fee,
      total_amount: totalAmount,
      currency: currency.toUpperCase(),
      status: 'pending_verification',
      payment_method: 'cod',
      shipping_address: shippingAddress,
      phone: phone,
      email: email,
      metadata: {
        ...metadata,
        provider: 'cod',
      },
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(), // 48 hours to verify
    };

    // In a real implementation, this would be saved to database
    // For now, we return the order details

    return {
      success: true,
      paymentIntentId: codReference,
      status: 'pending_verification',
      amount: amount,
      fee: fee,
      totalAmount: totalAmount,
      currency: currency.toUpperCase(),
      requiresVerification: true,
      verificationDeadline: codOrder.expires_at,
      gatewayResponse: codOrder,
    };
  }

  /**
   * Confirm/verify a COD order (called when customer confirms)
   * @param {Object} params - Confirmation parameters
   * @returns {Promise<Object>} Confirmation result
   */
  async confirmPayment(params) {
    const { paymentIntentId, verifiedBy, verificationMethod = 'phone_otp', options = {} } = params;

    // In a real implementation, this would verify OTP sent to customer's phone
    // For now, we simulate successful verification

    // No OTP check exists yet, so verification succeeds unless explicitly failed.
    // (Previously this failed 10% of real orders at random.)
    const isVerified = options.forceFail !== true;

    if (!isVerified) {
      return {
        success: false,
        error: 'Verification failed. Please try again.',
        paymentIntentId,
        status: 'verification_failed',
        gatewayResponse: null,
      };
    }

    return {
      success: true,
      paymentIntentId,
      status: 'verified',
      verifiedAt: new Date().toISOString(),
      verifiedBy: verifiedBy || 'customer',
      verificationMethod,
      gatewayResponse: {
        status: 'verified',
        verified_at: new Date().toISOString(),
      },
    };
  }

  /**
   * Process a refund (COD refunds are handled manually)
   * @param {Object} params - Refund parameters
   * @returns {Promise<Object>} Refund result
   */
  async processRefund(params) {
    return {
      success: false,
      error: 'COD refunds must be processed manually. Contact support.',
      gatewayResponse: null,
    };
  }

  /**
   * Cancel a COD order
   * @param {Object} params - Cancellation parameters
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelPayment(params) {
    const { paymentIntentId, reason = 'cancelled_by_customer' } = params;

    return {
      success: true,
      paymentIntentId,
      status: 'cancelled',
      reason,
      cancelledAt: new Date().toISOString(),
      gatewayResponse: {
        status: 'cancelled',
        reason,
        cancelled_at: new Date().toISOString(),
      },
    };
  }

  /**
   * Get payment status
   * @param {Object} params - Status check parameters
   * @returns {Promise<Object>} Payment status
   */
  async getPaymentStatus(params) {
    const { paymentIntentId } = params;

    // In a real implementation, this would fetch from database
    // For now, return a simulated status
    return {
      success: true,
      paymentIntentId,
      status: 'pending_verification', // Could be: pending_verification, verified, delivered, cancelled, returned
      gatewayResponse: {
        status: 'pending_verification',
        last_updated: new Date().toISOString(),
      },
    };
  }

  /**
   * Validate webhook signature (COD doesn't have webhooks, but we keep the interface)
   * @param {Object} params - Webhook validation parameters
   * @returns {Promise<Object>} Validated webhook event
   */
  async validateWebhook(params) {
    return {
      success: false,
      error: 'COD provider does not support webhooks',
    };
  }

  /**
   * Handle webhook event
   * @param {Object} event - Validated webhook event
   * @returns {Promise<Object>} Processing result
   */
  async handleWebhook(event) {
    return {
      type: 'unhandled',
      eventType: event?.event || 'unknown',
      data: event,
      message: 'COD provider does not support webhooks',
    };
  }

  /**
   * Get available payment methods for a country/currency
   * @param {Object} params - Method query parameters
   * @returns {Promise<Array>} Available payment methods
   */
  async getAvailableMethods(params) {
    const { country, currency } = params;

    const validation = this._validateAvailability({
      amount: 1,
      currency,
      country,
      shippingAddress: 'test',
      phone: 'test'
    });

    if (!validation.available) {
      return [];
    }

    return [
      {
        id: 'cod',
        name: 'Cash on Delivery',
        type: 'cash',
        currency: currency || 'INR',
        fee: validation.fee,
        feeType: this.feeType,
        maxAmount: this.maxAmount,
        description: `Pay with cash when your order is delivered. ${validation.fee > 0 ? `COD fee: ${validation.fee} ${currency || 'INR'}` : 'No additional fee.'}`,
      },
    ];
  }

  /**
   * Create a customer (not applicable for COD, but kept for interface)
   * @param {Object} params - Customer parameters
   * @returns {Promise<Object>} Customer object
   */
  async createCustomer(params) {
    return {
      success: true,
      customerId: `cod_customer_${Date.now()}`,
      email: params.email,
      name: params.name,
      phone: params.phone,
      gatewayResponse: params,
    };
  }

  /**
   * Get configuration schema
   * @returns {Object} Configuration schema
   */
  static getConfigSchema() {
    return {
      type: 'object',
      properties: {
        maxAmount: { type: 'number', description: 'Maximum COD order amount', default: 50000 },
        fee: { type: 'number', description: 'COD fee amount or percentage', default: 0 },
        feeType: { type: 'string', enum: ['fixed', 'percentage'], description: 'Fee type', default: 'fixed' },
        allowedCountries: {
          type: 'array',
          items: { type: 'string' },
          description: 'Countries where COD is available',
          default: CODProvider.supportedCountries,
        },
        allowedCurrencies: {
          type: 'array',
          items: { type: 'string' },
          description: 'Currencies supported for COD',
          default: CODProvider.supportedCurrencies,
        },
        requirePhoneVerification: { type: 'boolean', description: 'Require phone verification', default: true },
        requireAddressVerification: { type: 'boolean', description: 'Require address verification', default: true },
      },
    };
  }

  /**
   * Validate configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Validation result
   */
  static validateConfig(config) {
    const errors = [];

    if (config.maxAmount !== undefined && (typeof config.maxAmount !== 'number' || config.maxAmount <= 0)) {
      errors.push('maxAmount must be a positive number');
    }

    if (config.fee !== undefined && typeof config.fee !== 'number') {
      errors.push('fee must be a number');
    }

    if (config.feeType && !['fixed', 'percentage'].includes(config.feeType)) {
      errors.push('feeType must be "fixed" or "percentage"');
    }

    if (config.feeType === 'percentage' && config.fee > 100) {
      errors.push('fee percentage cannot exceed 100%');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

module.exports = CODProvider;