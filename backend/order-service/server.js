// Order Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js, and MySQL
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');
const integrations = require('../shared/integrations');

// Payment providers whose payment flow the platform completes. A provider must
// also be turned on in Admin > Integrations to be accepted for an order.
const ORDERABLE_PAYMENT_PROVIDERS = ['cod'];

const app = express();
const PORT = process.env.PORT || 3003;
const SERVICE_NAME = 'order-service';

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

// Generate order number using the database function
// Tax and shipping rates from Admin > Store settings (system_config table).
// Defaults match admin-config-service and the storefront's checkout summary.
const STORE_RATE_DEFAULTS = {
  'tax.enable_tax': true,
  'tax.tax_rate': 0.08,
  'shipping.enable_free_shipping': true,
  'shipping.free_shipping_min_amount': 100,
  'shipping.enable_flat_rate': true,
  'shipping.flat_rate_cost': 9.99,
};

const getStoreRates = async () => {
  const rates = { ...STORE_RATE_DEFAULTS };
  try {
    const keys = Object.keys(STORE_RATE_DEFAULTS);
    const rows = await db.queryAll(
      `SELECT setting_key, setting_value FROM system_config WHERE active = TRUE AND setting_key IN (${keys.map(() => '?').join(', ')})`,
      keys
    );
    for (const { setting_key, setting_value } of rows) {
      const fallback = STORE_RATE_DEFAULTS[setting_key];
      if (typeof fallback === 'boolean') {
        rates[setting_key] = setting_value === 'true' || setting_value === '1';
      } else if (Number.isFinite(Number(setting_value))) {
        rates[setting_key] = Number(setting_value);
      }
    }
  } catch (error) {
    console.error('Failed to read store rates, using defaults:', error.message);
  }
  return rates;
};

