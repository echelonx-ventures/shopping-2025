/**
 * Tests for User Service Auth Endpoints (Traditional Email/Password)
 */

jest.mock('../../shared/notify', () => ({
  sendPlatformEmail: jest.fn(async () => ({ sent: true })),
  escapeHtml: (v) => String(v),
}));
const notify = require('../../shared/notify');
const crypto = require('crypto');
const fingerprint = (hash) => crypto.createHash('sha256').update(String(hash)).digest('hex').slice(0, 16);
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Create shared mock pool
const mockPool = {
  execute: jest.fn(),
  query: jest.fn(),
  getConnection: jest.fn(),
};

const mockConnection = {
  execute: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn()
};

// Mock mysql2/promise to return our shared mock pool
jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => mockPool),
}));

// Import app after mocking
const app = require('../server');

describe('User Service - Auth Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPool.getConnection.mockResolvedValue(mockConnection);
    mockPool.execute.mockReset();
    mockConnection.execute.mockReset();
  });

  describe('POST /login', () => {
    it('should login with valid credentials and return 200 with token', async () => {
      const passwordHash = await bcrypt.hash('password123', 12);
      const user = {
        user_id: 1,
        email: 'test@example.com',
        password_hash: passwordHash,
        first_name: 'John',
        last_name: 'Doe',
        user_type: 'customer',
        is_active: true,
        email_verified: true,
        social_provider: null
      };

      mockPool.execute.mockResolvedValue([[user], []]);

      const response = await request(app)
        .post('/login')
        .send({ email: 'test@example.com', password: 'password123' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Login successful');
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBeDefined();
    });

    it('should return 401 for wrong password', async () => {
      const passwordHash = await bcrypt.hash('password123', 12);
      const user = {
        user_id: 1,
        email: 'test@example.com',
        password_hash: passwordHash,
        first_name: 'John',
        last_name: 'Doe',
        user_type: 'customer',
        is_active: true,
        email_verified: true,
        social_provider: null
      };

      mockPool.execute.mockResolvedValue([[user], []]);

      const response = await request(app)
        .post('/login')
        .send({ email: 'test@example.com', password: 'wrongpassword' });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid credentials');
    });

    it('should return 401 for non-existent user', async () => {
      mockPool.execute.mockResolvedValue([[], []]);

      const response = await request(app)
        .post('/login')
        .send({ email: 'nonexistent@example.com', password: 'password123' });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid credentials');
    });

    it('should return 401 for social-only account', async () => {
      const user = {
        user_id: 1,
        email: 'social@example.com',
        password_hash: null, // No password for social login
        first_name: 'Social',
        last_name: 'User',
        user_type: 'customer',
        is_active: true,
        email_verified: true,
        social_provider: 'google'
      };

      mockPool.execute.mockResolvedValue([[user], []]);

      const response = await request(app)
        .post('/login')
        .send({ email: 'social@example.com', password: 'password123' });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('social login');
    });
  });

  describe('POST /register', () => {
    it('should register a new user and return 201', async () => {
      // No existing user with this email
      mockPool.execute
        .mockResolvedValueOnce([[], []]) // SELECT email check
        .mockResolvedValueOnce([{ insertId: 1 }, []]) // INSERT
        .mockResolvedValueOnce([[{
          user_id: 1,
          email: 'newuser@example.com',
          first_name: 'New',
          last_name: 'User',
          user_type: 'customer',
          is_active: true,
          email_verified: false,
          social_provider: null
        }], []]); // SELECT after insert

      const response = await request(app)
        .post('/register')
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          first_name: 'New',
          last_name: 'User',
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe('Registration successful');
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBeDefined();
    });

    it('should return 400 for missing fields', async () => {
      const response = await request(app)
        .post('/register')
        .send({
          email: 'newuser@example.com',
          // missing password, first_name, last_name
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('All fields are required');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app)
        .post('/register')
        .send({
          email: 'invalid-email',
          password: 'password123',
          first_name: 'New',
          last_name: 'User',
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid email format');
    });

    it('should return 400 for weak password', async () => {
      const response = await request(app)
        .post('/register')
        .send({
          email: 'newuser@example.com',
          password: 'weak',
          first_name: 'New',
          last_name: 'User',
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Password must be at least 8 characters');
    });

    it('should return 409 for duplicate email', async () => {
      // User already exists with this email
      mockPool.execute.mockResolvedValueOnce([[{ user_id: 1 }], []]);

      const response = await request(app)
        .post('/register')
        .send({
          email: 'existing@example.com',
          password: 'password123',
          first_name: 'Existing',
          last_name: 'User',
        });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('Email already registered');
    });
  });

  describe('POST /forgot-password', () => {
    it('should return 200 for forgot password request', async () => {
      mockPool.execute.mockResolvedValue([[{ user_id: 1 }], []]);

      const response = await request(app)
        .post('/forgot-password')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('reset link has been sent');
    });

    it('emails the reset link and never returns the token', async () => {
      notify.sendPlatformEmail.mockClear();
      mockPool.execute.mockResolvedValueOnce([[{ user_id: 1, first_name: 'Test', password_hash: 'hash-1' }], []]);
      const response = await request(app).post('/forgot-password').send({ email: 'test@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.resetToken).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toMatch(/eyJ/); // no JWT anywhere in the response
      expect(notify.sendPlatformEmail).toHaveBeenCalledWith(expect.objectContaining({
        to: 'test@example.com',
        html: expect.stringContaining('/reset-password?token='),
      }));
    });
  });

  describe('POST /reset-password', () => {
    it('should reset password with valid token', async () => {
      const resetToken = jwt.sign(
        { user_id: 1, email: 'test@example.com', type: 'password_reset', pwv: fingerprint('hash-1') },
        'fallback_secret_key',
        { expiresIn: '1h' }
      );

      mockPool.execute
        .mockResolvedValueOnce([[{ password_hash: 'hash-1' }], []]) // current password hash
        .mockResolvedValue([{ affectedRows: 1 }, []]);

      const response = await request(app)
        .post('/reset-password')
        .send({ token: resetToken, password: 'newpassword123' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Password reset successful');
    });

    it('rejects a reset link that was already used (password changed since)', async () => {
      const resetToken = jwt.sign(
        { user_id: 1, email: 'test@example.com', type: 'password_reset', pwv: fingerprint('old-hash') },
        'fallback_secret_key',
        { expiresIn: '1h' }
      );
      mockPool.execute.mockResolvedValueOnce([[{ password_hash: 'new-hash' }], []]);

      const response = await request(app).post('/reset-password').send({ token: resetToken, password: 'newpassword123' });
      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/already been used/);
    });

    it('should return 400 for invalid token', async () => {
      const response = await request(app)
        .post('/reset-password')
        .send({ token: 'invalid-token', password: 'newpassword123' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid or expired reset token');
    });
  });

  describe('Protected Routes', () => {
    const validToken = jwt.sign(
      { user_id: 1, email: 'test@example.com', user_type: 'customer' },
      'fallback_secret_key',
      { expiresIn: '7d' }
    );

    describe('GET /profile', () => {
      it('should return user profile with valid token', async () => {
        mockPool.execute.mockResolvedValue([[{
          user_id: 1,
          email: 'test@example.com',
          first_name: 'John',
          last_name: 'Doe',
          phone: null,
          user_type: 'customer',
          is_active: true,
          email_verified: true,
          social_provider: null,
          preferred_language: 'en',
          created_at: new Date()
        }], []]);

        const response = await request(app)
          .get('/profile')
          .set('Authorization', `Bearer ${validToken}`);

        expect(response.status).toBe(200);
        expect(response.body.user).toBeDefined();
        expect(response.body.user.email).toBe('test@example.com');
      });

      it('should return 401 without token', async () => {
        const response = await request(app)
          .get('/profile');

        expect(response.status).toBe(401);
        expect(response.body.message).toBe('Access token required');
      });

      it('should return 403 with invalid token', async () => {
        const response = await request(app)
          .get('/profile')
          .set('Authorization', 'Bearer invalid-token');

        expect(response.status).toBe(403);
        expect(response.body.message).toBe('Invalid or expired token');
      });
    });
  });
});