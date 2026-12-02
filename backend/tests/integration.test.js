/**
 * Integration test: cross-service order flow.
 *
 * Simulates an API-gateway that proxies to user, product, order, and
 * notification services. Each step shares state (auth token, order id)
 * with the next to verify end-to-end data flow.
 *
 * Uses the shared test setup (mysql2/promise mock, JWT helpers) and
 * fixture data from backend/tests/fixtures/sample-data.js.
 */

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

// Load shared helpers & fixtures — setup.js mocks mysql2/promise globally
const { generateTestToken, mockDb } = require('./setup');
const fixtures = require('./fixtures/sample-data');

// ---------------------------------------------------------------------------
// Build a mock API-gateway Express app that owns all four "services"
// ---------------------------------------------------------------------------
const buildGateway = () => {
  const app = express();
  app.use(express.json());

  const authMiddleware = (req, res, next) => {
    const header = req.headers.authorization;
    if (!header) return res.status(401).json({ message: 'Access token required' });
    const token = header.split(' ')[1];
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
      if (err) return res.status(403).json({ message: 'Invalid or expired token' });
      req.user = user;
      next();
    });
  };

  // --- User service (login) ---
  app.post('/api/user/login', async (req, res) => {
    const { email, password } = req.body;
    const [users] = await mockDb.execute(
      'SELECT * FROM users WHERE email = ?', [email]
    );
    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const user = users[0];
    const valid = require('bcryptjs').compareSync(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = generateTestToken(user.user_id, user.user_type);
    res.json({ token, user: { user_id: user.user_id, email: user.email, user_type: user.user_type } });
  });

  // --- Product service (list) ---
  app.get('/api/product', async (req, res) => {
    const [products] = await mockDb.execute('SELECT * FROM products WHERE is_active = TRUE');
    res.json({ products, pagination: { total_items: products.length } });
  });

  // --- Order service (create) ---
  app.post('/api/order', authMiddleware, async (req, res) => {
    const { items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order items are required' });
    }
    const [result] = await mockDb.execute(
      'INSERT INTO orders (user_id, order_number, status, total_amount) VALUES (?, ?, ?, ?)',
      [req.user.user_id, 'ORD20241201001', 'pending', items[0].price * items[0].quantity]
    );
    res.status(201).json({
      message: 'Order created successfully',
      order: { order_id: result.insertId, user_id: req.user.user_id, status: 'pending' }
    });
  });

  // --- Notification service (create) ---
  app.post('/api/notification/send', authMiddleware, async (req, res) => {
    const { user_id, notification_type, title, message } = req.body;
    if (!user_id || !notification_type || !message) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    const [result] = await mockDb.execute(
      'INSERT INTO notifications (user_id, notification_type, title, message, status) VALUES (?, ?, ?, ?, ?)',
      [user_id, notification_type, title || '', message, 'sent']
    );
    res.status(201).json({
      message: 'Notification sent successfully',
      notification_id: result.insertId,
      user_id,
      type: notification_type
    });
  });

  return app;
};

// ---------------------------------------------------------------------------
// Tests — each step builds on shared state
// ---------------------------------------------------------------------------
const app = buildGateway();
let authToken = '';

describe('Integration: Order Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('1. login returns a JWT token', async () => {
    mockDb.execute.mockResolvedValue([[fixtures.sampleUser], []]);
    jest.spyOn(require('bcryptjs'), 'compareSync').mockReturnValueOnce(true);

    const res = await request(app).post('/api/user/login').send({
      email: fixtures.sampleUser.email,
      password: 'password123',
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');
    authToken = res.body.token;
  });

  it('2. list products with auth token', async () => {
    mockDb.execute.mockResolvedValue([[fixtures.sampleProduct], []]);

    const res = await request(app)
      .get('/api/product')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.products)).toBe(true);
    expect(res.body.products[0].prod_id).toBe(fixtures.sampleProduct.prod_id);
  });

  it('3. create an order with auth token', async () => {
    mockDb.execute.mockResolvedValue([{ insertId: 42 }, []]);

    const orderBody = {
      items: [{ prod_id: fixtures.sampleProduct.prod_id, quantity: 2, price: fixtures.sampleProduct.price }],
    };
    const res = await request(app)
      .post('/api/order')
      .set('Authorization', `Bearer ${authToken}`)
      .send(orderBody);

    expect(res.status).toBe(201);
    expect(res.body.order.order_id).toBe(42);
    expect(res.body.order.status).toBe('pending');
  });

  it('4. create a notification for the order', async () => {
    mockDb.execute.mockResolvedValue([{ insertId: 99 }, []]);

    const notifBody = {
      user_id: fixtures.sampleUser.user_id,
      notification_type: fixtures.sampleNotification.type,
      title: fixtures.sampleNotification.title,
      message: fixtures.sampleNotification.message,
    };
    const res = await request(app)
      .post('/api/notification/send')
      .set('Authorization', `Bearer ${authToken}`)
      .send(notifBody);

    expect(res.status).toBe(201);
    expect(res.body.notification_id).toBe(99);
    expect(res.body.type).toBe('order_confirmation');
  });
});
