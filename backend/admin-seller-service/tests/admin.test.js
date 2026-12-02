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

// Helper to generate a test JWT for admin role
const jwt = require('jsonwebtoken');
const generateAdminToken = () => {
  return jwt.sign(
    { user_id: 1, email: 'admin@easyshop.com', user_type: 'admin' },
    process.env.JWT_SECRET || 'test_jwt_secret_key_2024_easyshop',
    { expiresIn: '1h' }
  );
};

const generateSellerToken = () => {
  return jwt.sign(
    { user_id: 2, email: 'seller@easyshop.com', user_type: 'seller' },
    process.env.JWT_SECRET || 'test_jwt_secret_key_2024_easyshop',
    { expiresIn: '1h' }
  );
};

describe('Admin Seller Service - Admin Endpoints', () => {
  let adminToken;
  let sellerToken;

  beforeAll(() => {
    adminToken = generateAdminToken();
    sellerToken = generateSellerToken();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /dashboard', () => {
    it('should return dashboard stats for authenticated user', async () => {
      mockPool.execute.mockResolvedValue([[{ count: 10 }], []]);
      mockPool.execute.mockResolvedValue([[{ total: 5000 }], []]);

      const response = await request(app)
        .get('/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
    });
  });

  describe('GET /sellers', () => {
    it('should return all sellers for admin', async () => {
      const sellers = [
        { user_id: 3, email: 'seller1@example.com', first_name: 'Seller', last_name: 'One', store_name: 'Store 1', is_active: true },
        { user_id: 4, email: 'seller2@example.com', first_name: 'Seller', last_name: 'Two', store_name: 'Store 2', is_active: false },
      ];

      mockPool.execute.mockResolvedValue([sellers, []]);

      const response = await request(app)
        .get('/sellers')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should deny non-admin users', async () => {
      const response = await request(app)
        .get('/sellers')
        .set('Authorization', `Bearer ${sellerToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('GET /sellers/:seller_id', () => {
    it('should return a specific seller', async () => {
      const seller = { user_id: 3, email: 'seller1@example.com', store_name: 'Store 1' };
      mockPool.execute.mockResolvedValue([seller, []]);

      const response = await request(app)
        .get('/sellers/3')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
    });

    it('should return 404 for unknown seller', async () => {
      mockPool.execute.mockResolvedValue([{}, []]);

      const response = await request(app)
        .get('/sellers/999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PUT /sellers/:seller_id/status', () => {
    it('should update seller status', async () => {
      mockPool.execute
        .mockResolvedValueOnce([{ user_id: 3, is_active: false }, []])  // user check
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);              // update

      const response = await request(app)
        .put('/sellers/3/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ is_active: true });

      expect(response.status).toBe(200);
    });
  });

  describe('GET /seller/products', () => {
    it('should return products for the seller', async () => {
      const products = [{ prod_id: 1, name: 'Test Product', price: 99.99 }];
      mockPool.execute.mockResolvedValue([products, []]);

      const response = await request(app)
        .get('/seller/products')
        .set('Authorization', `Bearer ${sellerToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});