/**
 * Shared Jest setup file for shared module tests.
 *
 * Note: setupFiles runs before Jest environment is initialized, so we cannot use
 * jest globals (beforeAll, afterAll, jest.fn) here. Just set environment variables.
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key';