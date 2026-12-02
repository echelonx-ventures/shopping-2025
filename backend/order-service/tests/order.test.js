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
    if (token === 'admin-token') {
      return cb(null, { user_id: 2, user_type: 'admin' });
    }
    if (token === 'user-token') {
      return cb(null, { user_id: 1, user_type: 'customer' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

const mockPool = mysql.createPool();

describe('Order Service - Order Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /orders', () => {
    it('should create a new order and return 201', async () => {
      const orderPayload = {
        items: [{ prod_id: 1, quantity: 2, price: 49.99 }],
        shipping_address: { street: '123 Main St', city: 'NYC' },
      };

      // Mock DB calls for order creation
      mockPool.getConnection.mockResolvedValue({
        beginTransaction: jest.fn().mockResolvedValue(),
        execute: jest.fn().mockResolvedValue([{ insertId: 1 }, []]),
        commit: jest.fn().mockResolvedValue(),
        rollback: jest.fn().mockResolvedValue(),
        release: jest.fn().mockResolvedValue(),
      });

      const response = await request(app)
        .post('/orders')
        .set('Authorization', 'Bearer user-token')
        .send(orderPayload);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('GET /orders', () => {
    it('should list user orders and return 200', async () => {
      mockPool.execute.mockResolvedValue([[], [{ total: 0 }]]);

      const response = await request(app)
        .get('/orders')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
    });
  });

  describe('GET /orders/:id', () => {
    it('should return a single order and return 200', async () => {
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
      expect(response.body).toHaveProperty('order_id', 1);
    });
  });

  describe('PUT /orders/:id/cancel', () => {
    it('should cancel an order and return 200', async () => {
      mockPool.execute
        .mockResolvedValueOnce([[{ order_id: 1, order_status: 'pending' }], []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/orders/1/cancel')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('PUT /orders/:id/status', () => {
    it('should update order status (admin) and return 200', async () => {
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/orders/1/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ status: 'shipped' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });
});