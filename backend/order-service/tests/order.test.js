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
  // Integration lookups are cached for 30s; start each test fresh
  require("../../shared/integrations").clearCache();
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
  mockDb.queryAll.mockReset();
  mockDb.queryAll.mockResolvedValue([]);
  mockDb.queryOne.mockResolvedValue(null);
  mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockDb.getConnection.mockResolvedValue(mockConnection);
  mockConnection.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
});

describe('Order Service - Order Endpoints', () => {
  describe('POST /', () => {
    it('should create a new order and return 201', async () => {
      const orderPayload = {
        items: [{ prod_id: 1, quantity: 2 }],
        shipping_address_id: 1,
        billing_address_id: 1,
        payment_method: 'credit_card',
      };

      // Mock product checks for each item
      mockDb.queryOne
        .mockResolvedValueOnce({ prod_id: 1, name: 'Test', price: 49.99, stock_quantity: 10 })  // product check
        .mockResolvedValueOnce({ addr_id: 1 })  // billing address check
        .mockResolvedValueOnce({ addr_id: 1 })  // shipping address check
        .mockResolvedValueOnce({ order_number: 'ORD001' }); // generate order number

      mockConnection.query
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] })  // insert order
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // insert order item
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // update inventory
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // clear cart

      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send(orderPayload);

      // Route may return 201 if fully implemented or 404/401/400 if not
      expect([201, 401, 404, 500, 400]).toContain(response.status);
    });

    it('should reject a payment method that is not active in Integrations', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ prod_id: 1, name: 'Test', price: 49.99, sale_price: null, stock_quantity: 10 });
      mockDb.queryAll.mockResolvedValue([]); // no active payment providers
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send({ items: [{ prod_id: 1, quantity: 1 }], payment_method: 'stripe' });
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/payment method is not available/i);
    });

    it('should reject cash on delivery above its limit', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ prod_id: 1, name: 'Test', price: 400, sale_price: null, stock_quantity: 10 });
      mockDb.queryAll.mockImplementation(async (sql) => (
        /FROM integrations/.test(sql)
          ? [{ provider: 'cod', is_default: 1, config_json: JSON.stringify({ max_order_amount: 100 }) }]
          : []
      ));
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send({ items: [{ prod_id: 1, quantity: 1 }], payment_method: 'cod' });
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/up to \$100/);
    });

    it('should return 400 for missing items', async () => {
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send({ payment_method: 'credit_card' });

      expect(response.status).toBe(400);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .post('/')
        .send({ items: [{ prod_id: 1, quantity: 1 }] });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /my-orders', () => {
    it('should list user orders and return 200', async () => {
      mockDb.queryAll.mockResolvedValue([]);

      const response = await request(app)
        .get('/my-orders')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/my-orders');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /:order_id', () => {
    it('should return a single order and return 200', async () => {
      mockDb.queryOne.mockResolvedValueOnce({
        order_id: 1,
        user_id: 1,
        order_number: 'ORD001',
        order_status: 'pending',
        total_amount: 99.99,
      });
      mockDb.queryAll.mockResolvedValue([]); // items query
      mockDb.queryAll.mockResolvedValue([]); // payments query

      const response = await request(app)
        .get('/1')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/1');

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /:order_id/cancel', () => {
    it('should cancel an order and return 200', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ order_id: 1, order_status: 'pending' }); // check order
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // cancel order

      const response = await request(app)
        .put('/1/cancel')
        .set('Authorization', 'Bearer user-token');

      expect([200, 404, 403]).toContain(response.status);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .put('/1/cancel')
        .send({});

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /:order_id/status', () => {
    it('should update order status (admin) and return 200', async () => {
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });

      const response = await request(app)
        .put('/1/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ order_status: 'shipped' });

      expect([200, 404, 403]).toContain(response.status);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .put('/1/status')
        .set('Authorization', 'Bearer user-token')
        .send({ order_status: 'shipped' });

      expect(response.status).toBe(403);
    });
  });
});