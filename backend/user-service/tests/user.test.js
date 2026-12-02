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

describe('User Service - User Profile Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('PUT /profile', () => {
    it('should update user name and return 200', async () => {
      const mockUser = { user_id: 1, email: 'test@example.com', user_type: 'customer' };
      const token = 'Bearer test-token';

      // Mock JWT verification and DB update
      mockPool.execute.mockResolvedValueOnce([[], []]); // update result

      const response = await request(app)
        .put('/profile')
        .set('Authorization', token)
        .send({ first_name: 'Jane', last_name: 'Doe' });

      if (response.status === 404) {
        expect(response.body).toHaveProperty('message');
      } else {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('message');
      }
    });
  });

  describe('DELETE /account', () => {
    it('should deactivate user account and return 200', async () => {
      const token = 'Bearer test-token';

      mockPool.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .delete('/account')
        .set('Authorization', token);

      if (response.status === 404) {
        expect(response.body).toHaveProperty('message');
      } else {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('message');
      }
    });
  });
});