/**
 * Authentication Providers Module
 * Implements AuthProviderInterface for Google, Facebook, Apple, GitHub, and OIDC providers
 */

const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const { Strategy: FacebookStrategy } = require('passport-facebook');
const { Strategy: AppleStrategy } = require('passport-apple');
const { Strategy: GitHubStrategy } = require('passport-github2');
const { Strategy: OIDCStrategy } = require('passport-openidconnect');
const passport = require('passport');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

/**
 * Base interface for authentication providers
 * All providers must implement this interface
 */
class AuthProviderInterface {
  constructor(config) {
    this.config = config;
    this.providerName = this.constructor.name.replace('Provider', '').toLowerCase();
  }

  /**
   * Get the Passport strategy for this provider
   * @returns {passport.Strategy}
   */
  getStrategy() {
    throw new Error('getStrategy() must be implemented by subclass');
  }

  /**
   * Extract user profile from provider response
   * @param {Object} profile - Raw profile from provider
   * @returns {Object} Normalized user profile
   */
  extractProfile(profile) {
    throw new Error('extractProfile() must be implemented by subclass');
  }

  /**
   * Get the provider name
   * @returns {string}
   */
  getProviderName() {
    return this.providerName;
  }

  /**
   * Get the authentication routes
   * @returns {Object} Route configuration
   */
  getRoutes() {
    return {
      auth: `/auth/${this.providerName}`,
      callback: `/auth/${this.providerName}/callback`,
      successRedirect: this.config.successRedirect || '/auth/success',
      failureRedirect: this.config.failureRedirect || '/auth/failure'
    };
  }

  /**
   * Validate provider configuration
   * @returns {boolean}
   */
  validateConfig() {
    throw new Error('validateConfig() must be implemented by subclass');
  }
}

/**
 * Google OAuth2 Provider
 */
class GoogleProvider extends AuthProviderInterface {
  constructor(config) {
    super(config);
    this.providerName = 'google';
  }

  validateConfig() {
    return !!(this.config.clientID && this.config.clientSecret);
  }

  getStrategy() {
    return new GoogleStrategy(
      {
        clientID: this.config.clientID,
        clientSecret: this.config.clientSecret,
        callbackURL: this.config.callbackURL,
        scope: this.config.scope || ['profile', 'email'],
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          const normalizedProfile = this.extractProfile(profile, accessToken, refreshToken);
          return done(null, normalizedProfile);
        } catch (error) {
          return done(error, null);
        }
      }
    );
  }

  extractProfile(profile, accessToken, refreshToken) {
    const emails = profile.emails || [];
    const primaryEmail = emails.find(e => e.verified) || emails[0];

    return {
      provider: 'google',
      providerId: profile.id,
      email: primaryEmail?.value || null,
      emailVerified: primaryEmail?.verified || false,
      firstName: profile.name?.givenName || '',
      lastName: profile.name?.familyName || '',
      displayName: profile.displayName || '',
      picture: profile.photos?.[0]?.value || null,
      accessToken,
      refreshToken,
      rawProfile: profile
    };
  }
}

/**
 * Facebook OAuth2 Provider
 */
class FacebookProvider extends AuthProviderInterface {
  constructor(config) {
    super(config);
    this.providerName = 'facebook';
  }

  validateConfig() {
    return !!(this.config.clientID && this.config.clientSecret);
  }

  getStrategy() {
    return new FacebookStrategy(
      {
        clientID: this.config.clientID,
        clientSecret: this.config.clientSecret,
        callbackURL: this.config.callbackURL,
        profileFields: this.config.profileFields || ['id', 'displayName', 'name', 'emails', 'picture.type(large)'],
        scope: this.config.scope || ['email', 'public_profile'],
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          const normalizedProfile = this.extractProfile(profile, accessToken, refreshToken);
          return done(null, normalizedProfile);
        } catch (error) {
          return done(error, null);
        }
      }
    );
  }

  extractProfile(profile, accessToken, refreshToken) {
    const emails = profile.emails || [];
    const primaryEmail = emails[0];

    return {
      provider: 'facebook',
      providerId: profile.id,
      email: primaryEmail?.value || null,
      emailVerified: false, // Facebook doesn't always provide verified status
      firstName: profile.name?.givenName || '',
      lastName: profile.name?.familyName || '',
      displayName: profile.displayName || '',
      picture: profile.photos?.[0]?.value || null,
      accessToken,
      refreshToken,
      rawProfile: profile
    };
  }
}

