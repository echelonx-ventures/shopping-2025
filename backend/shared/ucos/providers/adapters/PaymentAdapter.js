/**
 * Payment Provider Adapters
 *
 * Unified interface for payment providers: Stripe, PayPal, Razorpay, COD, etc.
 */

const crypto = require('crypto');

/**
 * Base Payment Adapter Interface
 */
class PaymentAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  /**
   * Initialize the adapter with configuration
   * @param {Object} config - Provider configuration
   * @returns {Promise<void>}
   */
  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Create a payment intent/order
   * @param {Object} params - Payment parameters
   * @returns {Promise<Object>} Payment intent result
   */
  async createPayment(params) {
    throw new Error('createPayment not implemented');
  }

  /**
   * Confirm a payment
   * @param {Object} params - Confirmation parameters
   * @returns {Promise<Object>} Confirmation result
   */
  async confirmPayment(params) {
    throw new Error('confirmPayment not implemented');
  }

  /**
   * Capture a payment
   * @param {Object} params - Capture parameters
   * @returns {Promise<Object>} Capture result
   */
  async capturePayment(params) {
    throw new Error('capturePayment not implemented');
  }

  /**
   * Refund a payment
   * @param {Object} params - Refund parameters
   * @returns {Promise<Object>} Refund result
   */
  async refundPayment(params) {
    throw new Error('refundPayment not implemented');
  }

  /**
   * Get payment status
   * @param {string} paymentId - Payment identifier
   * @returns {Promise<Object>} Payment status
   */
  async getPaymentStatus(paymentId) {
    throw new Error('getPaymentStatus not implemented');
  }

  /**
   * List payment methods for a customer
   * @param {string} customerId - Customer identifier
   * @returns {Promise<Object[]>} Payment methods
   */
  async listPaymentMethods(customerId) {
    throw new Error('listPaymentMethods not implemented');
  }

  /**
   * Create a customer
   * @param {Object} params - Customer parameters
   * @returns {Promise<Object>} Customer result
   */
  async createCustomer(params) {
    throw new Error('createCustomer not implemented');
  }

  /**
   * Handle webhook event
   * @param {Object} event - Webhook event
   * @returns {Promise<Object>} Processing result
   */
  async handleWebhook(event) {
    throw new Error('handleWebhook not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  /**
   * Shutdown
   * @returns {Promise<void>}
   */
  async shutdown() {
    this.initialized = false;
  }

  /**
   * Generate idempotency key
   * @returns {string}
   */
  _generateIdempotencyKey() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Validate required parameters
   * @param {Object} params - Parameters to validate
   * @param {string[]} required - Required fields
   */
  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }
}

/**
 * Stripe Payment Adapter
 */
class StripePaymentAdapter extends PaymentAdapter {
  constructor() {
    super();
    this.stripe = null;
  }

  async initialize(config) {
    await super.initialize(config);

    // Dynamic import to avoid requiring stripe if not used
    const Stripe = require('stripe');
    this.stripe = new Stripe(config.secretKey, {
      apiVersion: config.apiVersion || '2023-10-16',
      maxNetworkRetries: config.maxRetries || 3,
      timeout: config.timeout || 30000
    });
  }

