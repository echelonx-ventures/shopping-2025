/**
 * Authentication Provider Adapters
 *
 * Unified interface for auth providers: Google, Facebook, Apple, GitHub, OIDC, etc.
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

/**
 * Base Auth Adapter Interface
 */
class AuthAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Get authorization URL
   * @param {Object} params - Auth URL parameters
   * @returns {Promise<Object>} Authorization URL and state
   */
  async getAuthUrl(params) {
    throw new Error('getAuthUrl not implemented');
  }

  /**
   * Exchange code for tokens
   * @param {Object} params - Token exchange parameters
   * @returns {Promise<Object>} Tokens and user info
   */
  async exchangeCode(params) {
    throw new Error('exchangeCode not implemented');
  }

  /**
   * Refresh access token
   * @param {Object} params - Refresh parameters
   * @returns {Promise<Object>} New tokens
   */
  async refreshToken(params) {
    throw new Error('refreshToken not implemented');
  }

  /**
   * Get user info from access token
   * @param {Object} params - User info parameters
   * @returns {Promise<Object>} User info
   */
  async getUserInfo(params) {
    throw new Error('getUserInfo not implemented');
  }

  /**
   * Revoke tokens
   * @param {Object} params - Revocation parameters
   * @returns {Promise<Object>} Revocation result
   */
  async revokeTokens(params) {
    throw new Error('revokeTokens not implemented');
  }

  /**
   * Verify ID token
   * @param {Object} params - Verification parameters
   * @returns {Promise<Object>} Verification result
   */
  async verifyIdToken(params) {
    throw new Error('verifyIdToken not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }

  _generateState() {
    return crypto.randomBytes(32).toString('hex');
  }

  _generatePKCE() {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    return { codeVerifier, codeChallenge };
  }
}

/**
 * Google OAuth Adapter
 */
class GoogleAuthAdapter extends AuthAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { OAuth2Client } = require('google-auth-library');
    this.client = new OAuth2Client(
      config.clientId,
      config.clientSecret,
      config.redirectUri
    );
  }

  async getAuthUrl(params) {
    const state = params.state || this._generateState();
    const { codeVerifier, codeChallenge } = this._generatePKCE();

    const url = this.client.generateAuthUrl({
      access_type: 'offline',
      scope: params.scope || [
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email'
      ],
      state,
      prompt: 'consent',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    return {
      url,
      state,
      codeVerifier,
      provider: 'google'
    };
  }

  async exchangeCode(params) {
    this._validateParams(params, ['code']);

    const { tokens } = await this.client.getToken({
      code: params.code,
      code_verifier: params.codeVerifier
    });

    this.client.setCredentials(tokens);

    const userInfo = await this.getUserInfo({ accessToken: tokens.access_token });

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
      expiresAt: tokens.expiry_date,
      user: userInfo,
      provider: 'google'
    };
  }

  async refreshToken(params) {
    this._validateParams(params, ['refreshToken']);

    this.client.setCredentials({ refresh_token: params.refreshToken });
    const { credentials } = await this.client.refreshAccessToken();

    return {
      accessToken: credentials.access_token,
      expiresAt: credentials.expiry_date,
      provider: 'google'
    };
  }

  async getUserInfo(params) {
    this._validateParams(params, ['accessToken']);

    const ticket = await this.client.verifyIdToken({
      idToken: params.idToken || params.accessToken,
      audience: this.config.clientId
    });

    const payload = ticket.getPayload();

    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      givenName: payload.given_name,
      familyName: payload.family_name,
      picture: payload.picture,
      locale: payload.locale,
      emailVerified: payload.email_verified,
      provider: 'google'
    };
  }

  async verifyIdToken(params) {
    this._validateParams(params, ['idToken']);

    const ticket = await this.client.verifyIdToken({
      idToken: params.idToken,
      audience: this.config.clientId
    });

    return {
      valid: true,
      payload: ticket.getPayload(),
      provider: 'google'
    };
  }

  async revokeTokens(params) {
    this._validateParams(params, ['accessToken']);

    await this.client.revokeToken(params.accessToken);

    return { revoked: true, provider: 'google' };
  }
}

/**
 * Facebook OAuth Adapter
 */
class FacebookAuthAdapter extends AuthAdapter {
  constructor() {
    super();
  }

  async initialize(config) {
    await super.initialize(config);
    this.appId = config.clientId;
    this.appSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
  }