/**
 * Apple Sign In Provider
 */
class AppleProvider extends AuthProviderInterface {
  constructor(config) {
    super(config);
    this.providerName = 'apple';
  }

  validateConfig() {
    return !!(this.config.clientID && this.config.teamID && this.config.keyID && this.config.privateKey);
  }

  getStrategy() {
    return new AppleStrategy(
      {
        clientID: this.config.clientID, // Service ID
        teamID: this.config.teamID,
        keyID: this.config.keyID,
        privateKey: this.config.privateKey,
        callbackURL: this.config.callbackURL,
        scope: this.config.scope || ['name', 'email'],
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, idToken, profile, done) => {
        try {
          const normalizedProfile = this.extractProfile(profile, idToken, accessToken, refreshToken);
          return done(null, normalizedProfile);
        } catch (error) {
          return done(error, null);
        }
      }
    );
  }

  extractProfile(profile, idToken, accessToken, refreshToken) {
    // Apple returns user info in the ID token and profile
    const email = profile.email || (idToken && this.decodeIdToken(idToken).email) || null;
    const emailVerified = profile.emailVerified || (idToken && this.decodeIdToken(idToken).email_verified) || false;

    // Apple only provides name on first login
    const firstName = profile.name?.firstName || '';
    const lastName = profile.name?.lastName || '';

    return {
      provider: 'apple',
      providerId: profile.sub || profile.id,
      email,
      emailVerified,
      firstName,
      lastName,
      displayName: `${firstName} ${lastName}`.trim() || 'Apple User',
      picture: null, // Apple doesn't provide profile picture
      accessToken,
      refreshToken,
      idToken,
      rawProfile: profile
    };
  }

  decodeIdToken(idToken) {
    try {
      // Decode JWT without verification (for extracting claims)
      const base64Url = idToken.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = Buffer.from(base64, 'base64').toString('utf8');
      return JSON.parse(jsonPayload);
    } catch (error) {
      return {};
    }
  }
}

/**
 * GitHub OAuth2 Provider
 */
class GitHubProvider extends AuthProviderInterface {
  constructor(config) {
    super(config);
    this.providerName = 'github';
  }

  validateConfig() {
    return !!(this.config.clientID && this.config.clientSecret);
  }

  getStrategy() {
    return new GitHubStrategy(
      {
        clientID: this.config.clientID,
        clientSecret: this.config.clientSecret,
        callbackURL: this.config.callbackURL,
        scope: this.config.scope || ['user:email'],
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          const normalizedProfile = this.extractProfile(profile, accessToken, refreshToken);
          return done(null, normalizedProfile);
        } catch (error) {
          return done(error, null);
        }
      }
    );
  }

  extractProfile(profile, accessToken, refreshToken) {
    const emails = profile.emails || [];
    const primaryEmail = emails.find(e => e.primary) || emails[0];

    return {
      provider: 'github',
      providerId: profile.id?.toString() || profile.username,
      email: primaryEmail?.value || null,
      emailVerified: primaryEmail?.verified || false,
      firstName: profile.name?.split(' ')[0] || '',
      lastName: profile.name?.split(' ').slice(1).join(' ') || '',
      displayName: profile.displayName || profile.username || '',
      picture: profile.photos?.[0]?.value || profile.avatar_url || null,
      username: profile.username,
      accessToken,
      refreshToken,
      rawProfile: profile
    };
  }
}

