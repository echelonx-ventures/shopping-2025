// Loyalty Programme Service for AI-Powered E-Commerce Platform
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
const PORT = process.env.PORT || 3010;
const SERVICE_NAME = 'loyalty-service';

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

// Loyalty programme configuration
const loyaltyConfig = {
  points_per_dollar_spent: 1, // 1 point per dollar spent
  points_per_review: 10,      // 10 points per review
  points_per_social_share: 5, // 5 points per social share
  points_per_referral: 100,   // 100 points per referral
  points_per_birthday: 50,    // 50 bonus points on birthday
  minimum_points_to_redeem: 100, // Minimum points to redeem for discount
  points_to_dollar_ratio: 0.01, // $0.01 discount per point (100 points = $1 discount)
  expiry_days: 365, // Points expire after 365 days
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

// Get user's loyalty status
app.get('/status/:user_id', authenticateToken, async (req, res) => {
  try {
    const user_id = req.params.user_id;

    // Check if user is requesting their own status or is admin
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get loyalty status
    const loyaltyStatus = await db.queryOne(`
      SELECT user_id, total_points, points_used, points_expired,
             current_level, points_to_next_level,
             last_purchase_date, last_reward_claimed_at,
             created_at, updated_at
      FROM loyalty_memberships
      WHERE user_id = ?
    `, [user_id]);

    if (!loyaltyStatus) {
      // If user is not a loyalty member, create basic status
      return res.json({
        user_id: user_id,
        is_member: false,
        total_points: 0,
        points_used: 0,
        points_expired: 0,
        current_level: 'bronze',
        level_name: 'Bronze Member',
        progress_to_next_level: 0,
        next_level_points: 500,
        rewards_available: [],
        total_rewards_earned: 0,
        total_rewards_redeemed: 0
      });
    }

    const status = loyaltyStatus;

    // Get rewards available for this user
    const rewards = await db.queryAll(`
      SELECT lr.reward_id, lr.reward_name, lr.points_required, lr.description,
             lr.expiry_date, lr.is_active, lrl.redeemed_at
      FROM loyalty_rewards lr
      LEFT JOIN loyalty_reward_logs lrl ON lr.reward_id = lrl.reward_id AND lrl.user_id = ?
      WHERE lr.is_active = TRUE
      ORDER BY lr.points_required ASC
    `, [user_id]);

    // Calculate progress to next level
    const levelProgress = calculateLevelProgress(status.total_points - status.points_used);

    res.json({
      user_id: status.user_id,
      is_member: true,
      total_points: status.total_points,
      points_used: status.points_used,
      points_available: status.total_points - status.points_used,
      points_expired: status.points_expired,
      current_level: status.current_level,
      level_name: getLevelName(status.current_level),
      progress_to_next_level: levelProgress.progress,
      next_level: levelProgress.nextLevel,
      next_level_points: levelProgress.pointsToNextLevel,
      rewards_available: rewards.filter(r => r.is_active && !r.redeemed_at),
      rewards_redeemed: rewards.filter(r => r.redeemed_at),
      total_rewards_earned: rewards.length,
      total_rewards_redeemed: rewards.filter(r => r.redeemed_at).length,
      last_purchase_date: status.last_purchase_date,
      last_reward_claimed_at: status.last_reward_claimed_at
    });
  } catch (error) {
    console.error('Get loyalty status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user's available rewards
app.get('/rewards/:user_id', authenticateToken, async (req, res) => {
  try {
    const user_id = req.params.user_id;

    // Check if user is requesting their own rewards or is admin
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get current total points for user
    const userPoints = await db.queryOne(`
      SELECT (total_points - points_used) as available_points
      FROM loyalty_memberships
      WHERE user_id = ?
    `, [user_id]);

    const availablePoints = userPoints ? userPoints.available_points : 0;

    // Get available rewards based on user's available points
    const rewards = await db.queryAll(`
      SELECT lr.*, lrl.redeemed_at
      FROM loyalty_rewards lr
      LEFT JOIN loyalty_reward_logs lrl ON lr.reward_id = lrl.reward_id AND lrl.user_id = ?
      WHERE lr.is_active = TRUE AND lr.points_required <= ?
      ORDER BY lr.points_required ASC
    `, [user_id, availablePoints]);

    res.json({
      available_points: availablePoints,
      rewards: rewards.map(reward => ({
        reward_id: reward.reward_id,
        reward_name: reward.reward_name,
        description: reward.description,
        points_required: reward.points_required,
        type: reward.reward_type,
        value: reward.reward_value,
        expiry_date: reward.expiry_date,
        is_available: !reward.redeemed_at,
        has_redeemed: !!reward.redeemed_at
      }))
    });
  } catch (error) {
    console.error('Get rewards error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all loyalty rewards (admin only)
app.get('/rewards', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const rewards = await db.queryAll(`
      SELECT lr.*, COUNT(lrl.user_id) as times_redeemed
      FROM loyalty_rewards lr
      LEFT JOIN loyalty_reward_logs lrl ON lr.reward_id = lrl.reward_id
      GROUP BY lr.reward_id
      ORDER BY lr.created_at DESC
    `);

    res.json(rewards);
  } catch (error) {
    console.error('Get all rewards error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get loyalty programme configuration
app.get('/configuration', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const config = await db.queryOne('SELECT * FROM loyalty_programme_config WHERE active = TRUE ORDER BY created_at DESC LIMIT 1');

    const currentConfig = config || loyaltyConfig;

    res.json({
      ...loyaltyConfig,
      ...currentConfig,
      levels: getLoyaltyLevels()
    });
  } catch (error) {
    console.error('Get loyalty config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update loyalty programme configuration (admin only)
app.put('/configuration', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const configUpdates = req.body;

    // Update configuration in database
    await db.query(`
      INSERT INTO loyalty_programme_config
      (points_per_dollar_spent, points_per_review, points_per_social_share,
       points_per_referral, points_per_birthday, minimum_points_to_redeem,
       points_to_dollar_ratio, expiry_days, active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP)
      ON DUPLICATE KEY UPDATE
      points_per_dollar_spent = VALUES(points_per_dollar_spent),
      points_per_review = VALUES(points_per_review),
      points_per_social_share = VALUES(points_per_social_share),
      points_per_referral = VALUES(points_per_referral),
      points_per_birthday = VALUES(points_per_birthday),
      minimum_points_to_redeem = VALUES(minimum_points_to_redeem),
      points_to_dollar_ratio = VALUES(points_to_dollar_ratio),
      expiry_days = VALUES(expiry_days),
      active = TRUE,
      updated_at = CURRENT_TIMESTAMP
    `, [
      configUpdates.points_per_dollar_spent || loyaltyConfig.points_per_dollar_spent,
      configUpdates.points_per_review || loyaltyConfig.points_per_review,
      configUpdates.points_per_social_share || loyaltyConfig.points_per_social_share,
      configUpdates.points_per_referral || loyaltyConfig.points_per_referral,
      configUpdates.points_per_birthday || loyaltyConfig.points_per_birthday,
      configUpdates.minimum_points_to_redeem || loyaltyConfig.minimum_points_to_redeem,
      configUpdates.points_to_dollar_ratio || loyaltyConfig.points_to_dollar_ratio,
      configUpdates.expiry_days || loyaltyConfig.expiry_days
    ]);

    res.json({
      message: 'Loyalty programme configuration updated successfully',
      updated_config: {
        ...loyaltyConfig,
        ...configUpdates
      }
    });
  } catch (error) {
    console.error('Update loyalty config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Award points for an action
app.post('/award-points', authenticateToken, async (req, res) => {
  try {
    const { user_id, action_type, action_value, order_id } = req.body;

    // Check if user can award points to another user or only themselves
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Validate action type
    const validActionTypes = ['purchase', 'review', 'social_share', 'referral', 'birthday', 'anniversary'];
    if (!validActionTypes.includes(action_type)) {
      return res.status(400).json({ message: 'Invalid action type' });
    }

    // Get current loyalty configuration
    const configs = await db.queryAll(`SELECT * FROM loyalty_programme_config WHERE active = TRUE ORDER BY created_at DESC LIMIT 1`);
    const config = configs.length > 0 ? configs[0] : loyaltyConfig;

    // Calculate points to award based on action type and value
    let pointsToAward = 0;

    switch (action_type) {
      case 'purchase':
        pointsToAward = Math.floor(action_value * config.points_per_dollar_spent);
        break;
      case 'review':
        pointsToAward = config.points_per_review;
        break;
      case 'social_share':
        pointsToAward = config.points_per_social_share;
        break;
      case 'referral':
        pointsToAward = config.points_per_referral;
        break;
      case 'birthday':
        pointsToAward = config.points_per_birthday;
        break;
      case 'anniversary':
        pointsToAward = 25; // Fixed anniversary bonus
        break;
      default:
        pointsToAward = 0;
    }

    if (pointsToAward <= 0) {
      return res.status(400).json({ message: 'No points to award for this action' });
    }

    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // Check if user exists in loyalty program, if not create membership
      const existingMembers = await conn.queryOne(
        'SELECT user_id FROM loyalty_memberships WHERE user_id = ?',
        [user_id]
      );

      if (!existingMembers) {
        // Create new loyalty membership
        await conn.query(`
          INSERT INTO loyalty_memberships
          (user_id, total_points, points_used, points_expired, current_level, created_at)
          VALUES (?, 0, 0, 0, 'bronze', CURRENT_TIMESTAMP)
        `, [user_id]);
      }

      // Award points to user
      await conn.query(`
        UPDATE loyalty_memberships
        SET total_points = total_points + ?,
            last_activity_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `, [pointsToAward, user_id]);

      // Log the point award
      const [result] = await conn.query(`
        INSERT INTO loyalty_point_logs
        (user_id, action_type, action_value, points_awarded, order_id, description, awarded_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `, [
        user_id,
        action_type,
        action_value || 0,
        pointsToAward,
        order_id || null,
        `Points awarded for ${action_type}`
      ]);

      // Update user's loyalty level based on total points
      const updatedMembership = await conn.queryOne(`
        SELECT user_id, total_points, points_used FROM loyalty_memberships WHERE user_id = ?
      `, [user_id]);

      if (updatedMembership) {
        const currentPoints = updatedMembership.total_points - updatedMembership.points_used;
        const newLevel = calculateLevelFromPoints(currentPoints);

        await conn.query(`
          UPDATE loyalty_memberships
          SET current_level = ?, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ?
        `, [newLevel, user_id]);
      }

      await conn.commit();

      res.json({
        message: `${pointsToAward} points awarded successfully for ${action_type}`,
        points_awarded: pointsToAward,
        new_total_points: updatedMembership ? updatedMembership.total_points : pointsToAward,
        action: action_type
      });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Award points error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Redeem points for reward
app.post('/redeem-reward', authenticateToken, async (req, res) => {
  try {
    const { user_id, reward_id } = req.body;

    // Check if user is redeeming for themselves or is admin
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get reward details
    const rewards = await db.queryAll(`
      SELECT reward_id, reward_name, points_required, reward_type, reward_value, is_active
      FROM loyalty_rewards
      WHERE reward_id = ? AND is_active = TRUE
    `, [reward_id]);

    if (rewards.length === 0) {
      return res.status(404).json({ message: 'Reward not found or inactive' });
    }

    const reward = rewards[0];

    // Get user's current points
    const memberships = await db.queryAll(`
      SELECT total_points, points_used FROM loyalty_memberships WHERE user_id = ?
    `, [user_id]);

    if (memberships.length === 0) {
      return res.status(404).json({ message: 'User is not a loyalty member' });
    }

    const availablePoints = memberships[0].total_points - memberships[0].points_used;

    if (availablePoints < reward.points_required) {
      return res.status(400).json({
        message: `Insufficient points. You have ${availablePoints}, need ${reward.points_required}`
      });
    }

    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // Deduct points from user
      await conn.query(`
        UPDATE loyalty_memberships
        SET points_used = points_used + ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `, [reward.points_required, user_id]);

      // Log the redemption
      await conn.query(`
        INSERT INTO loyalty_reward_logs
        (user_id, reward_id, points_used, redeemed_at, status)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP, 'completed')
      `, [user_id, reward_id, reward.points_required]);

      // Create a coupon code for discount rewards
      let couponCode = null;
      let expiryDate = null;

      if (reward.reward_type === 'discount') {
        couponCode = `LOY_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 30); // 30 days expiry

        await conn.query(`
          INSERT INTO coupons
          (code, name, description, discount_type, discount_value,
           minimum_order_amount, usage_limit, used_count, start_date, end_date, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURDATE(), ?, TRUE)
        `, [
          couponCode,
          `Loyalty Reward: ${reward.reward_name}`,
          `Discount earned through loyalty programme`,
          'percentage',
          reward.reward_value || 10, // Default 10% discount
          0, // No minimum order
          1, // Limited usage
          expiryDate.toISOString().split('T')[0]
        ]);

        // Associate coupon with user
        await conn.query(`
          INSERT INTO coupon_usage
          (coupon_id, user_id, order_id)
          SELECT coupon_id, ?, NULL FROM coupons WHERE code = ?
        `, [user_id, couponCode]);
      }

      await conn.commit();

      res.json({
        message: `Reward "${reward.reward_name}" redeemed successfully!`,
        reward_name: reward.reward_name,
        points_used: reward.points_required,
        new_available_points: availablePoints - reward.points_required,
        ...(reward.reward_type === 'discount' && {
          coupon_code: couponCode,
          coupon_expiry: expiryDate ? expiryDate.toISOString().split('T')[0] : null
        })
      });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Redeem reward error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get loyalty leaderboard
app.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 10, time_period = 'all_time' } = req.query;

    let dateFilter = '';
    let params = [];

    switch (time_period) {
      case 'this_month':
        dateFilter = 'WHERE lm.created_at >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)';
        break;
      case 'this_quarter':
        dateFilter = 'WHERE lm.created_at >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
        break;
      case 'this_year':
        dateFilter = 'WHERE lm.created_at >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR)';
        break;
      default:
        // No date filter for all_time
        break;
    }

    const leaderboard = await db.queryAll(`
      SELECT u.user_id, u.first_name, u.last_name, u.email,
             (lm.total_points - lm.points_used) as available_points,
             lm.current_level, lm.total_points
      FROM loyalty_memberships lm
      JOIN users u ON lm.user_id = u.user_id
      WHERE (lm.total_points - lm.points_used) > 0
      ${dateFilter}
      ORDER BY (lm.total_points - lm.points_used) DESC
      LIMIT ?
    `, [...params, parseInt(limit)]);

    res.json({
      period: time_period,
      leaderboard: leaderboard.map((member, index) => ({
        rank: index + 1,
        user_id: member.user_id,
        name: `${member.first_name} ${member.last_name}`,
        email: member.email,
        available_points: member.available_points,
        total_points: member.total_points,
        level: member.current_level,
        level_name: getLevelName(member.current_level)
      })),
      total_participants: leaderboard.length
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user's point history
app.get('/history/:user_id', authenticateToken, async (req, res) => {
  try {
    const user_id = req.params.user_id;

    // Check if user is requesting their own history or is admin
    if (req.user.user_id != user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const pointsHistory = await db.queryAll(`
      SELECT action_type, action_value, points_awarded, description, awarded_at
      FROM loyalty_point_logs
      WHERE user_id = ?
      ORDER BY awarded_at DESC
    `, [user_id]);

    const redemptionHistory = await db.queryAll(`
      SELECT lr.reward_name, lrl.points_used, lr.reward_type, lr.reward_value, lrl.redeemed_at
      FROM loyalty_reward_logs lrl
      JOIN loyalty_rewards lr ON lrl.reward_id = lr.reward_id
      WHERE lrl.user_id = ?
      ORDER BY lrl.redeemed_at DESC
    `, [user_id]);

    res.json({
      points_history: pointsHistory,
      redemption_history: redemptionHistory,
      total_points_earned: pointsHistory.reduce((sum, log) => sum + log.points_awarded, 0),
      total_points_redeemed: redemptionHistory.reduce((sum, log) => sum + log.points_used, 0)
    });
  } catch (error) {
    console.error('Get user history error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create a new loyalty reward (admin only)
app.post('/rewards', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const {
      reward_name,
      description,
      points_required,
      reward_type,
      reward_value,
      expiry_date
    } = req.body;

    if (!reward_name || !points_required || !reward_type) {
      return res.status(400).json({ message: 'Reward name, points required, and reward type are required' });
    }

    const validTypes = ['discount', 'free_product', 'exclusive_access', 'special_event'];
    if (!validTypes.includes(reward_type)) {
      return res.status(400).json({ message: `Invalid reward type. Valid types: ${validTypes.join(', ')}` });
    }

    const result = await db.query(`
      INSERT INTO loyalty_rewards
      (reward_name, description, points_required, reward_type, reward_value, expiry_date, is_active, created_by)
      VALUES (?, ?, ?, ?, ?, ?, TRUE, ?)
    `, [
      reward_name,
      description || '',
      points_required,
      reward_type,
      reward_value || null,
      expiry_date || null,
      req.user.user_id
    ]);

    res.status(201).json({
      message: 'Loyalty reward created successfully',
      reward_id: result.insertId
    });
  } catch (error) {
    console.error('Create reward error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Helper functions
function calculateLevelFromPoints(points) {
  if (points >= 2000) return 'platinum';
  if (points >= 1000) return 'gold';
  if (points >= 500) return 'silver';
  return 'bronze';
}

function getLevelName(level) {
  switch (level) {
    case 'bronze': return 'Bronze Member';
    case 'silver': return 'Silver Member';
    case 'gold': return 'Gold Member';
    case 'platinum': return 'Platinum Member';
    default: return 'Member';
  }
}

function calculateLevelProgress(currentPoints) {
  const levelThresholds = {
    bronze: 500,
    silver: 1000,
    gold: 2000,
    platinum: Infinity
  };

  let currentLevel = 'bronze';
  let nextLevel = 'silver';
  let pointsToNextLevel = 500;

  if (currentPoints >= 2000) {
    currentLevel = 'platinum';
    nextLevel = 'platinum'; // Highest level
    pointsToNextLevel = 0;
  } else if (currentPoints >= 1000) {
    currentLevel = 'gold';
    nextLevel = 'platinum';
    pointsToNextLevel = 2000 - currentPoints;
  } else if (currentPoints >= 500) {
    currentLevel = 'silver';
    nextLevel = 'gold';
    pointsToNextLevel = 1000 - currentPoints;
  } else {
    pointsToNextLevel = 500 - currentPoints;
  }

  const progress = currentLevel === 'platinum'
    ? 100
    : Math.round(((currentPoints % (currentLevel === 'bronze' ? 500 :
                                    currentLevel === 'silver' ? 500 :
                                    1000)) /
                    (currentLevel === 'bronze' ? 500 :
                     currentLevel === 'silver' ? 500 :
                     1000)) * 100);

  return {
    currentLevel,
    nextLevel,
    pointsToNextLevel,
    progress
  };
}

function getLoyaltyLevels() {
  return [
    { level: 'bronze', min_points: 0, max_points: 499, name: 'Bronze Member', benefits: ['Welcome gift', 'Birthday bonus'] },
    { level: 'silver', min_points: 500, max_points: 999, name: 'Silver Member', benefits: ['Welcome gift', 'Birthday bonus', 'Free shipping', '10% off sales'] },
    { level: 'gold', min_points: 1000, max_points: 1999, name: 'Gold Member', benefits: ['Welcome gift', 'Birthday bonus', 'Free shipping', '15% off sales', 'Early access to sales'] },
    { level: 'platinum', min_points: 2000, max_points: Infinity, name: 'Platinum Member', benefits: ['Welcome gift', 'Birthday bonus', 'Free shipping', '20% off sales', 'Early access to sales', 'Exclusive events'] }
  ];
}

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Loyalty Programme Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Loyalty Programme Service',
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

// Export app and initialization functions for testing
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
        console.log(`Loyalty Programme Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}