  async createPayment(params) {
    this._validateParams(params, ['amount', 'currency']);

    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: params.amount,
      currency: params.currency.toLowerCase(),
      customer: params.customerId,
      payment_method: params.paymentMethodId,
      payment_method_types: params.paymentMethodTypes || ['card'],
      confirm: params.confirm !== false,
      capture_method: params.captureMethod || 'automatic',
      setup_future_usage: params.setupFutureUsage,
      metadata: params.metadata || {},
      description: params.description,
      receipt_email: params.receiptEmail,
      shipping: params.shipping,
      idempotency_key: params.idempotencyKey || this._generateIdempotencyKey()
    });

    return {
      id: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      nextAction: paymentIntent.next_action,
      createdAt: new Date(paymentIntent.created * 1000).toISOString()
    };
  }

  async confirmPayment(params) {
    this._validateParams(params, ['paymentIntentId']);

    const paymentIntent = await this.stripe.paymentIntents.confirm(params.paymentIntentId, {
      payment_method: params.paymentMethodId,
      return_url: params.returnUrl,
      idempotency_key: params.idempotencyKey || this._generateIdempotencyKey()
    });

    return {
      id: paymentIntent.id,
      status: paymentIntent.status,
      nextAction: paymentIntent.next_action
    };
  }

  async capturePayment(params) {
    this._validateParams(params, ['paymentIntentId']);

    const paymentIntent = await this.stripe.paymentIntents.capture(params.paymentIntentId, {
      amount_to_capture: params.amount,
      idempotency_key: params.idempotencyKey || this._generateIdempotencyKey()
    });

    return {
      id: paymentIntent.id,
      status: paymentIntent.status,
      amountCaptured: paymentIntent.amount_capturable
    };
  }

  async refundPayment(params) {
    this._validateParams(params, ['paymentIntentId']);

    const refund = await this.stripe.refunds.create({
      payment_intent: params.paymentIntentId,
      amount: params.amount,
      reason: params.reason || 'requested_by_customer',
      metadata: params.metadata || {},
      idempotency_key: params.idempotencyKey || this._generateIdempotencyKey()
    });

    return {
      id: refund.id,
      status: refund.status,
      amount: refund.amount,
      createdAt: new Date(refund.created * 1000).toISOString()
    };
  }

  async getPaymentStatus(paymentId) {
    const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentId);

    return {
      id: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      amountReceived: paymentIntent.amount_received,
      currency: paymentIntent.currency,
      customer: paymentIntent.customer,
      paymentMethod: paymentIntent.payment_method,
      createdAt: new Date(paymentIntent.created * 1000).toISOString()
    };
  }

  async listPaymentMethods(customerId) {
    this._validateParams({ customerId }, ['customerId']);

    const methods = await this.stripe.paymentMethods.list({
      customer: customerId,
      type: 'card'
    });

    return methods.data.map(pm => ({
      id: pm.id,
      type: pm.type,
      card: pm.card ? {
        brand: pm.card.brand,
        last4: pm.card.last4,
        expMonth: pm.card.exp_month,
        expYear: pm.card.exp_year
      } : null,
      createdAt: new Date(pm.created * 1000).toISOString()
    }));
  }

  async createCustomer(params) {
    const customer = await this.stripe.customers.create({
      email: params.email,
      name: params.name,
      phone: params.phone,
      metadata: params.metadata || {},
      description: params.description
    });

    return {
      id: customer.id,
      email: customer.email,
      name: customer.name,
      createdAt: new Date(customer.created * 1000).toISOString()
    };
  }

  async handleWebhook(event) {
    const sig = event.headers['stripe-signature'];
    let stripeEvent;

    try {
      stripeEvent = this.stripe.webhooks.constructEvent(
        event.body,
        sig,
        this.config.webhookSecret
      );
    } catch (err) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }

    return {
      type: stripeEvent.type,
      data: stripeEvent.data.object,
      processed: true
    };
  }
}

/**
 * PayPal Payment Adapter
 */
class PayPalPaymentAdapter extends PaymentAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);

    const { Client, Environment } = require('@paypal/checkout-server-sdk');

    const environment = config.environment === 'live'
      ? new Environment.Live(config.clientId, config.clientSecret)
      : new Environment.Sandbox(config.clientId, config.clientSecret);

    this.client = new Client(environment);
  }

  async createPayment(params) {
    this._validateParams(params, ['amount', 'currency']);

    const { OrdersController } = require('@paypal/checkout-server-sdk');

    const request = {
      intent: params.intent || 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: params.currency.toUpperCase(),
          value: (params.amount / 100).toFixed(2)
        },
        description: params.description,
        custom_id: params.metadata?.orderId,
        shipping: params.shipping
      }],
      application_context: {
        return_url: params.returnUrl,
        cancel_url: params.cancelUrl,
        brand_name: params.brandName || 'EasyShop',
        landing_page: 'BILLING',
        user_action: 'PAY_NOW'
      }
    };

    const response = await this.client.execute(new OrdersController().createOrder(request));

    return {
      id: response.result.id,
      status: response.result.status,
      links: response.result.links,
      createdAt: new Date().toISOString()
    };
  }

  async confirmPayment(params) {
    this._validateParams(params, ['orderId']);

    const { OrdersController } = require('@paypal/checkout-server-sdk');

    const response = await this.client.execute(
      new OrdersController().captureOrder(params.orderId)
    );

    return {
      id: response.result.id,
      status: response.result.status,
      captureId: response.result.purchase_units[0]?.payments?.captures[0]?.id
    };
  }

  async capturePayment(params) {
    return this.confirmPayment(params);
  }

  async refundPayment(params) {
    this._validateParams(params, ['captureId']);

    const { PaymentsController } = require('@paypal/checkout-server-sdk');

    const request = {
      amount: {
        currency_code: params.currency || 'USD',
        value: (params.amount / 100).toFixed(2)
      },
      note_to_payer: params.reason
    };

    const response = await this.client.execute(
      new PaymentsController().refundCapturedPayment(params.captureId, request)
    );

    return {
      id: response.result.id,
      status: response.result.status,
      amount: response.result.amount.value * 100,
      createdAt: new Date().toISOString()
    };
  }

  async getPaymentStatus(paymentId) {
    const { OrdersController } = require('@paypal/checkout-server-sdk');

    const response = await this.client.execute(
      new OrdersController().getOrder(paymentId)
    );

    return {
      id: response.result.id,
      status: response.result.status,
      intent: response.result.intent,
      purchaseUnits: response.result.purchase_units
    };
  }

  async handleWebhook(event) {
    // PayPal webhook verification
    const webhookId = this.config.webhookId;
    // Verification would go here

    return {
      type: event.resource_type + '.' + event.event_type,
      data: event.resource,
      processed: true
    };
  }
}

/**
 * Razorpay Payment Adapter
 */
