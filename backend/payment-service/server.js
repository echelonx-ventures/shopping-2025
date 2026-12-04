// Payment Service for AI-Powered E-Commerce Platform with Real Payment Gateway Integration
// Built with Node.js, Express.js, and MySQL
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

// Import provider factory and providers
const {
  providerFactory,
  StripeProvider,
  PayPalProvider,
  RazorpayProvider,
  CODProvider
} = require('./providers');

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');

const app = express();
const PORT = process.env.PORT || 3004;
const SERVICE_NAME = 'payment-service';

// Initialize providers with environment configuration
const initializeProviders = () => {
  // Stripe
  if (process.env.STRIPE_SECRET_KEY) {
    providerFactory.createProvider('stripe', {
      secretKey: process.env.STRIPE_SECRET_KEY,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
      apiVersion: process.env.STRIPE_API_VERSION || '2023-10-16',
    });
  }

  // PayPal
  if (process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET) {
    providerFactory.createProvider('paypal', {
      clientId: process.env.PAYPAL_CLIENT_ID,
      clientSecret: process.env.PAYPAL_CLIENT_SECRET,
      mode: process.env.PAYPAL_MODE || 'sandbox',
      webhookSecret: process.env.PAYPAL_WEBHOOK_SECRET,
      brandName: process.env.PAYPAL_BRAND_NAME || 'E-Commerce Platform',
    });
  }

  // Razorpay
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    providerFactory.createProvider('razorpay', {
      keyId: process.env.RAZORPAY_KEY_ID,
      keySecret: process.env.RAZORPAY_KEY_SECRET,
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    });
  }

  // COD
  providerFactory.createProvider('cod', {
    maxAmount: parseInt(process.env.COD_MAX_AMOUNT) || 50000,
    fee: parseFloat(process.env.COD_FEE) || 0,
    feeType: process.env.COD_FEE_TYPE || 'fixed',
    allowedCountries: (process.env.COD_ALLOWED_COUNTRIES || 'IN,PK,BD,LK,NP,AE,SA,EG,QA,KW,BH,OM').split(','),
    allowedCurrencies: (process.env.COD_ALLOWED_CURRENCIES || 'INR,USD,EUR,GBP,AED,SAR,EGP,PKR,BDT,LKR,NPR').split(','),
    requirePhoneVerification: process.env.COD_REQUIRE_PHONE_VERIFICATION !== 'false',
    requireAddressVerification: process.env.COD_REQUIRE_ADDRESS_VERIFICATION !== 'false',
  });
};

// Middleware
app.use(helmet());

// Enable CORS for specified origins
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      'https://easyshop.echelonxventures.org',
      'https://www.easyshop.echelonxventures.org',
      'https://api.easyshop.echelonxventures.org',
      'http://localhost:3000',
      'http://localhost:3001',
      'capacitor://localhost',
      'ionic://localhost'
    ];

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // Unlisted origin: send no CORS headers (browsers then block cross-site
      // reads) instead of failing the request, so same-origin requests still work
      callback(null, false);
    }
  },
  credentials: true
};
app.use(cors(corsOptions));

app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Database provider (will be initialized on startup)
let db = null;

// JWT middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token is required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Authorization middleware for specific user types
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.user_type)) {
      return res.status(403).json({ message: 'Access denied. Insufficient privileges.' });
    }
    next();
  };
};

// Function to calculate tax based on country
const calculateTax = (amount, countryCode) => {
  // Tax rates by country (simplified for demonstration)
  const taxRates = {
    'US': 0.08, // 8% for US
    'CA': 0.05, // 5% for Canada
    'UK': 0.20, // 20% for UK
    'DE': 0.19, // 19% for Germany
    'FR': 0.20, // 20% for France
    'IN': 0.18, // 18% for India
    'AU': 0.10, // 10% for Australia
    'JP': 0.10, // 10% for Japan
    'default': 0.10 // Default tax rate
  };

  return amount * (taxRates[countryCode] || taxRates.default);
};

/**
 * Get provider for a payment method
 * @param {string} paymentMethod - Payment method ID
 * @param {Object} context - Context (country, currency)
 * @returns {Object} Provider instance
 */
