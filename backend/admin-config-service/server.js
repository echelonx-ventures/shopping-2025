# Admin Configuration Service for AI-Powered E-Commerce Platform
# Built with Node.js, Express.js, and MySQL

const express = require('express');
const mysql = require('mysql2/promise');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3006;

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

// Configuration settings
const configSettings = {
  site: {
    name: 'AI E-Commerce Platform',
    description: 'AI-Powered E-Commerce Platform with advanced analytics and personalization',
    logo_url: '',
    favicon_url: '',
    timezone: 'UTC',
    currency: 'USD',
    currency_symbol: '$',
    locale: 'en-US',
    contact_email: 'support@ecommerce-platform.com',
    contact_phone: '+1234567890',
    address: '123 Commerce Street, Digital City, DC 10001',
    company_name: 'AI E-Commerce Inc.'
  },
  shop: {
    enable_registration: true,
    enable_guest_checkout: true,
    force_login_for_checkout: false,
    enable_wishlist: true,
    enable_compare: true,
    enable_reviews: true,
    enable_ratings: true,
    max_upload_size: 5242880, // 5MB in bytes
    allowed_file_types: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    show_out_of_stock: true,
    enable_backorder: false,
    show_availability: true,
    enable_stock_tracking: true,
    stock_notification_threshold: 5
  },
  tax: {
    enable_tax: true,
    tax_rate: 0.08, // 8% default
    calculate_tax_based_on: 'shipping_address', // 'billing_address', 'shipping_address', 'store_address'
    display_prices_including_tax: false,
    enable_tax_classes: true
  },
  shipping: {
    enable_free_shipping: true,
    free_shipping_min_amount: 100.00,
    enable_flat_rate: true,
    flat_rate_cost: 10.00,
    enable_local_pickup: true,
    enable_international_shipping: true,
    shipping_calculation_base: 'per_order', // 'per_order', 'per_item'
    weight_unit: 'lbs', // 'lbs', 'kg', 'oz', 'g'
    dimension_unit: 'in', // 'in', 'cm', 'mm', 'm'
    enable_insurance: false,
    insurance_rate: 0.05 // 5% of order value
  },
  payment: {
    enable_paypal: false,
    paypal_client_id: '',
    paypal_secret: '',
    enable_stripe: false,
    stripe_publishable_key: '',
    stripe_secret_key: '',
    enable_cod: true,
    cod_minimum_amount: 0,
    cod_maximum_amount: 5000,
    enable_bank_transfer: true,
    bank_details: '',
    enable_razorpay: false,
    razorpay_key_id: '',
    razorpay_secret: '',
    payment_timeout: 30 // minutes
  },
  seo: {
    meta_title_format: '{product_name} - {site_name}',
    meta_description_limit: 160,
    enable_xml_sitemap: true,
    enable_json_ld: true,
    google_analytics_id: '',
    facebook_pixel_id: '',
    twitter_handle: '@ecommerceplatform',
    og_site_name: 'AI E-Commerce Platform',
    og_locale: 'en_US'
  },
  social_media: {
    enable_facebook_login: false,
    facebook_app_id: '',
    facebook_app_secret: '',
    enable_google_login: false,
    google_client_id: '',
    google_client_secret: '',
    enable_twitter_login: false,
    twitter_api_key: '',
    twitter_api_secret: '',
    facebook_url: '',
    twitter_url: '',
    instagram_url: '',
    linkedin_url: '',
    youtube_url: '',
    pinterest_url: '',
    tiktok_url: '',
    snapchat_url: ''
  },
  notifications: {
    enable_email_notifications: true,
    enable_sms_notifications: false,
    enable_push_notifications: true,
    default_email_sender: 'noreply@ecommerce-platform.com',
    email_smtp_host: '',
    email_smtp_port: 587,
    email_smtp_username: '',
    email_smtp_password: '',
    email_encryption: 'tls', // 'tls', 'ssl'
    sms_gateway: 'twilio',
    sms_api_key: '',
    sms_api_secret: '',
    sms_sender_id: 'ECOMMERCE'
  },
  advanced: {
    enable_caching: true,
    cache_ttl: 3600, // seconds
    enable_gzip_compression: true,
    enable_ssl: true,
    ssl_certificate_path: '',
    ssl_key_path: '',
    enable_maintenance_mode: false,
    maintenance_message: 'We are currently performing maintenance. We will be back shortly.',
    enable_debug_mode: false,
    log_level: 'info', // 'debug', 'info', 'warn', 'error'
    max_login_attempts: 5,
    lockout_duration: 15, // minutes
    enable_two_factor_auth: false,
    two_factor_method: 'email', // 'email', 'sms', 'authenticator'
    api_rate_limit: 1000, // requests per hour
    enable_api_docs: true,
    api_docs_url: '/api-docs'
  }
};

