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
    if (token === 'admin-token') {
      return cb(null, { user_id: 2, user_type: 'admin' });
    }
    return cb(new Error('Invalid token'));
  }),
}));

const mockPool = mysql.createPool();

describe('Reviews Service - Review Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /reviews/product/:prod_id', () => {
    it('should list reviews for a product and return 200', async () => {
      const reviews = [
        {
          review_id: 1,
          prod_id: 1,
          user_id: 1,
          rating: 5,
          review_text: 'Great product!',
          is_approved: true,
          created_at: '2024-01-15T10:00:00Z',
        },
      ];

      mockPool.execute.mockResolvedValue([reviews, []]);

      const response = await request(app).get('/reviews/product/1');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /reviews', () => {
    it('should create a review and return 201', async () => {
      const reviewPayload = {
        prod_id: 1,
        rating: 5,
        review_text: 'Excellent quality!',
      };

      mockPool.execute.mockResolvedValue([{ insertId: 10, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/reviews')
        .set('Authorization', 'Bearer user-token')
        .send(reviewPayload);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('PUT /reviews/:id', () => {
    it('should update own review and return 200', async () => {
      // Review belongs to user 1
      mockPool.execute.mockResolvedValueOnce([[{ review_id: 1, user_id: 1 }], []]);
      mockPool.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/reviews/1')
        .set('Authorization', 'Bearer user-token')
        .send({ review_text: 'Updated review text', rating: 4 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('DELETE /reviews/:id', () => {
    it('should delete own review and return 200', async () => {
      mockPool.execute.mockResolvedValueOnce([[{ review_id: 1, user_id: 1 }], []]);
      mockPool.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .delete('/reviews/1')
        .set('Authorization', 'Bearer user-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('PUT /reviews/:id/approve', () => {
    it('should approve a review (admin) and return 200', async () => {
      mockPool.execute.mockResolvedValueOnce([[{ review_id: 1 }], []]);
      mockPool.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/reviews/1/approve')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });
});