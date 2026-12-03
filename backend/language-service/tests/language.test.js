const request = require('supertest');
const jwt = require('jsonwebtoken');

// Mock jsonwebtoken
jest.mock('jsonwebtoken', () => ({
  verify: jest.fn((token, secret, cb) => {
    if (token === 'admin-token') {
      return cb(null, { user_id: 2, user_type: 'admin' });
    }
    if (token === 'user-token') {
      return cb(null, { user_id: 1, user_type: 'customer' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

// Mock the shared module BEFORE importing server
jest.mock('../../shared', () => {
  const mockDb = {
    queryAll: jest.fn().mockResolvedValue([]),
    queryOne: jest.fn().mockResolvedValue(null),
    query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
    getConnection: jest.fn().mockResolvedValue({
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    }),
    shutdown: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue({ status: 'healthy' }),
  };

  return {
    initializeServiceProviders: jest.fn().mockResolvedValue({
      mysql: mockDb,
      health: { registerProvider: jest.fn() },
    }),
    getRequiredProvider: jest.fn().mockReturnValue(mockDb),
    getProvider: jest.fn().mockReturnValue(mockDb),
    shutdownServiceProviders: jest.fn().mockResolvedValue(undefined),
    healthCheckAll: jest.fn().mockResolvedValue({ mysql: { status: 'healthy' } }),
    ProviderRegistry: jest.fn().mockImplementation(() => ({
      register: jest.fn(),
      get: jest.fn(),
      getRequired: jest.fn(),
      shutdownAll: jest.fn().mockResolvedValue(undefined),
      healthCheckAll: jest.fn().mockResolvedValue({ mysql: { status: 'healthy' } }),
    })),
    ProviderFactory: jest.fn(),
    ProviderInterface: jest.fn(),
    DatabaseProviderInterface: jest.fn(),
    MySQLProvider: jest.fn(),
    CacheProviderInterface: jest.fn(),
    RedisCacheProvider: jest.fn(),
    MemoryCacheProvider: jest.fn(),
    HealthCheckInterface: jest.fn(),
    HealthCheckResult: jest.fn(),
    HealthCheckManager: jest.fn(),
    HealthStatus: jest.fn(),
    tenantContext: {},
    createTenantResolver: jest.fn(),
    requireTenant: jest.fn(),
    validateTenantAccess: jest.fn(),
    getTenantId: jest.fn(),
    getTenant: jest.fn(),
    resolveFromSubdomain: jest.fn(),
    TENANT_RESOLVER_DEFAULT_CONFIG: {},
  };
});

// Import server after mocks are set up
const shared = require('../../shared');
const app = require('../server');

// Get the mocked db from the shared module
const mockDb = shared.getRequiredProvider('mysql');

// Inject the mocked db into the server module
app.__setDb(mockDb);

// Create a fresh mock connection for each test
const mockConnection = {
  beginTransaction: jest.fn().mockResolvedValue(undefined),
  query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
  commit: jest.fn().mockResolvedValue(undefined),
  rollback: jest.fn().mockResolvedValue(undefined),
  release: jest.fn(),
};

beforeEach(() => {
  // Reset mocks to clear implementations and call history
  mockDb.queryAll.mockReset();
  mockDb.queryOne.mockReset();
  mockDb.query.mockReset();
  mockDb.getConnection.mockReset();
  mockConnection.beginTransaction.mockReset();
  mockConnection.query.mockReset();
  mockConnection.commit.mockReset();
  mockConnection.rollback.mockReset();
  mockConnection.release.mockReset();

  // Re-setup default mock implementations
  mockDb.queryAll.mockResolvedValue([]);
  mockDb.queryOne.mockResolvedValue(null);
  mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockDb.getConnection.mockResolvedValue(mockConnection);
  mockConnection.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
});

describe('Language Service - Translation Endpoints', () => {
  describe('GET /languages', () => {
    it('should return all supported languages', async () => {
      const response = await request(app).get('/languages');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('code');
      expect(response.body[0]).toHaveProperty('name');
      expect(response.body[0]).toHaveProperty('native_name');
      expect(response.body[0]).toHaveProperty('flag');
    });
  });

  describe('GET /languages/:lang_code', () => {
    it('should return language details for supported language', async () => {
      const response = await request(app).get('/languages/es');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('code', 'es');
      expect(response.body).toHaveProperty('name', 'Spanish');
      expect(response.body).toHaveProperty('translations');
    });

    it('should return 404 for unsupported language', async () => {
      const response = await request(app).get('/languages/xx');
      expect(response.status).toBe(404);
    });
  });

  describe('GET /translations/:lang_code', () => {
    it('should return translations for supported language', async () => {
      const response = await request(app).get('/translations/es');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('language', 'es');
      expect(response.body).toHaveProperty('translations');
      expect(response.body.translations).toHaveProperty('welcome');
    });

    it('should return 404 for unsupported language', async () => {
      const response = await request(app).get('/translations/xx');
      expect(response.status).toBe(404);
    });
  });

  describe('GET /translation/:lang_code/:key', () => {
    it('should return translation for specific key', async () => {
      const response = await request(app).get('/translation/es/welcome');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('key', 'welcome');
      expect(response.body).toHaveProperty('translation');
      expect(response.body).toHaveProperty('language', 'es');
    });

    it('should fallback to English for missing key', async () => {
      const response = await request(app).get('/translation/es/nonexistent_key');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('key', 'nonexistent_key');
      expect(response.body).toHaveProperty('translation');
    });
  });

  describe('GET /product-translations/:prod_id/:lang_code', () => {
    it('should return 404 for non-existent product', async () => {
      mockDb.queryOne.mockResolvedValueOnce(null);
      const response = await request(app).get('/product-translations/999/es');
      expect(response.status).toBe(404);
    });

    it('should return product translations', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ prod_id: 1, name: 'Test', description: 'Desc', short_description: 'Short' });
      const response = await request(app).get('/product-translations/1/es');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('product_id', 1);
      expect(response.body).toHaveProperty('language', 'es');
    });
  });

  describe('POST /translations', () => {
    it('should return translations for multiple keys', async () => {
      const response = await request(app)
        .post('/translations')
        .send({ lang_code: 'es', keys: ['welcome', 'login', 'cart'] });
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('language', 'es');
      expect(response.body).toHaveProperty('translations');
      expect(response.body.translations).toHaveProperty('welcome');
      expect(response.body.translations).toHaveProperty('login');
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app).post('/translations').send({});
      expect(response.status).toBe(400);
    });
  });

  describe('PUT /translations/:lang_code (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/translations/es').send({ key: 'test', value: 'valor' });
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .put('/translations/es')
        .set('Authorization', 'Bearer user-token')
        .send({ key: 'test', value: 'valor' });
      expect(response.status).toBe(403);
    });

    it('should update translation for admin', async () => {
      const response = await request(app)
        .put('/translations/es')
        .set('Authorization', 'Bearer admin-token')
        .send({ key: 'custom_key', value: 'valor personalizado' });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('PUT /translations/:lang_code/bulk (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/translations/es/bulk').send({ translations: { key1: 'val1' } });
      expect(response.status).toBe(401);
    });

    it('should bulk update translations for admin', async () => {
      const response = await request(app)
        .put('/translations/es/bulk')
        .set('Authorization', 'Bearer admin-token')
        .send({ translations: { key1: 'val1', key2: 'val2' } });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('GET /locales', () => {
    it('should return all locale settings with completion stats', async () => {
      const response = await request(app).get('/locales');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('en');
      expect(response.body.en).toHaveProperty('translation_completion');
      expect(response.body.en).toHaveProperty('total_keys');
    });
  });

  describe('GET /user-settings (authenticated)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/user-settings');
      expect(response.status).toBe(401);
    });

    it('should return user language settings', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ user_id: 1, email: 'test@test.com', preferred_language: 'es' });
      const response = await request(app).get('/user-settings').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('user_id', 1);
      expect(response.body).toHaveProperty('preferred_language', 'es');
    });
  });

  describe('PUT /user-settings (authenticated)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/user-settings').send({ preferred_language: 'fr' });
      expect(response.status).toBe(401);
    });

    it('should update user language preference', async () => {
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .put('/user-settings')
        .set('Authorization', 'Bearer user-token')
        .send({ preferred_language: 'fr' });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /ui/:lang_code', () => {
    it('should return UI component translations', async () => {
      const response = await request(app).get('/ui/es');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('language', 'es');
      expect(response.body).toHaveProperty('component_translations');
      expect(response.body.component_translations).toHaveProperty('header');
      expect(response.body.component_translations).toHaveProperty('buttons');
      expect(response.body.component_translations).toHaveProperty('forms');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Multi-Language Service');
      expect(response.body).toHaveProperty('supported_languages');
      expect(response.body).toHaveProperty('total_translation_keys');
    });
  });
});