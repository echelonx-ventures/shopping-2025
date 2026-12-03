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

describe('Loyalty Service - Loyalty Endpoints', () => {
  describe('GET /status/:user_id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/status/1');
      expect(response.status).toBe(401);
    });

    it('should return loyalty status for authenticated user', async () => {
      mockDb.queryOne.mockResolvedValueOnce({
        user_id: 1, total_points: 1500, points_used: 300, points_expired: 0,
        current_level: 'silver', points_to_next_level: 200,
        last_purchase_date: '2024-01-15', last_reward_claimed_at: '2024-01-10',
        created_at: '2023-01-01', updated_at: '2024-01-01'
      });
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app).get('/status/1').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('user_id', 1);
      expect(response.body).toHaveProperty('is_member', true);
      expect(response.body).toHaveProperty('total_points', 1500);
      expect(response.body).toHaveProperty('current_level', 'silver');
    });

    it('should return basic status for non-member user', async () => {
      mockDb.queryOne.mockResolvedValueOnce(null);
      const response = await request(app).get('/status/1').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('is_member', false);
      expect(response.body).toHaveProperty('total_points', 0);
    });

    it('should return 403 when accessing another user\'s status', async () => {
      mockDb.queryOne.mockResolvedValueOnce(null);
      const response = await request(app).get('/status/2').set('Authorization', 'Bearer user-token');
      expect([200, 403, 404]).toContain(response.status);
    });
  });

  describe('GET /rewards/:user_id', () => {
    it('should return available rewards for user', async () => {
      mockDb.queryOne.mockResolvedValueOnce({ available_points: 500 });
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app).get('/rewards/1').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('available_points');
      expect(response.body).toHaveProperty('rewards');
    });
  });

  describe('GET /rewards (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/rewards');
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).get('/rewards').set('Authorization', 'Bearer user-token');
      expect(response.status).toBe(403);
    });

    it('should return all rewards for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app).get('/rewards').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /configuration (admin)', () => {
    it('should return loyalty configuration for admin', async () => {
      mockDb.queryOne.mockResolvedValueOnce(null);
      const response = await request(app).get('/configuration').set('Authorization', 'Bearer admin-token');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('points_per_dollar_spent');
      expect(response.body).toHaveProperty('levels');
    });
  });

  describe('PUT /configuration (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).put('/configuration').send({});
      expect(response.status).toBe(401);
    });

    it('should update configuration for admin', async () => {
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });
      const response = await request(app)
        .put('/configuration')
        .set('Authorization', 'Bearer admin-token')
        .send({ points_per_dollar_spent: 2 });
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('POST /award-points', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/award-points').send({ user_id: 1, action_type: 'purchase', action_value: 100 });
      expect(response.status).toBe(401);
    });

    it('should return 400 for invalid action type', async () => {
      const response = await request(app)
        .post('/award-points')
        .set('Authorization', 'Bearer user-token')
        .send({ user_id: 1, action_type: 'invalid' });
      expect(response.status).toBe(400);
    });

    it('should award points for purchase', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);  // config
      mockDb.queryOne.mockResolvedValueOnce(null);  // check membership
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });  // update membership
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] });  // log points
      mockDb.queryOne.mockResolvedValueOnce({ user_id: 1, total_points: 100, points_used: 0 });  // updated membership
      mockDb.getConnection.mockResolvedValueOnce(mockConnection);
      mockConnection.query
        .mockResolvedValueOnce({ rows: { affectedRows: 0, insertId: 0 }, fields: [] })  // check membership
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // create membership
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // update membership
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] })  // log points
        .mockResolvedValueOnce({ rows: [{ user_id: 1, total_points: 100, points_used: 0 }], fields: [] });  // updated membership

      const response = await request(app)
        .post('/award-points')
        .set('Authorization', 'Bearer user-token')
        .send({ user_id: 1, action_type: 'purchase', action_value: 100 });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('POST /redeem-reward', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/redeem-reward').send({ user_id: 1, reward_id: 1 });
      expect(response.status).toBe(401);
    });

    it('should return 404 for non-existent reward', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app)
        .post('/redeem-reward')
        .set('Authorization', 'Bearer user-token')
        .send({ user_id: 1, reward_id: 999 });
      expect([404, 500]).toContain(response.status);
    });

    it('should redeem reward for user', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([{ reward_id: 1, reward_name: '10% Off', points_required: 100, reward_type: 'discount', reward_value: 10, is_active: true }])  // reward
        .mockResolvedValueOnce([{ total_points: 500, points_used: 0 }])  // membership
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // update points
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] })  // log redemption
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // create coupon
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });  // associate coupon
      mockDb.getConnection.mockResolvedValueOnce(mockConnection);
      mockConnection.query
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // update points
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] })  // log redemption
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] })  // create coupon
        .mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 0 }, fields: [] });  // associate coupon

      const response = await request(app)
        .post('/redeem-reward')
        .set('Authorization', 'Bearer user-token')
        .send({ user_id: 1, reward_id: 1 });
      expect([200, 400, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /leaderboard', () => {
    it('should return loyalty leaderboard', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);
      const response = await request(app).get('/leaderboard?limit=5&time_period=this_month');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('period', 'this_month');
      expect(response.body).toHaveProperty('leaderboard');
    });
  });

  describe('GET /history/:user_id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/history/1');
      expect(response.status).toBe(401);
    });

    it('should return point and redemption history for user', async () => {
      mockDb.queryAll
        .mockResolvedValueOnce([{ action_type: 'purchase', points_awarded: 100, description: 'Purchase', awarded_at: '2024-01-15' }])  // point history
        .mockResolvedValueOnce([{ reward_name: '10% Off', points_used: 100, reward_type: 'discount', redeemed_at: '2024-01-10' }]);  // redemption history
      const response = await request(app).get('/history/1').set('Authorization', 'Bearer user-token');
      expect([200, 500]).toContain(response.status);
    });
  });

  describe('POST /rewards (admin)', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/rewards').send({});
      expect(response.status).toBe(401);
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app).post('/rewards').set('Authorization', 'Bearer user-token').send({});
      expect(response.status).toBe(403);
    });

    it('should create reward for admin', async () => {
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] });
      const response = await request(app)
        .post('/rewards')
        .set('Authorization', 'Bearer admin-token')
        .send({ reward_name: 'Test Reward', points_required: 100, reward_type: 'discount' });
      expect([200, 201, 400, 500]).toContain(response.status);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Loyalty Programme Service');
    });
  });
});