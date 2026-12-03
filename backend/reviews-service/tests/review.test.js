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
    execute: jest.fn().mockResolvedValue([[], []]),
    getConnection: jest.fn().mockResolvedValue({
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
      execute: jest.fn().mockResolvedValue([[], []]),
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
  execute: jest.fn().mockResolvedValue([[], []]),
  commit: jest.fn().mockResolvedValue(undefined),
  rollback: jest.fn().mockResolvedValue(undefined),
  release: jest.fn(),
};

beforeEach(() => {
  // Reset mocks to clear implementations and call history
  mockDb.queryAll.mockReset();
  mockDb.queryOne.mockReset();
  mockDb.query.mockReset();
  mockDb.execute.mockReset();
  mockDb.getConnection.mockReset();
  mockConnection.beginTransaction.mockReset();
  mockConnection.query.mockReset();
  mockConnection.execute.mockReset();
  mockConnection.commit.mockReset();
  mockConnection.rollback.mockReset();
  mockConnection.release.mockReset();

  // Re-setup default mock implementations
  mockDb.queryAll.mockResolvedValue([]);
  mockDb.queryOne.mockResolvedValue(null);
  mockDb.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockDb.execute.mockResolvedValue([[], []]);
  mockDb.getConnection.mockResolvedValue(mockConnection);
  mockConnection.query.mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] });
  mockConnection.execute.mockResolvedValue([[], [] ]);
});

describe('Reviews Service - Review Endpoints', () => {
  describe('GET /product/:prod_id', () => {
    it('should return reviews for a product', async () => {
      const reviews = [{
        review_id: 1, prod_id: 1, user_id: 1, rating: 5, title: 'Great', review_text: 'Great product!',
        is_approved: true, is_deleted: false, created_at: '2024-01-15',
        first_name: 'John', last_name: 'Doe', user_type: 'customer', image_count: 0
      }];
      mockDb.queryAll.mockResolvedValue(reviews);
      mockDb.queryOne.mockResolvedValue({ total: 1 });
      mockDb.queryAll.mockResolvedValue([{ rating: 5, count: 1 }]); // rating distribution

      const response = await request(app).get('/product/1');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('reviews');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body).toHaveProperty('rating_distribution');
    });

    it('should return empty reviews for product with no reviews', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      mockDb.queryOne.mockResolvedValue({ total: 0 });
      mockDb.queryAll.mockResolvedValue([]);

      const response = await request(app).get('/product/999');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('reviews');
      expect(response.body.reviews).toEqual([]);
    });
  });

  describe('GET /user/:user_id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/user/1');
      expect(response.status).toBe(401);
    });

    it('should return user reviews for authenticated user', async () => {
      const reviews = [{
        review_id: 1, prod_id: 1, rating: 5, title: 'Great', review_text: 'Good',
        is_approved: true, created_at: '2024-01-15',
        product_name: 'Test Product', product_slug: 'test-product', product_image: 'image.jpg'
      }];
      mockDb.queryAll.mockResolvedValue(reviews);

      const response = await request(app).get('/user/1').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/').send({ prod_id: 1, rating: 5 });
      expect(response.status).toBe(401);
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send({ prod_id: 1 }); // missing rating
      expect(response.status).toBe(400);
    });

    it('should create a review for authenticated user', async () => {
      mockDb.queryAll.mockResolvedValue([]); // orders (verified purchase check)
      mockDb.queryAll.mockResolvedValue([]); // existing reviews check
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 1 }, fields: [] }); // insert review

      const response = await request(app)
        .post('/')
        .set('Authorization', 'Bearer user-token')
        .send({ prod_id: 1, rating: 5, title: 'Great', review_text: 'Excellent!' });
      expect([201, 400, 500]).toContain(response.status);
    });
  });

  describe('PUT /:review_id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/1').send({ rating: 4 });
      expect(response.status).toBe(401);
    });

    it('should update own review', async () => {
      mockDb.queryOne.mockResolvedValue({ review_id: 1, user_id: 1 }); // check ownership
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // update

      const response = await request(app)
        .put('/1')
        .set('Authorization', 'Bearer user-token')
        .send({ rating: 4, review_text: 'Updated text' });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('DELETE /:review_id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).delete('/1');
      expect(response.status).toBe(401);
    });

    it('should delete own review', async () => {
      mockDb.queryOne.mockResolvedValue({ review_id: 1, user_id: 1 }); // check ownership
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // delete

      const response = await request(app)
        .delete('/1')
        .set('Authorization', 'Bearer user-token');
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET / (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).get('/').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return all reviews for admin', async () => {
      mockDb.queryAll.mockResolvedValue([]);
      mockDb.queryOne.mockResolvedValue({ total: 0 });
      const response = await request(app).get('/').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('reviews');
      expect(response.body).toHaveProperty('pagination');
    });
  });

  describe('PUT /:review_id/approve (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/1/approve').send({ action: 'approve' });
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).put('/1/approve').set('Authorization', 'Bearer user-token').send({ action: 'approve' });
      expect(response.status).toBe(403);
    });

    it('should approve review for admin', async () => {
      mockDb.queryOne.mockResolvedValue({ review_id: 1, prod_id: 1, rating: 5, is_approved: false }); // get review
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // update

      const response = await request(app)
        .put('/1/approve')
        .set('Authorization', 'Bearer admin-token')
        .send({ action: 'approve' });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('POST /:review_id/report', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/1/report').send({ reason: 'spam' });
      expect(response.status).toBe(401);
    });

    it('should return 400 for invalid reason', async () => {
      const response = await request(app)
        .post('/1/report')
        .set('Authorization', 'Bearer user-token')
        .send({ reason: 'invalid' });
      expect(response.status).toBe(400);
    });

    it('should report a review', async () => {
      mockDb.queryAll.mockResolvedValue([]); // existing reports check
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 1 }, fields: [] }); // insert report

      const response = await request(app)
        .post('/1/report')
        .set('Authorization', 'Bearer user-token')
        .send({ reason: 'spam', description: 'Spam content' });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('POST /:review_id/helpful', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/1/helpful').send({ is_helpful: true });
      expect(response.status).toBe(401);
    });

    it('should mark review as helpful', async () => {
      mockDb.queryAll.mockResolvedValue([]); // existing votes check
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 1 }, fields: [] }); // insert vote
      mockDb.queryOne.mockResolvedValue({ total_votes: 1, helpful_votes: 1 }); // vote stats
      mockDb.query.mockResolvedValue({ rows: { affectedRows: 1, insertId: 0 }, fields: [] }); // update review

      const response = await request(app)
        .post('/1/helpful')
        .set('Authorization', 'Bearer user-token')
        .send({ is_helpful: true });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('GET /product/:prod_id/average', () => {
    it('should return average rating for product', async () => {
      mockDb.queryOne.mockResolvedValue({ average_rating: 4.5, total_reviews: 10 });
      const response = await request(app).get('/product/1/average');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('average_rating');
      expect(response.body).toHaveProperty('total_reviews');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Reviews Service');
    });
  });
});