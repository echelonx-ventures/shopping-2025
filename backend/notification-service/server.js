// Notification Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js, and supporting multiple channels
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

// Import SMS Provider Factory and Providers
const { smsProviderFactory, SMSProviderInterface, TwilioProvider, VonageProvider, PlivoProvider } = require('./src/providers');

// Import Email Provider Manager (created internally or via shared)
// This is imported here since it's in the same service
const { emailProviderManager } = require('./src/email-providers/EmailProviderManager');

// Mock external dependencies for testing
let nodemailer;
if (process.env.NODE_ENV === 'test') {
  nodemailer = {
    createTransporter: () => ({
      sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' })
    })
  };

  // Mock SMS Provider Factory for testing
  jest.mock('./src/providers', () => {
    const mockSendSMS = jest.fn().mockResolvedValue({
      success: true,
      messageId: 'test-sms-id',
      provider: 'twilio',
      status: 'queued'
    });

    return {
      smsProviderFactory: {
        getDefaultProvider: jest.fn().mockResolvedValue({
          sendSMS: mockSendSMS,
          getProviderName: () => 'twilio',
          getCapabilities: () => ({ batchSend: true, deliveryReceipts: true })
        }),
        sendSMSDefault: mockSendSMS,
        sendSMSWithFailover: mockSendSMS,
        getAvailableProviders: () => ['twilio', 'vonage', 'plivo'],
        healthCheckAll: jest.fn().mockResolvedValue({ twilio: true, vonage: true, plivo: true })
      },
      SMSProviderInterface: class {},
      TwilioProvider: class {},
      VonageProvider: class {},
      PlivoProvider: class {}
    };
  });
} else {
  nodemailer = require('nodemailer'); // For email
}

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');

const app = express();
const PORT = process.env.PORT || 3005;
const SERVICE_NAME = 'notification-service';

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

// JWT middleware (for admin/seller access)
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