class RazorpayPaymentAdapter extends PaymentAdapter {
  constructor() {
    super();
    this.razorpay = null;
  }

  async initialize(config) {
    await super.initialize(config);

    const Razorpay = require('razorpay');
    this.razorpay = new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret
    });
  }

  async createPayment(params) {
    this._validateParams(params, ['amount', 'currency']);

    const order = await this.razorpay.orders.create({
      amount: params.amount,
      currency: params.currency.toUpperCase(),
      receipt: params.receipt || `rcpt_${Date.now()}`,
      notes: params.metadata || {},
      partial_payment: params.partialPayment || false
    });

    return {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      status: order.status,
      receipt: order.receipt,
      createdAt: new Date(order.created_at * 1000).toISOString()
    };
  }

  async confirmPayment(params) {
    // Razorpay confirms on frontend, verify signature on backend
    this._validateParams(params, ['orderId', 'paymentId', 'signature']);

    const crypto = require('crypto');
    const expectedSignature = crypto
      .createHmac('sha256', this.config.keySecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest('hex');

    if (expectedSignature !== params.signature) {
      throw new Error('Invalid payment signature');
    }

    const payment = await this.razorpay.payments.fetch(params.paymentId);

    return {
      id: payment.id,
      orderId: payment.order_id,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.method
    };
  }

  async capturePayment(params) {
    this._validateParams(params, ['paymentId']);

    const payment = await this.razorpay.payments.capture(params.paymentId, params.amount);

    return {
      id: payment.id,
      status: payment.status,
      amount: payment.amount
    };
  }

  async refundPayment(params) {
    this._validateParams(params, ['paymentId']);

    const refund = await this.razorpay.payments.refund(params.paymentId, {
      amount: params.amount,
      notes: params.metadata || {}
    });

    return {
      id: refund.id,
      status: refund.status,
      amount: refund.amount,
      createdAt: new Date().toISOString()
    };
  }

  async getPaymentStatus(paymentId) {
    const payment = await this.razorpay.payments.fetch(paymentId);

    return {
      id: payment.id,
      orderId: payment.order_id,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.method,
      captured: payment.captured,
      createdAt: new Date(payment.created_at * 1000).toISOString()
    };
  }

  async handleWebhook(event) {
    const crypto = require('crypto');
    const signature = event.headers['x-razorpay-signature'];
    const expectedSignature = crypto
      .createHmac('sha256', this.config.webhookSecret)
      .update(JSON.stringify(event.body))
      .digest('hex');

    if (signature !== expectedSignature) {
      throw new Error('Invalid webhook signature');
    }

    return {
      type: event.event,
      data: event.payload,
      processed: true
    };
  }
}

/**
 * COD (Cash on Delivery) Payment Adapter
 */
class CODPaymentAdapter extends PaymentAdapter {
  async createPayment(params) {
    this._validateParams(params, ['amount', 'currency']);

    const paymentId = `cod_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    return {
      id: paymentId,
      status: 'pending',
      amount: params.amount,
      currency: params.currency,
      method: 'cash_on_delivery',
      instructions: 'Payment will be collected on delivery',
      createdAt: new Date().toISOString()
    };
  }

  async confirmPayment(params) {
    return {
      id: params.paymentId,
      status: 'confirmed',
      message: 'COD payment confirmed, will be collected on delivery'
    };
  }

  async capturePayment(params) {
    return {
      id: params.paymentId,
      status: 'captured',
      message: 'Payment collected on delivery'
    };
  }

  async refundPayment(params) {
    return {
      id: params.paymentId,
      status: 'refunded',
      message: 'COD refund processed as store credit or bank transfer'
    };
  }

  async getPaymentStatus(paymentId) {
    return {
      id: paymentId,
      status: 'pending',
      method: 'cash_on_delivery'
    };
  }
}

/**
 * Bank Transfer Payment Adapter
 */
class BankTransferPaymentAdapter extends PaymentAdapter {
  async initialize(config) {
    await super.initialize(config);
    this.bankDetails = config.bankDetails || {};
  }

  async createPayment(params) {
    this._validateParams(params, ['amount', 'currency']);

    const paymentId = `bt_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
    const reference = `REF${Date.now()}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    return {
      id: paymentId,
      reference,
      status: 'pending',
      amount: params.amount,
      currency: params.currency,
      method: 'bank_transfer',
      bankDetails: this.bankDetails,
      instructions: `Transfer ${params.amount / 100} ${params.currency} to the account below with reference: ${reference}`,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString()
    };
  }

  async confirmPayment(params) {
    return {
      id: params.paymentId,
      status: 'confirmed',
      message: 'Bank transfer confirmed, awaiting funds'
    };
  }

  async getPaymentStatus(paymentId) {
    return {
      id: paymentId,
      status: 'pending',
      method: 'bank_transfer'
    };
  }
}

// Export all adapters
module.exports = {
  PaymentAdapter,
  StripePaymentAdapter,
  PayPalPaymentAdapter,
  RazorpayPaymentAdapter,
  CODPaymentAdapter,
  BankTransferPaymentAdapter
};