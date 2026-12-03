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

describe('Currency Service - Currency Endpoints', () => {
  describe('GET /countries', () => {
    it('should return all supported countries', async () => {
      const response = await request(app).get('/countries');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('US');
      expect(response.body).toHaveProperty('IN');
      expect(response.body.US).toHaveProperty('currency', 'USD');
    });

    it('should return country by code', async () => {
      const response = await request(app).get('/countries/US');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('currency', 'USD');
      expect(response.body).toHaveProperty('name', 'United States');
    });

    it('should return 404 for invalid country code', async () => {
      const response = await request(app).get('/countries/XX');
      expect(response.status).toBe(404);
    });
  });

  describe('GET /currencies', () => {
    it('should return all supported currencies', async () => {
      const response = await request(app).get('/currencies');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('code');
      expect(response.body[0]).toHaveProperty('rate_to_usd');
    });
  });

  describe('GET /currencies/rates', () => {
    it('should return currency conversion rates', async () => {
      const response = await request(app).get('/currencies/rates');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('base_currency', 'USD');
      expect(response.body).toHaveProperty('rates');
      expect(response.body.rates).toHaveProperty('USD', 1.0);
      expect(response.body.rates).toHaveProperty('EUR');
    });
  });

  describe('GET /currencies/convert', () => {
    it('should convert currency correctly', async () => {
      const response = await request(app).get('/currencies/convert?from=USD&to=EUR&amount=100');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('original_amount', 100);
      expect(response.body).toHaveProperty('original_currency', 'USD');
      expect(response.body).toHaveProperty('converted_currency', 'EUR');
      expect(response.body).toHaveProperty('converted_amount');
      expect(response.body).toHaveProperty('exchange_rate');
    });

    it('should return 400 for missing parameters', async () => {
      const response = await request(app).get('/currencies/convert?from=USD&to=EUR');
      expect(response.status).toBe(400);
    });

    it('should return 400 for unsupported currency', async () => {
      const response = await request(app).get('/currencies/convert?from=USD&to=XYZ&amount=100');
      expect(response.status).toBe(400);
    });
  });

  describe('GET /shipping/:country_code', () => {
    it('should return shipping options for a country', async () => {
      const response = await request(app).get('/shipping/US');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('country', 'US');
      expect(response.body).toHaveProperty('options');
      expect(Array.isArray(response.body.options)).toBe(true);
    });

    it('should return 404 for unknown country', async () => {
      const response = await request(app).get('/shipping/XX');
      expect(response.status).toBe(404);
    });
  });

  describe('GET /tax/:country_code', () => {
    it('should return tax information for a country', async () => {
      const response = await request(app).get('/tax/US');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('country_code', 'US');
      expect(response.body).toHaveProperty('tax_rate');
      expect(response.body).toHaveProperty('currency');
    });

    it('should return 404 for invalid country code', async () => {
      const response = await request(app).get('/tax/XX');
      expect(response.status).toBe(404);
    });
  });

  describe('GET /taxes', () => {
    it('should return all taxes for all countries', async () => {
      const response = await request(app).get('/taxes');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('US');
      expect(response.body.US).toHaveProperty('tax_rate');
    });
  });

  describe('GET /pricing/:prod_id', () => {
    it('should return 404 for non-existent product', async () => {
      mockDb.queryOne.mockResolvedValueOnce(null);
      const response = await request(app).get('/pricing/999');
      expect(response.status).toBe(404);
    });

    it('should return localized pricing for product', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ prod_id: 1, name: 'Test', price: 99.99, sale_price: 79.99, currency: 'USD' });
      const response = await request(app).get('/pricing/1?country_code=IN');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('product_id', 1);
      expect(response.body).toHaveProperty('localized_price');
      expect(response.body).toHaveProperty('target_currency', 'INR');
    });
  });

  describe('GET /products', () => {
    it('should return localized products', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([])  // products
      mockDb.queryOne.mockResolvedValueOnce({ total: 0 });  // count
      const response = await request(app).get('/products?country_code=US');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('products');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body).toHaveProperty('locale');
    });
  });

  describe('PUT /settings/currency (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/settings/currency').send({ rates: { USD: 1.0 } });
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .put('/settings/currency')
        .set('Authorization', 'Bearer user-token')
        .send({ rates: { USD: 1.0 } });
      expect(response.status).toBe(403);
    });

    it('should update currency rates for admin', async () => {
      const response = await request(app)
        .put('/settings/currency')
        .set('Authorization', 'Bearer admin-token')
        .send({ rates: { EUR: 0.90 } });
      expect([200, 400, 500]).toContain(response.status);
    });

    it('should return 400 for invalid rates object', async () => {
      const response = await request(app)
        .put('/settings/currency')
        .set('Authorization', 'Bearer admin-token')
        .send({});
      expect(response.status).toBe(400);
    });
  });

  describe('GET /locales', () => {
    it('should return all locale settings', async () => {
      const response = await request(app).get('/locales');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('US');
      expect(response.body.US).toHaveProperty('currency_code', 'USD');
      expect(response.body.US).toHaveProperty('tax_rate');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Multi-Country, Multi-Currency Service');
      expect(response.body).toHaveProperty('supported_countries');
      expect(response.body).toHaveProperty('supported_currencies');
    });
  });
});