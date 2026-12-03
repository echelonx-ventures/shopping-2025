/**
 * RazorpayProvider - Razorpay payment provider implementation (Popular in India)
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');

class RazorpayProvider extends PaymentProviderInterface {
  static get providerId() {
    return 'razorpay';
  }

  static get providerName() {
    return 'Razorpay';
  }

  static get supportedCurrencies() {
    return ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'MYR'];
  }

  static get supportedCountries() {
    return ['IN'];
  }

  static get supportsRefunds() {
    return true;
  }

  static get supportsSavedMethods() {
    return true;
  }

  constructor(config = {}) {
    super();
    this.config = config;
    this.keyId = config.keyId || process.env.RAZORPAY_KEY_ID;
    this.keySecret = config.keySecret || process.env.RAZORPAY_KEY_SECRET;
    this.webhookSecret = config.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET;
    this.baseUrl = 'https://api.razorpay.com/v1';
  }

  /**
   * Initialize the Razorpay client
   * @param {Object} config - Configuration
   */
  initialize(config) {
    this.config = { ...this.config, ...config };
    this.keyId = config.keyId || this.keyId;
    this.keySecret = config.keySecret || this.keySecret;
    this.webhookSecret = config.webhookSecret || this.webhookSecret;
  }

  /**
   * Make authenticated request to Razorpay API
   * @private
   */
  async _request(endpoint, options = {}) {
    if (!this.keyId || !this.keySecret) {
      throw new Error('Razorpay credentials not configured. Provide keyId and keySecret.');
    }

    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.description || `Razorpay API error: ${response.status}`);
    }

    return data;
  }

  /**
   * Create an order (Razorpay's equivalent of payment intent)
   * @param {Object} params - Payment parameters
   * @returns {Promise<Object>} Order result
   */
  async createPayment(params) {
    const {
      amount,
      currency = 'INR',
      paymentMethod,
      metadata = {},
      options = {},
      receipt,
      notes = {},
    } = params;

    // Convert amount to paise (smallest unit for INR)
    const amountInPaise = Math.round(amount * 100);

    const orderData = {
      amount: amountInPaise,
      currency: currency.toUpperCase(),
      receipt: receipt || `rcpt_${Date.now()}`,
      payment_capture: options.autoCapture !== false ? 1 : 0, // Auto-capture by default
      notes: {
        ...notes,
        provider: 'razorpay',
        ...metadata,
      },
    };

    // Add any additional options
    Object.assign(orderData, options);

    try {
      const order = await this._request('/orders', {
        method: 'POST',
        body: JSON.stringify(orderData),
      });

      return {
        success: true,
        paymentIntentId: order.id,
        status: order.status,
        amount: order.amount / 100,
        currency: order.currency,
        keyId: this.keyId, // Needed for frontend integration
        gatewayResponse: order,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        gatewayResponse: null,
      };
    }
  }

  /**
   * Capture a payment (for manual capture orders)
   * @param {Object} params - Capture parameters
   * @returns {Promise<Object>} Capture result
   */
  async confirmPayment(params) {
    const { paymentIntentId, amount, options = {} } = params;

    try {
      const captureData = {};
      if (amount) {
        captureData.amount = Math.round(amount * 100);
      }

      const payment = await this._request(`/payments/${paymentIntentId}/capture`, {
        method: 'POST',
        body: JSON.stringify(captureData),
      });

      return {
        success: true,
        paymentIntentId: payment.id,
        status: payment.status,
        amount: payment.amount / 100,
        currency: payment.currency,
        gatewayResponse: payment,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        gatewayResponse: null,
      };
    }
  }

  /**
   * Process a refund
   * @param {Object} params - Refund parameters
   * @returns {Promise<Object>} Refund result
   */
  async processRefund(params) {
    const { paymentIntentId, amount, currency = 'INR', notes = {} } = params;

    try {
      const refundData = {
        notes: {
          ...notes,
          provider: 'razorpay',
        },
      };

      if (amount) {
        refundData.amount = Math.round(amount * 100);
      }

      const refund = await this._request(`/payments/${paymentIntentId}/refund`, {
        method: 'POST',
        body: JSON.stringify(refundData),
      });

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refund.amount / 100,
        currency: refund.currency,
        gatewayResponse: refund,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        gatewayResponse: null,
      };
    }
  }

  /**
   * Cancel an order (Razorpay orders can't be cancelled, but payments can be refunded)
   * @param {Object} params - Cancellation parameters
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelPayment(params) {
    const { paymentIntentId } = params;

    try {
      // For Razorpay, we can't cancel an order, but we can check its status
      const order = await this._request(`/orders/${paymentIntentId}`);

      if (order.status === 'created') {
        // Order not yet paid, can be considered cancelled
        return {
          success: true,
          paymentIntentId: order.id,
          status: 'cancelled',
          gatewayResponse: order,
        };
      }

      return {
        success: false,
        error: `Cannot cancel order with status: ${order.status}`,
        gatewayResponse: order,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        gatewayResponse: null,
      };
    }
  }

  /**
   * Get payment status
   * @param {Object} params - Status check parameters
   * @returns {Promise<Object>} Payment status
   */
  async getPaymentStatus(params) {
    const { paymentIntentId } = params;

    try {
      // Try to get payment first, then order
      let payment;
      try {
        payment = await this._request(`/payments/${paymentIntentId}`);
      } catch {
        // If not a payment ID, try as order ID
        payment = await this._request(`/orders/${paymentIntentId}`);
      }

      return {
        success: true,
        paymentIntentId: payment.id,
        status: payment.status,
        amount: payment.amount / 100,
        currency: payment.currency,
        method: payment.method,
        gatewayResponse: payment,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        gatewayResponse: null,
      };
    }
  }

  /**
   * Validate webhook signature
   * @param {Object} params - Webhook validation parameters
   * @returns {Promise<Object>} Validated webhook event
   */
  async validateWebhook(params) {
    const { payload, signature, secret } = params;
    const webhookSecret = secret || this.webhookSecret;

    if (!webhookSecret) {
      throw new Error('Razorpay webhook secret not configured');
    }

    const crypto = require('crypto');

    try {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(payload)
        .digest('hex');

      if (expectedSignature !== signature) {
        return {
          success: false,
          error: 'Invalid signature',
        };
      }

      const event = JSON.parse(payload);

      return {
        success: true,
        event,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Handle webhook event
   * @param {Object} event - Validated webhook event
   * @returns {Promise<Object>} Processing result
   */
  async handleWebhook(event) {
    const handlers = {
      'payment.captured': async (evt) => ({
        type: 'payment_captured',
        paymentIntentId: evt.payload.payment.entity.id,
        orderId: evt.payload.payment.entity.order_id,
        amount: evt.payload.payment.entity.amount / 100,
        currency: evt.payload.payment.entity.currency,
        method: evt.payload.payment.entity.method,
      }),
      'payment.failed': async (evt) => ({
        type: 'payment_failed',
        paymentIntentId: evt.payload.payment.entity.id,
        orderId: evt.payload.payment.entity.order_id,
        error: evt.payload.payment.entity.error_description,
        amount: evt.payload.payment.entity.amount / 100,
        currency: evt.payload.payment.entity.currency,
      }),
      'order.paid': async (evt) => ({
        type: 'order_paid',
        orderId: evt.payload.order.entity.id,
        amount: evt.payload.order.entity.amount_paid / 100,
        currency: evt.payload.order.entity.currency,
      }),
      'refund.created': async (evt) => ({
        type: 'refund_created',
        refundId: evt.payload.refund.entity.id,
        paymentId: evt.payload.refund.entity.payment_id,
        amount: evt.payload.refund.entity.amount / 100,
        currency: evt.payload.refund.entity.currency,
        status: evt.payload.refund.entity.status,
      }),
      'refund.failed': async (evt) => ({
        type: 'refund_failed',
        refundId: evt.payload.refund.entity.id,
        paymentId: evt.payload.refund.entity.payment_id,
        error: evt.payload.refund.entity.error_description,
      }),
    };

    const handler = handlers[event.event];
    if (handler) {
      return await handler(event);
    }

    return {
      type: 'unhandled',
      eventType: event.event,
      data: event.payload,
    };
  }

  /**
   * Get available payment methods for a country/currency
   * @param {Object} params - Method query parameters
   * @returns {Promise<Array>} Available payment methods
   */
  async getAvailableMethods(params) {
    const { country, currency } = params;

    // Razorpay payment methods
    const methods = [
      {
        id: 'card',
        name: 'Credit/Debit Card',
        type: 'card',
        currency: currency || 'INR',
      },
      {
        id: 'netbanking',
        name: 'Net Banking',
        type: 'bank_transfer',
        currency: currency || 'INR',
      },
      {
        id: 'wallet',
        name: 'Wallets (Paytm, PhonePe, etc.)',
        type: 'wallet',
        currency: currency || 'INR',
      },
      {
        id: 'upi',
        name: 'UPI',
        type: 'bank_transfer',
        currency: 'INR',
      },
      {
        id: 'emi',
        name: 'EMI',
        type: 'financing',
        currency: 'INR',
      },
      {
        id: 'paylater',
        name: 'Pay Later',
        type: 'bnpl',
        currency: 'INR',
      },
      {
        id: 'cardless_emi',
        name: 'Cardless EMI',
        type: 'financing',
        currency: 'INR',
      },
    ];

    // Filter by currency
    return methods.filter(m => m.currency === (currency || 'INR') || m.currency === 'INR');
  }

  /**
   * Get configuration schema
   * @returns {Object} Configuration schema
   */
  static getConfigSchema() {
    return {
      type: 'object',
      properties: {
        keyId: { type: 'string', description: 'Razorpay Key ID (rzp_test_... or rzp_live_...)' },
        keySecret: { type: 'string', description: 'Razorpay Key Secret' },
        webhookSecret: { type: 'string', description: 'Razorpay Webhook Secret' },
      },
      required: ['keyId', 'keySecret'],
    };
  }

  /**
   * Validate configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Validation result
   */
  static validateConfig(config) {
    const errors = [];

    if (!config.keyId) {
      errors.push('keyId is required');
    } else if (!config.keyId.startsWith('rzp_')) {
      errors.push('keyId must start with rzp_');
    }

    if (!config.keySecret) {
      errors.push('keySecret is required');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

module.exports = RazorpayProvider;