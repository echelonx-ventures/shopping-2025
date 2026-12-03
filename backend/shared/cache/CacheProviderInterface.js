/**
 * CacheProviderInterface - Abstract base class for cache providers
 *
 * All cache providers must implement this interface to ensure
 * consistent behavior across Redis, Valkey, and Memory implementations.
 */

class CacheProviderInterface {
  /**
   * Initialize the cache provider
   * @param {Object} config - Configuration options
   * @returns {Promise<void>}
   */
  async initialize(config) {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Get a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<any|null>} - Cached value or null if not found/expired
   */
  async get(key) {
    throw new Error('get() must be implemented by subclass');
  }

  /**
   * Set a value in cache with optional TTL
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>} - True if successfully set
   */
  async set(key, value, ttl) {
    throw new Error('set() must be implemented by subclass');
  }

  /**
   * Delete a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} - True if deleted, false if not found
   */
  async delete(key) {
    throw new Error('delete() must be implemented by subclass');
  }

  /**
   * Check if a key exists in cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} - True if key exists
   */
  async has(key) {
    throw new Error('has() must be implemented by subclass');
  }

  /**
   * Clear all cache entries
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('clear() must be implemented by subclass');
  }

  /**
   * Get multiple values at once
   * @param {string[]} keys - Array of cache keys
   * @returns {Promise<Object>} - Object with key-value pairs
   */
  async mget(keys) {
    throw new Error('mget() must be implemented by subclass');
  }

  /**
   * Set multiple values at once
   * @param {Object} keyValuePairs - Object with key-value pairs
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>} - True if successfully set
   */
  async mset(keyValuePairs, ttl) {
    throw new Error('mset() must be implemented by subclass');
  }

  /**
   * Increment a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount] - Amount to increment by (default: 1)
   * @returns {Promise<number>} - New value after increment
   */
  async increment(key, amount = 1) {
    throw new Error('increment() must be implemented by subclass');
  }

  /**
   * Decrement a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount] - Amount to decrement by (default: 1)
   * @returns {Promise<number>} - New value after decrement
   */
  async decrement(key, amount = 1) {
    throw new Error('decrement() must be implemented by subclass');
  }

  /**
   * Get remaining TTL for a key
   * @param {string} key - Cache key
   * @returns {Promise<number>} - TTL in seconds, -1 if no expiry, -2 if key doesn't exist
   */
  async ttl(key) {
    throw new Error('ttl() must be implemented by subclass');
  }

  /**
   * Set expiry on a key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>} - True if expiry was set
   */
  async expire(key, ttl) {
    throw new Error('expire() must be implemented by subclass');
  }

  /**
   * Get keys matching a pattern
   * @param {string} pattern - Key pattern (supports * wildcard)
   * @returns {Promise<string[]>} - Array of matching keys
   */
  async keys(pattern) {
    throw new Error('keys() must be implemented by subclass');
  }

  /**
   * Health check
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    throw new Error('shutdown() must be implemented by subclass');
  }

  /**
   * Get provider name/type
   * @returns {string}
   */
  getProviderName() {
    throw new Error('getProviderName() must be implemented by subclass');
  }
}

module.exports = CacheProviderInterface;