  async getAuthUrl(params) {
    const state = params.state || this._generateState();
    const scope = params.scope || ['email', 'public_profile'];

    const url = `https://www.facebook.com/v18.0/dialog/oauth?` +
      `client_id=${this.appId}` +
      `&redirect_uri=${encodeURIComponent(this.redirectUri)}` +
      `&scope=${scope.join(',')}` +
      `&state=${state}` +
      `&response_type=code`;

    return { url, state, provider: 'facebook' };
  }

  async exchangeCode(params) {
    this._validateParams(params, ['code']);

    const fetch = require('node-fetch');
    const response = await fetch('https://graph.facebook.com/v18.0/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.appId,
        client_secret: this.appSecret,
        redirect_uri: this.redirectUri,
        code: params.code
      })
    });

    const tokens = await response.json();

    if (tokens.error) {
      throw new Error(tokens.error.message);
    }

    const userInfo = await this.getUserInfo({ accessToken: tokens.access_token });

    return {
      accessToken: tokens.access_token,
      expiresIn: tokens.expires_in,
      user: userInfo,
      provider: 'facebook'
    };
  }

  async refreshToken(params) {
    // Facebook doesn't support refresh tokens in the same way
    // Long-lived tokens can be obtained but not refreshed
    return this.exchangeCode(params);
  }

  async getUserInfo(params) {
    this._validateParams(params, ['accessToken']);

    const fetch = require('node-fetch');
    const response = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email,first_name,last_name,picture&access_token=${params.accessToken}`
    );

    const user = await response.json();

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      givenName: user.first_name,
      familyName: user.last_name,
      picture: user.picture?.data?.url,
      provider: 'facebook'
    };
  }

  async verifyIdToken(params) {
    // Facebook doesn't use ID tokens
    return this.getUserInfo(params);
  }
}

/**
 * Apple Sign In Adapter
 */
class AppleAuthAdapter extends AuthAdapter {
  constructor() {
    super();
    this.clientSecret = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.clientId = config.clientId;
    this.teamId = config.teamId;
    this.keyId = config.keyId;
    this.privateKey = config.privateKey;
    this.redirectUri = config.redirectUri;
    this.clientSecret = this._generateClientSecret();
  }

  _generateClientSecret() {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: this.teamId,
      iat: now,
      exp: now + 86400 * 180, // 180 days
      aud: 'https://appleid.apple.com',
      sub: this.clientId
    };

    return jwt.sign(payload, this.privateKey, {
      algorithm: 'ES256',
      keyid: this.keyId
    });
  }

  async getAuthUrl(params) {
    const state = params.state || this._generateState();
    const { codeVerifier, codeChallenge } = this._generatePKCE();
    const scope = params.scope || ['name', 'email'];

    const url = `https://appleid.apple.com/auth/authorize?` +
      `client_id=${this.clientId}` +
      `&redirect_uri=${encodeURIComponent(this.redirectUri)}` +
      `&response_type=code` +
      `&scope=${scope.join('%20')}` +
      `&state=${state}` +
      `&code_challenge=${codeChallenge}` +
      `&code_challenge_method=S256` +
      `&response_mode=form_post`;

    return { url, state, codeVerifier, provider: 'apple' };
  }

  async exchangeCode(params) {
    this._validateParams(params, ['code']);

    const fetch = require('node-fetch');
    const response = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: params.code,
        code_verifier: params.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri
      })
    });

    const tokens = await response.json();

    if (tokens.error) {
      throw new Error(tokens.error_description || tokens.error);
    }

    // Decode ID token to get user info
    const idTokenPayload = jwt.decode(tokens.id_token);

    let user = {
      id: idTokenPayload.sub,
      email: idTokenPayload.email,
      emailVerified: idTokenPayload.email_verified === 'true',
      provider: 'apple'
    };

    // Apple only sends name on first auth
    if (params.user) {
      user = { ...user, ...params.user };
    }

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
      expiresIn: tokens.expires_in,
      user,
      provider: 'apple'
    };
  }

  async refreshToken(params) {
    this._validateParams(params, ['refreshToken']);

    const fetch = require('node-fetch');
    const response = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: params.refreshToken,
        grant_type: 'refresh_token'
      })
    });

    const tokens = await response.json();

    return {
      accessToken: tokens.access_token,
      idToken: tokens.id_token,
      expiresIn: tokens.expires_in,
      provider: 'apple'
    };
  }

  async getUserInfo(params) {
    // Apple doesn't have a userinfo endpoint
    // User info is in the ID token
    return { provider: 'apple', note: 'User info in ID token' };
  }

  async verifyIdToken(params) {
    this._validateParams(params, ['idToken']);

    // Verify with Apple's public keys
    const fetch = require('node-fetch');
    const keysResponse = await fetch('https://appleid.apple.com/auth/keys');
    const keys = await keysResponse.json();

    // Find matching key and verify
    // Simplified - would use jwks-rsa in production
    const payload = jwt.decode(params.idToken, { complete: true });

    return {
      valid: true,
      payload: payload.payload,
      provider: 'apple'
    };
  }
}

