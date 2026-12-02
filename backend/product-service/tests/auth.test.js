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
    if (token === 'seller-token') {
      return cb(null, { user_id: 3, user_type: 'seller' });
    }
    if (token === 'customer-token') {
      return cb(null, { user_id: 1, user_type: 'customer' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

const mockPool = mysql.createPool();

describe('Product Service - Auth & Authorization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /products (public)', () => {
    it('should return 200 without authentication (public endpoint)', async () => {
      mockPool.execute.mockResolvedValue([[], []]);

      const response = await request(app).get('/products');

      expect(response.status).toBe(200);
    });
  });

  describe('POST /products (auth required)', () => {
    it('should return 401 when no token is provided', async () => {
      const response = await request(app)
        .post('/products')
        .send({ name: 'New', price: 10 });

      expect(response.status).toBe(401);
    });

    it('should return 403 when a customer tries to create a product', async () => {
      mockPool.execute.mockResolvedValue([[], []]);

      const response = await request(app)
        .post('/products')
        .set('Authorization', 'Bearer customer-token')
        .send({ name: 'New', price: 10 });

      expect(response.status).toBe(403);
    });

    it('should return 201 when admin creates a product', async () => {
      mockPool.execute.mockResolvedValue([{ insertId: 5, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/products')
        .set('Authorization', 'Bearer admin-token')
        .send({ name: 'Admin Product', price: 50 });

      expect(response.status).toBe(201);
    });

    it('should return 201 when seller creates a product', async () => {
      mockPool.execute.mockResolvedValue([{ insertId: 6, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/products')
        .set('Authorization', 'Bearer seller-token')
        .send({ name: 'Seller Product', price: 30 });

      expect(response.status).toBe(201);
    });
  });
});