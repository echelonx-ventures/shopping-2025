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
    if (token === 'other-user-token') {
      return cb(null, { user_id: 2, user_type: 'customer' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

const mockPool = mysql.createPool();

describe('Order Service - Authentication & Authorization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /orders', () => {
    it('should return 200 when authenticated', async () => {
      mockPool.execute.mockResolvedValue([[], [{ total: 0 }]]);

      const response = await request(app)
        .get('/orders')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app).get('/orders');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /orders/:id (ownership)', () => {
    it('should return 200 when accessing own order', async () => {
      mockPool.execute.mockResolvedValue([[{
        order_id: 1,
        user_id: 1,
        order_number: 'ORD001',
        order_status: 'pending',
        total_amount: 99.99,
      }], []]);

      const response = await request(app)
        .get('/orders/1')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
    });

    it('should return 403 when accessing another user\'s order', async () => {
      mockPool.execute.mockResolvedValue([[{
        order_id: 1,
        user_id: 1, // Belongs to user 1
        order_number: 'ORD001',
        order_status: 'pending',
        total_amount: 99.99,
      }], []]);

      const response = await request(app)
        .get('/orders/1')
        .set('Authorization', 'Bearer other-user-token'); // User 2 trying to access

      expect(response.status).toBe(403);
    });
  });
});