/**
 * Generic OIDC (OpenID Connect) Provider
 * Supports any OIDC-compliant identity provider (Keycloak, Auth0, Okta, etc.)
 */
class OIDCProvider extends AuthProviderInterface {
  constructor(config) {
    super(config);
    this.providerName = config.providerName || 'oidc';
  }

  validateConfig() {
    return !!(
      this.config.issuer &&
      this.config.clientID &&
      this.config.clientSecret &&
      this.config.callbackURL
    );
  }

  getStrategy() {
    const strategyConfig = {
      issuer: this.config.issuer,
      clientID: this.config.clientID,
      clientSecret: this.config.clientSecret,
      callbackURL: this.config.callbackURL,
      scope: this.config.scope || ['openid', 'profile', 'email'],
      passReqToCallback: true,
      // Optional customization
      authorizationURL: this.config.authorizationURL,
      tokenURL: this.config.tokenURL,
      userInfoURL: this.config.userInfoURL,
      jwksURI: this.config.jwksURI,
      // For providers that don't support discovery
      skipUserProfile: this.config.skipUserProfile || false
    };

    return new OIDCStrategy(
      strategyConfig,
      async (req, issuer, sub, profile, accessToken, refreshToken, params, done) => {
        try {
          const normalizedProfile = this.extractProfile(profile, accessToken, refreshToken, params);
          return done(null, normalizedProfile);
        } catch (error) {
          return done(error, null);
        }
      }
    );
  }

  extractProfile(profile, accessToken, refreshToken, params) {
    // OIDC profile structure varies by provider
    // Common claims: sub, name, given_name, family_name, email, email_verified, picture, preferred_username
    const emails = profile.emails || (profile.email ? [{ value: profile.email, verified: profile.email_verified }] : []);
    const primaryEmail = emails[0];

    return {
      provider: this.providerName,
      providerId: profile.id || profile.sub || profile.user_id,
      email: primaryEmail?.value || profile.email || null,
      emailVerified: primaryEmail?.verified || profile.email_verified || false,
      firstName: profile.name?.givenName || profile.given_name || '',
      lastName: profile.name?.familyName || profile.family_name || '',
      displayName: profile.displayName || profile.name || profile.preferred_username || '',
      picture: profile.photos?.[0]?.value || profile.picture || null,
      username: profile.preferred_username || profile.username || null,
      accessToken,
      refreshToken,
      idToken: params?.id_token,
      rawProfile: profile
    };
  }
}

/**
 * Auth Provider Factory
 * Creates and manages authentication providers
 */
class AuthProviderFactory {
  constructor() {
    this.providers = new Map();
    this.passportInitialized = false;
  }

  /**
   * Register a provider
   * @param {string} name - Provider name
   * @param {AuthProviderInterface} provider - Provider instance
   */
  registerProvider(name, provider) {
    if (!(provider instanceof AuthProviderInterface)) {
      throw new Error('Provider must implement AuthProviderInterface');
    }
    this.providers.set(name.toLowerCase(), provider);
  }

  /**
   * Get a provider by name
   * @param {string} name - Provider name
   * @returns {AuthProviderInterface|null}
   */
  getProvider(name) {
    return this.providers.get(name.toLowerCase()) || null;
  }

  /**
   * Get all registered providers
   * @returns {Map}
   */
  getAllProviders() {
    return this.providers;
  }

  /**
   * Initialize Passport with all registered providers
   * @param {Object} passportInstance - Passport instance
   */
  initializePassport(passportInstance = passport) {
    if (this.passportInitialized) return;

    for (const [name, provider] of this.providers) {
      if (provider.validateConfig()) {
        const strategy = provider.getStrategy();
        passportInstance.use(name, strategy);
        console.log(`Registered ${name} authentication strategy`);
      } else {
        console.warn(`Skipping ${name} provider - invalid configuration`);
      }
    }

    // Serialize user for session
    passportInstance.serializeUser((user, done) => {
      done(null, user);
    });

    passportInstance.deserializeUser((user, done) => {
      done(null, user);
    });

    this.passportInitialized = true;
  }