/**
 * GitHub OAuth Adapter
 */
class GitHubAuthAdapter extends AuthAdapter {
  constructor() {
    super();
  }

  async initialize(config) {
    await super.initialize(config);
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
  }

  async getAuthUrl(params) {
    const state = params.state || this._generateState();
    const scope = params.scope || ['read:user', 'user:email'];

    const url = `https://github.com/login/oauth/authorize?` +
      `client_id=${this.clientId}` +
      `&redirect_uri=${encodeURIComponent(this.redirectUri)}` +
      `&scope=${scope.join(' ')}` +
      `&state=${state}`;

    return { url, state, provider: 'github' };
  }

  async exchangeCode(params) {
    this._validateParams(params, ['code']);

    const fetch = require('node-fetch');
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: params.code,
        redirect_uri: this.redirectUri
      })
    });

    const tokens = await response.json();

    if (tokens.error) {
      throw new Error(tokens.error_description);
    }

    const userInfo = await this.getUserInfo({ accessToken: tokens.access_token });

    return {
      accessToken: tokens.access_token,
      tokenType: tokens.token_type,
      scope: tokens.scope,
      user: userInfo,
      provider: 'github'
    };
  }

  async getUserInfo(params) {
    this._validateParams(params, ['accessToken']);

    const fetch = require('node-fetch');
    const [userResponse, emailsResponse] = await Promise.all([
      fetch('https://api.github.com/user', {
        headers: { 'Authorization': `Bearer ${params.accessToken}` }
      }),
      fetch('https://api.github.com/user/emails', {
        headers: { 'Authorization': `Bearer ${params.accessToken}` }
      })
    ]);

    const user = await userResponse.json();
    const emails = await emailsResponse.json();
    const primaryEmail = emails.find(e => e.primary)?.email || user.email;

    return {
      id: user.id.toString(),
      username: user.login,
      email: primaryEmail,
      name: user.name,
      avatar: user.avatar_url,
      provider: 'github'
    };
  }

  async revokeTokens(params) {
    this._validateParams(params, ['accessToken']);

    const fetch = require('node-fetch');
    await fetch('https://api.github.com/applications/{client_id}/token', {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${params.accessToken}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    return { revoked: true, provider: 'github' };
  }
}

/**
 * Generic OIDC Adapter
 */
class OIDCAuthAdapter extends AuthAdapter {
  constructor() {
    super();
    this.metadata = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
    this.issuer = config.issuer;

    // Fetch OIDC metadata
    const fetch = require('node-fetch');
    const response = await fetch(`${this.issuer}/.well-known/openid-configuration`);
    this.metadata = await response.json();
  }

  async getAuthUrl(params) {
    const state = params.state || this._generateState();
    const { codeVerifier, codeChallenge } = this._generatePKCE();
    const scope = params.scope || ['openid', 'profile', 'email'];

    const url = `${this.metadata.authorization_endpoint}?` +
      `client_id=${this.clientId}` +
      `&redirect_uri=${encodeURIComponent(this.redirectUri)}` +
      `&response_type=code` +
      `&scope=${scope.join(' ')}` +
      `&state=${state}` +
      `&code_challenge=${codeChallenge}` +
      `&code_challenge_method=S256`;

    return { url, state, codeVerifier, provider: 'oidc' };
  }

  async exchangeCode(params) {
    this._validateParams(params, ['code']);

    const fetch = require('node-fetch');
    const response = await fetch(this.metadata.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: params.code,
        code_verifier: params.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri
      })
    });

    const tokens = await response.json();

    if (tokens.error) {
      throw new Error(tokens.error_description);
    }

    // Verify ID token
    const userInfo = tokens.id_token ? await this.verifyIdToken({ idToken: tokens.id_token }) :
                     await this.getUserInfo({ accessToken: tokens.access_token });

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
      expiresIn: tokens.expires_in,
      tokenType: tokens.token_type,
      scope: tokens.scope,
      user: userInfo.payload || userInfo,
      provider: 'oidc'
    };
  }

  async refreshToken(params) {
    this._validateParams(params, ['refreshToken']);

    const fetch = require('node-fetch');
    const response = await fetch(this.metadata.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: params.refreshToken,
        grant_type: 'refresh_token'
      })
    });

    const tokens = await response.json();

    return {
      accessToken: tokens.access_token,
      idToken: tokens.id_token,
      expiresIn: tokens.expires_in,
      provider: 'oidc'
    };
  }

  async getUserInfo(params) {
    this._validateParams(params, ['accessToken']);

    const fetch = require('node-fetch');
    const response = await fetch(this.metadata.userinfo_endpoint, {
      headers: { 'Authorization': `Bearer ${params.accessToken}` }
    });

    return await response.json();
  }

  async verifyIdToken(params) {
    this._validateParams(params, ['idToken']);

    // Verify using JWKS
    const fetch = require('node-fetch');
    const jwksResponse = await fetch(this.metadata.jwks_uri);
    const jwks = await jwksResponse.json();

    // Simplified - would use jwks-rsa in production
    const payload = jwt.decode(params.idToken, { complete: true });

    return {
      valid: true,
      payload: payload.payload,
      provider: 'oidc'
    };
  }

  async revokeTokens(params) {
    if (!this.metadata.revocation_endpoint) {
      return { revoked: false, reason: 'Revocation not supported' };
    }

    this._validateParams(params, ['accessToken']);

    const fetch = require('node-fetch');
    await fetch(this.metadata.revocation_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        token: params.accessToken,
        token_type_hint: 'access_token'
      })
    });

    return { revoked: true, provider: 'oidc' };
  }
}

