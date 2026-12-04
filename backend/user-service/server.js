// User Service with Social Authentication Providers
// Implements AuthProviderInterface for Google, Facebook, Apple, GitHub, and OIDC
// Uses ProviderRegistry for database connection management

require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const helmet = require('helmet');
const session = require('express-session');
const passport = require('passport');

const {
  AuthProviderFactory,
  SocialLoginHandler
} = require('./auth-providers');

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared/providers/ServiceProviderInit');

const { sendPlatformEmail, escapeHtml } = require('../shared/notify');
const crypto = require('crypto');

// Reset links are single-use: the token carries a fingerprint of the password
// hash it was issued for, so it stops working once the password changes.
const passwordFingerprint = (hash) => crypto.createHash('sha256').update(String(hash || '')).digest('hex').slice(0, 16);

const app = express();
const PORT = process.env.PORT || 3001;
const SERVICE_NAME = 'user-service';

// Enable CORS for domain
app.use(cors({
  origin: [
    'https://easyshop.echelonxventures.org',
    'https://www.easyshop.echelonxventures.org',
    'https://api.easyshop.echelonxventures.org',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173',
    'http://localhost:8080'
  ],
  credentials: true
}));

// Security headers
app.use(helmet({
  contentSecurityPolicy: false // Disable for development
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// Session middleware (required for OAuth flows)
app.use(session({
  secret: process.env.SESSION_SECRET || 'easyshop_session_secret_change_in_production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Database connection
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'ecommerce_user',
  password: process.env.DB_PASSWORD || 'securepassword',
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
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key', (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Initialize Social Login Handler (re-created in initializeService once the
// shared MySQL provider is ready, so this must be `let`)
let socialLoginHandler = new SocialLoginHandler(
  pool,
  process.env.JWT_SECRET || 'fallback_secret_key',
  process.env.JWT_EXPIRY || '7d'
);

// Configure Auth Providers from environment
const authConfig = {
  baseURL: process.env.AUTH_BASE_URL || `http://localhost:${PORT}`,
  successRedirect: process.env.AUTH_SUCCESS_REDIRECT || 'http://localhost:3000/auth/success',
  failureRedirect: process.env.AUTH_FAILURE_REDIRECT || 'http://localhost:3000/auth/failure',
  google: {
    enabled: process.env.GOOGLE_ENABLED === 'true',
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
    scope: ['profile', 'email']
  },
  facebook: {
    enabled: process.env.FACEBOOK_ENABLED === 'true',
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: process.env.FACEBOOK_CALLBACK_URL,
    scope: ['email', 'public_profile'],
    profileFields: ['id', 'displayName', 'name', 'emails', 'picture.type(large)']
  },
  apple: {
    enabled: process.env.APPLE_ENABLED === 'true',
    clientID: process.env.APPLE_CLIENT_ID, // Service ID
    teamID: process.env.APPLE_TEAM_ID,
    keyID: process.env.APPLE_KEY_ID,
    privateKey: process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    callbackURL: process.env.APPLE_CALLBACK_URL,
    scope: ['name', 'email']
  },
  github: {
    enabled: process.env.GITHUB_ENABLED === 'true',
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: process.env.GITHUB_CALLBACK_URL,
    scope: ['user:email']
  },
  oidc: {
    enabled: process.env.OIDC_ENABLED === 'true',
    providerName: process.env.OIDC_PROVIDER_NAME || 'oidc',
    issuer: process.env.OIDC_ISSUER,
    clientID: process.env.OIDC_CLIENT_ID,
    clientSecret: process.env.OIDC_CLIENT_SECRET,
    callbackURL: process.env.OIDC_CALLBACK_URL,
    scope: ['openid', 'profile', 'email'],
    authorizationURL: process.env.OIDC_AUTHORIZATION_URL,
    tokenURL: process.env.OIDC_TOKEN_URL,
    userInfoURL: process.env.OIDC_USERINFO_URL,
    jwksURI: process.env.OIDC_JWKS_URI,
    skipUserProfile: process.env.OIDC_SKIP_USER_PROFILE === 'true'
  }
};

// Create and initialize auth provider factory
const authFactory = AuthProviderFactory.fromConfig(authConfig);
authFactory.initializePassport(passport);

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
          user: process.env.DB_USER || 'ecommerce_user',
          password: process.env.DB_PASSWORD || 'securepassword',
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

    // Initialize Social Login Handler with database provider
    socialLoginHandler = new SocialLoginHandler(
      db,
      process.env.JWT_SECRET || 'fallback_secret_key',
      process.env.JWT_EXPIRY || '7d'
    );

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
// AUTHENTICATION ROUTES
// ============================================

// Health check
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'User Service Healthy' : 'User Service Degraded',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'User Service Unhealthy',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'EasyShop User Service - AI-Powered E-Commerce Platform',
    service: SERVICE_NAME,
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    status: 'healthy',
    authProviders: Array.from(authFactory.getAllProviders().keys())
  });
});

// Get available auth providers
app.get('/auth/providers', (req, res) => {
  const providers = [];
  for (const [name, provider] of authFactory.getAllProviders()) {
    if (provider.validateConfig()) {
      providers.push({
        name,
        label: name.charAt(0).toUpperCase() + name.slice(1),
        authUrl: `${req.protocol}://${req.get('host')}${provider.getRoutes().auth}`
      });
    }
  }
  res.json({ providers });
});

// Initiate social login
app.get('/auth/:provider', (req, res, next) => {
  const providerName = req.params.provider.toLowerCase();
  const provider = authFactory.getProvider(providerName);

  if (!provider || !provider.validateConfig()) {
    return res.status(404).json({ message: 'Authentication provider not found or not configured' });
  }

  const strategyName = providerName;
  const routes = provider.getRoutes();

  // Store the original request URL for redirect after auth
  req.session.authRedirect = req.query.redirect || routes.successRedirect;

  passport.authenticate(strategyName, {
    scope: provider.config.scope,
    session: false
  })(req, res, next);
});

// Social login callback
app.get('/auth/:provider/callback', (req, res, next) => {
  const providerName = req.params.provider.toLowerCase();
  const provider = authFactory.getProvider(providerName);

  if (!provider || !provider.validateConfig()) {
    return res.status(404).json({ message: 'Authentication provider not found or not configured' });
  }

  const strategyName = providerName;
  const routes = provider.getRoutes();

  passport.authenticate(strategyName, { session: false }, async (err, profile, info) => {
    if (err) {
      console.error(`Authentication error (${providerName}):`, err);
      return res.redirect(`${routes.failureRedirect}?error=auth_failed&message=${encodeURIComponent(err.message)}`);
    }

    if (!profile) {
      return res.redirect(`${routes.failureRedirect}?error=no_profile&message=${encodeURIComponent('Failed to retrieve user profile')}`);
    }

    try {
      // Handle social login - find or create user
      const result = await socialLoginHandler.handleSocialLogin(profile);

      // Determine redirect URL
      const redirectUrl = req.session.authRedirect || routes.successRedirect;
      delete req.session.authRedirect;

      // Append token as query parameter (for SPA) or use fragment
      const separator = redirectUrl.includes('?') ? '&' : '?';
      const finalRedirect = `${redirectUrl}${separator}token=${result.token}&user_id=${result.user.user_id}&isNewUser=${result.isNewUser}`;

      return res.redirect(finalRedirect);
    } catch (error) {
      console.error(`Social login handling error (${providerName}):`, error);
      return res.redirect(`${routes.failureRedirect}?error=login_failed&message=${encodeURIComponent(error.message)}`);
    }
  })(req, res, next);
});

// ============================================
// TRADITIONAL AUTH ROUTES (Email/Password)
// ============================================

// Register new user
app.post('/register', async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone } = req.body;

    if (!email || !password || !first_name || !last_name) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Validate password strength
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    // Check if user exists
    const [existing] = await pool.execute(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, user_type, is_active, email_verified)
       VALUES (?, ?, ?, ?, ?, 'customer', TRUE, FALSE)`,
      [email, passwordHash, first_name, last_name, phone || null]
    );

    // Generate verification token (in production, send via email)
    const verificationToken = jwt.sign(
      { user_id: result.insertId, email, type: 'email_verification' },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '24h' }
    );

    // Generate JWT token
    const token = jwt.sign(
      { user_id: result.insertId, email, user_type: 'customer' },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: process.env.JWT_EXPIRY || '7d' }
    );

    res.status(201).json({
      message: 'Registration successful',
      user: {
        user_id: result.insertId,
        email,
        first_name,
        last_name,
        user_type: 'customer',
        is_active: true,
        email_verified: false
      },
      token,
      verificationToken // In production, send this via email instead
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

// Login with email/password
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    // Find user
    const [users] = await pool.execute(
      'SELECT * FROM users WHERE email = ? AND is_active = TRUE',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = users[0];

    // Check if user has password (not social-only)
    if (!user.password_hash) {
      return res.status(401).json({ message: 'This account uses social login. Please use the social login button.' });
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, user_type: user.user_type },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: process.env.JWT_EXPIRY || '7d' }
    );

    res.json({
      message: 'Login successful',
      user: {
        user_id: user.user_id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        user_type: user.user_type,
        is_active: user.is_active,
        email_verified: user.email_verified,
        social_provider: user.social_provider
      },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// Forgot password
app.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email required' });
    }

    const [users] = await pool.execute(
      'SELECT user_id, first_name, password_hash FROM users WHERE email = ? AND is_active = TRUE',
      [email]
    );

    // Always return success to prevent email enumeration
    if (users.length === 0) {
      return res.json({ message: 'If the email exists, a reset link has been sent' });
    }

    const user = users[0];

    // Generate reset token (valid 1 hour, single-use via the password fingerprint)
    const resetToken = jwt.sign(
      { user_id: user.user_id, email, type: 'password_reset', pwv: passwordFingerprint(user.password_hash) },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '1h' }
    );

    // The token is only ever sent to the account's email address: never in this
    // response and never in logs (either would let anyone take over the account).
    const siteUrl = (process.env.FRONTEND_URL || 'https://easyshop.echelonxventures.org').replace(/\/$/, '');
    const link = `${siteUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
    const name = escapeHtml(user.first_name || 'there');
    const result = await sendPlatformEmail({
      service: 'user-service',
      to: email,
      subject: 'Reset your EasyShop password',
      html: `<p>Hi ${name},</p><p>We received a request to reset your password. This link works once and expires in 1 hour:</p>`
        + `<p><a href="${link}">Reset my password</a></p><p>If you didn't ask for this, you can ignore this email.</p>`,
      text: `Hi ${user.first_name || 'there'},\n\nReset your password (works once, expires in 1 hour):\n${link}\n\nIf you didn't ask for this, ignore this email.`,
    });
    if (!result.sent) {
      console.error(`Password reset email for user ${user.user_id} could not be sent: ${result.error}`);
    }

    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Failed to process request' });
  }
});

