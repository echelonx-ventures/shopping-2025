/**
 * PayPalProvider - PayPal payment provider implementation
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');

class PayPalProvider extends PaymentProviderInterface {
  static get providerId() {
    return 'paypal';
  }

  static get providerName() {
    return 'PayPal';
  }

  static get supportedCurrencies() {
    return [
      'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK',
      'PLN', 'CZK', 'HUF', 'HKD', 'SGD', 'NZD', 'MXN', 'ILS', 'MYR', 'PHP',
      'THB', 'TWD', 'BRL', 'INR', 'RUB', 'TRY', 'ZAR', 'AED', 'SAR', 'KRW'
    ];
  }

  static get supportedCountries() {
    return [
      'US', 'CA', 'GB', 'IE', 'AU', 'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK',
      'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
      'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH', 'NO', 'SG', 'HK', 'JP',
      'MX', 'IN', 'BR', 'ZA', 'AE', 'SA', 'TH', 'MY', 'PH', 'TW', 'KR', 'IL', 'RU', 'TR', 'ZA'
    ];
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
    this.clientId = config.clientId || process.env.PAYPAL_CLIENT_ID;
    this.clientSecret = config.clientSecret || process.env.PAYPAL_CLIENT_SECRET;
    this.mode = config.mode || process.env.PAYPAL_MODE || 'sandbox'; // 'sandbox' or 'live'
    this.baseUrl = this.mode === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';
    this.accessToken = null;
    this.tokenExpiry = 0;
  }

  /**
   * Initialize the PayPal client
   * @param {Object} config - Configuration
   */
  initialize(config) {
    this.config = { ...this.config, ...config };
    this.clientId = config.clientId || this.clientId;
    this.clientSecret = config.clientSecret || this.clientSecret;
    this.mode = config.mode || this.mode;
    this.baseUrl = this.mode === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';
    this.accessToken = null;
    this.tokenExpiry = 0;
  }

  /**
   * Get OAuth access token
   * @private
   */
  async _getAccessToken() {
    const now = Date.now();
    if (this.accessToken && now < this.tokenExpiry) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('PayPal credentials not configured. Provide clientId and clientSecret.');
    }

    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    const response = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to get PayPal access token: ${error.error_description || response.statusText}`);
    }

    const data = await response.json();
    this.accessToken = data.access_token;
    // Expire 5 minutes early for safety
    this.tokenExpiry = now + (data.expires_in - 300) * 1000;

    return this.accessToken;
  }

  /**
   * Make authenticated request to PayPal API
   * @private
   */
  async _request(endpoint, options = {}) {
    const token = await this._getAccessToken();

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `PayPal API error: ${response.status}`);
    }

    return data;
  }

  /**
   * Create an order (PayPal's equivalent of payment intent)
   * @param {Object} params - Payment parameters
   * @returns {Promise<Object>} Order result
   */
  async createPayment(params) {
    const {
      amount,
      currency,
      paymentMethod,
      metadata = {},
      options = {},
      returnUrl,
      cancelUrl,
      intent = 'CAPTURE', // CAPTURE or AUTHORIZE
    } = params;

    const purchaseUnits = [{
      amount: {
        currency_code: currency.toUpperCase(),
        value: amount.toFixed(2),
        breakdown: {
          item_total: {
            currency_code: currency.toUpperCase(),
            value: amount.toFixed(2),
          },
        },
      },
      custom_id: metadata.order_id || '',
      description: metadata.description || 'E-Commerce Order',
    }];

    const orderData = {
      intent,
      purchase_units: purchaseUnits,
      payment_source: {
        paypal: {
          experience_context: {
            payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED',
            brand_name: options.brandName || 'E-Commerce Platform',
            locale: options.locale || 'en-US',
            landing_page: options.landingPage || 'LOGIN',
            shipping_preference: options.shippingPreference || 'NO_SHIPPING',
            user_action: options.userAction || 'PAY_NOW',
            return_url: returnUrl || options.returnUrl,
            cancel_url: cancelUrl || options.cancelUrl,
          },
        },
      },
      application_context: {
        brand_name: options.brandName || 'E-Commerce Platform',
        locale: options.locale || 'en-US',
        landing_page: options.landingPage || 'LOGIN',
        shipping_preference: options.shippingPreference || 'NO_SHIPPING',
        user_action: options.userAction || 'PAY_NOW',
        return_url: returnUrl || options.returnUrl,
        cancel_url: cancelUrl || options.cancelUrl,
      },
    };

    // Add any additional options
    Object.assign(orderData, options);

    try {
      const order = await this._request('/v2/checkout/orders', {
        method: 'POST',
        body: JSON.stringify(orderData),
      });

      // Find approval URL
      const approvalLink = order.links?.find(l => l.rel === 'approve');

      return {
        success: true,
        paymentIntentId: order.id,
        status: order.status,
        approvalUrl: approvalLink?.href,
        amount: amount,
        currency: currency.toUpperCase(),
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
   * Capture an authorized order
   * @param {Object} params - Capture parameters
   * @returns {Promise<Object>} Capture result
   */
  async confirmPayment(params) {
    const { paymentIntentId, options = {} } = params;

    try {
      const capture = await this._request(`/v2/checkout/orders/${paymentIntentId}/capture`, {
        method: 'POST',
        body: JSON.stringify(options),
      });

      return {
        success: true,
        paymentIntentId: capture.id,
        status: capture.status,
        amount: capture.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value,
        currency: capture.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.currency_code,
        gatewayResponse: capture,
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
    const { paymentIntentId, amount, currency, reason = 'Customer requested refund', noteToPayer = '' } = params;

    try {
      // For PayPal, we refund a capture, not an order directly
      // First, get the order to find the capture ID
      const order = await this._request(`/v2/checkout/orders/${paymentIntentId}`);

      const captureId = order.purchase_units?.[0]?.payments?.captures?.[0]?.id;

      if (!captureId) {
        throw new Error('No capture found to refund');
      }

      const refund = await this._request(`/v2/payments/captures/${captureId}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          amount: {
            currency_code: currency.toUpperCase(),
            value: amount.toFixed(2),
          },
          note_to_payer: noteToPayer,
          reason,
        }),
      });

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refund.amount?.value,
        currency: refund.amount?.currency_code,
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
   * Cancel/void an order
   * @param {Object} params - Cancellation parameters
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelPayment(params) {
    const { paymentIntentId } = params;

    try {
      const order = await this._request(`/v2/checkout/orders/${paymentIntentId}`, {
        method: 'POST',
        body: JSON.stringify({ intent: 'VOID' }),
      });

      return {
        success: true,
        paymentIntentId: order.id,
        status: order.status,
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
      const order = await this._request(`/v2/checkout/orders/${paymentIntentId}`);

      return {
        success: true,
        paymentIntentId: order.id,
        status: order.status,
        amount: order.purchase_units?.[0]?.amount?.value,
        currency: order.purchase_units?.[0]?.amount?.currency_code,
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
   * Validate webhook signature
   * @param {Object} params - Webhook validation parameters
   * @returns {Promise<Object>} Validated webhook event
   */
  async validateWebhook(params) {
    const { payload, signature, secret, webhookId } = params;

    const webhookSecret = secret || process.env.PAYPAL_WEBHOOK_SECRET || this.config.webhookSecret;

    if (!webhookSecret) {
      throw new Error('PayPal webhook secret not configured');
    }

    // PayPal webhook verification requires the webhook ID and signature verification
    // This is a simplified version - in production, use PayPal's SDK or verify manually
    try {
      const event = JSON.parse(payload);

      // In production, you would verify the signature using PayPal's verification API
      // For now, we'll do basic validation
      if (!event.id || !event.event_type) {
        throw new Error('Invalid webhook payload');
      }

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
      'CHECKOUT.ORDER.APPROVED': async (evt) => ({
        type: 'payment_approved',
        paymentIntentId: evt.resource.id,
        status: evt.resource.status,
        amount: evt.resource.purchase_units?.[0]?.amount?.value,
        currency: evt.resource.purchase_units?.[0]?.amount?.currency_code,
      }),
      'CHECKOUT.ORDER.COMPLETED': async (evt) => ({
        type: 'payment_completed',
        paymentIntentId: evt.resource.id,
        status: evt.resource.status,
        amount: evt.resource.purchase_units?.[0]?.amount?.value,
        currency: evt.resource.purchase_units?.[0]?.amount?.currency_code,
        captureId: evt.resource.purchase_units?.[0]?.payments?.captures?.[0]?.id,
      }),
      'PAYMENT.CAPTURE.COMPLETED': async (evt) => ({
        type: 'capture_completed',
        captureId: evt.resource.id,
        amount: evt.resource.amount?.value,
        currency: evt.resource.amount?.currency_code,
        orderId: evt.resource.supplementary_data?.related_ids?.order_id,
      }),
      'PAYMENT.CAPTURE.REFUNDED': async (evt) => ({
        type: 'refund_completed',
        refundId: evt.resource.id,
        captureId: evt.resource.capture_id,
        amount: evt.resource.amount?.value,
        currency: evt.resource.amount?.currency_code,
        status: evt.resource.status,
      }),
      'CHECKOUT.ORDER.VOIDED': async (evt) => ({
        type: 'payment_voided',
        paymentIntentId: evt.resource.id,
      }),
    };

    const handler = handlers[event.event_type];
    if (handler) {
      return await handler(event);
    }

    return {
      type: 'unhandled',
      eventType: event.event_type,
      data: event.resource,
    };
  }

  /**
   * Get available payment methods for a country/currency
   * @param {Object} params - Method query parameters
   * @returns {Promise<Array>} Available payment methods
   */
  async getAvailableMethods(params) {
    const { country, currency } = params;

    // PayPal payment methods available based on country
    const methods = [
      {
        id: 'paypal',
        name: 'PayPal',
        type: 'wallet',
        currency: currency || 'USD',
      },
      {
        id: 'paylater',
        name: 'PayPal Pay Later',
        type: 'bnpl',
        currency: currency || 'USD',
      },
    ];

    // Add country-specific methods
    if (['US', 'GB', 'DE', 'FR', 'IT', 'ES', 'AU'].includes(country)) {
      methods.push({
        id: 'venmo',
        name: 'Venmo',
        type: 'wallet',
        currency: 'USD',
      });
    }

    return methods;
  }

  /**
   * Create a customer (PayPal doesn't have a direct customer concept, but we can store payer info)
   * @param {Object} params - Customer parameters
   * @returns {Promise<Object>} Customer object
   */
  async createCustomer(params) {
    // PayPal uses payer IDs from completed transactions
    // This is a placeholder for storing customer info
    return {
      success: true,
      customerId: `paypal_customer_${Date.now()}`,
      email: params.email,
      name: params.name,
      gatewayResponse: { email: params.email, name: params.name },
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
        clientId: { type: 'string', description: 'PayPal Client ID' },
        clientSecret: { type: 'string', description: 'PayPal Client Secret' },
        mode: { type: 'string', enum: ['sandbox', 'live'], description: 'PayPal mode', default: 'sandbox' },
        webhookSecret: { type: 'string', description: 'PayPal Webhook Secret' },
        brandName: { type: 'string', description: 'Brand name for checkout', default: 'E-Commerce Platform' },
      },
      required: ['clientId', 'clientSecret'],
    };
  }

  /**
   * Validate configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Validation result
   */
  static validateConfig(config) {
    const errors = [];

    if (!config.clientId) {
      errors.push('clientId is required');
    }

    if (!config.clientSecret) {
      errors.push('clientSecret is required');
    }

    if (config.mode && !['sandbox', 'live'].includes(config.mode)) {
      errors.push('mode must be "sandbox" or "live"');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

module.exports = PayPalProvider;