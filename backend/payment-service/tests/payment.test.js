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

describe('Payment Service - Payment Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /payments', () => {
    it('should process a payment and return 201', async () => {
      const paymentPayload = {
        order_id: 1,
        amount: 99.99,
        currency: 'USD',
        card_number: '4111111111111111',
        card_expiry: '12/26',
        card_cvc: '123',
        payment_method: 'card',
      };

      // Mock: find order, create payment record
      mockPool.execute
        .mockResolvedValueOnce([[{ order_id: 1, user_id: 1, total_amount: 99.99, order_status: 'pending' }], []])
        .mockResolvedValueOnce([{ insertId: 1, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/payments')
        .set('Authorization', 'Bearer user-token')
        .send(paymentPayload);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });

    it('should return 400 for invalid card details', async () => {
      const invalidPayload = {
        order_id: 1,
        amount: 99.99,
        currency: 'USD',
        card_number: '1234',
        card_expiry: '12/26',
        card_cvc: '12',
        payment_method: 'card',
      };

      const response = await request(app)
        .post('/payments')
        .set('Authorization', 'Bearer user-token')
        .send(invalidPayload);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('POST /payments/webhook', () => {
    it('should handle Stripe webhook and return 200', async () => {
      // Webhook typically doesn't require auth
      const stripeEvent = {
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_123',
            amount: 9999,
            currency: 'usd',
            metadata: { order_id: '1' },
          },
        },
      };

      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/payments/webhook')
        .send(stripeEvent)
        .set('Stripe-Signature', 'test_sig');

      expect(response.status).toBe(200);
    });
  });
});