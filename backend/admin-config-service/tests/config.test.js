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

describe('Admin Config Service - Settings Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /settings', () => {
    it('should list all settings and return 200 with array', async () => {
      const settings = [
        { setting_id: 1, section: 'general', key: 'site_name', value: 'EasyShop', is_encrypted: false },
        { setting_id: 2, section: 'general', key: 'site_description', value: 'Online Store', is_encrypted: false },
      ];

      mockPool.execute.mockResolvedValue([settings, []]);

      const response = await request(app).get('/settings');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /settings/:section', () => {
    it('should return settings for a section', async () => {
      const sectionSettings = [
        { setting_id: 1, section: 'payment', key: 'stripe_key', value: 'sk_test_123', is_encrypted: true },
      ];

      mockPool.execute.mockResolvedValue([sectionSettings, []]);

      const response = await request(app).get('/settings/payment');

      expect(response.status).toBe(200);
    });
  });

  describe('PUT /settings', () => {
    it('should update settings and return 200', async () => {
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/settings')
        .send({ section: 'general', key: 'site_name', value: 'MyShop' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('GET /feature-flags', () => {
    it('should return feature flags', async () => {
      const flags = [
        { flag_id: 1, flag_name: 'new_checkout', is_enabled: true, description: 'New checkout flow' },
      ];

      mockPool.execute.mockResolvedValue([flags, []]);

      const response = await request(app).get('/feature-flags');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});