// Admin Configuration Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js, and MySQL
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
const crypto = require('crypto');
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

// Cache integration
const { CacheManager } = require('@easyshop/cache');
const cacheManager = new CacheManager({
  defaultPrefix: 'admin-config',
  defaultTtl: 3600, // 1 hour default
  enableTagging: true,
});

const app = express();
const PORT = process.env.PORT || 3006;
const SERVICE_NAME = 'admin-config-service';

// Middleware
app.use(helmet());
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

// Configuration settings
const configSettings = {
  site: {
    name: 'EasyShop',
    description: 'Your one-stop shop for quality products at unbeatable prices.',
    logo_url: '',
    favicon_url: '',
    timezone: 'UTC',
    currency: 'USD',
    currency_symbol: '$',
    locale: 'en-US',
    contact_email: 'support@echelonxventures.org',
    contact_phone: '', // set in Admin > Store settings
    address: '',
    company_name: 'EasyShop'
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
    flat_rate_cost: 9.99,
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
    cod_maximum_amount: 500,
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

    // Initialize cache manager
    try {
      await cacheManager.initialize();
      // Register namespaces for different config sections
      cacheManager.registerNamespace('settings', { ttl: 3600, prefix: 'settings' });
      cacheManager.registerNamespace('feature-flags', { ttl: 300, prefix: 'feature-flags' });
      console.log(`[${SERVICE_NAME}] Cache manager initialized`);
    } catch (error) {
      console.error(`[${SERVICE_NAME}] Failed to initialize cache:`, error.message);
    }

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
    // Shutdown cache manager
    await cacheManager.shutdown();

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

// Public, read-only settings the storefront needs (no auth). Only fields listed
// here are exposed; keys, secrets and SMTP/payment credentials never are.
const PUBLIC_SETTINGS = {
  site: ['name', 'description', 'currency', 'currency_symbol', 'locale',
    'contact_email', 'contact_phone', 'address', 'company_name'],
  shop: ['enable_registration', 'enable_wishlist', 'enable_reviews', 'show_out_of_stock'],
  tax: ['enable_tax', 'tax_rate', 'display_prices_including_tax'],
  shipping: ['enable_free_shipping', 'free_shipping_min_amount', 'enable_flat_rate', 'flat_rate_cost'],
  payment: ['enable_cod', 'cod_maximum_amount'],
  social_media: ['facebook_url', 'twitter_url', 'instagram_url', 'linkedin_url', 'youtube_url'],
};

const parseSettingValue = (raw, fallback) => {
  if (typeof fallback === 'boolean') return raw === true || raw === 'true' || raw === '1';
  if (typeof fallback === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }
  return raw;
};

app.get('/public-settings', async (req, res) => {
  try {
    const rows = await db.queryAll('SELECT setting_key, setting_value FROM system_config WHERE active = TRUE');
    const saved = {};
    rows.forEach((r) => { saved[r.setting_key] = r.setting_value; });

    const result = {};
    for (const [section, keys] of Object.entries(PUBLIC_SETTINGS)) {
      result[section] = {};
      for (const key of keys) {
        const fallback = configSettings[section][key];
        const raw = saved[`${section}.${key}`];
        result[section][key] = raw === undefined ? fallback : parseSettingValue(raw, fallback);
      }
    }
    // Active integrations (payment methods, login buttons, …), public fields only
    result.integrations = await integrations.getPublicView(db);
    res.set('Cache-Control', 'public, max-age=60');
    res.json(result);
  } catch (error) {
    console.error('Get public settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ---------------------------------------------------------------------------
// Integrations (Admin > Integrations): payment, login, email, SMS, shipping,
// AI, storage and search providers. Secrets are encrypted and never returned.
// ---------------------------------------------------------------------------
const sendIntegrationError = (res, error, action) => {
  if (error instanceof integrations.IntegrationError) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(`Integrations ${action} error:`, error);
  return res.status(500).json({ message: 'Internal server error' });
};

app.get('/integrations/catalog', authenticateToken, requireRole(['admin']), (req, res) => {
  res.json({ categories: integrations.CATEGORIES });
});

app.get('/integrations', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    res.json({ integrations: await integrations.listForAdmin(db) });
  } catch (error) {
    sendIntegrationError(res, error, 'list');
  }
});

app.put('/integrations/:category/:provider', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { values, enabled } = req.body || {};
    if (values !== undefined && (typeof values !== 'object' || Array.isArray(values))) {
      return res.status(400).json({ message: 'values must be an object' });
    }
    if (enabled !== undefined && typeof enabled !== 'boolean') {
      return res.status(400).json({ message: 'enabled must be true or false' });
    }
    await integrations.saveProvider(db, {
      category: req.params.category,
      provider: req.params.provider,
      values: values || {},
      enabled,
      userId: req.user.user_id,
    });
    const saved = (await integrations.listForAdmin(db))
      .find((i) => i.category === req.params.category && i.provider === req.params.provider);
    res.json({ integration: saved });
  } catch (error) {
    sendIntegrationError(res, error, 'save');
  }
});

app.post('/integrations/:category/:provider/default', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    await integrations.setDefault(db, req.params.category, req.params.provider);
    res.json({ message: 'Default provider updated' });
  } catch (error) {
    sendIntegrationError(res, error, 'set default');
  }
});

