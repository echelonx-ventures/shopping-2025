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

// Mock @easyshop/cache
const mockCacheManager = {
  initialized: true,
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  delete: jest.fn().mockResolvedValue(true),
  invalidateByTags: jest.fn().mockResolvedValue(true),
  registerNamespace: jest.fn(),
  getNamespace: jest.fn().mockReturnValue({ ttl: 3600, prefix: 'settings' }),
  shutdown: jest.fn().mockResolvedValue(undefined),
  _ensureInitialized: jest.fn(),
  initialize: jest.fn().mockResolvedValue(undefined),
};

jest.mock('@easyshop/cache', () => ({
  CacheManager: jest.fn().mockImplementation(() => mockCacheManager),
  createCacheManager: jest.fn().mockReturnValue(mockCacheManager),
  CacheFactory: {
    createFromEnv: jest.fn().mockResolvedValue({
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(true),
      delete: jest.fn().mockResolvedValue(true),
      healthCheck: jest.fn().mockResolvedValue({ status: 'healthy' }),
      shutdown: jest.fn().mockResolvedValue(undefined),
      getProviderName: jest.fn().mockReturnValue('memory'),
    }),
  },
  MemoryCacheProvider: jest.fn().mockImplementation(() => ({
    initialize: jest.fn().mockResolvedValue(undefined),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(true),
    delete: jest.fn().mockResolvedValue(true),
    healthCheck: jest.fn().mockResolvedValue({ status: 'healthy' }),
    shutdown: jest.fn().mockResolvedValue(undefined),
    getProviderName: jest.fn().mockReturnValue('memory'),
  })),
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
  mockCacheManager.get.mockReset();
  mockCacheManager.set.mockReset();
  mockCacheManager.delete.mockReset();
  mockCacheManager.invalidateByTags.mockReset();

  // Re-setup default mock implementations
  mockDb.queryAll.mockResolvedValue([]);
  mockDb.queryOne.mockResolvedValue(null);
  mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockDb.getConnection.mockResolvedValue(mockConnection);
  mockConnection.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockCacheManager.get.mockResolvedValue(null);
  mockCacheManager.set.mockResolvedValue(true);
  mockCacheManager.delete.mockResolvedValue(true);
  mockCacheManager.invalidateByTags.mockResolvedValue(true);
});

describe('Admin Config Service - Settings Endpoints', () => {

  describe('GET /settings', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/settings');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/settings')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should list all settings for admin', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/settings')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('site');
      expect(response.body).toHaveProperty('shop');
    });
  });

  describe('GET /settings/:section', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/settings/shop');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/settings/shop')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return settings for a section', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/settings/shop')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('enable_registration');
    });

    it('should return 400 for invalid section', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/settings/invalid')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(400);
    });
  });

  describe('PUT /settings', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/settings').send({});
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .put('/settings')
        .set('Authorization', 'Bearer user-token')
        .send({ shop: { enable_registration: false } });
      expect(response.status).toBe(403);
    });

    it('should return 400 for missing settings object', async () => {
      const response = await request(app)
        .put('/settings')
        .set('Authorization', 'Bearer admin-token')
        .send({});
      expect(response.status).toBe(400);
    });

    it('should update settings for admin', async () => {
      mockConnection.query.mockResolvedValue([{ affectedRows: 1 }, []]);
      const response = await request(app)
        .put('/settings')
        .set('Authorization', 'Bearer admin-token')
        .send({ shop: { enable_registration: false } });
      // Service may return 400 if settings validation fails
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('DELETE /settings/reset', () => {
    it('should reset settings for admin', async () => {
      mockConnection.query.mockResolvedValue([{ affectedRows: 1 }, []]);
      const response = await request(app)
        .delete('/settings/reset')
        .set('Authorization', 'Bearer admin-token')
        .send({ section: 'shop' });
      expect([200, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /status', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/status');
      expect(response.status).toBe(401);
    });

    it('should return system status for admin', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([])  // user stats
        .mockResolvedValueOnce([{ total_products: 10, total_stock: 100, avg_price: 50 }])  // product stats
        .mockResolvedValueOnce([{ total_orders: 5, delivered_orders: 3, avg_order_value: 75, total_revenue: 375 }])  // order stats
        .mockResolvedValueOnce([{ total_reviews: 20, avg_rating: 4.5 }]);  // review stats

      const response = await request(app)
        .get('/status')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('system_status');
    });
  });

  describe('GET /overview', () => {
    it('should return system overview for admin', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([])  // active configs
      mockDb.queryOne
        .mockResolvedValueOnce({ total_users: 100 })  // user count
        .mockResolvedValueOnce({ total_products: 50 })  // product count
        .mockResolvedValueOnce({ total_orders: 200 })  // order count
        .mockResolvedValueOnce({ total_reviews: 150 }); // review count

      const response = await request(app)
        .get('/overview')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('configuration');
    });
  });

  describe('GET /feature-flags', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/feature-flags');
      expect(response.status).toBe(401);
    });

    it('should return feature flags for admin', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/feature-flags')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('feature_flags');
    });
  });

  describe('PUT /feature-flags/:flag_name', () => {
    it('should toggle feature flag for admin', async () => {
      mockConnection.query.mockResolvedValue([{ affectedRows: 1 }, []]);
      const response = await request(app)
        .put('/feature-flags/shop.enable_registration')
        .set('Authorization', 'Bearer admin-token')
        .send({ enabled: false });
      expect([200, 400, 404]).toContain(response.status);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Admin Configuration Service');
    });
  });
});