// Email Provider Manager initialization
async function initializeEmailProviders() {
  try {
    // Configure primary provider from environment
    const primaryProvider = process.env.EMAIL_PROVIDER?.toLowerCase() || 'smtp';
    const primaryConfig = {};

    // Build config based on provider type
    switch (primaryProvider) {
      case 'sendgrid':
        primaryConfig.apiKey = process.env.SENDGRID_API_KEY;
        primaryConfig.defaultFrom = process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER;
        break;
      case 'ses':
        primaryConfig.region = process.env.AWS_SES_REGION || process.env.AWS_REGION || 'us-east-1';
        primaryConfig.accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        primaryConfig.secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
        primaryConfig.defaultFrom = process.env.SES_FROM_EMAIL || process.env.EMAIL_USER;
        break;
      case 'mailgun':
        primaryConfig.apiKey = process.env.MAILGUN_API_KEY;
        primaryConfig.domain = process.env.MAILGUN_DOMAIN;
        primaryConfig.defaultFrom = process.env.MAILGUN_FROM_EMAIL || process.env.EMAIL_USER;
        primaryConfig.host = process.env.MAILGUN_HOST || 'api.mailgun.net';
        break;
      case 'smtp':
      default:
        primaryConfig.host = process.env.SMTP_HOST;
        primaryConfig.port = parseInt(process.env.SMTP_PORT) || 587;
        primaryConfig.secure = process.env.SMTP_SECURE === 'true';
        primaryConfig.auth = {
          user: process.env.SMTP_USER || process.env.EMAIL_USER,
          pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
        };
        primaryConfig.defaultFrom = process.env.SMTP_FROM_EMAIL || process.env.EMAIL_USER;
        primaryConfig.pool = true;
        primaryConfig.maxConnections = parseInt(process.env.SMTP_MAX_CONNECTIONS) || 5;
        primaryConfig.maxMessages = parseInt(process.env.SMTP_MAX_MESSAGES) || 100;
        break;
    }

    // Configure fallback providers
    const fallbacks = [];
    const fallbackProviders = (process.env.EMAIL_FALLBACK_PROVIDERS || '').split(',').filter(Boolean);

    for (const fbProvider of fallbackProviders) {
      const fbConfig = {};
      const providerType = fbProvider.trim().toLowerCase();

      switch (providerType) {
        case 'sendgrid':
          fbConfig.apiKey = process.env.SENDGRID_API_KEY;
          fbConfig.defaultFrom = process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER;
          break;
        case 'ses':
          fbConfig.region = process.env.AWS_SES_REGION || process.env.AWS_REGION || 'us-east-1';
          fbConfig.accessKeyId = process.env.AWS_ACCESS_KEY_ID;
          fbConfig.secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
          fbConfig.defaultFrom = process.env.SES_FROM_EMAIL || process.env.EMAIL_USER;
          break;
        case 'mailgun':
          fbConfig.apiKey = process.env.MAILGUN_API_KEY;
          fbConfig.domain = process.env.MAILGUN_DOMAIN;
          fbConfig.defaultFrom = process.env.MAILGUN_FROM_EMAIL || process.env.EMAIL_USER;
          fbConfig.host = process.env.MAILGUN_HOST || 'api.mailgun.net';
          break;
        case 'smtp':
          fbConfig.host = process.env.SMTP_HOST;
          fbConfig.port = parseInt(process.env.SMTP_PORT) || 587;
          fbConfig.secure = process.env.SMTP_SECURE === 'true';
          fbConfig.auth = {
            user: process.env.SMTP_USER || process.env.EMAIL_USER,
            pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
          };
          fbConfig.defaultFrom = process.env.SMTP_FROM_EMAIL || process.env.EMAIL_USER;
          break;
      }

      if (Object.keys(fbConfig).length > 0) {
        fallbacks.push({ type: providerType, config: fbConfig });
      }
    }

    await emailProviderManager.initialize({
      primary: primaryProvider,
      primaryConfig,
      fallbacks
    });

    console.log(`Email provider initialized: ${primaryProvider}`);
    if (fallbacks.length > 0) {
      console.log(`Email fallback providers: ${fallbacks.map(f => f.type).join(', ')}`);
    }
  } catch (error) {
    console.error('Failed to initialize email providers:', error.message);
    // Fallback to basic SMTP if available
    if (process.env.SMTP_HOST || process.env.EMAIL_USER) {
      console.log('Falling back to basic SMTP configuration');
      await emailProviderManager.initialize({
        primary: 'smtp',
        primaryConfig: {
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER || process.env.EMAIL_USER,
            pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
          },
          defaultFrom: process.env.SMTP_FROM_EMAIL || process.env.EMAIL_USER
        }
      });
    }
  }
}