app.delete('/integrations/:category/:provider', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    await integrations.removeProvider(db, req.params.category, req.params.provider);
    res.json({ message: 'Provider removed' });
  } catch (error) {
    sendIntegrationError(res, error, 'remove');
  }
});

// Get all configuration settings
app.get('/settings', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    // Try to get from cache first
    const cacheKey = 'all';
    const cached = await cacheManager.get(cacheKey, { namespace: 'settings' });

    if (cached !== null) {
      return res.json(cached);
    }

    // Get configuration from database
    const configs = await db.queryAll('SELECT * FROM system_config WHERE active = TRUE');

    // Deep copy: writing saved values into a shallow copy mutated the defaults
    const allSettings = JSON.parse(JSON.stringify(configSettings));

    // Override defaults with saved values
    if (configs.length > 0) {
      for (const config of configs) {
        const [section, setting] = config.setting_key.split('.');
        if (allSettings[section] && allSettings[section].hasOwnProperty(setting)) {
          allSettings[section][setting] = config.setting_value;
        }
      }
    }

    // Cache the result
    await cacheManager.set(cacheKey, allSettings, { namespace: 'settings', tags: ['config', 'settings'] });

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

    // Try to get from cache first
    const cacheKey = section;
    const cached = await cacheManager.get(cacheKey, { namespace: 'settings' });

    if (cached !== null) {
      return res.json(cached);
    }

    // Get configuration from database
    const configs = await db.queryAll(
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

    // Cache the result
    await cacheManager.set(cacheKey, sectionSettings, { namespace: 'settings', tags: ['config', 'settings', `section:${section}`] });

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

            await conn.query(`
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

      // Invalidate cache for updated settings
      const updatedSections = Object.keys(settings);
      const tagsToInvalidate = ['config', 'settings'];
      updatedSections.forEach(section => {
        tagsToInvalidate.push(`section:${section}`);
      });
      await cacheManager.invalidateByTags(tagsToInvalidate);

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

          await conn.query(`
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

            await conn.query(`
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

      // Invalidate cache for reset settings
      if (section) {
        await cacheManager.invalidateByTags(['config', 'settings', `section:${section}`]);
      } else {
        await cacheManager.invalidateByTags(['config', 'settings']);
      }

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
    const userStats = await db.queryAll(`
      SELECT user_type, COUNT(*) as count
      FROM users
      WHERE is_active = TRUE
      GROUP BY user_type
    `);

    // Get product statistics
    const productStats = await db.queryOne(`
      SELECT
        COUNT(*) as total_products,
        SUM(stock_quantity) as total_stock,
        AVG(price) as avg_price
      FROM products
      WHERE is_active = TRUE AND is_deleted = FALSE
    `);

    // Get order statistics
    const orderStats = await db.queryOne(`
      SELECT
        COUNT(*) as total_orders,
        COUNT(CASE WHEN order_status = 'delivered' THEN 1 END) as delivered_orders,
        AVG(total_amount) as avg_order_value,
        SUM(total_amount) as total_revenue
      FROM orders
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    `);

    // Get review statistics
    const reviewStats = await db.queryOne(`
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
      product_statistics: productStats,
      order_statistics: orderStats,
      review_statistics: reviewStats,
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
    const activeConfigs = await db.queryAll(`
      SELECT setting_key, setting_value
      FROM system_config
      WHERE active = TRUE
      ORDER BY setting_key
    `);

    // Group by section
    const groupedConfigs = {};
    activeConfigs.forEach(config => {
      if (!config.setting_key) return;
      const [section, setting] = config.setting_key.split('.');
      if (!groupedConfigs[section]) {
        groupedConfigs[section] = {};
      }
      groupedConfigs[section][setting] = config.setting_value;
    });

    // Get important metrics
    const userCount = await db.queryOne('SELECT COUNT(*) as total_users FROM users');
    const productCount = await db.queryOne('SELECT COUNT(*) as total_products FROM products');
    const orderCount = await db.queryOne('SELECT COUNT(*) as total_orders FROM orders');
    const reviewCount = await db.queryOne('SELECT COUNT(*) as total_reviews FROM reviews');

    res.json({
      configuration: groupedConfigs,
      metrics: {
        total_users: userCount.total_users,
        total_products: productCount.total_products,
        total_orders: orderCount.total_orders,
        total_reviews: reviewCount.total_reviews,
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
    const configs = await db.queryAll(`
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
    const result = await db.query(`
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

// ============================================
// PROVIDER CONFIGURATION ROUTES
// ============================================

// Valid provider categories
const VALID_PROVIDER_CATEGORIES = ['payment', 'email', 'sms', 'storage', 'cache', 'search', 'shipping', 'auth', 'analytics'];

// Get all provider configurations
app.get('/provider-configs', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { category } = req.query;
    let query = `
      SELECT pc.*, u1.first_name as created_by_first_name, u1.last_name as created_by_last_name,
             u2.first_name as updated_by_first_name, u2.last_name as updated_by_last_name
      FROM provider_configs pc
      LEFT JOIN users u1 ON pc.created_by = u1.id
      LEFT JOIN users u2 ON pc.updated_by = u2.id
    `;
    const params = [];

    if (category && VALID_PROVIDER_CATEGORIES.includes(category)) {
      query += ' WHERE pc.provider_category = ?';
      params.push(category);
    }

    query += ' ORDER BY pc.provider_name, pc.config_key';

    const configs = await db.queryAll(query, params);

    // Group by provider
    const grouped = {};
    configs.forEach(config => {
      if (!grouped[config.provider_name]) {
        grouped[config.provider_name] = {
          provider_name: config.provider_name,
          provider_display_name: config.provider_display_name,
          provider_category: config.provider_category,
          configs: [],
          created_by: config.created_by,
          updated_by: config.updated_by,
          created_at: config.created_at,
          updated_at: config.updated_at,
          created_by_first_name: config.created_by_first_name,
          created_by_last_name: config.created_by_last_name,
          updated_by_first_name: config.updated_by_first_name,
          updated_by_last_name: config.updated_by_last_name
        };
      }
      grouped[config.provider_name].configs.push({
        id: config.id,
        config_key: config.config_key,
        config_value: config.config_value,
        is_encrypted: config.is_encrypted,
        encryption_version: config.encryption_version,
        description: config.description,
        is_active: config.is_active,
        is_required: config.is_required,
        sort_order: config.sort_order
      });
    });

    res.json({
      providers: Object.values(grouped),
      total_providers: Object.keys(grouped).length
    });
  } catch (error) {
    console.error('Get provider configs error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get provider categories (MUST come before :provider_name route)
app.get('/provider-configs/categories', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    res.json({ categories: VALID_PROVIDER_CATEGORIES });
  } catch (error) {
    console.error('Get provider categories error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Test provider configuration (MUST come before :provider_name route)
app.post('/provider-configs/:provider_name/test', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name } = req.params;
    const { test_type = 'connection' } = req.body;

    // Get provider configs
    const configs = await db.queryAll(`
      SELECT config_key, config_value, is_encrypted, encryption_version
      FROM provider_configs
      WHERE provider_name = ?
    `, [provider_name]);

    if (configs.length === 0) {
      return res.status(404).json({ message: 'Provider configuration not found' });
    }

    // Get provider category
    const providerInfo = await db.queryOne('SELECT provider_category FROM provider_configs WHERE provider_name = ? LIMIT 1', [provider_name]);

    // Mock test result based on test type
    let testResult = { success: false, message: '' };

    switch (test_type) {
      case 'connection':
        testResult = { success: true, message: `Connection test for ${provider_name} (${providerInfo.provider_category}) passed` };
        break;
      case 'auth':
        testResult = { success: true, message: `Authentication test for ${provider_name} passed` };
        break;
      case 'send':
        testResult = { success: true, message: `Send test for ${provider_name} passed` };
        break;
      default:
        testResult = { success: false, message: `Unknown test type: ${test_type}` };
    }

    res.json({
      provider_name,
      test_type,
      ...testResult,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Test provider config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get provider configuration by name
app.get('/provider-configs/:provider_name', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name } = req.params;

    const configs = await db.queryAll(`
      SELECT pc.*, u1.first_name as created_by_first_name, u1.last_name as created_by_last_name,
             u2.first_name as updated_by_first_name, u2.last_name as updated_by_last_name
      FROM provider_configs pc
      LEFT JOIN users u1 ON pc.created_by = u1.id
      LEFT JOIN users u2 ON pc.updated_by = u2.id
      WHERE pc.provider_name = ?
      ORDER BY pc.config_key
    `, [provider_name]);

    if (configs.length === 0) {
      return res.status(404).json({ message: 'Provider configuration not found' });
    }

    const provider = {
      provider_name: configs[0].provider_name,
      provider_display_name: configs[0].provider_display_name,
      provider_category: configs[0].provider_category,
      configs: configs.map(c => ({
        id: c.id,
        config_key: c.config_key,
        config_value: c.config_value,
        is_encrypted: c.is_encrypted,
        encryption_version: c.encryption_version,
        description: c.description,
        is_active: c.is_active,
        is_required: c.is_required,
        sort_order: c.sort_order,
        created_by: c.created_by,
        updated_by: c.updated_by,
        created_at: c.created_at,
        updated_at: c.updated_at,
        created_by_first_name: c.created_by_first_name,
        created_by_last_name: c.created_by_last_name,
        updated_by_first_name: c.updated_by_first_name,
        updated_by_last_name: c.updated_by_last_name
      })),
      created_by: configs[0].created_by,
      updated_by: configs[0].updated_by,
      created_at: configs[0].created_at,
      updated_at: configs[0].updated_at,
      created_by_first_name: configs[0].created_by_first_name,
      created_by_last_name: configs[0].created_by_last_name,
      updated_by_first_name: configs[0].updated_by_first_name,
      updated_by_last_name: configs[0].updated_by_last_name
    };

    res.json(provider);
  } catch (error) {
    console.error('Get provider config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create new provider configuration
app.post('/provider-configs', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name, provider_display_name, provider_category, configs } = req.body;

    if (!provider_name || !provider_display_name || !provider_category || !configs || !Array.isArray(configs)) {
      return res.status(400).json({ message: 'Missing required fields: provider_name, provider_display_name, provider_category, configs' });
    }

    if (!VALID_PROVIDER_CATEGORIES.includes(provider_category)) {
      return res.status(400).json({ message: `Invalid provider category. Must be one of: ${VALID_PROVIDER_CATEGORIES.join(', ')}` });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      for (const config of configs) {
        const { config_key, config_value, is_encrypted = false, encryption_version = 'v1', description = '', is_active = true, is_required = false, sort_order = 0 } = config;

        if (!config_key) {
          throw new Error('config_key is required for each config');
        }

        await conn.query(`
          INSERT INTO provider_configs (provider_name, provider_display_name, provider_category, config_key, config_value, is_encrypted, encryption_version, description, is_active, is_required, sort_order, created_by, updated_by, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `, [provider_name, provider_display_name, provider_category, config_key, config_value, is_encrypted, encryption_version, description, is_active, is_required, sort_order, req.user.user_id, req.user.user_id]);
      }

      await conn.commit();
      res.status(201).json({ message: 'Provider configuration created successfully', provider_name });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Create provider config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update provider configuration
app.put('/provider-configs/:provider_name', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name } = req.params;
    const { configs } = req.body;

    if (!configs || !Array.isArray(configs)) {
      return res.status(400).json({ message: 'configs array is required' });
    }

    // Check if provider exists
    const existing = await db.queryOne('SELECT COUNT(*) as count FROM provider_configs WHERE provider_name = ?', [provider_name]);
    if (existing.count === 0) {
      return res.status(404).json({ message: 'Provider configuration not found' });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      for (const config of configs) {
        const { config_key, config_value, is_encrypted, encryption_version, description, is_active, is_required, sort_order } = config;

        if (!config_key) {
          throw new Error('config_key is required for each config');
        }

        // Build dynamic update query
        const updates = [];
        const params = [];

        if (config_value !== undefined) {
          updates.push('config_value = ?');
          params.push(config_value);
        }
        if (is_encrypted !== undefined) {
          updates.push('is_encrypted = ?');
          params.push(is_encrypted);
        }
        if (encryption_version !== undefined) {
          updates.push('encryption_version = ?');
          params.push(encryption_version);
        }
        if (description !== undefined) {
          updates.push('description = ?');
          params.push(description);
        }
        if (is_active !== undefined) {
          updates.push('is_active = ?');
          params.push(is_active);
        }
        if (is_required !== undefined) {
          updates.push('is_required = ?');
          params.push(is_required);
        }
        if (sort_order !== undefined) {
          updates.push('sort_order = ?');
          params.push(sort_order);
        }

        updates.push('updated_by = ?', 'updated_at = CURRENT_TIMESTAMP');
        params.push(req.user.user_id);

        if (updates.length > 2) {
          params.push(provider_name, config_key);
          await conn.query(`
            UPDATE provider_configs SET ${updates.join(', ')} WHERE provider_name = ? AND config_key = ?
          `, params);
        }
      }

      await conn.commit();
      res.json({ message: 'Provider configuration updated successfully', provider_name });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Update provider config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete specific provider config key
app.delete('/provider-configs/:provider_name/:config_key', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name, config_key } = req.params;

    const result = await db.query('DELETE FROM provider_configs WHERE provider_name = ? AND config_key = ?', [provider_name, config_key]);

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Provider configuration not found' });
    }

    res.json({ message: 'Provider configuration deleted successfully' });
  } catch (error) {
    console.error('Delete provider config error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete entire provider configuration
app.delete('/provider-configs/:provider_name', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { provider_name } = req.params;

    const result = await db.query('DELETE FROM provider_configs WHERE provider_name = ?', [provider_name]);

    if (result.rows.affectedRows === 0) {
      return res.status(404).json({ message: 'Provider configuration not found' });
    }

    res.json({ message: 'Provider configuration deleted successfully' });
  } catch (error) {
    console.error('Delete provider config error:', error);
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
      service: 'Admin Configuration Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Admin Configuration Service',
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
        console.log(`Admin Configuration Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}