# Payment Service for AI-Powered E-Commerce Platform with Real Payment Gateway Integration
# Built with Node.js, Express.js, and MySQL

const express = require('express');
const mysql = require('mysql2/promise');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
require('dotenv').config();

// Import payment gateway libraries (using mock implementations for free tier)
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_this_is_a_test_key'); // Replace with actual key in production

const app = express();
const PORT = process.env.PORT || 3004;

// Middleware
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Database connection
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ecommerce_platform',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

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

// Mock payment processor for free tier (in real implementation, use actual gateway)
const processPayment = async (order_id, amount, payment_method, user_country = 'US', currency = 'USD') => {
  try {
    // In a real implementation, this would integrate with actual payment gateways
    // For now, we'll simulate successful payment processing
    const success = Math.random() > 0.1; // 90% success rate in mock
    
    if (success) {
      // In a real implementation, we would call the payment gateway API
      // For example, with Stripe:
      // const paymentIntent = await stripe.paymentIntents.create({
      //   amount: Math.round(amount * 100), // Amount in cents
      //   currency: currency.toLowerCase(),
      //   payment_method: payment_method,
      //   confirm: true,
      //   return_url: `${process.env.FRONTEND_URL}/payment-success`,
      // });
      
      return {
        success: true,
        transaction_id: `txn_${Date.now()}_${Math.floor(Math.random() * 1000000)}`,
        message: 'Payment processed successfully',
        gateway_response: { status: 'succeeded' } // Mock response
      };
    } else {
      return {
        success: false,
        message: 'Payment failed - insufficient funds',
        gateway_response: { status: 'failed' } // Mock response
      };
    }
  } catch (error) {
    console.error('Payment processing error:', error);
    return {
      success: false,
      message: error.message || 'Payment processing failed',
      gateway_response: { status: 'error', error: error.message }
    };
  }
};

// Function to process refund
const processRefund = async (payment_id, refund_amount, gateway_transaction_id) => {
  try {
    // In a real implementation, call the payment gateway refund API
    // For example, with Stripe:
    // const refund = await stripe.refunds.create({
    //   payment_intent: gateway_transaction_id,
    //   amount: Math.round(refund_amount * 100), // Amount in cents
    // });
    
    return {
      success: true,
      refund_transaction_id: `ref_${Date.now()}_${Math.floor(Math.random() * 1000000)}`,
      message: 'Refund processed successfully',
      gateway_response: { status: 'succeeded' } // Mock response
    };
  } catch (error) {
    console.error('Refund processing error:', error);
    return {
      success: false,
      message: error.message || 'Refund processing failed',
      gateway_response: { status: 'error', error: error.message }
    };
  }
};

// Routes

