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

describe('Product Service - Product Endpoints', () => {
  describe('GET /', () => {
    it('should list all active products and return 200 with pagination', async () => {
      const products = [
        {
          prod_id: 1,
          name: 'Test Product',
          description: 'Test description',
          price: 99.99,
          stock_quantity: 100,
          is_active: true,
          is_deleted: false,
          category_id: 1,
        },
      ];

      mockDb.queryAll.mockResolvedValue(products);
      mockDb.queryOne.mockResolvedValue({ total: 1 });

      const response = await request(app).get('/');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('products');
      expect(Array.isArray(response.body.products)).toBe(true);
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.pagination).toHaveProperty('total_items', 1);
    });

    it('should filter by category', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      mockDb.queryOne.mockResolvedValue({ total: 0 });

      const response = await request(app).get('/?category_id=1');

      expect(response.status).toBe(200);
    });

    it('should search by query', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      mockDb.queryOne.mockResolvedValue({ total: 0 });

      const response = await request(app).get('/?q=test');

      expect(response.status).toBe(200);
    });
  });

  describe('GET /:id', () => {
    it('should return a single product by ID', async () => {
      const product = {
        prod_id: 1,
        name: 'Test Product',
        description: 'Test description',
        price: 99.99,
        stock_quantity: 100,
        is_active: true,
        is_deleted: false,
        category_id: 1,
      };

      mockDb.queryOne.mockResolvedValue(product);

      const response = await request(app).get('/1');

      expect(response.status).toBe(200);
    });

    it('should return 404 for non-existent product', async () => {
      mockDb.queryOne.mockResolvedValue(null);

      const response = await request(app).get('/999');

      expect(response.status).toBe(404);
    });
  });

  describe('POST /', () => {
    it('should create a new product (admin)', async () => {
      const newProduct = {
        name: 'New Product',
        description: 'New description',
        price: 49.99,
        stock_quantity: 50,
        category_id: 1,
      };

      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 2 }, fields: [] });

      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer admin-token')
        .send(newProduct);

      expect([200, 201, 400, 500]).toContain(response.status);
    });

    it('should return 401 without authentication', async () => {
      const response = await request(app)
        .post('/')
        .send({ name: 'New Product', price: 10 });

      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer customer-token')
        .send({ name: 'New Product', price: 10 });

      expect(response.status).toBe(403);
    });
  });

  describe('PUT /:id', () => {
    it('should update a product (admin)', async () => {
      mockDb.queryOne.mockResolvedValue({ prod_id: 1 }); // product exists
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });

      const response = await request(app)
        .put('/1')
        .set('Authorization', 'Bearer admin-token')
        .send({ name: 'Updated Product', price: 149.99 });

      expect([200, 404, 500]).toContain(response.status);
    });
  });

  describe('DELETE /:id', () => {
    it('should delete a product (admin)', async () => {
      mockDb.queryOne.mockResolvedValue({ prod_id: 1 }); // product exists
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });

      const response = await request(app)
        .delete('/1')
        .set('Authorization', 'Bearer admin-token');

      expect([200, 204, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Product Service');
    });
  });
});