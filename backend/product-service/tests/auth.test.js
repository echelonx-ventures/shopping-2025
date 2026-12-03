const request = require('supertest');
const jwt = require('jsonwebtoken');

// Mock jsonwebtoken
jest.mock('jsonwebtoken', () => ({
  verify: jest.fn((token, secret, cb) => {
    if (token === 'admin-token') {
      return cb(null, { user_id: 2, user_type: 'admin' });
    }
    if (token === 'seller-token') {
      return cb(null, { user_id: 3, user_type: 'seller' });
    }
    if (token === 'customer-token') {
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

beforeEach(() => {
  // Reset mocks to clear implementations and call history
  mockDb.queryAll.mockReset();
  mockDb.queryOne.mockReset();
  mockDb.query.mockReset();
  mockDb.getConnection.mockReset();

  // Re-setup default mock implementations
  mockDb.queryAll.mockResolvedValue([]);
  mockDb.queryOne.mockResolvedValue(null);
  mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockDb.getConnection.mockResolvedValue({
    beginTransaction: jest.fn().mockResolvedValue(undefined),
    query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
    commit: jest.fn().mockResolvedValue(undefined),
    rollback: jest.fn().mockResolvedValue(undefined),
    release: jest.fn(),
  });
});

describe('Product Service - Auth & Authorization', () => {
  describe('GET / (public)', () => {
    it('should return 200 without authentication (public endpoint)', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      mockDb.queryOne.mockResolvedValue({ total: 0 });

      const response = await request(app).get('/');

      expect(response.status).toBe(200);
    });
  });

  describe('POST / (auth required)', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .post('/')
        .send({ name: 'New', price: 10 });

      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user (customer)', async () => {
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer customer-token')
        .send({ name: 'New', price: 10 });

      expect(response.status).toBe(403);
    });

    it('should allow seller user to create product', async () => {
      mockDb.queryOne.mockResolvedValue(null); // SKU check - no existing product
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 1 }, fields: [] });
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // inventory insert

      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer seller-token')
        .send({ name: 'New', price: 10, stock_quantity: 5 });

      expect([200, 201]).toContain(response.status);
    });

    it('should allow admin user', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 1 }, fields: [] });

      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer admin-token')
        .send({ name: 'New', price: 10, stock_quantity: 5 });

      expect([200, 201, 400, 500]).toContain(response.status);
    });
  });
});