// Process payment for an order
app.post('/process', authenticateToken, async (req, res) => {
  try {
    const { order_id, payment_method, currency = 'USD', country = 'US', save_payment_method = false } = req.body;

    // Validate required fields
    if (!order_id || !payment_method) {
      return res.status(400).json({ message: 'Order ID and payment method are required' });
    }

    // Verify order exists and belongs to user
    const [orders] = await db.execute(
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
      // In a real implementation, convert the amount to the new currency
      // For now, we'll just update the currency
      await db.execute(
        'UPDATE orders SET currency = ? WHERE order_id = ?',
        [currency, order_id]
      );
    }

    // Process payment
    const paymentResult = await processPayment(order_id, order.total_amount, payment_method, country, currency);

    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      if (paymentResult.success) {
        // Update order payment status
        await conn.execute(
          'UPDATE orders SET payment_status = "paid", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
          [order_id]
        );

        // Insert payment record
        await conn.execute(
          `INSERT INTO payments (
            order_id, amount, payment_method, payment_gateway, transaction_id, 
            payment_status, currency, gateway_response
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            order_id, order.total_amount, payment_method, 'stripe_mock', 
            paymentResult.transaction_id, 'completed', currency,
            JSON.stringify(paymentResult.gateway_response)
          ]
        );

        await conn.commit();

        res.json({
          message: paymentResult.message,
          payment_id: paymentResult.transaction_id,
          payment_status: 'completed'
        });
      } else {
        // Update order payment status to failed
        await conn.execute(
          'UPDATE orders SET payment_status = "failed", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
          [order_id]
        );

        // Insert failed payment record
        await conn.execute(
          `INSERT INTO payments (
            order_id, amount, payment_method, payment_gateway, payment_status, currency
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [order_id, order.total_amount, payment_method, 'stripe_mock', 'failed', currency]
        );

        await conn.commit();

        res.status(400).json({
          message: paymentResult.message,
          payment_status: 'failed',
          gateway_response: paymentResult.gateway_response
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

// Get payment history for user
app.get('/history', authenticateToken, async (req, res) => {
  try {
    const [payments] = await db.execute(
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
    const [payments] = await db.execute(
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
    const [payments] = await db.execute(
      'SELECT payment_id, order_id, amount, payment_status, transaction_id, currency FROM payments WHERE payment_id = ?',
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
    const refundResult = await processRefund(payment_id, actual_refund_amount, payment.transaction_id);

    if (refundResult.success) {
      // Update payment record with refund info
      await db.execute(
        `UPDATE payments 
         SET is_refund = TRUE, refund_transaction_id = ?, refund_amount = ?, 
             refunded_at = CURRENT_TIMESTAMP, refund_reason = ?
         WHERE payment_id = ?`,
        [refundResult.refund_transaction_id, actual_refund_amount, reason, payment_id]
      );

      // Update order status to refunded
      await db.execute(
        'UPDATE orders SET order_status = "refunded", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
        [payment.order_id]
      );

      res.json({
        message: 'Payment refunded successfully',
        refund_transaction_id: refundResult.refund_transaction_id,
        refund_amount: actual_refund_amount,
        gateway_response: refundResult.gateway_response
      });
    } else {
      res.status(400).json({
        message: refundResult.message,
        gateway_response: refundResult.gateway_response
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

    query += ' ORDER BY p.created_at DESC';

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [payments] = await db.execute(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) as total FROM payments p
                      JOIN orders o ON p.order_id = o.order_id
                      JOIN users u ON o.user_id = u.user_id
                      WHERE 1=1`;
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params
    if (status) {
      countQuery += ' AND p.payment_status = ?';
    }
    if (user_id) {
      countQuery += ' AND o.user_id = ?';
    }
    if (date_from) {
      countQuery += ' AND p.created_at >= ?';
    }
    if (date_to) {
      countQuery += ' AND p.created_at <= ?';
    }
    if (currency) {
      countQuery += ' AND p.currency = ?';
    }

    const [countResult] = await db.execute(countQuery, countParams);
    const total = countResult[0].total;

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

// Process webhook from payment gateway (for production use)
app.post('/webhook', express.raw({type: 'application/json'}), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    // In real implementation:
    // event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    
    // For mock implementation, we'll log the event
    console.log('Payment webhook received:', req.body.toString());
    
    // Handle the event
    switch (req.body.type) {
      case 'payment_intent.succeeded':
        console.log('Payment succeeded!');
        break;
      case 'payment_intent.payment_failed':
        console.log('Payment failed!');
        break;
      default:
        console.log(`Unhandled event type ${req.body.type}`);
    }

    res.json({received: true});
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});

// Get supported payment methods for a country
app.get('/methods/:country_code', async (req, res) => {
  try {
    const country_code = req.params.country_code.toUpperCase();
    
    // Payment methods by country (simplified)
    const paymentMethods = {
      'US': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['USD', 'EUR', 'GBP'] },
        { id: 'paypal', name: 'PayPal', currencies: ['USD', 'EUR', 'GBP'] },
        { id: 'apple_pay', name: 'Apple Pay', currencies: ['USD'] },
        { id: 'google_pay', name: 'Google Pay', currencies: ['USD'] }
      ],
      'CA': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['CAD', 'USD'] },
        { id: 'paypal', name: 'PayPal', currencies: ['CAD'] }
      ],
      'UK': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['GBP', 'EUR', 'USD'] },
        { id: 'paypal', name: 'PayPal', currencies: ['GBP'] },
        { id: 'apple_pay', name: 'Apple Pay', currencies: ['GBP'] }
      ],
      'IN': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['INR', 'USD'] },
        { id: 'paypal', name: 'PayPal', currencies: ['INR'] },
        { id: 'upi', name: 'UPI', currencies: ['INR'] }
      ],
      'AU': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['AUD', 'USD'] },
        { id: 'paypal', name: 'PayPal', currencies: ['AUD'] },
        { id: 'apple_pay', name: 'Apple Pay', currencies: ['AUD'] }
      ],
      'default': [
        { id: 'card', name: 'Credit/Debit Card', currencies: ['USD', 'EUR', 'GBP'] },
        { id: 'paypal', name: 'PayPal', currencies: ['USD', 'EUR', 'GBP'] }
      ]
    };

    const methods = paymentMethods[country_code] || paymentMethods.default;
    
    res.json({ country: country_code, methods });
  } catch (error) {
    console.error('Get payment methods error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'Payment Service', timestamp: new Date().toISOString() });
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

app.listen(PORT, () => {
  console.log(`Payment Service is running on port ${PORT}`);
});