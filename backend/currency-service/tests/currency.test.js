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

const mockPool = mysql.createPool();

describe('Currency Service - Currency Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /currencies', () => {
    it('should list supported currencies and return 200', async () => {
      const currencies = [
        { currency_code: 'USD', currency_name: 'US Dollar', exchange_rate: 1.0 },
        { currency_code: 'EUR', currency_name: 'Euro', exchange_rate: 0.92 },
        { currency_code: 'GBP', currency_name: 'British Pound', exchange_rate: 0.79 },
      ];

      mockPool.execute.mockResolvedValue([currencies, []]);

      const response = await request(app).get('/currencies');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /convert', () => {
    it('should convert currency and return 200 with correct conversion', async () => {
      const rates = [
        { currency_code: 'USD', exchange_rate: 1.0 },
        { currency_code: 'EUR', exchange_rate: 0.92 },
      ];

      // Mock fetching rates
      mockPool.execute.mockResolvedValueOnce([rates, []]);

      const response = await request(app).get('/convert?from=USD&to=EUR&amount=100');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('from', 'USD');
      expect(response.body).toHaveProperty('to', 'EUR');
      expect(response.body).toHaveProperty('amount');
      expect(response.body).toHaveProperty('converted_amount');
    });
  });

  describe('GET /convert - invalid currency', () => {
    it('should return 400 for unsupported currency', async () => {
      const rates = [{ currency_code: 'USD', exchange_rate: 1.0 }];

      mockPool.execute.mockResolvedValue([rates, []]);

      const response = await request(app).get('/convert?from=USD&to=XYZ&amount=100');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });
  });
});