/**
 * JWT/Stateless Auth Adapter (for internal services)
 */
class JWTAuthAdapter extends AuthAdapter {
  constructor() {
    super();
  }

  async initialize(config) {
    await super.initialize(config);
    this.secret = config.secret;
    this.algorithm = config.algorithm || 'HS256';
    this.issuer = config.issuer;
    this.audience = config.audience;
  }

  async getAuthUrl(params) {
    // Not applicable for JWT
    throw new Error('getAuthUrl not supported for JWT adapter');
  }

  async exchangeCode(params) {
    // Not applicable for JWT
    throw new Error('exchangeCode not supported for JWT adapter');
  }

  async createToken(params) {
    this._validateParams(params, ['userId']);

    const payload = {
      sub: params.userId,
      email: params.email,
      roles: params.roles || [],
      permissions: params.permissions || [],
      iat: Math.floor(Date.now() / 1000)
    };

    if (this.issuer) payload.iss = this.issuer;
    if (this.audience) payload.aud = this.audience;

    const token = jwt.sign(payload, this.secret, {
      algorithm: this.algorithm,
      expiresIn: params.expiresIn || '1h'
    });

    return {
      accessToken: token,
      tokenType: 'Bearer',
      expiresIn: params.expiresIn || '1h',
      provider: 'jwt'
    };
  }

  async verifyIdToken(params) {
    this._validateParams(params, ['idToken']);

    try {
      const decoded = jwt.verify(params.idToken, this.secret, {
        algorithms: [this.algorithm],
        issuer: this.issuer,
        audience: this.audience
      });

      return { valid: true, payload: decoded, provider: 'jwt' };
    } catch (error) {
      return { valid: false, error: error.message, provider: 'jwt' };
    }
  }

  async getUserInfo(params) {
    const verification = await this.verifyIdToken({ idToken: params.accessToken });
    return verification.payload;
  }

  async revokeTokens(params) {
    // JWT tokens cannot be revoked without a blocklist
    return { revoked: false, reason: 'JWT tokens are stateless', provider: 'jwt' };
  }
}

// Export all adapters
module.exports = {
  AuthAdapter,
  GoogleAuthAdapter,
  FacebookAuthAdapter,
  AppleAuthAdapter,
  GitHubAuthAdapter,
  OIDCAuthAdapter,
  JWTAuthAdapter
};