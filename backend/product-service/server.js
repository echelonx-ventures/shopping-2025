# Product Service for AI-Powered E-Commerce Platform
# Built with Node.js, Express.js, and MySQL

const express = require('express');
const mysql = require('mysql2/promise');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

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

// Generate slug from product name
const generateSlug = (name) => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .trim('-'); // Remove leading/trailing hyphens
};

// Routes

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

    let query = 'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.cat_id WHERE p.is_active = TRUE AND p.is_deleted = FALSE';
    const params = [];

    // Add category filter
    if (category_id) {
      query += ' AND p.category_id = ?';
      params.push(category_id);
    }

    // Add price range filter
    if (min_price) {
      query += ' AND p.price >= ?';
      params.push(parseFloat(min_price));
    }
    if (max_price) {
      query += ' AND p.price <= ?';
      params.push(parseFloat(max_price));
    }

    // Add search filter
    if (search) {
      query += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.short_description LIKE ?)';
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
    
    query += ` ORDER BY p.${sort_by} ${order}`;

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [products] = await db.execute(query, params);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM products p WHERE p.is_active = TRUE AND p.is_deleted = FALSE';
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params
    const [countResult] = await db.execute(countQuery, countParams);
    const total = countResult[0].total;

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

// Get product by ID
app.get('/:prod_id', async (req, res) => {
  try {
    const [products] = await db.execute(
      `SELECT p.*, c.name as category_name, 
       (SELECT image_url FROM product_images WHERE prod_id = p.prod_id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.cat_id 
       WHERE p.prod_id = ? AND p.is_active = TRUE AND p.is_deleted = FALSE`,
      [req.params.prod_id]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Also get product images
    const [images] = await db.execute(
      'SELECT image_url, alt_text, is_primary FROM product_images WHERE prod_id = ? ORDER BY sort_order',
      [req.params.prod_id]
    );

    const product = { ...products[0], images };

    // Increment view count
    await db.execute(
      'INSERT INTO product_analytics (prod_id, date_recorded, views_count) VALUES (?, CURDATE(), 1) ON DUPLICATE KEY UPDATE views_count = views_count + 1',
      [req.params.prod_id]
    );

    res.json(product);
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
      is_featured
    } = req.body;

    // Validate required fields
    if (!name || !price) {
      return res.status(400).json({ message: 'Name and price are required' });
    }

    // Generate slug
    const slug = generateSlug(name);

    // Check if SKU is unique
    if (sku) {
      const [existingProducts] = await db.execute('SELECT prod_id FROM products WHERE sku = ?', [sku]);
      if (existingProducts.length > 0) {
        return res.status(409).json({ message: 'SKU already exists' });
      }
    }

    // Insert product
    const [result] = await db.execute(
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

    // Insert into inventory
    await db.execute(
      'INSERT INTO product_inventory (prod_id, seller_id, stock_quantity, min_stock_level) VALUES (?, ?, ?, ?)',
      [result.insertId, req.user.user_id, parseInt(stock_quantity) || 0, parseInt(min_stock_level) || 0]
    );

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
    const [products] = await db.execute(
      'SELECT seller_id FROM products WHERE prod_id = ?',
      [prod_id]
    );
    
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    if (req.user.user_type !== 'admin' && products[0].seller_id !== req.user.user_id) {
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
      is_featured
    } = req.body;

    // Generate new slug if name changed
    let slug = null;
    if (name) {
      slug = generateSlug(name);
    }

    // Update product
    const [result] = await db.execute(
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
        material || null, category_id || null, is_active, is_featured,
        prod_id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Update inventory
    await db.execute(
      'UPDATE product_inventory SET stock_quantity = COALESCE(?, stock_quantity), min_stock_level = COALESCE(?, min_stock_level) WHERE prod_id = ?',
      [stock_quantity !== undefined ? parseInt(stock_quantity) : null, 
       min_stock_level !== undefined ? parseInt(min_stock_level) : null, 
       prod_id]
    );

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
    const [products] = await db.execute(
      'SELECT seller_id FROM products WHERE prod_id = ?',
      [prod_id]
    );
    
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    if (req.user.user_type !== 'admin' && products[0].seller_id !== req.user.user_id) {
      return res.status(403).json({ message: 'Access denied. You can only delete your own products.' });
    }

    // Mark as deleted instead of physically deleting
    const [result] = await db.execute(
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

// Get products by seller
app.get('/seller/:seller_id', async (req, res) => {
  try {
    const seller_id = req.params.seller_id;
    const isOwnProducts = req.user && req.user.user_id == seller_id;
    const isAdmin = req.user && req.user.user_type === 'admin';
    
    // Only allow accessing own products or if admin
    if (!isOwnProducts && !isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const [products] = await db.execute(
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
    const [products] = await db.execute(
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
    const [products] = await db.execute(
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

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'Product Service', timestamp: new Date().toISOString() });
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
  console.log(`Product Service is running on port ${PORT}`);
});