const getProviderForMethod = (paymentMethod, context = {}) => {
  const provider = providerFactory.getProviderForMethod(paymentMethod, context);

  if (!provider) {
    throw new Error(`No provider available for payment method: ${paymentMethod} in ${context.country || 'unknown'} (${context.currency || 'unknown'})`);
  }

  return provider;
};

/**
 * Process payment using the appropriate provider
 * @param {Object} params - Payment parameters
 * @returns {Promise<Object>} Payment result
 */
const processPayment = async (params) => {
  const {
    order_id,
    amount,
    payment_method,
    currency = 'USD',
    country = 'US',
    paymentMethodToken,
    metadata = {},
    options = {},
    returnUrl,
    customerId,
  } = params;

  try {
    const provider = getProviderForMethod(payment_method, { country, currency });

    const paymentParams = {
      amount,
      currency,
      paymentMethod: paymentMethodToken || payment_method,
      metadata: {
        ...metadata,
        order_id,
      },
      options,
      returnUrl,
      customerId,
    };

    const result = await provider.createPayment(paymentParams);

    return {
      ...result,
      provider: provider.constructor.providerId,
      providerName: provider.constructor.providerName,
    };
  } catch (error) {
    console.error('Payment processing error:', error);
    return {
      success: false,
      error: error.message,
      provider: null,
    };
  }
};

/**
 * Process refund using the appropriate provider
 * @param {Object} params - Refund parameters
 * @returns {Promise<Object>} Refund result
 */
const processRefund = async (params) => {
  const {
    payment_id,
    amount,
    currency,
    transaction_id,
    provider: providerId,
    reason,
  } = params;

  try {
    let provider;

    if (providerId && providerFactory.providerClasses.has(providerId)) {
      provider = providerFactory.getProvider(providerId);
    } else {
      // Try to determine provider from transaction ID pattern
      if (transaction_id?.startsWith('pi_')) {
        provider = providerFactory.getProvider('stripe');
      } else if (transaction_id?.startsWith('pay_')) {
        provider = providerFactory.getProvider('razorpay');
      } else if (transaction_id?.startsWith('COD-')) {
        provider = providerFactory.getProvider('cod');
      } else {
        provider = providerFactory.getProvider('paypal');
      }
    }

    if (!provider) {
      throw new Error('Could not determine payment provider');
    }

    const result = await provider.processRefund({
      paymentIntentId: transaction_id,
      amount,
      currency,
      reason,
    });

    return {
      ...result,
      provider: provider.constructor.providerId,
    };
  } catch (error) {
    console.error('Refund processing error:', error);
    return {
      success: false,
      error: error.message,
      provider: null,
    };
  }
};

// ============================================
// SERVICE INITIALIZATION
// ============================================

/**
 * Initialize service providers (database, cache, etc.)
 */
async function initializeService() {
  console.log(`[${SERVICE_NAME}] Starting service initialization...`);

  try {
    // Initialize providers through shared infrastructure
    const providers = await initializeServiceProviders({
      serviceName: SERVICE_NAME,
      requiredProviders: ['mysql'],
      customConfigs: {
        mysql: {
          host: process.env.DB_HOST || 'localhost',
          port: parseInt(process.env.DB_PORT) || 3306,
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: process.env.DB_NAME || 'ecommerce_platform',
          connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
          queueLimit: 0,
          waitForConnections: true,
          connectTimeout: 10000,
          ssl: process.env.DB_SSL === 'true',
          timezone: process.env.DB_TIMEZONE || 'UTC',
          multipleStatements: false,
          dateStrings: true,
          supportBigNumbers: true,
          bigNumberStrings: true,
        }
      }
    });

    // Get database provider
    db = getRequiredProvider('mysql');

    // Initialize payment providers
    initializeProviders();

    console.log(`[${SERVICE_NAME}] Service initialized successfully`);
    console.log(`Available providers: ${providerFactory.getRegisteredProviderIds().join(', ')}`);
    return providers;
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Failed to initialize service:`, error);
    throw error;
  }
}

/**
 * Graceful shutdown
 */
async function shutdownService() {
  console.log(`[${SERVICE_NAME}] Shutting down...`);
  try {
    await shutdownServiceProviders();
    console.log(`[${SERVICE_NAME}] Shutdown complete`);
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Shutdown error:`, error);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  await shutdownService();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await shutdownService();
  process.exit(0);
});

