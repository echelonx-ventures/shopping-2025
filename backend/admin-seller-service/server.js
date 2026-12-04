// Admin/Seller Service for AI-Powered E-Commerce Platform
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

const app = express();
const PORT = process.env.PORT || 3011;
const SERVICE_NAME = 'admin-seller-service';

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

// Get dashboard statistics
// Platform-wide revenue and user counts: admins only
app.get('/dashboard', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const stats = {};

    // Get user counts by type
    const userCounts = await db.queryAll(
      'SELECT user_type, COUNT(*) as count FROM users GROUP BY user_type'
    );
    stats.userCounts = userCounts;

    // Get order counts by status
    const orderCounts = await db.queryAll(
      'SELECT order_status, COUNT(*) as count FROM orders GROUP BY order_status'
    );
    stats.orderCounts = orderCounts;

    // Get total revenue
    const revenueResult = await db.queryOne(
      "SELECT SUM(total_amount) as total_revenue FROM orders WHERE order_status IN ('confirmed', 'processing', 'shipped', 'delivered')"
    );
    stats.totalRevenue = revenueResult?.total_revenue || 0;

    // Get total orders
    const orderCountResult = await db.queryOne(
      'SELECT COUNT(*) as total_orders FROM orders'
    );
    stats.totalOrders = orderCountResult?.total_orders || 0;

    // Get total products
    const productCountResult = await db.queryOne(
      'SELECT COUNT(*) as total_products FROM products WHERE is_active = TRUE'
    );
    stats.totalProducts = productCountResult?.total_products || 0;

    // Get monthly revenue (last 6 months)
    const monthlyRevenue = await db.queryAll(`
      SELECT
        DATE_FORMAT(created_at, '%Y-%m') as month,
        SUM(total_amount) as revenue
      FROM orders
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
        AND order_status IN ('confirmed', 'processing', 'shipped', 'delivered')
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month DESC
    `);
    stats.monthlyRevenue = monthlyRevenue;

    res.json(stats);
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all sellers
app.get('/sellers', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const sellers = await db.queryAll(`
      SELECT s.*, u.email, u.first_name, u.last_name, u.phone
      FROM sellers s
      JOIN users u ON s.user_id = u.user_id
      ORDER BY s.created_at DESC
    `);

    res.json(sellers);
  } catch (error) {
    console.error('Get sellers error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get seller by ID
app.get('/sellers/:seller_id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const sellers = await db.queryAll(`
      SELECT s.*, u.email, u.first_name, u.last_name, u.phone
      FROM sellers s
      JOIN users u ON s.user_id = u.user_id
      WHERE s.seller_id = ?
    `, [req.params.seller_id]);

    if (sellers.length === 0) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    // Get seller's products
    const products = await db.queryAll(
      'SELECT prod_id, name, price, stock_quantity, rating FROM products WHERE seller_id = ? AND is_deleted = FALSE ORDER BY created_at DESC',
      [req.params.seller_id]
    );

    const totalSalesResult = await db.queryOne(`
      SELECT SUM(oi.total_price) as total_sales, COUNT(DISTINCT o.order_id) as total_orders
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.order_id
      JOIN products p ON oi.prod_id = p.prod_id
      WHERE p.seller_id = ?
    `, [req.params.seller_id]);

    const seller = {
      ...sellers[0],
      products,
      total_sales: totalSalesResult?.total_sales || 0,
      total_orders: totalSalesResult?.total_orders || 0
    };

    res.json(seller);
  } catch (error) {
    console.error('Get seller by ID error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update seller status (approve/reject)
app.put('/sellers/:seller_id/status', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { status } = req.body; // 'pending', 'verified', 'rejected'

    if (!['pending', 'verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const result = await db.query(
      'UPDATE sellers SET verification_status = ?, updated_at = CURRENT_TIMESTAMP WHERE seller_id = ?',
      [status, req.params.seller_id]
    );

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    // If approved, also activate the user account
    if (status === 'verified') {
      const seller = await db.queryOne(
        'SELECT user_id FROM sellers WHERE seller_id = ?',
        [req.params.seller_id]
      );

      if (seller) {
        // A verified seller gets the seller role (customers only; admins keep theirs)
        await db.query(
          "UPDATE users SET is_active = TRUE, user_type = IF(user_type = 'customer', 'seller', user_type) WHERE user_id = ?",
          [seller.user_id]
        );
      }
    }

    res.json({ message: 'Seller status updated successfully' });
  } catch (error) {
    console.error('Update seller status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get seller products (for seller view)
app.get('/seller/products', authenticateToken, async (req, res) => {
  try {
    // Check if user is a seller
    const sellers = await db.queryAll(
      'SELECT seller_id FROM sellers WHERE user_id = ? AND verification_status = "verified"',
      [req.user.user_id]
    );

    if (sellers.length === 0) {
      return res.status(403).json({ message: 'You must be an approved seller to access this resource' });
    }

    const sellerId = sellers[0].seller_id;

    const products = await db.queryAll(`
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.cat_id
      WHERE p.seller_id = ?
      ORDER BY p.created_at DESC
    `, [sellerId]);

    res.json(products);
  } catch (error) {
    console.error('Get seller products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create product (for sellers)
app.post('/seller/products', authenticateToken, async (req, res) => {
  try {
    // Check if user is a seller
    const sellers = await db.queryAll(
      'SELECT seller_id FROM sellers WHERE user_id = ? AND verification_status = "verified"',
      [req.user.user_id]
    );

    if (sellers.length === 0) {
      return res.status(403).json({ message: 'You must be an approved seller to create products' });
    }

    const sellerId = sellers[0].seller_id;
    const {
      name,
      description,
      price,
      stock_quantity,
      category_id,
      short_description,
      sale_price,
      cost_price,
      sku,
      min_stock_level,
      weight,
      dimensions,
      brand,
      model,
      color,
      size,
      material,
      is_featured
    } = req.body;

    // Validate required fields
    if (!name || !price || !category_id) {
      return res.status(400).json({ message: 'Name, price, and category are required' });
    }

    // Generate slug
    const slug = name.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
      .trim('-'); // Remove leading/trailing hyphens

    // Check if SKU is unique
    if (sku) {
      const existingProducts = await db.queryAll('SELECT prod_id FROM products WHERE sku = ?', [sku]);
      if (existingProducts.length > 0) {
        return res.status(409).json({ message: 'SKU already exists' });
      }
    }

    // Insert product
    const result = await db.query(`
      INSERT INTO products (
        name, slug, description, short_description, price, sale_price, cost_price,
        sku, stock_quantity, min_stock_level, weight, dimensions, brand, model,
        color, size, material, category_id, seller_id, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      name, slug, description, short_description, parseFloat(price),
      sale_price ? parseFloat(sale_price) : null,
      cost_price ? parseFloat(cost_price) : null,
      sku || null, parseInt(stock_quantity) || 0, parseInt(min_stock_level) || 0,
      weight ? parseFloat(weight) : null, dimensions || null, brand || null,
      model || null, color || null, size || null, material || null,
      category_id, sellerId, is_featured || false
    ]);

    // Insert into inventory
    await db.query(
      'INSERT INTO product_inventory (prod_id, seller_id, stock_quantity, min_stock_level) VALUES (?, ?, ?, ?)',
      [result.insertId, sellerId, parseInt(stock_quantity) || 0, parseInt(min_stock_level) || 0]
    );

    res.status(201).json({
      message: 'Product created successfully',
      prod_id: result.insertId
    });
  } catch (error) {
    console.error('Create seller product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get seller orders
app.get('/seller/orders', authenticateToken, async (req, res) => {
  try {
    // Check if user is a seller
    const sellers = await db.queryAll(
      'SELECT seller_id FROM sellers WHERE user_id = ? AND verification_status = "verified"',
      [req.user.user_id]
    );

    if (sellers.length === 0) {
      return res.status(403).json({ message: 'You must be an approved seller to access orders' });
    }

    const sellerId = sellers[0].seller_id;

    // Get products belonging to this seller
    const products = await db.queryAll(
      'SELECT prod_id FROM products WHERE seller_id = ?',
      [sellerId]
    );

    if (products.length === 0) {
      return res.json([]);
    }

    const productIds = products.map(p => p.prod_id);
    const placeholders = productIds.map(() => '?').join(',');

    // Get orders that contain these products
    const orderItems = await db.queryAll(`
      SELECT DISTINCT oi.order_id
      FROM order_items oi
      JOIN products p ON oi.prod_id = p.prod_id
      WHERE p.seller_id = ?
    `, [sellerId]);

    if (orderItems.length === 0) {
      return res.json([]);
    }

    const orderIds = orderItems.map(oi => oi.order_id);
    const orderPlaceholders = orderIds.map(() => '?').join(',');

    // Get full order details
    const orders = await db.queryAll(`
      SELECT o.order_id, o.order_number, o.order_status, o.payment_status,
             o.total_amount, o.created_at, o.updated_at,
             u.first_name, u.last_name, u.email,
             sa.address_line1 as shipping_address, sa.city as shipping_city,
             sa.state as shipping_state, sa.country as shipping_country, sa.postal_code as shipping_postal
      FROM orders o
      JOIN users u ON o.user_id = u.user_id
      LEFT JOIN user_addresses sa ON o.shipping_address_id = sa.addr_id
      WHERE o.order_id IN (${orderPlaceholders})
      ORDER BY o.created_at DESC
    `, orderIds);

    res.json(orders);
  } catch (error) {
    console.error('Get seller orders error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all support tickets
app.get('/support-tickets', authenticateToken, requireRole(['admin', 'support']), async (req, res) => {
  try {
    const tickets = await db.queryAll(`
      SELECT st.*, u.first_name, u.last_name, u.email,
             a.first_name as assigned_first_name, a.last_name as assigned_last_name
      FROM support_tickets st
      JOIN users u ON st.user_id = u.user_id
      LEFT JOIN users a ON st.assigned_to = a.user_id
      ORDER BY st.created_at DESC
    `);

    res.json(tickets);
  } catch (error) {
    console.error('Get support tickets error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Assign support ticket
app.put('/support-tickets/:ticket_id/assign', authenticateToken, requireRole(['admin', 'support']), async (req, res) => {
  try {
    const { assigned_to } = req.body;

    const result = await db.query(
      'UPDATE support_tickets SET assigned_to = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?',
      [assigned_to, req.params.ticket_id]
    );

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    res.json({ message: 'Ticket assigned successfully' });
  } catch (error) {
    console.error('Assign ticket error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update support ticket status
app.put('/support-tickets/:ticket_id/status', authenticateToken, requireRole(['admin', 'support']), async (req, res) => {
  try {
    const { status, resolution_details } = req.body;

    const validStatuses = ['open', 'in_progress', 'resolved', 'closed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const result = await db.query(
      'UPDATE support_tickets SET status = ?, resolution_details = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?',
      [status, resolution_details || null, req.params.ticket_id]
    );

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    res.json({ message: 'Ticket status updated successfully' });
  } catch (error) {
    console.error('Update ticket status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all reviews
app.get('/reviews', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const reviews = await db.queryAll(`
      SELECT r.*, u.first_name, u.last_name, u.email, p.name as product_name
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      JOIN products p ON r.prod_id = p.prod_id
      ORDER BY r.created_at DESC
    `);

    res.json(reviews);
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update review status (approve/reject)
app.put('/reviews/:review_id/status', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { is_approved } = req.body;

    if (typeof is_approved !== 'boolean') {
      return res.status(400).json({ message: 'is_approved must be a boolean' });
    }

    const result = await db.query(
      'UPDATE reviews SET is_approved = ?, updated_at = CURRENT_TIMESTAMP WHERE review_id = ?',
      [is_approved, req.params.review_id]
    );

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }

    res.json({ message: 'Review status updated successfully' });
  } catch (error) {
    console.error('Update review status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Admin/Seller Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Admin/Seller Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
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

// Export app and initialization function for testing
module.exports = app;
module.exports.initializeService = initializeService;
module.exports.shutdownService = shutdownService;

// Allow setting db for testing
module.exports.__setDb = (database) => {
  db = database;
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Admin/Seller Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}