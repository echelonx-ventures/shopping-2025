/**
 * Tests for Authentication Providers
 */

const {
  AuthProviderInterface,
  GoogleProvider,
  FacebookProvider,
  AppleProvider,
  GitHubProvider,
  OIDCProvider,
  AuthProviderFactory,
  SocialLoginHandler
} = require('../auth-providers');

// Mock database pool
const mockPool = {
  getConnection: jest.fn(),
  execute: jest.fn(),
  query: jest.fn()
};

const mockConnection = {
  execute: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn()
};

describe('AuthProviderInterface', () => {
  class TestProvider extends AuthProviderInterface {
    validateConfig() { return true; }
    getStrategy() { return {}; }
    extractProfile(profile) { return { provider: 'test', ...profile }; }
  }

  it('should throw error if getStrategy not implemented', () => {
    const provider = new AuthProviderInterface({});
    expect(() => provider.getStrategy()).toThrow('getStrategy() must be implemented by subclass');
  });

  it('should throw error if extractProfile not implemented', () => {
    const provider = new AuthProviderInterface({});
    expect(() => provider.extractProfile({})).toThrow('extractProfile() must be implemented by subclass');
  });

  it('should throw error if validateConfig not implemented', () => {
    const provider = new AuthProviderInterface({});
    expect(() => provider.validateConfig()).toThrow('validateConfig() must be implemented by subclass');
  });

  it('should return provider name', () => {
    const provider = new TestProvider({});
    expect(provider.getProviderName()).toBe('test');
  });

  it('should return default routes', () => {
    const provider = new TestProvider({
      successRedirect: '/success',
      failureRedirect: '/failure'
    });
    const routes = provider.getRoutes();
    expect(routes.auth).toBe('/auth/test');
    expect(routes.callback).toBe('/auth/test/callback');
    expect(routes.successRedirect).toBe('/success');
    expect(routes.failureRedirect).toBe('/failure');
  });
});

describe('GoogleProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new GoogleProvider({
      clientID: 'test-client-id',
      clientSecret: 'test-client-secret',
      callbackURL: 'http://localhost:3001/auth/google/callback'
    });
  });

  it('should validate config correctly', () => {
    expect(provider.validateConfig()).toBe(true);
  });

  it('should return false for invalid config', () => {
    const invalidProvider = new GoogleProvider({});
    expect(invalidProvider.validateConfig()).toBe(false);
  });

  it('should extract profile correctly', () => {
    const mockProfile = {
      id: '123456789',
      displayName: 'John Doe',
      name: { givenName: 'John', familyName: 'Doe' },
      emails: [{ value: 'john@example.com', verified: true }],
      photos: [{ value: 'https://example.com/photo.jpg' }]
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token');

    expect(result).toEqual({
      provider: 'google',
      providerId: '123456789',
      email: 'john@example.com',
      emailVerified: true,
      firstName: 'John',
      lastName: 'Doe',
      displayName: 'John Doe',
      picture: 'https://example.com/photo.jpg',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      rawProfile: mockProfile
    });
  });

  it('should handle missing email', () => {
    const mockProfile = {
      id: '123456789',
      displayName: 'John Doe',
      name: { givenName: 'John', familyName: 'Doe' },
      emails: [],
      photos: []
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token');
    expect(result.email).toBeNull();
    expect(result.emailVerified).toBe(false);
  });
});

describe('FacebookProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new FacebookProvider({
      clientID: 'test-app-id',
      clientSecret: 'test-app-secret',
      callbackURL: 'http://localhost:3001/auth/facebook/callback'
    });
  });

  it('should validate config correctly', () => {
    expect(provider.validateConfig()).toBe(true);
  });

  it('should extract profile correctly', () => {
    const mockProfile = {
      id: '987654321',
      displayName: 'Jane Smith',
      name: { givenName: 'Jane', familyName: 'Smith' },
      emails: [{ value: 'jane@example.com' }],
      photos: [{ value: 'https://facebook.com/photo.jpg' }]
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token');

    expect(result).toEqual({
      provider: 'facebook',
      providerId: '987654321',
      email: 'jane@example.com',
      emailVerified: false,
      firstName: 'Jane',
      lastName: 'Smith',
      displayName: 'Jane Smith',
      picture: 'https://facebook.com/photo.jpg',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      rawProfile: mockProfile
    });
  });
});

