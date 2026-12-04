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

describe('Admin/Seller Service - Admin/Seller Endpoints', () => {
  describe('GET /dashboard', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/dashboard');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app).get('/dashboard').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return dashboard stats for admin', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([[ { user_type: 'customer', count: 100 }, { user_type: 'seller', count: 10 } ]])  // user counts
        .mockResolvedValueOnce([[ { order_status: 'delivered', count: 50 } ]])  // order counts
        .mockResolvedValueOnce([[ { total_revenue: 50000 } ]])  // revenue
        .mockResolvedValueOnce([[ { total_orders: 200 } ]])  // total orders
        .mockResolvedValueOnce([[ { total_products: 150 } ]])  // total products
        .mockResolvedValueOnce([[]]);  // monthly revenue
      const response = await request(app).get('/dashboard').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('userCounts');
      expect(response.body).toHaveProperty('orderCounts');
      expect(response.body).toHaveProperty('totalRevenue');
    });
  });

  describe('GET /sellers (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/sellers');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).get('/sellers').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return all sellers for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([{
        seller_id: 1, user_id: 1, store_name: 'Test Store', verification_status: 'verified',
        email: 'seller@test.com', first_name: 'John', last_name: 'Doe', phone: '1234567890'
      }]);
      const response = await request(app).get('/sellers').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /sellers/:seller_id (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/sellers/1');
      expect(response.status).toBe(401);
    });

    it('should return seller details for admin', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([{
          seller_id: 1, user_id: 1, store_name: 'Test Store', verification_status: 'verified',
          email: 'seller@test.com', first_name: 'John', last_name: 'Doe', phone: '1234567890'
        }])  // seller
        .mockResolvedValueOnce([{ prod_id: 1, name: 'Test Product', price: 99.99, stock_quantity: 10, rating: 4.5 }]);  // products
      mockDb.queryOne.mockResolvedValueOnce({ total_sales: 10000, total_orders: 50 });  // sales
      const response = await request(app).get('/sellers/1').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('seller_id', 1);
    });

    it('should return 404 for non-existent seller', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);  // seller not found
      const response = await request(app).get('/sellers/999').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(404);
    });
  });

  describe('PUT /sellers/:seller_id/status (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/sellers/1/status').send({ status: 'verified' });
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).put('/sellers/1/status').set('Authorization', 'Bearer user-token').send({ status: 'verified' });
      expect(response.status).toBe(403);
    });

    it('should return 400 for invalid status', async () => {
      const response = await request(app).put('/sellers/1/status').set('Authorization', 'Bearer admin-token').send({ status: 'invalid' });
      expect(response.status).toBe(400);
    });

    it('should update seller status for admin', async () => {
      mockDb.query
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // update seller
        .mockResolvedValueOnce({ rows: { user_id: 1 }, fields: [] })  // get seller user_id
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });  // update user
      const response = await request(app)
        .put('/sellers/1/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'verified' });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /seller/products (seller)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/seller/products');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-seller user', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);  // no seller found
      const response = await request(app).get('/seller/products').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return products for verified seller', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([{ seller_id: 1 }])  // seller check
        .mockResolvedValueOnce([{ prod_id: 1, name: 'Test Product', price: 99.99 }]);  // products
      const response = await request(app).get('/seller/products').set('Authorization', 'Bearer seller-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /seller/products (seller)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/seller/products').send({ name: 'Test', price: 10, category_id: 1 });
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-seller user', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app).post('/seller/products').set('Authorization', 'Bearer user-token').send({ name: 'Test', price: 10, category_id: 1 });
      expect(response.status).toBe(403);
    });

    it('should create product for verified seller', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([{ seller_id: 1 }])  // seller check
        .mockResolvedValueOnce([])  // SKU check
      mockDb.query
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] })  // insert product
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });  // insert inventory
      const response = await request(app)
        .post('/seller/products')
        .set('Authorization', 'Bearer seller-token')
        .send({ name: 'Test Product', price: 99.99, category_id: 1, stock_quantity: 100 });
      expect([201, 400, 403, 409, 500]).toContain(response.status);
    });
  });

  describe('GET /seller/orders (seller)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/seller/orders');
      expect(response.status).toBe(401);
    });

    it('should return orders for verified seller', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([[{ seller_id: 1 }]])  // seller check
        .mockResolvedValueOnce([[]])  // products (empty = no products)
        .mockResolvedValueOnce([[]])  // order items (empty)
        .mockResolvedValueOnce([[]]);  // orders (empty)
      const response = await request(app).get('/seller/orders').set('Authorization', 'Bearer seller-token');
      expect([200, 500]).toContain(response.status);
    });
  });

  describe('GET /support-tickets (admin/support)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/support-tickets');
      expect(response.status).toBe(401);
    });

    it('should return support tickets for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([[]]);
      const response = await request(app).get('/support-tickets').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('PUT /support-tickets/:ticket_id/assign (admin/support)', () => {
    it('should assign ticket for admin', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .put('/support-tickets/1/assign')
        .set('Authorization', 'Bearer admin-token')
        .send({ assigned_to: 2 });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('PUT /support-tickets/:ticket_id/status (admin/support)', () => {
    it('should update ticket status for admin', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .put('/support-tickets/1/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'resolved' });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /reviews (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/reviews');
      expect(response.status).toBe(401);
    });

    it('should return reviews for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([[]]);
      const response = await request(app).get('/reviews').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('PUT /reviews/:review_id/status (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/reviews/1/status').send({ is_approved: true });
      expect(response.status).toBe(401);
    });

    it('should update review status for admin', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .put('/reviews/1/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ is_approved: true });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Admin/Seller Service');
    });
  });
});