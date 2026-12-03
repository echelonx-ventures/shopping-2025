/**
 * StripeProvider - Stripe payment provider implementation
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');
const stripe = require('stripe');

class StripeProvider extends PaymentProviderInterface {
  static get providerId() {
    return 'stripe';
  }

  static get providerName() {
    return 'Stripe';
  }

  static get supportedCurrencies() {
    return [
      'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK',
      'INR', 'SGD', 'HKD', 'NZD', 'MXN', 'BRL', 'ZAR', 'PLN', 'CZK', 'HUF',
      'RON', 'BGN', 'HRK', 'TRY', 'ILS', 'AED', 'SAR', 'THB', 'MYR', 'PHP',
      'IDR', 'VND', 'TWD', 'KRW', 'CNY'
    ];
  }

  static get supportedCountries() {
    return [
      'US', 'CA', 'GB', 'IE', 'AU', 'NZ', 'AT', 'BE', 'BG', 'HR', 'CY', 'CZ',
      'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IT', 'LV', 'LT', 'LU', 'MT',
      'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH', 'NO', 'SG', 'HK',
      'JP', 'IN', 'MX', 'BR', 'ZA', 'AE', 'SA', 'TH', 'MY', 'PH', 'ID', 'VN',
      'TW', 'KR'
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
    this.client = null;
    this.webhookSecret = config.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET;

    if (config.secretKey || process.env.STRIPE_SECRET_KEY) {
      this.client = stripe(config.secretKey || process.env.STRIPE_SECRET_KEY, {
        apiVersion: config.apiVersion || '2023-10-16',
        maxNetworkRetries: config.maxRetries || 2,
      });
    }
  }

  /**
   * Initialize the Stripe client
   * @param {Object} config - Configuration with secretKey
   */
  initialize(config) {
    this.config = { ...this.config, ...config };
    this.webhookSecret = config.webhookSecret || this.webhookSecret;

    if (config.secretKey) {
      this.client = stripe(config.secretKey, {
        apiVersion: config.apiVersion || '2023-10-16',
        maxNetworkRetries: config.maxRetries || 2,
      });
    }
  }

  /**
   * Create a payment intent
   * @param {Object} params - Payment parameters
   * @returns {Promise<Object>} Payment intent result
   */
  async createPayment(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const {
      amount,
      currency,
      paymentMethod,
      metadata = {},
      options = {},
      customerId,
      setupFutureUsage,
      captureMethod = 'automatic',
      confirm = false,
      returnUrl,
    } = params;

    // Convert amount to cents if not already
    const amountInCents = Math.round(amount * 100);

    const paymentIntentParams = {
      amount: amountInCents,
      currency: currency.toLowerCase(),
      payment_method: paymentMethod,
      confirm,
      capture_method: captureMethod,
      metadata: {
        ...metadata,
        provider: 'stripe',
      },
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never',
      },
    };

    if (customerId) {
      paymentIntentParams.customer = customerId;
    }

    if (setupFutureUsage) {
      paymentIntentParams.setup_future_usage = setupFutureUsage;
    }

    if (returnUrl) {
      paymentIntentParams.return_url = returnUrl;
    }

    // Add any additional options
    Object.assign(paymentIntentParams, options);

    try {
      const paymentIntent = await this.client.paymentIntents.create(paymentIntentParams);

      return {
        success: true,
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency.toUpperCase(),
        paymentMethod: paymentIntent.payment_method,
        gatewayResponse: paymentIntent,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Confirm a payment intent
   * @param {Object} params - Confirmation parameters
   * @returns {Promise<Object>} Confirmation result
   */
  async confirmPayment(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { paymentIntentId, paymentMethod, returnUrl, options = {} } = params;

    try {
      const confirmParams = {
        payment_method: paymentMethod,
        return_url: returnUrl,
        ...options,
      };

      const paymentIntent = await this.client.paymentIntents.confirm(paymentIntentId, confirmParams);

      return {
        success: true,
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency.toUpperCase(),
        gatewayResponse: paymentIntent,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Process a refund
   * @param {Object} params - Refund parameters
   * @returns {Promise<Object>} Refund result
   */
  async processRefund(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { paymentIntentId, amount, currency, reason = 'requested_by_customer', metadata = {} } = params;

    const amountInCents = Math.round(amount * 100);

    try {
      const refund = await this.client.refunds.create({
        payment_intent: paymentIntentId,
        amount: amountInCents,
        currency: currency.toLowerCase(),
        reason,
        metadata: {
          ...metadata,
          provider: 'stripe',
        },
      });

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        amount: refund.amount / 100,
        currency: refund.currency.toUpperCase(),
        gatewayResponse: refund,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Cancel a payment intent
   * @param {Object} params - Cancellation parameters
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelPayment(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { paymentIntentId, cancellationReason = 'abandoned' } = params;

    try {
      const paymentIntent = await this.client.paymentIntents.cancel(paymentIntentId, {
        cancellation_reason: cancellationReason,
      });

      return {
        success: true,
        paymentIntentId: paymentIntent.id,
        status: paymentIntent.status,
        gatewayResponse: paymentIntent,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Get payment status
   * @param {Object} params - Status check parameters
   * @returns {Promise<Object>} Payment status
   */
  async getPaymentStatus(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { paymentIntentId } = params;

    try {
      const paymentIntent = await this.client.paymentIntents.retrieve(paymentIntentId);

      return {
        success: true,
        paymentIntentId: paymentIntent.id,
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency.toUpperCase(),
        paymentMethod: paymentIntent.payment_method,
        gatewayResponse: paymentIntent,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Validate webhook signature
   * @param {Object} params - Webhook validation parameters
   * @returns {Promise<Object>} Validated webhook event
   */
  async validateWebhook(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { payload, signature, secret } = params;
    const webhookSecret = secret || this.webhookSecret;

    if (!webhookSecret) {
      throw new Error('Webhook secret not configured');
    }

    try {
      const event = this.client.webhooks.constructEvent(payload, signature, webhookSecret);
      return {
        success: true,
        event,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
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
      'payment_intent.succeeded': async (evt) => ({
        type: 'payment_succeeded',
        paymentIntentId: evt.data.object.id,
        amount: evt.data.object.amount / 100,
        currency: evt.data.object.currency.toUpperCase(),
        metadata: evt.data.object.metadata,
      }),
      'payment_intent.payment_failed': async (evt) => ({
        type: 'payment_failed',
        paymentIntentId: evt.data.object.id,
        error: evt.data.object.last_payment_error,
        metadata: evt.data.object.metadata,
      }),
      'payment_intent.canceled': async (evt) => ({
        type: 'payment_canceled',
        paymentIntentId: evt.data.object.id,
        metadata: evt.data.object.metadata,
      }),
      'charge.refunded': async (evt) => ({
        type: 'refund_succeeded',
        chargeId: evt.data.object.id,
        refundId: evt.data.object.refunds?.data[0]?.id,
        amount: evt.data.object.amount_refunded / 100,
        currency: evt.data.object.currency.toUpperCase(),
      }),
      'payment_method.attached': async (evt) => ({
        type: 'payment_method_saved',
        paymentMethodId: evt.data.object.id,
        customerId: evt.data.object.customer,
        type: evt.data.object.type,
      }),
    };

    const handler = handlers[event.type];
    if (handler) {
      return await handler(event);
    }

    return {
      type: 'unhandled',
      eventType: event.type,
      data: event.data.object,
    };
  }

  /**
   * Get available payment methods for a country/currency
   * @param {Object} params - Method query parameters
   * @returns {Promise<Array>} Available payment methods
   */
  async getAvailableMethods(params) {
    const { country, currency } = params;

    // Stripe supports many payment methods dynamically
    // This returns a static list based on country
    const countryMethods = {
      US: ['card', 'us_bank_account', 'link', 'apple_pay', 'google_pay', 'cashapp', 'afterpay_clearpay'],
      CA: ['card', 'link', 'apple_pay', 'google_pay'],
      GB: ['card', 'link', 'apple_pay', 'google_pay', 'bacs_debit'],
      EU: ['card', 'link', 'apple_pay', 'google_pay', 'sepa_debit', 'ideal', 'sofort', 'bancontact', 'giropay', 'eps', 'p24', 'blik'],
      AU: ['card', 'link', 'apple_pay', 'google_pay', 'afterpay_clearpay'],
      IN: ['card', 'link', 'upi', 'netbanking'],
      JP: ['card', 'link', 'konbini'],
      SG: ['card', 'link', 'apple_pay', 'google_pay', 'grabpay'],
      HK: ['card', 'link', 'apple_pay', 'google_pay', 'alipay_hk'],
    };

    const region = countryMethods[country] || countryMethods.EU || countryMethods.US;
    const methods = [];

    for (const methodId of region) {
      methods.push({
        id: methodId,
        name: this._getMethodName(methodId),
        type: this._getMethodType(methodId),
        currency: currency || 'USD',
      });
    }

    return methods;
  }

  /**
   * Create a customer
   * @param {Object} params - Customer parameters
   * @returns {Promise<Object>} Customer object
   */
  async createCustomer(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { email, name, phone, metadata = {} } = params;

    try {
      const customer = await this.client.customers.create({
        email,
        name,
        phone,
        metadata: {
          ...metadata,
          provider: 'stripe',
        },
      });

      return {
        success: true,
        customerId: customer.id,
        email: customer.email,
        name: customer.name,
        gatewayResponse: customer,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Save a payment method to customer
   * @param {Object} params - Save method parameters
   * @returns {Promise<Object>} Saved payment method
   */
  async savePaymentMethod(params) {
    if (!this.client) {
      throw new Error('Stripe client not initialized. Provide secret key.');
    }

    const { customerId, paymentMethod } = params;

    try {
      const paymentMethodObj = await this.client.paymentMethods.attach(paymentMethod, {
        customer: customerId,
      });

      return {
        success: true,
        paymentMethodId: paymentMethodObj.id,
        type: paymentMethodObj.type,
        gatewayResponse: paymentMethodObj,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        errorType: error.type,
        gatewayResponse: error.raw,
      };
    }
  }

  /**
   * Get configuration schema
   * @returns {Object} Configuration schema
   */
  static getConfigSchema() {
    return {
      type: 'object',
      properties: {
        secretKey: { type: 'string', description: 'Stripe Secret Key (sk_test_... or sk_live_...)' },
        publishableKey: { type: 'string', description: 'Stripe Publishable Key (pk_test_... or pk_live_...)' },
        webhookSecret: { type: 'string', description: 'Stripe Webhook Signing Secret (whsec_...)' },
        apiVersion: { type: 'string', description: 'Stripe API Version', default: '2023-10-16' },
        maxRetries: { type: 'integer', description: 'Max network retries', default: 2 },
      },
      required: ['secretKey'],
    };
  }

  /**
   * Validate configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Validation result
   */
  static validateConfig(config) {
    const errors = [];

    if (!config.secretKey) {
      errors.push('secretKey is required');
    } else if (!config.secretKey.startsWith('sk_')) {
      errors.push('secretKey must start with sk_');
    }

    if (config.publishableKey && !config.publishableKey.startsWith('pk_')) {
      errors.push('publishableKey must start with pk_');
    }

    if (config.webhookSecret && !config.webhookSecret.startsWith('whsec_')) {
      errors.push('webhookSecret must start with whsec_');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get human-readable method name
   * @private
   */
  _getMethodName(methodId) {
    const names = {
      card: 'Credit/Debit Card',
      us_bank_account: 'US Bank Account (ACH)',
      link: 'Link',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
      cashapp: 'Cash App Pay',
      afterpay_clearpay: 'Afterpay/Clearpay',
      bacs_debit: 'BACS Direct Debit',
      sepa_debit: 'SEPA Direct Debit',
      ideal: 'iDEAL',
      sofort: 'SOFORT',
      bancontact: 'Bancontact',
      giropay: 'Giropay',
      eps: 'EPS',
      p24: 'Przelewy24',
      blik: 'BLIK',
      upi: 'UPI',
      netbanking: 'NetBanking',
      konbini: 'Konbini',
      grabpay: 'GrabPay',
      alipay_hk: 'AlipayHK',
    };
    return names[methodId] || methodId;
  }

  /**
   * Get method type
   * @private
   */
  _getMethodType(methodId) {
    const types = {
      card: 'card',
      us_bank_account: 'bank_transfer',
      link: 'wallet',
      apple_pay: 'wallet',
      google_pay: 'wallet',
      cashapp: 'wallet',
      afterpay_clearpay: 'bnpl',
      bacs_debit: 'bank_transfer',
      sepa_debit: 'bank_transfer',
      ideal: 'bank_transfer',
      sofort: 'bank_transfer',
      bancontact: 'bank_transfer',
      giropay: 'bank_transfer',
      eps: 'bank_transfer',
      p24: 'bank_transfer',
      blik: 'bank_transfer',
      upi: 'bank_transfer',
      netbanking: 'bank_transfer',
      konbini: 'cash',
      grabpay: 'wallet',
      alipay_hk: 'wallet',
    };
    return types[methodId] || 'other';
  }
}

module.exports = StripeProvider;