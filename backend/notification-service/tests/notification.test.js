const request = require('supertest');
const app = require('../server');
const mysql = require('mysql2/promise');

jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => ({
    execute: jest.fn(),
    query: jest.fn(),
    getConnection: jest.fn(),
  })),
}));

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn((token, secret, cb) => {
    if (token === 'user-token') {
      return cb(null, { user_id: 1, user_type: 'customer' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

const mockPool = mysql.createPool();

describe('Notification Service - Notification Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /notifications', () => {
    it('should list notifications for the user and return 200', async () => {
      const notifications = [
        {
          notification_id: 1,
          user_id: 1,
          title: 'Order Shipped',
          message: 'Your order #ORD001 has been shipped!',
          is_read: false,
          created_at: '2024-01-15T10:00:00Z',
        },
      ];

      mockPool.execute.mockResolvedValue([notifications, []]);

      const response = await request(app)
        .get('/notifications')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /notifications', () => {
    it('should create a notification and return 201', async () => {
      const notificationPayload = {
        user_id: 1,
        title: 'Order Confirmed',
        message: 'Your order #ORD002 has been confirmed.',
        type: 'order_confirmation',
      };

      mockPool.execute.mockResolvedValue([{ insertId: 5, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/notifications')
        .set('Authorization', 'Bearer user-token')
        .send(notificationPayload);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('PUT /notifications/:id/read', () => {
    it('should mark a notification as read and return 200', async () => {
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/notifications/1/read')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });
});