describe('AppleProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new AppleProvider({
      clientID: 'com.example.service',
      teamID: 'TEAM123',
      keyID: 'KEY123',
      privateKey: 'private-key',
      callbackURL: 'http://localhost:3001/auth/apple/callback'
    });
  });

  it('should validate config correctly', () => {
    expect(provider.validateConfig()).toBe(true);
  });

  it('should return false for incomplete config', () => {
    const invalidProvider = new AppleProvider({
      clientID: 'com.example.service',
      teamID: 'TEAM123'
      // missing keyID and privateKey
    });
    expect(invalidProvider.validateConfig()).toBe(false);
  });

  it('should extract profile correctly', () => {
    const mockProfile = {
      sub: 'apple-user-123',
      email: 'user@privaterelay.appleid.com',
      emailVerified: true,
      name: { firstName: 'Apple', lastName: 'User' }
    };

    const mockIdToken = 'header.eyJlbWFpbCI6InVzZXJAcHJpdmF0ZXJlbGF5LmFwcGxlaWQuY29tIiwiZW1haWxfdmVyaWZpZWQiOnRydWV9.signature';

    const result = provider.extractProfile(mockProfile, mockIdToken, 'access-token', 'refresh-token');

    expect(result.provider).toBe('apple');
    expect(result.providerId).toBe('apple-user-123');
    expect(result.email).toBe('user@privaterelay.appleid.com');
    expect(result.emailVerified).toBe(true);
    expect(result.firstName).toBe('Apple');
    expect(result.lastName).toBe('User');
    expect(result.displayName).toBe('Apple User');
    expect(result.idToken).toBe(mockIdToken);
  });

  it('should decode ID token', () => {
    const payload = { email: 'test@example.com', email_verified: true };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    const token = `header.${encoded}.signature`;

    const decoded = provider.decodeIdToken(token);
    expect(decoded.email).toBe('test@example.com');
    expect(decoded.email_verified).toBe(true);
  });
});

describe('GitHubProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new GitHubProvider({
      clientID: 'github-client-id',
      clientSecret: 'github-client-secret',
      callbackURL: 'http://localhost:3001/auth/github/callback'
    });
  });

  it('should validate config correctly', () => {
    expect(provider.validateConfig()).toBe(true);
  });

  it('should extract profile correctly', () => {
    const mockProfile = {
      id: 555666,
      username: 'githubuser',
      displayName: 'GitHub User',
      name: 'GitHub User',
      emails: [
        { value: 'work@example.com', primary: false },
        { value: 'github@example.com', primary: true, verified: true }
      ],
      photos: [{ value: 'https://github.com/avatar.jpg' }],
      avatar_url: 'https://github.com/avatar.jpg'
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token');

    expect(result).toEqual({
      provider: 'github',
      providerId: '555666',
      email: 'github@example.com',
      emailVerified: true,
      firstName: 'GitHub',
      lastName: 'User',
      displayName: 'GitHub User',
      picture: 'https://github.com/avatar.jpg',
      username: 'githubuser',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      rawProfile: mockProfile
    });
  });

  it('should handle profile without name', () => {
    const mockProfile = {
      id: 555666,
      username: 'githubuser',
      displayName: 'githubuser',
      name: 'githubuser',
      emails: [{ value: 'github@example.com', primary: true, verified: true }],
      photos: []
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token');
    expect(result.firstName).toBe('githubuser');
    expect(result.lastName).toBe('');
  });
});

describe('OIDCProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new OIDCProvider({
      providerName: 'keycloak',
      issuer: 'https://keycloak.example.com/realms/myrealm',
      clientID: 'oidc-client-id',
      clientSecret: 'oidc-client-secret',
      callbackURL: 'http://localhost:3001/auth/keycloak/callback'
    });
  });

  it('should validate config correctly', () => {
    expect(provider.validateConfig()).toBe(true);
  });

  it('should return false for incomplete config', () => {
    const invalidProvider = new OIDCProvider({
      providerName: 'keycloak',
      issuer: 'https://keycloak.example.com/realms/myrealm'
      // missing clientID, clientSecret, callbackURL
    });
    expect(invalidProvider.validateConfig()).toBe(false);
  });

  it('should extract profile with standard OIDC claims', () => {
    const mockProfile = {
      sub: 'oidc-user-123',
      email: 'user@example.com',
      email_verified: true,
      given_name: 'OIDC',
      family_name: 'User',
      preferred_username: 'oidcuser',
      picture: 'https://keycloak.example.com/avatar.jpg'
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token', { id_token: 'id-token-value' });

    expect(result).toEqual({
      provider: 'keycloak',
      providerId: 'oidc-user-123',
      email: 'user@example.com',
      emailVerified: true,
      firstName: 'OIDC',
      lastName: 'User',
      displayName: 'oidcuser',
      picture: 'https://keycloak.example.com/avatar.jpg',
      username: 'oidcuser',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      idToken: 'id-token-value',
      rawProfile: mockProfile
    });
  });

  it('should handle profile with emails array', () => {
    const mockProfile = {
      id: 'oidc-user-456',
      emails: [{ value: 'user@example.com', verified: true }]
    };

    const result = provider.extractProfile(mockProfile, 'access-token', 'refresh-token', {});
    expect(result.providerId).toBe('oidc-user-456');
    expect(result.email).toBe('user@example.com');
    expect(result.emailVerified).toBe(true);
  });
});