const generateOrderNumber = async () => {
  try {
    const result = await db.queryOne('SELECT generate_order_number() as order_number');
    return result.order_number;
  } catch (error) {
    console.error('Error generating order number:', error);
    // Fallback: generate a simple order number
    const date = new Date();
    const dateString = date.getFullYear().toString() +
                      (date.getMonth() + 1).toString().padStart(2, '0') +
                      date.getDate().toString().padStart(2, '0');
    return `ORD${dateString}${Math.floor(100000 + Math.random() * 900000)}`;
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

    console.log(`[${SERVICE_NAME}] Service initialized successfully`);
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

// Create new order
app.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      billing_address_id,
      shipping_address_id,
      shipping_address,
      items,
      payment_method,
      coupon_code
    } = req.body;

    // Checkout sends the delivery address itself; it is saved to the customer's
    // addresses inside the order transaction below.
    const newAddress = !shipping_address_id && shipping_address && typeof shipping_address === 'object'
      ? {
        address_line1: String(shipping_address.address_line1 || '').trim(),
        address_line2: String(shipping_address.address_line2 || '').trim() || null,
        city: String(shipping_address.city || '').trim(),
        state: String(shipping_address.state || '').trim(),
        postal_code: String(shipping_address.postal_code || '').trim(),
        country: String(shipping_address.country || '').trim(),
      }
      : null;
    if (newAddress && ['address_line1', 'city', 'state', 'postal_code', 'country'].some((k) => !newAddress[k])) {
      return res.status(400).json({ message: 'Shipping address is incomplete' });
    }

    // Validate required fields
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order items are required' });
    }

    // Verify user has the addresses
    if (billing_address_id) {
      const billingAddr = await db.queryOne(
        'SELECT addr_id FROM user_addresses WHERE addr_id = ? AND user_id = ?',
        [billing_address_id, req.user.user_id]
      );
      if (!billingAddr) {
        return res.status(400).json({ message: 'Invalid billing address' });
      }
    }

    if (shipping_address_id) {
      const shippingAddr = await db.queryOne(
        'SELECT addr_id FROM user_addresses WHERE addr_id = ? AND user_id = ?',
        [shipping_address_id, req.user.user_id]
      );
      if (!shippingAddr) {
        return res.status(400).json({ message: 'Invalid shipping address' });
      }
    }

    // Get product details and calculate totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const { prod_id, quantity } = item;

      if (quantity <= 0) {
        return res.status(400).json({ message: 'Quantity must be greater than 0' });
      }

      // Check product exists and get details
      const product = await db.queryOne(
        'SELECT prod_id, name, price, sale_price, stock_quantity FROM products WHERE prod_id = ? AND is_active = TRUE AND is_deleted = FALSE',
        [prod_id]
      );

      if (!product) {
        return res.status(400).json({ message: `Product with ID ${prod_id} not found` });
      }

      // Check stock
      if (product.stock_quantity < quantity) {
        return res.status(400).json({ message: `Insufficient stock for ${product.name}` });
      }

      // Charge the sale price when there is one (as the product page and cart show)
      const listPrice = Number(product.price);
      const salePrice = Number(product.sale_price);
      const unitPrice = salePrice > 0 && salePrice < listPrice ? salePrice : listPrice;
      const itemTotal = Math.round(unitPrice * quantity * 100) / 100;
      subtotal += itemTotal;

      orderItems.push({
        prod_id,
        quantity,
        unit_price: unitPrice,
        total_price: itemTotal
      });
    }

    // Apply coupon if provided
    let discount_amount = 0;
    let coupon_id = null;
    if (coupon_code) {
      const coupon = await db.queryOne(
        `SELECT coupon_id, discount_type, discount_value, minimum_order_amount, maximum_discount_amount,
         usage_limit, used_count FROM coupons WHERE code = ? AND is_active = TRUE
         AND start_date <= CURDATE() AND end_date >= CURDATE()`,
        [coupon_code]
      );

      if (!coupon) {
        return res.status(400).json({ message: 'Invalid or expired coupon' });
      }

      // Check minimum order amount
      if (subtotal < coupon.minimum_order_amount) {
        return res.status(400).json({ message: 'Order amount does not meet minimum for coupon' });
      }

      // Check usage limit
      if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
        return res.status(400).json({ message: 'Coupon usage limit reached' });
      }

      // Calculate discount
      if (coupon.discount_type === 'percentage') {
        discount_amount = (subtotal * coupon.discount_value) / 100;
        if (coupon.maximum_discount_amount && discount_amount > coupon.maximum_discount_amount) {
          discount_amount = coupon.maximum_discount_amount;
        }
      } else if (coupon.discount_type === 'fixed_amount') {
        discount_amount = Math.min(coupon.discount_value, subtotal);
      }

      coupon_id = coupon.coupon_id;
    }

    // Calculate totals
    const rates = await getStoreRates();
    const round2 = (n) => Math.round(n * 100) / 100;
    const tax_amount = round2(rates['tax.enable_tax'] ? subtotal * rates['tax.tax_rate'] : 0);
    const freeShipping = rates['shipping.enable_free_shipping'] && subtotal >= rates['shipping.free_shipping_min_amount'];
    const shipping_cost = freeShipping || !rates['shipping.enable_flat_rate'] ? 0 : rates['shipping.flat_rate_cost'];
    const total_amount = round2(subtotal + tax_amount + shipping_cost - discount_amount);

    // The payment method must be active in Admin > Integrations and within its limits
    const activePayments = await integrations.getActive(db, 'payment');
    const paymentProvider = activePayments.find((p) => p.provider === payment_method);
    if (!paymentProvider || !ORDERABLE_PAYMENT_PROVIDERS.includes(payment_method)) {
      return res.status(400).json({ message: 'This payment method is not available. Please choose another.' });
    }
    if (payment_method === 'cod') {
      const limit = Number(paymentProvider.config.max_order_amount) || 0;
      if (limit && total_amount > limit) {
        return res.status(400).json({ message: `Cash on delivery is available for orders up to $${limit}.` });
      }
    }

    // Generate order number
    const order_number = await generateOrderNumber();

    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      let shippingAddressId = shipping_address_id || null;
      if (newAddress) {
        const [addrResult] = await conn.query(
          'INSERT INTO user_addresses (user_id, address_line1, address_line2, city, state, postal_code, country) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [req.user.user_id, newAddress.address_line1, newAddress.address_line2, newAddress.city,
            newAddress.state, newAddress.postal_code, newAddress.country]
        );
        shippingAddressId = addrResult.insertId;
      }

      // Insert order (raw connection: query() resolves to [result, fields])
      const [orderResult] = await conn.query(
        `INSERT INTO orders (
          order_number, user_id, billing_address_id, shipping_address_id,
          subtotal, tax_amount, shipping_cost, discount_amount, total_amount, payment_method
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          order_number, req.user.user_id, billing_address_id || null,
          shippingAddressId, subtotal, tax_amount,
          shipping_cost, discount_amount, total_amount, payment_method || null
        ]
      );

      const order_id = orderResult.insertId;

      // Insert order items
      for (const item of orderItems) {
        await conn.query(
          'INSERT INTO order_items (order_id, prod_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
          [order_id, item.prod_id, item.quantity, item.unit_price, item.total_price]
        );

        // Reduce the product's stock (checked above and shown in the shop)
        await conn.query(
          'UPDATE products SET stock_quantity = GREATEST(stock_quantity - ?, 0) WHERE prod_id = ?',
          [item.quantity, item.prod_id]
        );

        // Per-seller inventory, when the product has one
        await conn.query(
          'UPDATE product_inventory SET stock_quantity = stock_quantity - ? WHERE prod_id = ? AND seller_id = (SELECT seller_id FROM products WHERE prod_id = ?)',
          [item.quantity, item.prod_id, item.prod_id]
        );
      }

      // Update coupon usage if applicable
      if (coupon_id) {
        await conn.query(
          'UPDATE coupons SET used_count = used_count + 1 WHERE coupon_id = ?',
          [coupon_id]
        );

        await conn.query(
          'INSERT INTO coupon_usage (coupon_id, user_id, order_id) VALUES (?, ?, ?)',
          [coupon_id, req.user.user_id, order_id]
        );
      }

      // Clear user's cart
      await conn.query(
        'DELETE FROM cart WHERE user_id = ?',
        [req.user.user_id]
      );

      await conn.commit();

      res.status(201).json({
        message: 'Order created successfully',
        order_id,
        order_number,
        total_amount
      });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint (must stay above '/:order_id', which requires auth)
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Order Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Order Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Get user's orders
app.get('/my-orders', authenticateToken, async (req, res) => {
  try {
    const orders = await db.queryAll(
      `SELECT o.order_id, o.order_number, o.order_status, o.payment_status, o.total_amount,
       o.created_at, o.updated_at,
       (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) as item_count
       FROM orders o
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.user_id]
    );

    res.json(orders);
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get order by ID
app.get('/:order_id', authenticateToken, async (req, res) => {
  try {
    const order = await db.queryOne(
      `SELECT o.*, u.first_name, u.last_name, u.email,
       ba.address_line1 as billing_address_line1, ba.city as billing_city,
       ba.state as billing_state, ba.country as billing_country, ba.postal_code as billing_postal_code,
       sa.address_line1 as shipping_address_line1, sa.city as shipping_city,
       sa.state as shipping_state, sa.country as shipping_country, sa.postal_code as shipping_postal_code
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.user_id
       LEFT JOIN user_addresses ba ON o.billing_address_id = ba.addr_id
       LEFT JOIN user_addresses sa ON o.shipping_address_id = sa.addr_id
       WHERE o.order_id = ? AND (o.user_id = ? OR ? = 'admin')`,
      [req.params.order_id, req.user.user_id, req.user.user_type]
    );

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Get order items
    const items = await db.queryAll(
      `SELECT oi.*, p.name as product_name, p.slug as product_slug,
       (SELECT image_url FROM product_images WHERE prod_id = oi.prod_id AND is_primary = TRUE LIMIT 1) as product_image
       FROM order_items oi
       LEFT JOIN products p ON oi.prod_id = p.prod_id
       WHERE oi.order_id = ?
       ORDER BY oi.created_at`,
      [req.params.order_id]
    );

    // Get payments for this order
    const payments = await db.queryAll(
      'SELECT payment_id, amount, payment_method, payment_status, transaction_id, created_at FROM payments WHERE order_id = ? ORDER BY created_at',
      [req.params.order_id]
    );

    res.json({
      ...order,
      items,
      payments
    });
  } catch (error) {
    console.error('Get order by ID error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update order status (admin/seller only)
app.put('/:order_id/status', authenticateToken, requireRole(['admin', 'seller']), async (req, res) => {
  try {
    const { order_status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];

    if (!validStatuses.includes(order_status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const result = await db.query(
      'UPDATE orders SET order_status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
      [order_status, req.params.order_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json({ message: 'Order status updated successfully' });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all orders (admin only)
app.get('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const {
      status,
      user_id,
      date_from,
      date_to,
      page = 1,
      limit = 20
    } = req.query;

    let query = `SELECT o.order_id, o.order_number, o.order_status, o.payment_status,
                 o.total_amount, o.created_at, u.first_name, u.last_name, u.email
                 FROM orders o
                 LEFT JOIN users u ON o.user_id = u.user_id WHERE 1=1`;
    const params = [];

    if (status) {
      query += ' AND o.order_status = ?';
      params.push(status);
    }

    if (user_id) {
      query += ' AND o.user_id = ?';
      params.push(user_id);
    }

    if (date_from) {
      query += ' AND o.created_at >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND o.created_at <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY o.created_at DESC';

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const orders = await db.queryAll(query, params);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM orders o WHERE 1=1';
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params
    if (status) {
      countQuery += ' AND o.order_status = ?';
    }
    if (user_id) {
      countQuery += ' AND o.user_id = ?';
    }
    if (date_from) {
      countQuery += ' AND o.created_at >= ?';
    }
    if (date_to) {
      countQuery += ' AND o.created_at <= ?';
    }

    const countResult = await db.queryOne(countQuery, countParams);
    const total = countResult.total;

    res.json({
      orders,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_items: total,
        items_per_page: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Cancel order
app.put('/:order_id/cancel', authenticateToken, async (req, res) => {
  try {
    // Check if order belongs to user or user is admin
    const order = await db.queryOne(
      'SELECT order_id, order_status FROM orders WHERE order_id = ? AND user_id = ?',
      [req.params.order_id, req.user.user_id]
    );

    if (!order) {
      // Check if user is admin
      if (req.user.user_type !== 'admin') {
        return res.status(404).json({ message: 'Order not found' });
      }
    } else {
      // Check if order can be cancelled (not already shipped/delivered)
      if (['shipped', 'delivered'].includes(order.order_status)) {
        return res.status(400).json({ message: 'Cannot cancel order that has been shipped or delivered' });
      }
    }

    const result = await db.query(
      'UPDATE orders SET order_status = "cancelled", updated_at = CURRENT_TIMESTAMP WHERE order_id = ?',
      [req.params.order_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Cancel order error:', error);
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
        console.log(`Order Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}