// Routes

// Get all configuration settings
app.get('/settings', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    // Get configuration from database
    const [configs] = await db.execute('SELECT * FROM system_config WHERE active = TRUE');
    
    const allSettings = { ...configSettings };
    
    // Override defaults with saved values
    if (configs.length > 0) {
      for (const config of configs) {
        const [section, setting] = config.setting_key.split('.');
        if (allSettings[section] && allSettings[section].hasOwnProperty(setting)) {
          allSettings[section][setting] = config.setting_value;
        }
      }
    }
    
    res.json(allSettings);
  } catch (error) {
    console.error('Get config settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get configuration settings by section
app.get('/settings/:section', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { section } = req.params;
    
    const validSections = Object.keys(configSettings);
    if (!validSections.includes(section)) {
      return res.status(400).json({ message: 'Invalid configuration section' });
    }
    
    // Get configuration from database
    const [configs] = await db.execute(
      'SELECT setting_key, setting_value FROM system_config WHERE setting_key LIKE ? AND active = TRUE',
      [`${section}.%`]
    );
    
    let sectionSettings = { ...configSettings[section] };
    
    // Override defaults with saved values
    for (const config of configs) {
      const setting = config.setting_key.split('.')[1];
      if (sectionSettings.hasOwnProperty(setting)) {
        // Try to parse as JSON if it looks like an array/object
        try {
          sectionSettings[setting] = JSON.parse(config.setting_value);
        } catch {
          sectionSettings[setting] = config.setting_value;
        }
      }
    }
    
    res.json(sectionSettings);
  } catch (error) {
    console.error('Get config section error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update configuration settings
app.put('/settings', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { settings } = req.body;
    
    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ message: 'Settings object is required' });
    }
    
    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      
      for (const [section, sectionSettings] of Object.entries(settings)) {
        if (!configSettings[section]) {
          continue; // Skip invalid sections
        }
        
        for (const [setting, value] of Object.entries(sectionSettings)) {
          if (configSettings[section].hasOwnProperty(setting)) {
            // Convert value to string for storage
            const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
            
            await conn.execute(`
              INSERT INTO system_config (setting_key, setting_value, updated_by, updated_at)
              VALUES (?, ?, ?, CURRENT_TIMESTAMP)
              ON DUPLICATE KEY UPDATE
              setting_value = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
            `, [
              `${section}.${setting}`,
              stringValue,
              req.user.user_id,
              stringValue,
              req.user.user_id
            ]);
          }
        }
      }
      
      await conn.commit();
      
      res.json({
        message: 'Configuration settings updated successfully',
        updated_settings: settings
      });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Update config settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Reset configuration to defaults
app.delete('/settings/reset', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { section } = req.body;
    
    // Start transaction
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      
      if (section) {
        // Reset specific section
        if (!configSettings[section]) {
          return res.status(400).json({ message: 'Invalid configuration section' });
        }
        
        for (const [setting, defaultValue] of Object.entries(configSettings[section])) {
          const stringValue = typeof defaultValue === 'object' ? JSON.stringify(defaultValue) : String(defaultValue);
          
          await conn.execute(`
            UPDATE system_config 
            SET setting_value = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
            WHERE setting_key = ?
          `, [stringValue, req.user.user_id, `${section}.${setting}`]);
        }
      } else {
        // Reset all settings to defaults
        for (const [section, sectionSettings] of Object.entries(configSettings)) {
          for (const [setting, defaultValue] of Object.entries(sectionSettings)) {
            const stringValue = typeof defaultValue === 'object' ? JSON.stringify(defaultValue) : String(defaultValue);
            
            await conn.execute(`
              INSERT INTO system_config (setting_key, setting_value, updated_by, updated_at)
              VALUES (?, ?, ?, CURRENT_TIMESTAMP)
              ON DUPLICATE KEY UPDATE
              setting_value = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
            `, [
              `${section}.${setting}`,
              stringValue,
              req.user.user_id,
              stringValue,
              req.user.user_id
            ]);
          }
        }
      }
      
      await conn.commit();
      
      res.json({
        message: section ? `Configuration section '${section}' reset to defaults` : 'All configuration settings reset to defaults'
      });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Reset config settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get system status and statistics
app.get('/status', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    // Get user statistics
    const [userStats] = await db.execute(`
      SELECT user_type, COUNT(*) as count
      FROM users 
      WHERE is_active = TRUE
      GROUP BY user_type
    `);
    
    // Get product statistics
    const [productStats] = await db.execute(`
      SELECT 
        COUNT(*) as total_products,
        SUM(stock_quantity) as total_stock,
        AVG(price) as avg_price
      FROM products 
      WHERE is_active = TRUE AND is_deleted = FALSE
    `);
    
    // Get order statistics
    const [orderStats] = await db.execute(`
      SELECT 
        COUNT(*) as total_orders,
        COUNT(CASE WHEN order_status = 'delivered' THEN 1 END) as delivered_orders,
        AVG(total_amount) as avg_order_value,
        SUM(total_amount) as total_revenue
      FROM orders
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    `);
    
    // Get review statistics
    const [reviewStats] = await db.execute(`
      SELECT 
        COUNT(*) as total_reviews,
        AVG(rating) as avg_rating
      FROM reviews 
      WHERE is_approved = TRUE AND is_deleted = FALSE
    `);
    
    // System information
    const systemStatus = {
      server_time: new Date().toISOString(),
      uptime: process.uptime(),
      memory_usage: process.memoryUsage(),
      cpu_usage: process.cpuUsage(),
      database_status: 'connected',
      storage_usage: 'monitoring_needed',
      cache_status: 'enabled',
      backup_status: 'scheduled',
      last_backup: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // Assuming backup was 24h ago
      security_status: 'active',
      ssl_status: 'enabled',
      maintenance_mode: false
    };
    
    res.json({
      system_status: systemStatus,
      user_statistics: userStats,
      product_statistics: productStats[0],
      order_statistics: orderStats[0],
      review_statistics: reviewStats[0],
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get system status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get system configuration overview
app.get('/overview', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const [activeConfigs] = await db.execute(`
      SELECT setting_key, setting_value 
      FROM system_config 
      WHERE active = TRUE 
      ORDER BY setting_key
    `);
    
    // Group by section
    const groupedConfigs = {};
    activeConfigs.forEach(config => {
      const [section, setting] = config.setting_key.split('.');
      if (!groupedConfigs[section]) {
        groupedConfigs[section] = {};
      }
      groupedConfigs[section][setting] = config.setting_value;
    });
    
    // Get important metrics
    const [userCount] = await db.execute('SELECT COUNT(*) as total_users FROM users');
    const [productCount] = await db.execute('SELECT COUNT(*) as total_products FROM products');
    const [orderCount] = await db.execute('SELECT COUNT(*) as total_orders FROM orders');
    const [reviewCount] = await db.execute('SELECT COUNT(*) as total_reviews FROM reviews');
    
    res.json({
      configuration: groupedConfigs,
      metrics: {
        total_users: userCount[0].total_users,
        total_products: productCount[0].total_products,
        total_orders: orderCount[0].total_orders,
        total_reviews: reviewCount[0].total_reviews,
        total_config_settings: activeConfigs.length
      },
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get system overview error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get feature flags
app.get('/feature-flags', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    // Get all config settings and identify feature flags
    const [configs] = await db.execute(`
      SELECT setting_key, setting_value, updated_at, updated_by
      FROM system_config 
      WHERE setting_key LIKE '%enable_%' OR setting_key LIKE '%_active' OR setting_key LIKE '%_enabled'
    `);
    
    const featureFlags = {};
    configs.forEach(config => {
      // Only include boolean-like settings as feature flags
      if (config.setting_value === 'true' || config.setting_value === 'false' || 
          config.setting_value === '1' || config.setting_value === '0') {
        featureFlags[config.setting_key] = config.setting_value === 'true' || config.setting_value === '1';
      }
    });
    
    res.json({
      feature_flags: featureFlags,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get feature flags error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Toggle feature flag
app.put('/feature-flags/:flag_name', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { flag_name } = req.params;
    const { enabled } = req.body;
    
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ message: 'Enabled must be a boolean value' });
    }
    
    // Validate that this is actually a feature flag (exists in our config)
    const validFlags = [];
    for (const section of Object.values(configSettings)) {
      for (const [key, value] of Object.entries(section)) {
        if (typeof value === 'boolean') {
          validFlags.push(key);
        }
      }
    }
    
    if (!validFlags.includes(flag_name.split('.').pop())) {
      return res.status(400).json({ message: 'Invalid feature flag' });
    }
    
    // Update the feature flag
    const [result] = await db.execute(`
      INSERT INTO system_config (setting_key, setting_value, updated_by, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON DUPLICATE KEY UPDATE
      setting_value = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    `, [
      flag_name,
      enabled ? 'true' : 'false',
      req.user.user_id,
      enabled ? 'true' : 'false',
      req.user.user_id
    ]);
    
    res.json({
      message: `Feature flag '${flag_name}' ${enabled ? 'enabled' : 'disabled'} successfully`,
      flag_name,
      enabled
    });
  } catch (error) {
    console.error('Toggle feature flag error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    service: 'Admin Configuration Service', 
    timestamp: new Date().toISOString()
  });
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
  console.log(`Admin Configuration Service is running on port ${PORT}`);
});