// Initialize SMS Provider Factory
async function initializeSMSProviders() {
  const providers = [];

  // Initialize Twilio if configured
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    providers.push({
      name: 'twilio',
      config: {
        accountSid: process.env.TWILIO_ACCOUNT_SID,
        authToken: process.env.TWILIO_AUTH_TOKEN,
        from: process.env.TWILIO_PHONE_NUMBER
      }
    });
  }

  // Initialize Vonage if configured
  if (process.env.VONAGE_API_KEY && process.env.VONAGE_API_SECRET) {
    providers.push({
      name: 'vonage',
      config: {
        apiKey: process.env.VONAGE_API_KEY,
        apiSecret: process.env.VONAGE_API_SECRET,
        applicationId: process.env.VONAGE_APPLICATION_ID,
        privateKey: process.env.VONAGE_PRIVATE_KEY,
        from: process.env.VONAGE_FROM || process.env.VONAGE_BRAND_NAME
      }
    });
  }

  // Initialize Plivo if configured
  if (process.env.PLIVO_AUTH_ID && process.env.PLIVO_AUTH_TOKEN) {
    providers.push({
      name: 'plivo',
      config: {
        authId: process.env.PLIVO_AUTH_ID,
        authToken: process.env.PLIVO_AUTH_TOKEN,
        from: process.env.PLIVO_FROM
      }
    });
  }

  // Create and initialize providers
  for (const provider of providers) {
    try {
      await smsProviderFactory.createProvider(provider.name, provider.config);
      console.log(`SMS Provider ${provider.name} initialized successfully`);
    } catch (error) {
      console.error(`Failed to initialize SMS provider ${provider.name}:`, error.message);
    }
  }

  // Set default provider (prefer Twilio, then Vonage, then Plivo)
  const defaultOrder = ['twilio', 'vonage', 'plivo'];
  for (const name of defaultOrder) {
    if (smsProviderFactory.providers.has(name)) {
      smsProviderFactory.setDefaultProvider(name);
      console.log(`Default SMS provider set to: ${name}`);
      break;
    }
  }

  if (!smsProviderFactory.defaultProvider && providers.length > 0) {
    // Fallback to first available
    smsProviderFactory.setDefaultProvider(providers[0].name);
    console.log(`Default SMS provider set to: ${providers[0].name}`);
  }
}

// Function to send email using the new provider manager
const sendEmail = async (to, subject, html, options = {}) => {
  const emailOptions = {
    to,
    subject,
    html,
    text: options.text,
    from: options.from || process.env.EMAIL_USER,
    replyTo: options.replyTo,
    attachments: options.attachments,
    priority: options.priority,
    headers: options.headers
  };

  try {
    // Use specific provider if requested
    if (options.provider) {
      return await emailProviderManager.sendEmailWithProvider(options.provider, emailOptions);
    }

    // Use provider manager with automatic fallback
    return await emailProviderManager.sendEmail(emailOptions);
  } catch (error) {
    console.error('Email error:', error);
    return { success: false, error: error.message };
  }
};

// Function to send SMS using the provider factory
const sendSMS = async (to, body, options = {}) => {
  try {
    // Use provider from options or default
    const providerName = options.provider;

    if (providerName) {
      const result = await smsProviderFactory.sendSMS(providerName, { to, body, from: options.from }, options.config);
      return result;
    }

    // Use default provider with optional failover
    const useFailover = options.failover !== false && process.env.SMS_FAILOVER === 'true';

    if (useFailover) {
      const providerNames = options.providerOrder || ['twilio', 'vonage', 'plivo'];
      const configs = {
        twilio: { accountSid: process.env.TWILIO_ACCOUNT_SID, authToken: process.env.TWILIO_AUTH_TOKEN, from: process.env.TWILIO_PHONE_NUMBER },
        vonage: { apiKey: process.env.VONAGE_API_KEY, apiSecret: process.env.VONAGE_API_SECRET, from: process.env.VONAGE_FROM },
        plivo: { authId: process.env.PLIVO_AUTH_ID, authToken: process.env.PLIVO_AUTH_TOKEN, from: process.env.PLIVO_FROM }
      };

      return await smsProviderFactory.sendSMSWithFailover(providerNames, { to, body, from: options.from }, configs);
    }

    return await smsProviderFactory.sendSMSDefault({ to, body, from: options.from });
  } catch (error) {
    console.error('SMS error:', error);
    return { success: false, error: error.message, provider: options.provider || 'default' };
  }
};