// Reset password
app.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ message: 'Token and new password required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key');
    } catch (err) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    if (decoded.type !== 'password_reset') {
      return res.status(400).json({ message: 'Invalid token type' });
    }

    const [owners] = await pool.execute('SELECT password_hash FROM users WHERE user_id = ? AND is_active = TRUE', [decoded.user_id]);
    if (owners.length === 0 || decoded.pwv !== passwordFingerprint(owners[0].password_hash)) {
      return res.status(400).json({ message: 'This reset link has already been used or is no longer valid. Request a new one.' });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(password, 12);

    // Update password
    await pool.execute(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [passwordHash, decoded.user_id]
    );

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Failed to reset password' });
  }
});

// ============================================
// USER PROFILE ROUTES (Protected)
// ============================================

// Get current user profile
app.get('/profile', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT user_id, email, first_name, last_name, phone, user_type, is_active, email_verified, social_provider, preferred_language, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user: users[0] });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Failed to get profile' });
  }
});

// Update user profile
app.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, phone, preferred_language } = req.body;

    const updates = [];
    const values = [];

    if (first_name !== undefined) {
      updates.push('first_name = ?');
      values.push(first_name);
    }
    if (last_name !== undefined) {
      updates.push('last_name = ?');
      values.push(last_name);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      values.push(phone);
    }
    if (preferred_language !== undefined) {
      updates.push('preferred_language = ?');
      values.push(preferred_language);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(req.user.user_id);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`,
      values
    );

    const [users] = await pool.execute(
      'SELECT user_id, email, first_name, last_name, phone, user_type, is_active, email_verified, social_provider, preferred_language FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    res.json({ user: users[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// Change password
app.post('/change-password', authenticateToken, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({ message: 'Current and new password required' });
    }

    if (new_password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    // Get user with password hash
    const [users] = await pool.execute(
      'SELECT password_hash FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];

    // Check if user has password (not social-only)
    if (!user.password_hash) {
      return res.status(400).json({ message: 'Cannot change password for social login accounts' });
    }

    // Verify current password
    const validPassword = await bcrypt.compare(current_password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(new_password, 12);

    // Update password
    await pool.execute(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [passwordHash, req.user.user_id]
    );

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Failed to change password' });
  }
});

// Link social account to current user
app.post('/link-social/:provider', authenticateToken, async (req, res) => {
  try {
    const providerName = req.params.provider.toLowerCase();
    const provider = authFactory.getProvider(providerName);

    if (!provider || !provider.validateConfig()) {
      return res.status(404).json({ message: 'Authentication provider not found or not configured' });
    }

    // This endpoint expects the social profile from a completed OAuth flow
    // In practice, you'd use the passport strategy to get the profile
    // For now, we'll accept profile data in the request body
    const { profile } = req.body;

    if (!profile || !profile.providerId || !profile.provider) {
      return res.status(400).json({ message: 'Invalid social profile data' });
    }

    const updatedUser = await socialLoginHandler.linkSocialAccount(req.user.user_id, profile);

    res.json({
      message: 'Social account linked successfully',
      user: {
        user_id: updatedUser.user_id,
        email: updatedUser.email,
        first_name: updatedUser.first_name,
        last_name: updatedUser.last_name,
        social_provider: updatedUser.social_provider
      }
    });
  } catch (error) {
    console.error('Link social error:', error);
    res.status(500).json({ message: 'Failed to link social account' });
  }
});

// Unlink social account
app.delete('/unlink-social/:provider', authenticateToken, async (req, res) => {
  try {
    const providerName = req.params.provider.toLowerCase();

    const success = await socialLoginHandler.unlinkSocialAccount(req.user.user_id, providerName);

    if (!success) {
      return res.status(404).json({ message: 'Social account not found or already unlinked' });
    }

    res.json({ message: 'Social account unlinked successfully' });
  } catch (error) {
    console.error('Unlink social error:', error);
    res.status(500).json({ message: 'Failed to unlink social account' });
  }
});

// Get linked social accounts
app.get('/linked-accounts', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT social_id, social_provider FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];
    const linkedAccounts = [];

    if (user.social_id && user.social_provider) {
      linkedAccounts.push({
        provider: user.social_provider,
        providerId: user.social_id
      });
    }

    res.json({ linkedAccounts });
  } catch (error) {
    console.error('Get linked accounts error:', error);
    res.status(500).json({ message: 'Failed to get linked accounts' });
  }
});

// ============================================
// ADMIN ROUTES
// ============================================

// Get all users (admin only)
app.get('/admin/users', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT user_id, email, first_name, last_name, user_type, is_active, email_verified, social_provider, created_at FROM users';
    const params = [];

    if (search) {
      query += ' WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ?';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [users] = await pool.execute(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users';
    const countParams = [];
    if (search) {
      countQuery += ' WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ?';
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const [countResult] = await pool.execute(countQuery, countParams);

    res.json({
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult[0].total,
        pages: Math.ceil(countResult[0].total / limit)
      }
    });
  } catch (error) {
    console.error('Admin get users error:', error);
    res.status(500).json({ message: 'Failed to get users' });
  }
});

// Update user (admin only)
app.put('/admin/users/:userId', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { userId } = req.params;
    const { user_type, is_active, email_verified } = req.body;

    if (user_type !== undefined && !['customer', 'seller', 'admin', 'support'].includes(user_type)) {
      return res.status(400).json({ message: 'Invalid user type' });
    }
    // An admin can't demote or deactivate themselves (avoids locking out the last admin)
    if (String(userId) === String(req.user.user_id)
        && ((user_type !== undefined && user_type !== 'admin') || is_active === false)) {
      return res.status(400).json({ message: "You can't remove your own admin access or deactivate your own account" });
    }

    const updates = [];
    const values = [];

    if (user_type !== undefined) {
      updates.push('user_type = ?');
      values.push(user_type);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(is_active);
    }
    if (email_verified !== undefined) {
      updates.push('email_verified = ?');
      values.push(email_verified);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(userId);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`,
      values
    );

    const [users] = await pool.execute(
      'SELECT user_id, email, first_name, last_name, user_type, is_active, email_verified, social_provider FROM users WHERE user_id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user: users[0] });
  } catch (error) {
    console.error('Admin update user error:', error);
    res.status(500).json({ message: 'Failed to update user' });
  }
});

// Delete user (admin only)
app.delete('/admin/users/:userId', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { userId } = req.params;

    // Prevent self-deletion
    if (parseInt(userId) === req.user.user_id) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    const [result] = await pool.execute('DELETE FROM users WHERE user_id = ?', [userId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Admin delete user error:', error);
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

// ============================================
// ERROR HANDLING
// ============================================

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    message: 'API endpoint not found',
    service: SERVICE_NAME,
    path: req.originalUrl
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('User Service Error:', error);
  res.status(500).json({
    message: 'Internal Server Error',
    service: SERVICE_NAME,
    error: process.env.NODE_ENV === 'production' ? 'An error occurred' : error.message
  });
});

// Export app for testing
module.exports = app;

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`User Service running on port ${PORT}`);
        console.log(`Auth providers configured: ${Array.from(authFactory.getAllProviders().keys()).join(', ') || 'none'}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}