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

describe('Loyalty Service - Points Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /loyalty/points/:user_id', () => {
    it('should return loyalty points for a user', async () => {
      const points = {
        user_id: 1,
        total_points: 1500,
        points_earned: 2000,
        points_redeemed: 500,
        tier: 'Gold',
      };

      mockPool.execute.mockResolvedValue([points, []]);

      const response = await request(app).get('/loyalty/points/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('total_points');
    });

    it('should return 404 for unknown user', async () => {
      mockPool.execute.mockResolvedValue([{}, []]);

      const response = await request(app).get('/loyalty/points/999');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /loyalty/tier/:user_id', () => {
    it('should return tier info for a user', async () => {
      const tier = {
        tier: 'Gold',
        min_points: 1000,
        max_points: 4999,
        benefits: JSON.stringify(['Free shipping', 'Birthday bonus']),
      };

      mockPool.execute.mockResolvedValue([tier, []]);

      const response = await request(app).get('/loyalty/tier/1');

      expect(response.status).toBe(200);
    });
  });

  describe('POST /loyalty/redeem', () => {
    it('should redeem points and return 200', async () => {
      const redeemData = { user_id: 1, points: 500 };

      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/loyalty/redeem')
        .send(redeemData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });
});