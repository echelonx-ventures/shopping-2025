/**
 * Shared Jest setup file for all backend services.
 *
 * - Mocks mysql2/promise globally so no real DB connection is needed.
 * - Sets common env vars (JWT_SECRET, NODE_ENV).
 * - Exports a helper to generate test JWT tokens.
 * - Exports a mockDb helper for direct query/execute use in tests.
 *
 * Usage in a service's jest.config.js (or package.json jest section):
 *   "jest": {
 *     "setupFiles": ["<rootDir>/../tests/setup.js"]
 *   }
 */

const jwt = require('jsonwebtoken');

// ---------------------------------------------------------------------------
// Environment variables
// ---------------------------------------------------------------------------
process.env.JWT_SECRET = 'test_secret_key';
process.env.NODE_ENV = 'test';

// Force localhost service URLs for API Gateway tests to avoid external calls
process.env.USER_SERVICE_URL = 'http://localhost:3001';
process.env.PRODUCT_SERVICE_URL = 'http://localhost:3002';
process.env.ORDER_SERVICE_URL = 'http://localhost:3003';
process.env.PAYMENT_SERVICE_URL = 'http://localhost:3004';
process.env.NOTIFICATION_SERVICE_URL = 'http://localhost:3005';
process.env.ADMIN_CONFIG_SERVICE_URL = 'http://localhost:3006';
process.env.REVIEWS_SERVICE_URL = 'http://localhost:3007';
process.env.CURRENCY_SERVICE_URL = 'http://localhost:3008';
process.env.LANGUAGE_SERVICE_URL = 'http://localhost:3009';
process.env.LOYALTY_SERVICE_URL = 'http://localhost:3010';
process.env.AI_SERVICE_URL = 'http://localhost:8000';
process.env.ADMIN_SELLER_SERVICE_URL = 'http://localhost:3011';

// ---------------------------------------------------------------------------
// Mock mysql2/promise
// ---------------------------------------------------------------------------

/**
 * Create a mock pool whose query/execute always return empty results.
 * Each method returns `[[], []]` — the standard mysql2 row-and-fields format.
 */
const createMockPool = () => {
  const mockQuery = jest.fn().mockResolvedValue([[], []]);
  const mockExecute = jest.fn().mockResolvedValue([[], []]);

  return {
    query: mockQuery,
    execute: mockExecute,
    getConnection: jest.fn().mockResolvedValue({
      query: mockQuery,
      execute: mockExecute,
      release: jest.fn(),
    }),
    end: jest.fn().mockResolvedValue(undefined),
  };
};

// The mock pool singleton used by the mock module below and exported as mockDb.
const mockPool = createMockPool();

/**
 * Replace mysql2/promise so that every require('mysql2/promise') returns
 * a module whose createPool() gives back our mock pool.
 */
jest.mock('mysql2/promise', () => {
  const actual = jest.requireActual('mysql2/promise');
  return {
    ...actual,
    createPool: jest.fn().mockReturnValue(mockPool),
  };
});

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

/**
 * Generate a signed JWT for testing protected routes.
 *
 * @param {number}  userId   - The user's id (stored as user_id in the payload).
 * @param {string}  userType - The user's type (customer, admin, seller, etc.).
 * @param {object}  [extra]  - Additional claims to include (optional).
 * @returns {string}          Signed JWT string.
 */
function generateTestToken(userId, userType, extra = {}) {
  const payload = {
    user_id: userId,
    user_type: userType,
    ...extra,
  };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

/**
 * A direct mock-database reference that tests can assert on.
 *
 * Properties:
 *   .query    - jest.fn() → resolves to [[], []]
 *   .execute  - jest.fn() → resolves to [[], []]
 *   .getConnection - jest.fn() → resolves to a mock connection
 *   .end      - jest.fn() → resolves to undefined
 *
 * Tests can set mockReturnValue / mockResolvedValue per test:
 *   mockDb.query.mockResolvedValueOnce([[fakeRow], []]);
 */
const mockDb = mockPool;

module.exports = {
  generateTestToken,
  mockDb,
  createMockPool, // exported for tests that need isolated pools
};