  /**
   * Get authentication routes for all providers
   * @returns {Array}
   */
  getAuthRoutes() {
    const routes = [];
    for (const [name, provider] of this.providers) {
      if (provider.validateConfig()) {
        const providerRoutes = provider.getRoutes();
        routes.push({
          provider: name,
          ...providerRoutes
        });
      }
    }
    return routes;
  }

  /**
   * Create providers from configuration
   * @param {Object} config - Configuration object
   * @returns {AuthProviderFactory}
   */
  static fromConfig(config) {
    const factory = new AuthProviderFactory();

    // Google
    if (config.google?.enabled && config.google.clientID && config.google.clientSecret) {
      factory.registerProvider('google', new GoogleProvider({
        clientID: config.google.clientID,
        clientSecret: config.google.clientSecret,
        callbackURL: config.google.callbackURL || `${config.baseURL}/auth/google/callback`,
        scope: config.google.scope,
        successRedirect: config.successRedirect,
        failureRedirect: config.failureRedirect
      }));
    }

    // Facebook
    if (config.facebook?.enabled && config.facebook.clientID && config.facebook.clientSecret) {
      factory.registerProvider('facebook', new FacebookProvider({
        clientID: config.facebook.clientID,
        clientSecret: config.facebook.clientSecret,
        callbackURL: config.facebook.callbackURL || `${config.baseURL}/auth/facebook/callback`,
        scope: config.facebook.scope,
        profileFields: config.facebook.profileFields,
        successRedirect: config.successRedirect,
        failureRedirect: config.failureRedirect
      }));
    }

    // Apple
    if (config.apple?.enabled && config.apple.clientID && config.apple.teamID && config.apple.keyID && config.apple.privateKey) {
      factory.registerProvider('apple', new AppleProvider({
        clientID: config.apple.clientID,
        teamID: config.apple.teamID,
        keyID: config.apple.keyID,
        privateKey: config.apple.privateKey,
        callbackURL: config.apple.callbackURL || `${config.baseURL}/auth/apple/callback`,
        scope: config.apple.scope,
        successRedirect: config.successRedirect,
        failureRedirect: config.failureRedirect
      }));
    }

    // GitHub
    if (config.github?.enabled && config.github.clientID && config.github.clientSecret) {
      factory.registerProvider('github', new GitHubProvider({
        clientID: config.github.clientID,
        clientSecret: config.github.clientSecret,
        callbackURL: config.github.callbackURL || `${config.baseURL}/auth/github/callback`,
        scope: config.github.scope,
        successRedirect: config.successRedirect,
        failureRedirect: config.failureRedirect
      }));
    }

    // OIDC (Generic)
    if (config.oidc?.enabled && config.oidc.issuer && config.oidc.clientID && config.oidc.clientSecret) {
      const providerName = config.oidc.providerName || 'oidc';
      factory.registerProvider(providerName, new OIDCProvider({
        providerName,
        issuer: config.oidc.issuer,
        clientID: config.oidc.clientID,
        clientSecret: config.oidc.clientSecret,
        callbackURL: config.oidc.callbackURL || `${config.baseURL}/auth/${providerName}/callback`,
        scope: config.oidc.scope,
        authorizationURL: config.oidc.authorizationURL,
        tokenURL: config.oidc.tokenURL,
        userInfoURL: config.oidc.userInfoURL,
        jwksURI: config.oidc.jwksURI,
        skipUserProfile: config.oidc.skipUserProfile,
        successRedirect: config.successRedirect,
        failureRedirect: config.failureRedirect
      }));
    }

    return factory;
  }
}

/**
 * Social Login Handler
 * Handles the complete social login flow: finding/creating user, generating JWT
 */
class SocialLoginHandler {
  constructor(dbPool, jwtSecret, jwtExpiry = '7d') {
    this.dbPool = dbPool;
    this.jwtSecret = jwtSecret;
    this.jwtExpiry = jwtExpiry;
  }