// ============================================
// ROUTES
// ============================================

// Health check endpoint (must be before /:payment_id catch-all route)
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Payment Service',
      timestamp: new Date().toISOString(),
      providers: {
        ...health,
        payment_gateways: providerFactory.getRegisteredProviderIds()
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Payment Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Process payment for an order
app.post('/process', authenticateToken, async (req, res) => {
  try {
    const {
      order_id,
      payment_method,
      currency = 'USD',
      country = 'US',
      save_payment_method = false,
      payment_method_token,
      return_url,
      customer_id,
    } = req.body;

    // Validate required fields
    if (!order_id || !payment_method) {
      return res.status(400).json({ message: 'Order ID and payment method are required' });
    }

    // Verify order exists and belongs to user
    const orders = await db.queryAll(
      'SELECT order_id, user_id, total_amount, payment_status, currency as order_currency FROM orders WHERE order_id = ?',
      [order_id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (order.user_id != req.user.user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. You can only pay for your own orders.' });
    }

    if (order.payment_status !== 'pending') {
      return res.status(400).json({ message: 'Payment already processed for this order' });
    }

    // Update currency if different
    if (currency !== order.order_currency) {
      await db.query(
        'UPDATE orders SET currency = ? WHERE order_id = ?',
        [currency, order_id]
      );
    }

    // Process payment using provider system
    const paymentResult = await processPayment({
      order_id,
      amount: order.total_amount,
      payment_method,
      currency,
      country,
      paymentMethodToken: payment_method_token,
      returnUrl: return_url,
      customerId: customer_id,
      metadata: {
        user_id: req.user.user_id,
        user_type: req.user.user_type,
      },
    });

    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      if (paymentResult.success) {
        // Update order payment status
        await conn.query(
          'UPDATE orders SET payment_status = "paid", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
          [order_id]
        );

        // Insert payment record
        await conn.query(
          `INSERT INTO payments (
            order_id, amount, payment_method, payment_gateway, transaction_id,
            payment_status, currency, gateway_response
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            order_id,
            order.total_amount,
            payment_method,
            paymentResult.provider || 'stripe',
            paymentResult.paymentIntentId || paymentResult.transaction_id,
            'completed',
            currency,
            JSON.stringify(paymentResult.gatewayResponse || { status: 'succeeded' })
          ]
        );

        await conn.commit();

        res.json({
          message: 'Payment processed successfully',
          payment_id: paymentResult.paymentIntentId || paymentResult.transaction_id,
          payment_status: 'completed',
          client_secret: paymentResult.clientSecret,
          approval_url: paymentResult.approvalUrl,
          provider: paymentResult.provider,
          gateway_response: paymentResult.gatewayResponse,
        });
      } else {
        // Update order payment status to failed
        await conn.query(
          'UPDATE orders SET payment_status = "failed", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
          [order_id]
        );

        // Insert failed payment record
        await conn.query(
          `INSERT INTO payments (
            order_id, amount, payment_method, payment_gateway, payment_status, currency
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [order_id, order.total_amount, payment_method, paymentResult.provider || 'unknown', 'failed', currency]
        );

        await conn.commit();

        res.status(400).json({
          message: paymentResult.error || 'Payment failed',
          payment_status: 'failed',
          provider: paymentResult.provider,
          gateway_response: paymentResult.gatewayResponse,
        });
      }
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Confirm payment (for providers that require confirmation)
app.post('/confirm', authenticateToken, async (req, res) => {
  try {
    const {
      payment_intent_id,
      payment_method,
      payment_method_token,
      return_url,
    } = req.body;

    if (!payment_intent_id || !payment_method) {
      return res.status(400).json({ message: 'Payment intent ID and payment method are required' });
    }

    // Get payment record to determine provider
    const payments = await db.queryAll(
      'SELECT payment_id, payment_gateway, transaction_id, currency FROM payments WHERE transaction_id = ?',
      [payment_intent_id]
    );

    if (payments.length === 0) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const payment = payments[0];
    const provider = providerFactory.getProvider(payment.payment_gateway);

    if (!provider) {
      return res.status(400).json({ message: `Provider ${payment.payment_gateway} not configured` });
    }

    const result = await provider.confirmPayment({
      paymentIntentId: payment_intent_id,
      paymentMethod: payment_method_token || payment_method,
      returnUrl: return_url,
    });

    if (result.success) {
      // Update payment record
      await db.query(
        'UPDATE payments SET payment_status = "completed", gateway_response = ? WHERE transaction_id = ?',
        [JSON.stringify(result.gatewayResponse), payment_intent_id]
      );

      // Update order status
      await db.query(
        'UPDATE orders SET payment_status = "paid", updated_at = CURRENT_TIMESTAMP WHERE order_id = (SELECT order_id FROM payments WHERE transaction_id = ?)',
        [payment_intent_id]
      );
    }

    res.json({
      success: result.success,
      payment_intent_id: result.paymentIntentId,
      status: result.status,
      message: result.success ? 'Payment confirmed successfully' : result.error,
      gateway_response: result.gatewayResponse,
    });
  } catch (error) {
    console.error('Confirm payment error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get payment history for user
app.get('/history', authenticateToken, async (req, res) => {
  try {
    const payments = await db.queryAll(
      `SELECT p.*, o.order_number, o.total_amount as order_total
       FROM payments p
       JOIN orders o ON p.order_id = o.order_id
       WHERE o.user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.user_id]
    );

    res.json(payments);
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get payment by ID
app.get('/:payment_id', authenticateToken, async (req, res) => {
  try {
    const payments = await db.queryAll(
      `SELECT p.*, o.order_number, o.total_amount as order_total,
       u.email as user_email, u.first_name, u.last_name
       FROM payments p
       JOIN orders o ON p.order_id = o.order_id
       JOIN users u ON o.user_id = u.user_id
       WHERE p.payment_id = ? AND (o.user_id = ? OR ? = 'admin')`,
      [req.params.payment_id, req.user.user_id, req.user.user_type]
    );

    if (payments.length === 0) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    res.json(payments[0]);
  } catch (error) {
    console.error('Get payment by ID error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Refund payment (admin only)
app.post('/refund', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { payment_id, refund_amount, reason = 'General refund' } = req.body;

    // Validate required fields
    if (!payment_id) {
      return res.status(400).json({ message: 'Payment ID is required' });
    }

    // Get payment details
    const payments = await db.queryAll(
      'SELECT payment_id, order_id, amount, payment_status, transaction_id, currency, payment_gateway FROM payments WHERE payment_id = ?',
      [payment_id]
    );

    if (payments.length === 0) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const payment = payments[0];

    if (payment.payment_status !== 'completed') {
      return res.status(400).json({ message: 'Can only refund completed payments' });
    }

    // Check if already refunded
    if (payment.is_refund) {
      return res.status(400).json({ message: 'Payment already refunded' });
    }

    const actual_refund_amount = refund_amount ? Math.min(parseFloat(refund_amount), payment.amount) : payment.amount;

    // Process refund with payment gateway
    const refundResult = await processRefund({
      payment_id,
      amount: actual_refund_amount,
      currency: payment.currency,
      transaction_id: payment.transaction_id,
      provider: payment.payment_gateway,
      reason,
    });

    if (refundResult.success) {
      // Update payment record with refund info
      await db.query(
        `UPDATE payments
         SET is_refund = TRUE, refund_transaction_id = ?, refund_amount = ?,
             refunded_at = CURRENT_TIMESTAMP, refund_reason = ?
         WHERE payment_id = ?`,
        [refundResult.refundId || refundResult.refundTransactionId || `ref_${Date.now()}`, actual_refund_amount, reason, payment_id]
      );

      // Update order status to refunded
      await db.query(
        'UPDATE orders SET order_status = "refunded", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
        [payment.order_id]
      );

      res.json({
        message: 'Payment refunded successfully',
        refund_transaction_id: refundResult.refundId || refundResult.refundTransactionId,
        refund_amount: actual_refund_amount,
        provider: refundResult.provider,
        gateway_response: refundResult.gatewayResponse,
      });
    } else {
      res.status(400).json({
        message: refundResult.error || 'Refund failed',
        provider: refundResult.provider,
        gateway_response: refundResult.gatewayResponse,
      });
    }
  } catch (error) {
    console.error('Process refund error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all payments (admin only)
app.get('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const {
      status,
      user_id,
      date_from,
      date_to,
      currency,
      provider,
      page = 1,
      limit = 20
    } = req.query;

    let query = `SELECT p.*, o.order_number, o.total_amount as order_total,
                 u.email as user_email, u.first_name, u.last_name
                 FROM payments p
                 JOIN orders o ON p.order_id = o.order_id
                 JOIN users u ON o.user_id = u.user_id
                 WHERE 1=1`;
    const params = [];

    if (status) {
      query += ' AND p.payment_status = ?';
      params.push(status);
    }

    if (user_id) {
      query += ' AND o.user_id = ?';
      params.push(user_id);
    }

    if (date_from) {
      query += ' AND p.created_at >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND p.created_at <= ?';
      params.push(date_to);
    }

    if (currency) {
      query += ' AND p.currency = ?';
      params.push(currency);
    }

    if (provider) {
      query += ' AND p.payment_gateway = ?';
      params.push(provider);
    }

    query += ' ORDER BY p.created_at DESC';

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const payments = await db.queryAll(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) as total FROM payments p
                      JOIN orders o ON p.order_id = o.order_id
                      JOIN users u ON o.user_id = u.user_id
                      WHERE 1=1`;
    const countParams = [...params.slice(0, params.length - 2)];
    if (status) countQuery += ' AND p.payment_status = ?';
    if (user_id) countQuery += ' AND o.user_id = ?';
    if (date_from) countQuery += ' AND p.created_at >= ?';
    if (date_to) countQuery += ' AND p.created_at <= ?';
    if (currency) countQuery += ' AND p.currency = ?';
    if (provider) countQuery += ' AND p.payment_gateway = ?';

    const countResult = await db.queryOne(countQuery, countParams);
    const total = countResult?.total || 0;

    res.json({
      payments,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_items: total,
        items_per_page: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get all payments error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Process webhook from payment gateway
app.post('/webhook', express.raw({type: 'application/json'}), async (req, res) => {
  try {
    const rawBody = req.body.toString();
    const signature = req.headers['stripe-signature'] || req.headers['paypal-transmission-id'] || req.headers['x-razorpay-signature'];

    // Determine provider from headers
    let providerId = 'stripe';
    let provider;

    if (req.headers['paypal-transmission-id']) {
      providerId = 'paypal';
      provider = providerFactory.getProvider('paypal');
    } else if (req.headers['x-razorpay-signature']) {
      providerId = 'razorpay';
      provider = providerFactory.getProvider('razorpay');
    } else {
      provider = providerFactory.getProvider('stripe');
    }

    if (!provider) {
      console.log(`Provider ${providerId} not configured, skipping webhook`);
      return res.json({ received: true, skipped: true });
    }

    // Validate webhook
    const validation = await provider.validateWebhook({
      payload: rawBody,
      signature,
      secret: provider.webhookSecret,
    });

    if (!validation.success) {
      console.error('Webhook validation failed:', validation.error);
      return res.status(400).send(`Webhook Error: ${validation.error}`);
    }

    // Handle webhook event
    const eventResult = await provider.handleWebhook(validation.event);

    // Process event based on type
    if (eventResult.type === 'payment_succeeded' || eventResult.type === 'payment_completed' || eventResult.type === 'payment_captured' || eventResult.type === 'order_paid') {
      // Update payment status in database
      const paymentIntentId = eventResult.paymentIntentId || eventResult.orderId || eventResult.captureId;

      await db.query(
        `UPDATE payments
         SET payment_status = "completed", gateway_response = ?
         WHERE transaction_id = ? OR payment_id = ?`,
        [JSON.stringify(eventResult), paymentIntentId, paymentIntentId]
      );

      // Update order status
      await db.query(
        `UPDATE orders SET payment_status = "paid", updated_at = CURRENT_TIMESTAMP
         WHERE order_id = (SELECT order_id FROM payments WHERE transaction_id = ? OR payment_id = ?)`,
        [paymentIntentId, paymentIntentId]
      );
    } else if (eventResult.type === 'payment_failed') {
      const paymentIntentId = eventResult.paymentIntentId;

      await db.query(
        `UPDATE payments
         SET payment_status = "failed", gateway_response = ?
         WHERE transaction_id = ? OR payment_id = ?`,
        [JSON.stringify(eventResult), paymentIntentId, paymentIntentId]
      );
    } else if (eventResult.type === 'refund_succeeded' || eventResult.type === 'refund_completed' || eventResult.type === 'refund_created') {
      const paymentIntentId = eventResult.paymentIntentId || eventResult.orderId || eventResult.captureId;
      const refundId = eventResult.refundId || eventResult.refundTransactionId;

      await db.query(
        `UPDATE payments
         SET is_refund = TRUE, refund_transaction_id = ?, refunded_at = CURRENT_TIMESTAMP
         WHERE transaction_id = ? OR payment_id = ?`,
        [refundId, paymentIntentId, paymentIntentId]
      );
    }

    res.json({ received: true, processed: eventResult.type });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});

// Get supported payment methods for a country
app.get('/methods/:country_code', async (req, res) => {
  try {
    const country_code = req.params.country_code.toUpperCase();
    const currency = req.query.currency || 'USD';

    // Get available providers for this country/currency
    const providers = providerFactory.getAvailableProviders({
      country: country_code,
      currency
    });

    const allMethods = [];

    for (const provider of providers) {
      const methods = await provider.getAvailableMethods({
        country: country_code,
        currency
      });

      for (const method of methods) {
        allMethods.push({
          ...method,
          provider: provider.constructor.providerId,
          providerName: provider.constructor.providerName,
        });
      }
    }

    res.json({
      country: country_code,
      currency,
      methods: allMethods,
      providers: providers.map(p => ({
        id: p.constructor.providerId,
        name: p.constructor.providerName,
        supportsRefunds: p.constructor.supportsRefunds,
        supportsSavedMethods: p.constructor.supportsSavedMethods,
      })),
    });
  } catch (error) {
    console.error('Get payment methods error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get provider configuration status
app.get('/providers/status', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const validation = providerFactory.validateAllProviders();
    const providers = [];

    for (const [id, ProviderClass] of providerFactory.providerClasses) {
      const config = providerFactory.providers.get(`${id}:{}`)?.config || {};
      providers.push({
        id: ProviderClass.providerId,
        name: ProviderClass.providerName,
        configured: validation[id]?.configured || false,
        valid: validation[id]?.valid || false,
        errors: validation[id]?.errors || [],
        supportedCurrencies: ProviderClass.supportedCurrencies,
        supportedCountries: ProviderClass.supportedCountries,
        supportsRefunds: ProviderClass.supportsRefunds,
        supportsSavedMethods: ProviderClass.supportsSavedMethods,
        configSchema: ProviderClass.getConfigSchema?.(),
      });
    }

    res.json({ providers });
  } catch (error) {
    console.error('Get provider status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get provider configuration schema
app.get('/providers/:provider_id/schema', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_id } = req.params;
    const ProviderClass = providerFactory.providerClasses.get(provider_id.toLowerCase());

    if (!ProviderClass) {
      return res.status(404).json({ message: 'Provider not found' });
    }

    res.json({
      id: ProviderClass.providerId,
      name: ProviderClass.providerName,
      configSchema: ProviderClass.getConfigSchema?.(),
    });
  } catch (error) {
    console.error('Get provider schema error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Export app for testing
module.exports = app;

// Allow test injection of mock database
app.__setDb = (mockDb) => {
  db = mockDb;
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Payment Service is running on port ${PORT}`);
        console.log(`Available providers: ${providerFactory.getRegisteredProviderIds().join(', ')}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}