describe('AuthProviderFactory', () => {
  let factory;

  beforeEach(() => {
    factory = new AuthProviderFactory();
  });

  it('should register and retrieve providers', () => {
    class TestProvider extends AuthProviderInterface {
      validateConfig() { return true; }
      getStrategy() { return {}; }
      extractProfile(profile) { return profile; }
    }

    const provider = new TestProvider({});
    factory.registerProvider('test', provider);

    expect(factory.getProvider('test')).toBe(provider);
    expect(factory.getProvider('TEST')).toBe(provider); // case insensitive
    expect(factory.getProvider('unknown')).toBeNull();
  });

  it('should throw error for non-interface provider', () => {
    expect(() => factory.registerProvider('invalid', {})).toThrow('Provider must implement AuthProviderInterface');
  });

  it('should return all providers', () => {
    class TestProvider1 extends AuthProviderInterface {
      validateConfig() { return true; }
      getStrategy() { return {}; }
      extractProfile(profile) { return profile; }
    }

    class TestProvider2 extends AuthProviderInterface {
      validateConfig() { return true; }
      getStrategy() { return {}; }
      extractProfile(profile) { return profile; }
    }

    factory.registerProvider('provider1', new TestProvider1({}));
    factory.registerProvider('provider2', new TestProvider2({}));

    const providers = factory.getAllProviders();
    expect(providers.size).toBe(2);
    expect(providers.has('provider1')).toBe(true);
    expect(providers.has('provider2')).toBe(true);
  });

  it('should create factory from config', () => {
    const config = {
      baseURL: 'http://localhost:3001',
      google: { enabled: true, clientID: 'id', clientSecret: 'secret' },
      facebook: { enabled: false, clientID: 'id', clientSecret: 'secret' },
      apple: { enabled: false },
      github: { enabled: true, clientID: 'id', clientSecret: 'secret' },
      oidc: { enabled: false }
    };

    const newFactory = AuthProviderFactory.fromConfig(config);
    const providers = newFactory.getAllProviders();

    expect(providers.has('google')).toBe(true);
    expect(providers.has('github')).toBe(true);
    expect(providers.has('facebook')).toBe(false); // disabled
    expect(providers.has('apple')).toBe(false); // disabled
    expect(providers.has('oidc')).toBe(false); // disabled
  });

  it('should get auth routes for configured providers', () => {
    const config = {
      baseURL: 'http://localhost:3001',
      google: { enabled: true, clientID: 'id', clientSecret: 'secret' },
      github: { enabled: true, clientID: 'id', clientSecret: 'secret' }
    };

    const newFactory = AuthProviderFactory.fromConfig(config);
    const routes = newFactory.getAuthRoutes();

    expect(routes.length).toBe(2);
    expect(routes.find(r => r.provider === 'google')).toBeDefined();
    expect(routes.find(r => r.provider === 'github')).toBeDefined();
  });
});

