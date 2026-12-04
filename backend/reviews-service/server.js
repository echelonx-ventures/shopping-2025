// reviews-service/server.js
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
const PORT = process.env.PORT || 3007;
const SERVICE_NAME = 'reviews-service';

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
  max: 50 // limit each IP to 50 requests per windowMs for reviews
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

// Get reviews for a product
app.get('/product/:prod_id', async (req, res) => {
  try {
    const { prod_id } = req.params;
    const { page = 1, limit = 10, sort = 'newest', verified_only = false } = req.query;

    let sortClause = '';
    switch (sort) {
      case 'highest':
        sortClause = 'ORDER BY r.rating DESC, r.created_at DESC';
        break;
      case 'lowest':
        sortClause = 'ORDER BY r.rating ASC, r.created_at DESC';
        break;
      case 'helpful':
        sortClause = 'ORDER BY r.helpful_count DESC, r.created_at DESC';
        break;
      case 'newest':
      default:
        sortClause = 'ORDER BY r.created_at DESC';
    }

    let verifiedClause = '';
    if (verified_only === 'true') {
      verifiedClause = 'AND r.is_verified_purchase = TRUE';
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get reviews
    const reviews = await db.queryAll(`
      SELECT r.*, u.first_name, u.last_name, u.user_type,
             (SELECT COUNT(*) FROM review_images WHERE review_id = r.review_id) as image_count
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      WHERE r.prod_id = ? AND r.is_approved = TRUE AND r.is_deleted = FALSE
      ${verifiedClause}
      ${sortClause}
      LIMIT ? OFFSET ?
    `, [prod_id, parseInt(limit), offset]);

    // Get total count
    const countResult = await db.queryOne(`
      SELECT COUNT(*) as total
      FROM reviews r
      WHERE r.prod_id = ? AND r.is_approved = TRUE AND r.is_deleted = FALSE
      ${verifiedClause}
    `, [prod_id]);

    // Get rating distribution
    const ratingStats = await db.queryAll(`
      SELECT rating, COUNT(*) as count
      FROM reviews
      WHERE prod_id = ? AND is_approved = TRUE AND is_deleted = FALSE
      GROUP BY rating
      ORDER BY rating DESC
    `, [prod_id]);

    const ratingDistribution = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0
    };

    ratingStats.forEach(stat => {
      ratingDistribution[stat.rating] = stat.count;
    });

    res.json({
      reviews,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(countResult?.total / parseInt(limit) || 0),
        total_items: countResult?.total || 0,
        items_per_page: parseInt(limit)
      },
      rating_distribution: ratingDistribution
    });
  } catch (error) {
    console.error('Get product reviews error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user's reviews
app.get('/user/:user_id', authenticateToken, async (req, res) => {
  try {
    const { user_id } = req.params;

    // Check if user is requesting their own reviews or is admin
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const reviews = await db.queryAll(`
      SELECT r.*, p.name as product_name, p.slug as product_slug,
             (SELECT image_url FROM product_images WHERE prod_id = r.prod_id LIMIT 1) as product_image
      FROM reviews r
      JOIN products p ON r.prod_id = p.prod_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `, [user_id]);

    res.json(reviews);
  } catch (error) {
    console.error('Get user reviews error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create a new review
app.post('/', authenticateToken, async (req, res) => {
  try {
    const { prod_id, rating, title, review_text, images = [] } = req.body;

    // Validate required fields
    if (!prod_id || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Product ID and rating (1-5) are required' });
    }

    // Check if user has purchased the product (for verified purchase badge)
    const orders = await db.queryAll(`
      SELECT o.order_id
      FROM orders o
      JOIN order_items oi ON o.order_id = oi.order_id
      WHERE o.user_id = ? AND oi.prod_id = ? AND o.order_status = 'delivered'
    `, [req.user.user_id, prod_id]);

    const isVerifiedPurchase = orders.length > 0;

    // Check if user has already reviewed this product
    const existingReviews = await db.queryAll(`
      SELECT review_id FROM reviews WHERE user_id = ? AND prod_id = ?
    `, [req.user.user_id, prod_id]);

    if (existingReviews.length > 0) {
      return res.status(400).json({ message: 'You have already reviewed this product' });
    }

    // Insert review
    const result = await db.query(`
      INSERT INTO reviews (prod_id, user_id, rating, title, review_text, is_verified_purchase, is_approved)
      VALUES (?, ?, ?, ?, ?, ?, FALSE)
    `, [prod_id, req.user.user_id, rating, title, review_text, isVerifiedPurchase]);

    const reviewId = result.insertId;

    // Add images if provided
    if (images.length > 0) {
      const imageValues = images.map(img => [reviewId, img.url, img.alt_text]).flat();
      const placeholders = images.map(() => '(?, ?, ?)').join(', ');

      await db.query(`
        INSERT INTO review_images (review_id, image_url, alt_text) VALUES ${placeholders}
      `, imageValues);
    }

    res.status(201).json({
      message: 'Review submitted successfully. Awaiting approval.',
      review_id: reviewId
    });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update a review
app.put('/:review_id', authenticateToken, async (req, res) => {
  try {
    const { review_id } = req.params;
    const { rating, title, review_text, images = [] } = req.body;

    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    // Check if user owns the review
    const existingReview = await db.queryOne(`
      SELECT review_id, user_id FROM reviews WHERE review_id = ?
    `, [review_id]);

    if (!existingReview) {
      return res.status(404).json({ message: 'Review not found' });
    }

    if (existingReview.user_id != req.user.user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. You can only update your own reviews.' });
    }

    // Update review
    const updateFields = [];
    const updateValues = [];

    if (rating !== undefined) {
      updateFields.push('rating = ?');
      updateValues.push(rating);
    }
    if (title !== undefined) {
      updateFields.push('title = ?');
      updateValues.push(title);
    }
    if (review_text !== undefined) {
      updateFields.push('review_text = ?');
      updateValues.push(review_text);
    }
    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(review_id);

    await db.query(`
      UPDATE reviews SET ${updateFields.join(', ')} WHERE review_id = ?
    `, updateValues);

    // Update images if provided
    if (images.length > 0) {
      // Delete existing images
      await db.query('DELETE FROM review_images WHERE review_id = ?', [review_id]);

      // Add new images
      const imageValues = images.map(img => [review_id, img.url, img.alt_text]).flat();
      const placeholders = images.map(() => '(?, ?, ?)').join(', ');

      await db.query(`
        INSERT INTO review_images (review_id, image_url, alt_text) VALUES ${placeholders}
      `, imageValues);
    }

    res.json({ message: 'Review updated successfully' });
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete a review
app.delete('/:review_id', authenticateToken, async (req, res) => {
  try {
    const { review_id } = req.params;

    // Check if user owns the review or is admin
    const existingReview = await db.queryOne(`
      SELECT review_id, user_id FROM reviews WHERE review_id = ?
    `, [review_id]);

    if (!existingReview) {
      return res.status(404).json({ message: 'Review not found' });
    }

    if (existingReview.user_id != req.user.user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. You can only delete your own reviews.' });
    }

    // Instead of physically deleting, mark as deleted
    await db.query(`
      UPDATE reviews SET is_deleted = TRUE, updated_at = CURRENT_TIMESTAMP WHERE review_id = ?
    `, [review_id]);

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all reviews (admin only)
app.get('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const {
      status = 'pending', // 'pending', 'approved', 'rejected', 'all'
      product_id,
      user_id,
      rating,
      date_from,
      date_to,
      page = 1,
      limit = 20
    } = req.query;

    let query = `
      SELECT r.*, u.first_name, u.last_name, u.email, p.name as product_name
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      JOIN products p ON r.prod_id = p.prod_id
      WHERE 1=1
    `;
    const params = [];

    if (status !== 'all') {
      if (status === 'pending') {
        query += ' AND r.is_approved = FALSE AND r.is_deleted = FALSE';
      } else if (status === 'approved') {
        query += ' AND r.is_approved = TRUE AND r.is_deleted = FALSE';
      } else if (status === 'rejected') {
        query += ' AND r.is_approved = FALSE AND r.is_deleted = TRUE';
      }
    }

    if (product_id) {
      query += ' AND r.prod_id = ?';
      params.push(product_id);
    }

    if (user_id) {
      query += ' AND r.user_id = ?';
      params.push(user_id);
    }

    if (rating) {
      query += ' AND r.rating = ?';
      params.push(rating);
    }

    if (date_from) {
      query += ' AND r.created_at >= ?';
      params.push(date_from);
    }

    if (date_to) {
      query += ' AND r.created_at <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY r.created_at DESC';

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const reviews = await db.queryAll(query, params);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      JOIN products p ON r.prod_id = p.prod_id
      WHERE 1=1
    `;
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params

    if (status !== 'all') {
      if (status === 'pending') {
        countQuery += ' AND r.is_approved = FALSE AND r.is_deleted = FALSE';
      } else if (status === 'approved') {
        countQuery += ' AND r.is_approved = TRUE AND r.is_deleted = FALSE';
      } else if (status === 'rejected') {
        countQuery += ' AND r.is_approved = FALSE AND r.is_deleted = TRUE';
      }
    }

    if (product_id) {
      countQuery += ' AND r.prod_id = ?';
    }

    if (user_id) {
      countQuery += ' AND r.user_id = ?';
    }

    if (rating) {
      countQuery += ' AND r.rating = ?';
    }

    if (date_from) {
      countQuery += ' AND r.created_at >= ?';
    }

    if (date_to) {
      countQuery += ' AND r.created_at <= ?';
    }

    const countResult = await db.queryOne(countQuery, countParams);
    const total = countResult?.total || 0;

    res.json({
      reviews,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_items: total,
        items_per_page: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get all reviews error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Approve or reject a review (admin only)
app.put('/:review_id/approve', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { review_id } = req.params;
    const { action } = req.body; // 'approve' or 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Action must be "approve" or "reject"' });
    }

    // Get the review to update product rating stats if needed
    const existingReview = await db.queryOne(`
      SELECT prod_id, rating, is_approved FROM reviews WHERE review_id = ?
    `, [review_id]);

    if (!existingReview) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const review = existingReview;
    const isApproving = action === 'approve';

    // Update the review status
    await db.query(`
      UPDATE reviews
      SET is_approved = ?, updated_at = CURRENT_TIMESTAMP
      WHERE review_id = ?
    `, [isApproving, review_id]);

    // If approving a previously unapproved review, update product rating
    if (isApproving && !review.is_approved) {
      // This will trigger the appropriate update via the triggers we defined
      // No need to manually update product table since we have triggers
    }

    res.json({
      message: `Review ${action === 'approve' ? 'approved' : 'rejected'} successfully`
    });
  } catch (error) {
    console.error('Update review approval error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Report a review
app.post('/:review_id/report', authenticateToken, async (req, res) => {
  try {
    const { review_id } = req.params;
    const { reason, description } = req.body;

    const validReasons = ['spam', 'inappropriate', 'misleading', 'other'];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ message: 'Invalid report reason' });
    }

    // Check if user has already reported this review
    const existingReports = await db.queryAll(`
      SELECT report_id FROM review_reports WHERE user_id = ? AND review_id = ?
    `, [req.user.user_id, review_id]);

    if (existingReports.length > 0) {
      return res.status(400).json({ message: 'You have already reported this review' });
    }

    // Insert report
    await db.query(`
      INSERT INTO review_reports (review_id, user_id, reason, description)
      VALUES (?, ?, ?, ?)
    `, [review_id, req.user.user_id, reason, description || null]);

    res.json({ message: 'Review reported successfully' });
  } catch (error) {
    console.error('Report review error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Mark review as helpful/not helpful
app.post('/:review_id/helpful', authenticateToken, async (req, res) => {
  try {
    const { review_id } = req.params;
    const { is_helpful } = req.body;

    if (typeof is_helpful !== 'boolean') {
      return res.status(400).json({ message: 'is_helpful must be a boolean' });
    }

    // Check if user has already voted on this review
    const existingVotes = await db.queryAll(`
      SELECT vote_id FROM review_helpfulness WHERE user_id = ? AND review_id = ?
    `, [req.user.user_id, review_id]);

    if (existingVotes.length > 0) {
      // Update existing vote
      await db.query(`
        UPDATE review_helpfulness SET is_helpful = ? WHERE user_id = ? AND review_id = ?
      `, [is_helpful, req.user.user_id, review_id]);
    } else {
      // Insert new vote
      await db.query(`
        INSERT INTO review_helpfulness (user_id, review_id, is_helpful)
        VALUES (?, ?, ?)
      `, [req.user.user_id, review_id, is_helpful]);
    }

    // Update the helpful count in the reviews table
    const voteStats = await db.queryOne(`
      SELECT
        COUNT(*) as total_votes,
        SUM(CASE WHEN is_helpful = TRUE THEN 1 ELSE 0 END) as helpful_votes
      FROM review_helpfulness
      WHERE review_id = ?
    `, [review_id]);

    const stats = voteStats;
    await db.query(`
      UPDATE reviews
      SET helpful_count = ?, total_votes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE review_id = ?
    `, [stats?.helpful_votes || 0, stats?.total_votes || 0, review_id]);

    res.json({
      message: 'Vote recorded successfully',
      helpful_count: stats?.helpful_votes || 0,
      total_votes: stats?.total_votes || 0
    });
  } catch (error) {
    console.error('Vote helpful error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get average rating for a product
app.get('/product/:prod_id/average', async (req, res) => {
  try {
    const { prod_id } = req.params;

    const ratingStats = await db.queryOne(`
      SELECT
        AVG(rating) as average_rating,
        COUNT(*) as total_reviews
      FROM reviews
      WHERE prod_id = ? AND is_approved = TRUE AND is_deleted = FALSE
    `, [prod_id]);

    const stats = ratingStats;

    res.json({
      average_rating: stats?.average_rating ? parseFloat(stats.average_rating.toFixed(2)) : 0,
      total_reviews: stats?.total_reviews || 0
    });
  } catch (error) {
    console.error('Get average rating error:', error);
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
      service: 'Reviews Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Reviews Service',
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
        console.log(`Reviews Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}