// Function to send push notification (placeholder)
const sendPushNotification = async (userId, title, body) => {
  // This would integrate with FCM or APNs in a real implementation
  console.log(`Push notification to ${userId}: ${title} - ${body}`);
  return { success: true, notificationId: `push_${Date.now()}` };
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

    // Initialize email and SMS providers
    await initializeEmailProviders();
    await initializeSMSProviders();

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

// Send notification
app.post('/send', authenticateToken, async (req, res) => {
  try {
    const { user_id, notification_type, title, message, email, phone, sms_provider, sms_failover } = req.body;

    // Validate required fields
    if (!user_id && !email && !phone) {
      return res.status(400).json({ message: 'Either user_id, email, or phone is required' });
    }

    if (!notification_type || !message) {
      return res.status(400).json({ message: 'Notification type and message are required' });
    }

    // Get user details if user_id provided
    let user = null;
    if (user_id) {
      const users = await db.queryAll('SELECT email, phone FROM users WHERE user_id = ?', [user_id]);
      if (users.length > 0) {
        user = users[0];
      } else {
        return res.status(404).json({ message: 'User not found' });
      }
    }

    // Use provided contact info or user's info
    const targetEmail = email || (user && user.email);
    const targetPhone = phone || (user && user.phone);

    let emailResult = null;
    let smsResult = null;
    let pushResult = null;

    // Send email if requested and email is available
    if (notification_type === 'email' && targetEmail) {
      emailResult = await sendEmail(targetEmail, title || 'Notification', message);
    }

    // Send SMS if requested and phone is available
    if (notification_type === 'sms' && targetPhone) {
      smsResult = await sendSMS(targetPhone, message, {
        provider: sms_provider,
        failover: sms_failover,
        from: undefined // Will use provider default
      });
    }

    // Send push notification
    if (notification_type === 'push' && user_id) {
      pushResult = await sendPushNotification(user_id, title || 'Notification', message);
    }

    // Store notification in database
    const result = await db.query(
      `INSERT INTO notifications (user_id, notification_type, title, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [user_id || null, notification_type, title || '', message, 'sent']
    );

    res.json({
      message: 'Notification sent successfully',
      notification_id: result.insertId,
      email_result: emailResult,
      sms_result: smsResult,
      push_result: pushResult
    });
  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create notification template
app.post('/template', authenticateToken, async (req, res) => {
  try {
    const { name, subject, body, notification_type } = req.body;

    if (!name || !body || !notification_type) {
      return res.status(400).json({ message: 'Name, body, and notification_type are required' });
    }

    const result = await db.query(
      `INSERT INTO notification_templates (name, subject, body, notification_type, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [name, subject || '', body, notification_type, req.user.user_id]
    );

    res.status(201).json({
      message: 'Template created successfully',
      template_id: result.insertId
    });
  } catch (error) {
    console.error('Create template error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user notifications
app.get('/user/:user_id', authenticateToken, async (req, res) => {
  try {
    // Check if user is requesting their own notifications or is admin
    if (req.user.user_id != req.params.user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const notifications = await db.queryAll(
      `SELECT notification_id, notification_type, title, message, status, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.params.user_id]
    );

    res.json(notifications);
  } catch (error) {
    console.error('Get user notifications error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get notification templates
app.get('/templates', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const templates = await db.queryAll(
      'SELECT template_id, name, subject, body, notification_type FROM notification_templates ORDER BY created_at DESC'
    );

    res.json(templates);
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Bulk notification (admin only)
app.post('/bulk', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { user_ids, notification_type, title, message, sms_provider, sms_failover } = req.body;

    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ message: 'Valid user_ids array is required' });
    }

    if (!notification_type || !message) {
      return res.status(400).json({ message: 'Notification type and message are required' });
    }

    // Get user details for notifications
    const placeholders = user_ids.map(() => '?').join(',');
    const users = await db.queryAll(
      `SELECT user_id, email, phone FROM users WHERE user_id IN (${placeholders})`,
      user_ids
    );

    const results = [];
    for (const user of users) {
      let result = null;

      if (notification_type === 'email' && user.email) {
        result = await sendEmail(user.email, title || 'Notification', message);
      } else if (notification_type === 'sms' && user.phone) {
        result = await sendSMS(user.phone, message, {
          provider: sms_provider,
          failover: sms_failover
        });
      } else if (notification_type === 'push') {
        result = await sendPushNotification(user.user_id, title || 'Notification', message);
      }

      // Store notification in database
      const dbResult = await db.query(
        `INSERT INTO notifications (user_id, notification_type, title, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [user.user_id, notification_type, title || '', message, result?.success ? 'sent' : 'failed']
      );

      results.push({
        user_id: user.user_id,
        notification_id: dbResult.insertId,
        success: result?.success || false
      });
    }

    res.json({
      message: 'Bulk notifications processed',
      results
    });
  } catch (error) {
    console.error('Bulk notification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// SMS Provider management endpoints (admin only)

// Get available SMS providers
app.get('/sms/providers', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const providers = smsProviderFactory.getAvailableProviders();
    const initialized = Array.from(smsProviderFactory.providers.keys());
    const defaultProvider = smsProviderFactory.defaultProvider;

    // Get capabilities for each provider
    const capabilities = {};
    for (const name of providers) {
      try {
        const provider = await smsProviderFactory.getProvider(name);
        capabilities[name] = provider.getCapabilities();
      } catch (e) {
        capabilities[name] = { error: 'Not initialized' };
      }
    }

    res.json({
      available: providers,
      initialized,
      default: defaultProvider,
      capabilities
    });
  } catch (error) {
    console.error('Get SMS providers error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Send SMS via specific provider (for testing)
app.post('/sms/send', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { to, body, provider, from, failover } = req.body;

    if (!to || !body) {
      return res.status(400).json({ message: 'to and body are required' });
    }

    const result = await sendSMS(to, body, {
      provider,
      failover,
      from
    });

    res.json(result);
  } catch (error) {
    console.error('Send SMS error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get SMS delivery status
app.get('/sms/status/:messageId', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { messageId } = req.params;
    const { provider } = req.query;

    if (!provider) {
      return res.status(400).json({ message: 'provider query parameter is required' });
    }

    const smsProvider = await smsProviderFactory.getProvider(provider);
    const result = await smsProvider.getDeliveryStatus(messageId);

    res.json(result);
  } catch (error) {
    console.error('Get SMS status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check for SMS providers
app.get('/sms/health', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const health = await smsProviderFactory.healthCheckAll();
    res.json({ providers: health });
  } catch (error) {
    console.error('SMS health check error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Email Provider management endpoints (admin only)

// Get available email providers
app.get('/email/providers', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const providers = emailProviderManager.getSupportedProviders();
    const status = emailProviderManager.getStatus();
    const validation = await emailProviderManager.validateAll();

    res.json({
      available: providers,
      status,
      validation
    });
  } catch (error) {
    console.error('Get email providers error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Send email via specific provider (for testing)
app.post('/email/send', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { to, subject, html, text, provider, from, replyTo, attachments } = req.body;

    if (!to || !subject || (!html && !text)) {
      return res.status(400).json({ message: 'to, subject, and html or text are required' });
    }

    const result = await sendEmail(to, subject, html, {
      provider,
      from,
      replyTo,
      text,
      attachments
    });

    res.json(result);
  } catch (error) {
    console.error('Send email error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Validate email provider configuration
app.post('/email/validate', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { provider: providerName } = req.body;

    if (providerName) {
      // Validate specific provider
      const provider = emailProviderManager.providers.get(providerName);
      if (!provider) {
        return res.status(404).json({ message: `Provider not found: ${providerName}` });
      }
      const result = await provider.validateConfig();
      res.json({ provider: providerName, ...result });
    } else {
      // Validate all providers
      const results = await emailProviderManager.validateAll();
      res.json(results);
    }
  } catch (error) {
    console.error('Validate email provider error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check for email providers
app.get('/email/health', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const validation = await emailProviderManager.validateAll();
    const status = emailProviderManager.getStatus();

    res.json({
      providers: validation,
      status
    });
  } catch (error) {
    console.error('Email health check error:', error);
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
      service: 'Notification Service',
      timestamp: new Date().toISOString(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Notification Service',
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
        console.log(`Notification Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}