describe('SocialLoginHandler', () => {
  let handler;

  beforeEach(() => {
    handler = new SocialLoginHandler(mockPool, 'test-secret', '1h');
    jest.clearAllMocks();
    mockPool.getConnection.mockResolvedValue(mockConnection);
    mockConnection.execute.mockReset();
    mockPool.execute.mockReset();
  });

  it('should create new user for new social login', async () => {
    // No existing user with social ID
    mockConnection.execute
      .mockResolvedValueOnce([[], []]) // SELECT by social_id
      .mockResolvedValueOnce([[], []]) // SELECT by email
      .mockResolvedValueOnce([{ insertId: 1 }, []]) // INSERT
      .mockResolvedValueOnce([[{ user_id: 1, email: 'new@example.com', first_name: 'New', last_name: 'User', user_type: 'customer', is_active: true, email_verified: true, social_provider: 'google' }], []]); // SELECT after insert

    const profile = {
      provider: 'google',
      providerId: 'google-123',
      email: 'new@example.com',
      emailVerified: true,
      firstName: 'New',
      lastName: 'User'
    };

    const result = await handler.handleSocialLogin(profile);

    expect(result.user.email).toBe('new@example.com');
    expect(result.user.user_id).toBe(1);
    expect(result.isNewUser).toBe(true);
    expect(result.token).toBeDefined();
  });

  it('should find existing user by social ID', async () => {
    mockConnection.execute
      .mockResolvedValueOnce([[{ user_id: 1, email: 'existing@example.com', first_name: 'Existing', last_name: 'User', user_type: 'customer', is_active: true, email_verified: true, social_provider: 'google' }], []]); // SELECT by social_id

    const profile = {
      provider: 'google',
      providerId: 'google-123',
      email: 'existing@example.com',
      emailVerified: true,
      firstName: 'Existing',
      lastName: 'User'
    };

    const result = await handler.handleSocialLogin(profile);

    expect(result.user.user_id).toBe(1);
    expect(result.isNewUser).toBe(false);
  });

  it('should link social account to existing user by email', async () => {
    mockConnection.execute
      .mockResolvedValueOnce([[], []]) // SELECT by social_id - no match
      .mockResolvedValueOnce([[{ user_id: 2, email: 'existing@example.com', first_name: 'Existing', last_name: 'User', user_type: 'customer', is_active: true, email_verified: false, social_provider: null }], []]) // SELECT by email
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]) // UPDATE to link social
      .mockResolvedValueOnce([[{ user_id: 2, email: 'existing@example.com', first_name: 'Existing', last_name: 'User', user_type: 'customer', is_active: true, email_verified: true, social_provider: 'facebook' }], []]); // SELECT after update

    const profile = {
      provider: 'facebook',
      providerId: 'facebook-456',
      email: 'existing@example.com',
      emailVerified: true,
      firstName: 'Existing',
      lastName: 'User'
    };

    const result = await handler.handleSocialLogin(profile);

    expect(result.user.user_id).toBe(2);
    expect(result.user.social_provider).toBe('facebook');
    expect(result.isNewUser).toBe(false);
  });

  it('should generate valid JWT token', async () => {
    mockConnection.execute
      .mockResolvedValueOnce([[], []]) // SELECT by social_id
      .mockResolvedValueOnce([[], []]) // SELECT by email
      .mockResolvedValueOnce([{ insertId: 3 }, []]) // INSERT
      .mockResolvedValueOnce([[{ user_id: 3, email: 'token@example.com', first_name: 'Token', last_name: 'User', user_type: 'customer', is_active: true, email_verified: true, social_provider: 'github' }], []]); // SELECT after insert

    const profile = {
      provider: 'github',
      providerId: 'github-789',
      email: 'token@example.com',
      emailVerified: true,
      firstName: 'Token',
      lastName: 'User'
    };

    const result = await handler.handleSocialLogin(profile);

    expect(result.token).toBeDefined();

    // Verify token can be decoded
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(result.token, 'test-secret');
    expect(decoded.user_id).toBe(3);
    expect(decoded.email).toBe('token@example.com');
    expect(decoded.user_type).toBe('customer');
  });

  it('should link social account to existing user', async () => {
    mockPool.execute
      .mockResolvedValueOnce([{ affectedRows: 1 }, []]) // UPDATE
      .mockResolvedValueOnce([[{ user_id: 1, email: 'user@example.com', social_provider: 'apple' }], []]); // SELECT

    const result = await handler.linkSocialAccount(1, {
      provider: 'apple',
      providerId: 'apple-123'
    });

    expect(result.social_provider).toBe('apple');
  });

  it('should unlink social account', async () => {
    mockPool.execute.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await handler.unlinkSocialAccount(1, 'google');
    expect(result).toBe(true);
  });

  it('should return false when unlinking non-existent social account', async () => {
    mockPool.execute.mockResolvedValueOnce([{ affectedRows: 0 }]);

    const result = await handler.unlinkSocialAccount(1, 'google');
    expect(result).toBe(false);
  });

  it('should rollback on error during INSERT', async () => {
    mockConnection.execute
      .mockResolvedValueOnce([[], []]) // SELECT by social_id
      .mockResolvedValueOnce([[], []]) // SELECT by email
      .mockRejectedValueOnce(new Error('Database error')); // INSERT fails

    const profile = {
      provider: 'google',
      providerId: 'google-123',
      email: 'error@example.com',
      emailVerified: true,
      firstName: 'Error',
      lastName: 'User'
    };

    await expect(handler.handleSocialLogin(profile)).rejects.toThrow('Database error');
    expect(mockConnection.rollback).toHaveBeenCalled();
  });

  it('should handle error during social login gracefully', async () => {
    mockConnection.execute
      .mockResolvedValueOnce([[], []]) // SELECT by social_id
      .mockRejectedValueOnce(new Error('Database error')); // SELECT by email fails

    const profile = {
      provider: 'google',
      providerId: 'google-123',
      email: 'error@example.com',
      emailVerified: true,
      firstName: 'Error',
      lastName: 'User'
    };

    await expect(handler.handleSocialLogin(profile)).rejects.toThrow('Database error');
    expect(mockConnection.rollback).toHaveBeenCalled();
  });
});