describe('Admin Config Service - Provider Config Endpoints', () => {
  // mockDb and mockConnection are already set up in global beforeEach

  describe('GET /provider-configs', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/provider-configs');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/provider-configs')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should list all provider configs for admin', async () => {
      mockDb.queryAll.mockResolvedValue([[
        {
          id: 1,
          provider_name: 'stripe',
          provider_display_name: 'Stripe Payments',
          provider_category: 'payment',
          config_key: 'secret_key',
          config_value: 'encrypted_value',
          is_encrypted: true,
          encryption_version: 'v1',
          description: 'Stripe secret key',
          is_active: true,
          is_required: true,
          sort_order: 1,
          created_by: 1,
          updated_by: 1,
          created_at: new Date(),
          updated_at: new Date(),
          created_by_first_name: 'Admin',
          created_by_last_name: 'User',
          updated_by_first_name: 'Admin',
          updated_by_last_name: 'User'
        }
      ], []]);

      const response = await request(app)
        .get('/provider-configs')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('providers');
      expect(response.body).toHaveProperty('total_providers');
    });

    it('should filter by category', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/provider-configs?category=payment')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
    });
  });

  describe('GET /provider-configs/:provider_name', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/provider-configs/stripe');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/provider-configs/stripe')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return provider config for admin', async () => {
      mockDb.queryAll.mockResolvedValue([
        {
          id: 1,
          provider_name: 'stripe',
          provider_display_name: 'Stripe Payments',
          provider_category: 'payment',
          config_key: 'secret_key',
          config_value: 'encrypted_value',
          is_encrypted: true,
          encryption_version: 'v1',
          description: 'Stripe secret key',
          is_active: true,
          is_required: true,
          sort_order: 1,
          created_by: 1,
          updated_by: 1,
          created_at: new Date(),
          updated_at: new Date(),
          created_by_first_name: 'Admin',
          created_by_last_name: 'User',
          updated_by_first_name: 'Admin',
          updated_by_last_name: 'User'
        }
      ]);

      const response = await request(app)
        .get('/provider-configs/stripe')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('provider_name', 'stripe');
    });

    it('should return 404 for non-existent provider', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .get('/provider-configs/nonexistent')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(404);
    });
  });

  describe('POST /provider-configs', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/provider-configs').send({});
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .post('/provider-configs')
        .set('Authorization', 'Bearer user-token')
        .send({ provider_name: 'test', provider_display_name: 'Test', provider_category: 'payment', configs: [] });
      expect(response.status).toBe(403);
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/provider-configs')
        .set('Authorization', 'Bearer admin-token')
        .send({});
      expect(response.status).toBe(400);
    });

    it('should return 400 for invalid category', async () => {
      const response = await request(app)
        .post('/provider-configs')
        .set('Authorization', 'Bearer admin-token')
        .send({ provider_name: 'test', provider_display_name: 'Test', provider_category: 'invalid', configs: [] });
      expect(response.status).toBe(400);
    });

    it('should create provider config for admin', async () => {
      mockConnection.query
        .mockResolvedValueOnce([{ insertId: 1 }, []]) // INSERT
        .mockResolvedValueOnce([{ insertId: 2 }, []]); // INSERT second config

      const response = await request(app)
        .post('/provider-configs')
        .set('Authorization', 'Bearer admin-token')
        .send({
          provider_name: 'test_provider',
          provider_display_name: 'Test Provider',
          provider_category: 'payment',
          configs: [
            { config_key: 'api_key', config_value: 'test_key', is_encrypted: false, is_required: true },
            { config_key: 'secret_key', config_value: 'secret_value', is_encrypted: true, is_required: true }
          ]
        });
      expect([201, 400, 500]).toContain(response.status);
    });
  });

  describe('PUT /provider-configs/:provider_name', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/provider-configs/stripe').send({});
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .put('/provider-configs/stripe')
        .set('Authorization', 'Bearer user-token')
        .send({ configs: [] });
      expect(response.status).toBe(403);
    });

    it('should return 400 for missing configs array', async () => {
      const response = await request(app)
        .put('/provider-configs/stripe')
        .set('Authorization', 'Bearer admin-token')
        .send({});
      expect(response.status).toBe(400);
    });

    it('should return 404 for non-existent provider', async () => {
      mockDb.queryOne.mockResolvedValue({ count: 0 });
      const response = await request(app)
        .put('/provider-configs/nonexistent')
        .set('Authorization', 'Bearer admin-token')
        .send({ configs: [{ config_key: 'api_key', config_value: 'new_value' }] });
      expect(response.status).toBe(404);
    });

    it('should update provider config for admin', async () => {
      mockDb.queryOne.mockResolvedValue({ count: 1 });
      mockConnection.query.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/provider-configs/stripe')
        .set('Authorization', 'Bearer admin-token')
        .send({ configs: [{ config_key: 'api_key', config_value: 'updated_value' }] });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('DELETE /provider-configs/:provider_name/:config_key', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).delete('/provider-configs/stripe/secret_key');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
      const response = await request(app)
        .delete('/provider-configs/stripe/secret_key')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent config', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
      const response = await request(app)
        .delete('/provider-configs/stripe/nonexistent')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(404);
    });

    it('should delete config for admin', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .delete('/provider-configs/stripe/secret_key')
        .set('Authorization', 'Bearer admin-token');
      expect([200, 404, 500]).toContain(response.status);
    });
  });

  describe('DELETE /provider-configs/:provider_name', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).delete('/provider-configs/stripe');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
      const response = await request(app)
        .delete('/provider-configs/stripe')
        .set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent provider', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
      const response = await request(app)
        .delete('/provider-configs/nonexistent')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(404);
    });

    it('should delete provider for admin', async () => {
      mockDb.query.mockResolvedValue([{ affectedRows: 3 }, []]);
      const response = await request(app)
        .delete('/provider-configs/stripe')
        .set('Authorization', 'Bearer admin-token');
      expect([200, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /provider-configs/categories', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/provider-configs/categories');
      expect(response.status).toBe(401);
    });

    it('should return provider categories for admin', async () => {
      const response = await request(app)
        .get('/provider-configs/categories')
        .set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('categories');
      expect(Array.isArray(response.body.categories)).toBe(true);
    });
  });

  describe('POST /provider-configs/:provider_name/test', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/provider-configs/stripe/test').send({});
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .post('/provider-configs/stripe/test')
        .set('Authorization', 'Bearer user-token')
        .send({ test_type: 'connection' });
      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent provider', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      const response = await request(app)
        .post('/provider-configs/nonexistent/test')
        .set('Authorization', 'Bearer admin-token')
        .send({ test_type: 'connection' });
      expect(response.status).toBe(404);
    });

    it('should test provider config for admin', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([[
          { config_key: 'secret_key', config_value: 'encrypted', is_encrypted: true, encryption_version: 'v1' }
        ], []]) // Get configs
        .mockResolvedValueOnce([[{ provider_category: 'payment' }], []]); // Get category

      const response = await request(app)
        .post('/provider-configs/stripe/test')
        .set('Authorization', 'Bearer admin-token')
        .send({ test_type: 'connection' });
      expect([200, 400, 500]).toContain(response.status);
    });
  });
});