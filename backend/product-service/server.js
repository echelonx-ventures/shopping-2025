// Product Service for AI-Powered E-Commerce Platform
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
const PORT = process.env.PORT || 3002;
const SERVICE_NAME = 'product-service';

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

// For public routes: true when the request carries a valid admin token
const isAdminRequest = (req) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return false;
  try {
    return jwt.verify(token, process.env.JWT_SECRET).user_type === 'admin';
  } catch {
    return false;
  }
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

// Generate slug from product name
const generateSlug = (name) => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .trim('-'); // Remove leading/trailing hyphens
};

// Slugs are unique in the products table; add -2, -3, ... when the name is taken
const uniqueSlug = async (name, excludeProdId = null) => {
  const base = generateSlug(name) || 'product';
  let candidate = base;
  for (let n = 2; n < 1000; n += 1) {
    const taken = await db.queryOne(
      'SELECT prod_id FROM products WHERE slug = ? AND (? IS NULL OR prod_id <> ?)',
      [candidate, excludeProdId, excludeProdId]
    );
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
  }
  return `${base}-${Date.now()}`;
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

// Health check endpoint (must be before /:prod_id catch-all route)
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Product Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Product Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Get all products (with optional filters)
app.get('/', async (req, res) => {
  try {
    const {
      category_id,
      min_price,
      max_price,
      search,
      sort_by = 'created_at',
      order = 'DESC',
      page = 1,
      limit = 20
    } = req.query;

    // Admins can list deactivated products too (admin portal), never deleted ones
    const activeFilter = req.query.include_inactive === 'true' && isAdminRequest(req)
      ? 'p.is_deleted = FALSE'
      : 'p.is_active = TRUE AND p.is_deleted = FALSE';
    let query = `SELECT p.*, c.name as category_name,
      (SELECT image_url FROM product_images WHERE prod_id = p.prod_id AND is_primary = TRUE LIMIT 1) as primary_image
      FROM products p LEFT JOIN categories c ON p.category_id = c.cat_id WHERE ${activeFilter}`;
    const params = [];
    // Filter conditions, shared by the list query and its count query
    let filterSql = '';

    // Add category filter
    if (category_id) {
      filterSql += ' AND p.category_id = ?';
      params.push(category_id);
    }

    // Add price range filter
    if (min_price) {
      filterSql += ' AND p.price >= ?';
      params.push(parseFloat(min_price));
    }
    if (max_price) {
      filterSql += ' AND p.price <= ?';
      params.push(parseFloat(max_price));
    }

    // Add search filter
    if (search) {
      filterSql += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.short_description LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    // Add sorting
    const validSortFields = ['name', 'price', 'rating', 'created_at', 'updated_at'];
    const validOrder = ['ASC', 'DESC'];

    if (!validSortFields.includes(sort_by)) {
      return res.status(400).json({ message: 'Invalid sort field' });
    }
    if (!validOrder.includes(order.toUpperCase())) {
      return res.status(400).json({ message: 'Invalid order value' });
    }

    query += filterSql;
    query += ` ORDER BY p.${sort_by} ${order}`;

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const products = await db.queryAll(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) as total FROM products p WHERE ${activeFilter}${filterSql}`;
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params
    const countResult = await db.queryOne(countQuery, countParams);
    const total = countResult.total;

    res.json({
      products,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_items: total,
        items_per_page: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint (must be before /:prod_id to avoid route conflict)
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Product Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Product Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// ---------------------------------------------------------------------------
// Categories (public list; admin create/update/delete)
// ---------------------------------------------------------------------------
const slugify = (text) => String(text).toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

app.get('/categories', async (req, res) => {
  try {
    const includeInactive = req.query.include_inactive === 'true';
    const categories = await db.queryAll(
      `SELECT c.cat_id, c.name, c.slug, c.description, c.image_url, c.parent_cat_id, c.is_active,
       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.cat_id AND p.is_deleted = FALSE) AS product_count
       FROM categories c ${includeInactive ? '' : 'WHERE c.is_active = TRUE'}
       ORDER BY c.name`
    );
    res.json({ categories });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/categories', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { name, description, image_url, parent_cat_id } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }
    const slug = slugify(name);
    const existing = await db.queryOne('SELECT cat_id FROM categories WHERE slug = ?', [slug]);
    if (existing) {
      return res.status(409).json({ message: 'A category with this name already exists' });
    }
    const result = await db.query(
      'INSERT INTO categories (name, slug, description, image_url, parent_cat_id, level) VALUES (?, ?, ?, ?, ?, ?)',
      [String(name).trim(), slug, description || null, image_url || null, parent_cat_id || null, parent_cat_id ? 1 : 0]
    );
    const category = await db.queryOne('SELECT * FROM categories WHERE cat_id = ?', [result.insertId]);
    res.status(201).json({ category });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/categories/:cat_id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { name, description, image_url, is_active } = req.body;
    const updates = [];
    const values = [];
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ message: 'Category name cannot be empty' });
      updates.push('name = ?', 'slug = ?');
      values.push(String(name).trim(), slugify(name));
    }
    if (description !== undefined) { updates.push('description = ?'); values.push(description || null); }
    if (image_url !== undefined) { updates.push('image_url = ?'); values.push(image_url || null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(!!is_active); }
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }
    values.push(req.params.cat_id);
    const result = await db.query(`UPDATE categories SET ${updates.join(', ')} WHERE cat_id = ?`, values);
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Category not found' });
    }
    const category = await db.queryOne('SELECT * FROM categories WHERE cat_id = ?', [req.params.cat_id]);
    res.json({ category });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'A category with this name already exists' });
    }
    console.error('Update category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Deactivates rather than deletes, so products keep their category
app.delete('/categories/:cat_id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const result = await db.query('UPDATE categories SET is_active = FALSE WHERE cat_id = ?', [req.params.cat_id]);
    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json({ message: 'Category deactivated' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Fixed paths must be declared before '/:prod_id', which would otherwise match
// them as a product id (e.g. GET /featured looked up product "featured").
// Get products by seller
app.get('/seller/:seller_id', authenticateToken, async (req, res) => {
  try {
    const seller_id = req.params.seller_id;
    const isOwnProducts = req.user && req.user.user_id == seller_id;
    const isAdmin = req.user && req.user.user_type === 'admin';

    // Only allow accessing own products or if admin
    if (!isOwnProducts && !isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const products = await db.queryAll(
      `SELECT p.*, c.name as category_name FROM products p
       LEFT JOIN categories c ON p.category_id = c.cat_id
       WHERE p.seller_id = ? AND p.is_deleted = FALSE
       ORDER BY p.created_at DESC`,
      [seller_id]
    );

    res.json(products);
  } catch (error) {
    console.error('Get seller products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get featured products
app.get('/featured', async (req, res) => {
  try {
    const products = await db.queryAll(
      `SELECT p.*, c.name as category_name,
       (SELECT image_url FROM product_images WHERE prod_id = p.prod_id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.cat_id
       WHERE p.is_active = TRUE AND p.is_deleted = FALSE AND p.is_featured = TRUE
       ORDER BY p.created_at DESC LIMIT 10`
    );

    res.json(products);
  } catch (error) {
    console.error('Get featured products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get products by category
app.get('/category/:cat_id', async (req, res) => {
  try {
    const cat_id = req.params.cat_id;
    const products = await db.queryAll(
      `SELECT p.*, c.name as category_name FROM products p
       LEFT JOIN categories c ON p.category_id = c.cat_id
       WHERE p.category_id = ? AND p.is_active = TRUE AND p.is_deleted = FALSE
       ORDER BY p.created_at DESC`,
      [cat_id]
    );

    res.json(products);
  } catch (error) {
    console.error('Get products by category error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get product by ID
app.get('/:prod_id', async (req, res) => {
  try {
    const product = await db.queryOne(
      `SELECT p.*, c.name as category_name,
       (SELECT image_url FROM product_images WHERE prod_id = p.prod_id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.cat_id
       WHERE p.prod_id = ? AND p.is_active = TRUE AND p.is_deleted = FALSE`,
      [req.params.prod_id]
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Also get product images
    const images = await db.queryAll(
      'SELECT image_url, alt_text, is_primary FROM product_images WHERE prod_id = ? ORDER BY sort_order',
      [req.params.prod_id]
    );

    const productWithImages = { ...product, images };

    // Increment view count
    await db.query(
      'INSERT INTO product_analytics (prod_id, date_recorded, views_count) VALUES (?, CURDATE(), 1) ON DUPLICATE KEY UPDATE views_count = views_count + 1',
      [req.params.prod_id]
    );

    res.json(productWithImages);
  } catch (error) {
    console.error('Get product by ID error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create new product (seller/admin only)
app.post('/', authenticateToken, requireRole(['seller', 'admin']), async (req, res) => {
  try {
    const {
      name,
      description,
      short_description,
      price,
      sale_price,
      cost_price,
      sku,
      stock_quantity,
      min_stock_level,
      weight,
      dimensions,
      brand,
      model,
      color,
      size,
      material,
      category_id,
      is_featured,
      image_url
    } = req.body;

    // Validate required fields
    if (!name || !price) {
      return res.status(400).json({ message: 'Name and price are required' });
    }

    // Generate slug
    const slug = await uniqueSlug(name);

    // Check if SKU is unique
    if (sku) {
      const existingProducts = await db.queryOne('SELECT prod_id FROM products WHERE sku = ?', [sku]);
      if (existingProducts) {
        return res.status(409).json({ message: 'SKU already exists' });
      }
    }

    // Insert product
    const result = await db.query(
      `INSERT INTO products (
        name, slug, description, short_description, price, sale_price, cost_price,
        sku, stock_quantity, min_stock_level, weight, dimensions, brand, model,
        color, size, material, category_id, seller_id, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name, slug, description, short_description, parseFloat(price),
        sale_price ? parseFloat(sale_price) : null,
        cost_price ? parseFloat(cost_price) : null,
        sku || null, parseInt(stock_quantity) || 0, parseInt(min_stock_level) || 0,
        weight ? parseFloat(weight) : null, dimensions || null, brand || null,
        model || null, color || null, size || null, material || null,
        category_id || null, req.user.user_id, is_featured || false
      ]
    );

    // Per-seller inventory row (references sellers.seller_id, not the user id).
    // Products added by the store itself (admins without a seller profile) keep
    // their stock on products.stock_quantity only.
    const sellerProfile = await db.queryOne('SELECT seller_id FROM sellers WHERE user_id = ?', [req.user.user_id]);
    if (sellerProfile) {
      await db.query(
        'INSERT INTO product_inventory (prod_id, seller_id, stock_quantity, min_stock_level) VALUES (?, ?, ?, ?)',
        [result.insertId, sellerProfile.seller_id, parseInt(stock_quantity) || 0, parseInt(min_stock_level) || 0]
      );
    }

    if (image_url) {
      await db.query(
        'INSERT INTO product_images (prod_id, image_url, alt_text, is_primary) VALUES (?, ?, ?, TRUE)',
        [result.insertId, image_url, name]
      );
    }

    res.status(201).json({
      message: 'Product created successfully',
      prod_id: result.insertId
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update product (seller/admin only)
app.put('/:prod_id', authenticateToken, requireRole(['seller', 'admin']), async (req, res) => {
  try {
    const prod_id = req.params.prod_id;

    // Check if product belongs to user or user is admin
    const product = await db.queryOne(
      'SELECT seller_id FROM products WHERE prod_id = ?',
      [prod_id]
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (req.user.user_type !== 'admin' && product.seller_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied. You can only update your own products.' });
    }

    const {
      name,
      description,
      short_description,
      price,
      sale_price,
      cost_price,
      sku,
      stock_quantity,
      min_stock_level,
      weight,
      dimensions,
      brand,
      model,
      color,
      size,
      material,
      category_id,
      is_active,
      is_featured,
      image_url
    } = req.body;

    // Generate new slug if name changed
    let slug = null;
    if (name) {
      slug = await uniqueSlug(name, prod_id);
    }

    // Update product
    const result = await db.query(
      `UPDATE products SET
        name = COALESCE(?, name),
        slug = COALESCE(?, slug),
        description = COALESCE(?, description),
        short_description = COALESCE(?, short_description),
        price = COALESCE(?, price),
        sale_price = COALESCE(?, sale_price),
        cost_price = COALESCE(?, cost_price),
        sku = COALESCE(?, sku),
        stock_quantity = COALESCE(?, stock_quantity),
        min_stock_level = COALESCE(?, min_stock_level),
        weight = COALESCE(?, weight),
        dimensions = COALESCE(?, dimensions),
        brand = COALESCE(?, brand),
        model = COALESCE(?, model),
        color = COALESCE(?, color),
        size = COALESCE(?, size),
        material = COALESCE(?, material),
        category_id = COALESCE(?, category_id),
        is_active = COALESCE(?, is_active),
        is_featured = COALESCE(?, is_featured)
        WHERE prod_id = ?`,
      [
        name || null, slug, description || null, short_description || null,
        price ? parseFloat(price) : null, sale_price ? parseFloat(sale_price) : null,
        cost_price ? parseFloat(cost_price) : null, sku || null,
        stock_quantity !== undefined ? parseInt(stock_quantity) : null,
        min_stock_level !== undefined ? parseInt(min_stock_level) : null,
        weight ? parseFloat(weight) : null, dimensions || null,
        brand || null, model || null, color || null, size || null,
        material || null, category_id || null,
        // mysql2 rejects undefined bind values; null keeps the current value
        is_active === undefined ? null : !!is_active,
        is_featured === undefined ? null : !!is_featured,
        prod_id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Update inventory
    await db.query(
      'UPDATE product_inventory SET stock_quantity = COALESCE(?, stock_quantity), min_stock_level = COALESCE(?, min_stock_level) WHERE prod_id = ?',
      [stock_quantity !== undefined ? parseInt(stock_quantity) : null,
       min_stock_level !== undefined ? parseInt(min_stock_level) : null,
       prod_id]
    );

    // Replace the primary image when a new URL is given ('' removes it)
    if (image_url !== undefined) {
      await db.query('DELETE FROM product_images WHERE prod_id = ? AND is_primary = TRUE', [prod_id]);
      if (image_url) {
        await db.query(
          'INSERT INTO product_images (prod_id, image_url, alt_text, is_primary) VALUES (?, ?, ?, TRUE)',
          [prod_id, image_url, name || null]
        );
      }
    }

    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete product (mark as deleted) - seller/admin only
app.delete('/:prod_id', authenticateToken, requireRole(['seller', 'admin']), async (req, res) => {
  try {
    const prod_id = req.params.prod_id;

    // Check if product belongs to user or user is admin
    const product = await db.queryOne(
      'SELECT seller_id FROM products WHERE prod_id = ?',
      [prod_id]
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (req.user.user_type !== 'admin' && product.seller_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied. You can only delete your own products.' });
    }

    // Mark as deleted instead of physically deleting
    const result = await db.query(
      'UPDATE products SET is_deleted = TRUE WHERE prod_id = ?',
      [prod_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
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
        console.log(`Product Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}