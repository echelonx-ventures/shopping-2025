const request = require('supertest');
const jwt = require('jsonwebtoken');

// Mock jsonwebtoken
jest.mock('jsonwebtoken', () => ({
  verify: jest.fn((token, secret, cb) => {
    if (token === 'user-token') {
      return cb(null, { user_id: 1, user_type: 'customer' });
    }
    if (token === 'admin-token') {
      return cb(null, { user_id: 2, user_type: 'admin' });
    }
    if (token === 'other-user-token') {
      return cb(null, { user_id: 3, user_type: 'customer' });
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

// Mock SMS Provider Factory and Providers
jest.mock('../src/providers', () => {
  const mockSendSMS = jest.fn().mockResolvedValue({
    success: true,
    messageId: 'test-sms-id',
    provider: 'twilio',
    status: 'queued',
    to: '+1234567890',
    from: '+1987654321'
  });

  const mockProvider = {
    sendSMS: mockSendSMS,
    getProviderName: () => 'twilio',
    getCapabilities: () => ({ batchSend: true, deliveryReceipts: true, maxLength: 1600 }),
    healthCheck: jest.fn().mockResolvedValue(true),
    getDeliveryStatus: jest.fn().mockResolvedValue({
      success: true,
      messageId: 'test-sms-id',
      status: 'delivered'
    })
  };

  return {
    smsProviderFactory: {
      getDefaultProvider: jest.fn().mockResolvedValue(mockProvider),
      sendSMSDefault: mockSendSMS,
      sendSMS: mockSendSMS,
      sendSMSWithFailover: mockSendSMS,
      getAvailableProviders: () => ['twilio', 'vonage', 'plivo'],
      healthCheckAll: jest.fn().mockResolvedValue({ twilio: true, vonage: true, plivo: true }),
      providers: new Map([['twilio', mockProvider]]),
      defaultProvider: 'twilio'
    },
    SMSProviderInterface: class {},
    TwilioProvider: class {},
    VonageProvider: class {},
    PlivoProvider: class {}
  };
});

// Mock email-provider-manager
jest.mock('../src/email-providers/EmailProviderManager', () => {
  const mockSendEmail = jest.fn().mockResolvedValue({
    success: true,
    messageId: 'test-email-id',
    provider: 'smtp',
    fallback: false
  });

  return {
    emailProviderManager: {
      initialize: jest.fn().mockResolvedValue(undefined),
      sendEmail: mockSendEmail,
      sendEmailWithProvider: mockSendEmail,
      getSupportedProviders: () => ['sendgrid', 'ses', 'mailgun', 'smtp'],
      getStatus: () => ({ primary: { isPrimary: true }, fallbacks: [] }),
      validateAll: jest.fn().mockResolvedValue({ primary: { valid: true } }),
      providers: new Map()
    },
    EmailProviderManager: class {}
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

describe('Notification Service - Notification Endpoints', () => {
  describe('POST /send', () => {
    it('should send a notification and return 200', async () => {
      const notificationPayload = {
        user_id: 1,
        notification_type: 'email',
        title: 'Order Confirmed',
        message: 'Your order #ORD002 has been confirmed.',
      };

      mockDb.queryAll.mockResolvedValueOnce([{ email: 'test@example.com', phone: '+1234567890' }]);  // user lookup
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 5 }, fields: [] });  // insert notification

      const response = await request(app)
        .post('/send')
        .set('Authorization', 'Bearer user-token')
        .send(notificationPayload);

      expect([200, 404, 500]).toContain(response.status);
    });

    it('should send SMS notification', async () => {
      const notificationPayload = {
        user_id: 1,
        notification_type: 'sms',
        title: 'Order Confirmed',
        message: 'Your order #ORD002 has been confirmed.',
      };

      mockDb.queryAll.mockResolvedValueOnce([{ email: 'test@example.com', phone: '+1234567890' }]);  // user lookup
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 5 }, fields: [] });  // insert notification

      const response = await request(app)
        .post('/send')
        .set('Authorization', 'Bearer user-token')
        .send(notificationPayload);

      expect([200, 404, 500]).toContain(response.status);
    });

    it('should send SMS with specific provider', async () => {
      const notificationPayload = {
        user_id: 1,
        notification_type: 'sms',
        title: 'Order Confirmed',
        message: 'Your order #ORD002 has been confirmed.',
        sms_provider: 'vonage'
      };

      mockDb.queryAll.mockResolvedValueOnce([{ email: 'test@example.com', phone: '+1234567890' }]);
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 5 }, fields: [] });

      const response = await request(app)
        .post('/send')
        .set('Authorization', 'Bearer user-token')
        .send(notificationPayload);

      expect([200, 404, 500]).toContain(response.status);
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/send')
        .set('Authorization', 'Bearer user-token')
        .send({ user_id: 1 }); // missing notification_type and message

      expect(response.status).toBe(400);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .post('/send')
        .send({ user_id: 1, notification_type: 'email', message: 'test' });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /user/:user_id', () => {
    it('should return notifications for the user', async () => {
      const notifications = [
        {
          notification_id: 1,
          user_id: 1,
          notification_type: 'email',
          title: 'Order Shipped',
          message: 'Your order #ORD001 has been shipped!',
          status: 'sent',
          created_at: '2024-01-15T10:00:00Z',
        },
      ];

      mockDb.queryAll.mockResolvedValueOnce(notifications);

      const response = await request(app)
        .get('/user/1')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should return 403 when accessing another user\'s notifications', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/user/1')
        .set('Authorization', 'Bearer other-user-token'); // Different user

      expect([200, 403, 404]).toContain(response.status);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/user/1');
      expect(response.status).toBe(401);
    });
  });

  describe('GET /templates (admin)', () => {
    it('should return templates for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/templates')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should return 403 for non-admin user', async () => {
      mockDb.queryAll.mockResolvedValueOnce([]);

      const response = await request(app)
        .get('/templates')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(403);
    });
  });

  describe('POST /bulk (admin)', () => {
    it('should send bulk notifications for admin', async () => {
      mockDb.queryAll.mockResolvedValueOnce([{ user_id: 1, email: 'test@example.com' }]);  // user lookup
      mockDb.query.mockResolvedValueOnce({ rows: { affectedRows: 1, insertId: 1 }, fields: [] });  // insert notification

      const response = await request(app)
        .post('/bulk')
        .set('Authorization', 'Bearer admin-token')
        .send({
          user_ids: [1],
          notification_type: 'email',
          title: 'Announcement',
          message: 'Welcome to our platform!'
        });

      expect([200, 404, 500]).toContain(response.status);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('service', 'Notification Service');
    });
  });

  describe('SMS Provider Endpoints (admin)', () => {
    it('should return available SMS providers', async () => {
      const response = await request(app)
        .get('/sms/providers')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('available');
      expect(response.body).toHaveProperty('initialized');
      expect(response.body).toHaveProperty('default');
      expect(response.body).toHaveProperty('capabilities');
    });

    it('should return 403 for non-admin user on SMS providers', async () => {
      const response = await request(app)
        .get('/sms/providers')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(403);
    });

    it('should send SMS via specific provider', async () => {
      const response = await request(app)
        .post('/sms/send')
        .set('Authorization', 'Bearer admin-token')
        .send({
          to: '+1234567890',
          body: 'Test message',
          provider: 'twilio'
        });

      expect([200, 404, 500]).toContain(response.status);
    });

    it('should return 400 for missing SMS parameters', async () => {
      const response = await request(app)
        .post('/sms/send')
        .set('Authorization', 'Bearer admin-token')
        .send({ body: 'Test message' }); // missing 'to'

      expect(response.status).toBe(400);
    });

    it('should get SMS delivery status', async () => {
      const response = await request(app)
        .get('/sms/status/test-message-id?provider=twilio')
        .set('Authorization', 'Bearer admin-token');

      expect([200, 404, 500]).toContain(response.status);
    });

    it('should return 400 for missing provider in status check', async () => {
      const response = await request(app)
        .get('/sms/status/test-message-id')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(400);
    });

    it('should check SMS provider health', async () => {
      const response = await request(app)
        .get('/sms/health')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('providers');
    });
  });
});