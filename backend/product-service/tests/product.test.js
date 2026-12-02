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

describe('Product Service - Product Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /products', () => {
    it('should list all active products and return 200 with array', async () => {
      const products = [
        {
          prod_id: 1,
          name: 'Test Product',
          description: 'Test description',
          price: 99.99,
          stock_quantity: 100,
          is_active: true,
          is_deleted: false,
          category_id: 1,
        },
      ];

      mockPool.execute.mockResolvedValue([products, []]);

      const response = await request(app).get('/products');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should filter products by category when query param is provided', async () => {
      const filtered = [
        {
          prod_id: 1,
          name: 'Cat Product',
          price: 49.99,
          category_id: 2,
          is_active: true,
          is_deleted: false,
        },
      ];

      mockPool.execute.mockResolvedValue([filtered, []]);

      const response = await request(app).get('/products?category=2');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('GET /products/:id', () => {
    it('should return a single product by id with 200', async () => {
      const product = {
        prod_id: 1,
        name: 'Test Product',
        description: 'Test description',
        price: 99.99,
        stock_quantity: 100,
        is_active: true,
        is_deleted: false,
        category_id: 1,
      };

      mockPool.execute.mockResolvedValue([[product], []]);

      const response = await request(app).get('/products/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('name', 'Test Product');
    });

    it('should return 404 if product not found', async () => {
      mockPool.execute.mockResolvedValue([[], []]);

      const response = await request(app).get('/products/999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('POST /products', () => {
    it('should create a new product (admin) and return 201', async () => {
      const newProduct = {
        name: 'New Product',
        description: 'New description',
        price: 29.99,
        stock_quantity: 50,
        category_id: 1,
      };

      // Mock insert result
      mockPool.execute.mockResolvedValue([{ insertId: 2, affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/products')
        .set('Authorization', 'Bearer admin-token')
        .send(newProduct);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('PUT /products/:id', () => {
    it('should update a product and return 200', async () => {
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .put('/products/1')
        .set('Authorization', 'Bearer admin-token')
        .send({ name: 'Updated Product', price: 79.99 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('DELETE /products/:id', () => {
    it('should soft delete a product and return 200', async () => {
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .delete('/products/1')
        .set('Authorization', 'Bearer admin-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
  });
});