  /**
   * Handle successful social authentication
   * @param {Object} profile - Normalized profile from provider
   * @returns {Object} User object with JWT token
   */
  async handleSocialLogin(profile) {
    const connection = await this.dbPool.getConnection();

    try {
      await connection.beginTransaction();

      // Check if user exists with this social ID and provider
      let [users] = await connection.execute(
        'SELECT * FROM users WHERE social_id = ? AND social_provider = ?',
        [profile.providerId, profile.provider]
      );

      let user;
      let isNewUser = false;

      if (users.length > 0) {
        // Existing social user
        user = users[0];

        // Update last login info
        await connection.execute(
          'UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
          [user.user_id]
        );
      } else {
        // Check if user exists with same email
        if (profile.email) {
          [users] = await connection.execute(
            'SELECT * FROM users WHERE email = ?',
            [profile.email]
          );
        }

        if (users.length > 0) {
          // Link social account to existing user
          user = users[0];
          await connection.execute(
            'UPDATE users SET social_id = ?, social_provider = ?, email_verified = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
            [profile.providerId, profile.provider, profile.emailVerified, user.user_id]
          );
          // Fetch updated user
          [users] = await connection.execute(
            'SELECT * FROM users WHERE user_id = ?',
            [user.user_id]
          );
          user = users[0];
        } else {
          // Create new user
          isNewUser = true;
          const [result] = await connection.execute(
            `INSERT INTO users (email, password_hash, first_name, last_name, user_type, is_active, email_verified, social_id, social_provider, preferred_language)
             VALUES (?, ?, ?, ?, 'customer', TRUE, ?, ?, ?, 'en')`,
            [
              profile.email,
              null, // No password for social login
              profile.firstName || '',
              profile.lastName || '',
              profile.emailVerified,
              profile.providerId,
              profile.provider
            ]
          );

          user = {
            user_id: result.insertId,
            email: profile.email,
            first_name: profile.firstName || '',
            last_name: profile.lastName || '',
            user_type: 'customer',
            is_active: true,
            email_verified: profile.emailVerified,
            social_id: profile.providerId,
            social_provider: profile.provider
          };
        }
      }

      await connection.commit();

      // Generate JWT token
      const token = this.generateToken(user);

      return {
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
        token,
        isNewUser
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Generate JWT token for user
   * @param {Object} user - User object
   * @returns {string} JWT token
   */
  generateToken(user) {
    return jwt.sign(
      {
        user_id: user.user_id,
        email: user.email,
        user_type: user.user_type
      },
      this.jwtSecret,
      { expiresIn: this.jwtExpiry }
    );
  }

  /**
   * Link social account to existing user
   * @param {number} userId - User ID
   * @param {Object} profile - Social profile
   * @returns {Object} Updated user
   */
  async linkSocialAccount(userId, profile) {
    const [result] = await this.dbPool.execute(
      'UPDATE users SET social_id = ?, social_provider = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [profile.providerId, profile.provider, userId]
    );

    if (result.affectedRows === 0) {
      throw new Error('User not found');
    }

    const [users] = await this.dbPool.execute(
      'SELECT * FROM users WHERE user_id = ?',
      [userId]
    );

    return users[0];
  }

  /**
   * Unlink social account from user
   * @param {number} userId - User ID
   * @param {string} provider - Provider name
   * @returns {boolean}
   */
  async unlinkSocialAccount(userId, provider) {
    const [result] = await this.dbPool.execute(
      'UPDATE users SET social_id = NULL, social_provider = NULL, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND social_provider = ?',
      [userId, provider]
    );

    return result.affectedRows > 0;
  }
}

module.exports = {
  AuthProviderInterface,
  GoogleProvider,
  FacebookProvider,
  AppleProvider,
  GitHubProvider,
  OIDCProvider,
  AuthProviderFactory,
  SocialLoginHandler
};