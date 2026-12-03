/**
 * MemoryCacheProvider - In-memory cache implementation
 *
 * Used as fallback when Redis/Valkey is not available.
 * Not suitable for multi-instance deployments.
 */

const CacheProviderInterface = require('./CacheProviderInterface');

class MemoryCacheProvider extends CacheProviderInterface {
  constructor() {
    super();
    this.cache = new Map();
    this.timers = new Map();
    this.config = null;
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
    };
  }

  /**
   * Initialize memory cache
   * @param {Object} config - Configuration options
   * @param {number} [config.maxSize=10000] - Maximum number of entries
   * @param {number} [config.defaultTtl=3600] - Default TTL in seconds
   * @param {boolean} [config.enableStats=true] - Enable statistics
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      maxSize: config.maxSize || parseInt(process.env.MEMORY_CACHE_MAX_SIZE) || 10000,
      defaultTtl: config.defaultTtl || parseInt(process.env.MEMORY_CACHE_DEFAULT_TTL) || 3600,
      enableStats: config.enableStats !== false,
    };

    // Start cleanup interval for expired entries
    this._startCleanupInterval();

    console.log('[MemoryCacheProvider] Initialized with max size:', this.config.maxSize);
  }

  /**
   * Start periodic cleanup of expired entries
   * @private
   */
  _startCleanupInterval() {
    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => {
      this._cleanupExpired();
    }, 60000);

    // Don't prevent process exit
    this.cleanupInterval.unref();
  }

  /**
   * Clean up expired entries
   * @private
   */
  _cleanupExpired() {
    const now = Date.now();
    let evicted = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt && entry.expiresAt < now) {
        this.cache.delete(key);
        const timer = this.timers.get(key);
        if (timer) {
          clearTimeout(timer);
          this.timers.delete(key);
        }
        evicted++;
      }
    }

    if (evicted > 0 && this.config.enableStats) {
      this.stats.evictions += evicted;
    }
  }

  /**
   * Set expiry timer for a key
   * @private
   */
  _setExpiryTimer(key, ttl) {
    // Clear existing timer
    const existingTimer = this.timers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Set new timer
    const timer = setTimeout(() => {
      this.cache.delete(key);
      this.timers.delete(key);
      if (this.config.enableStats) {
        this.stats.evictions++;
      }
    }, ttl * 1000);

    // Don't prevent process exit
    timer.unref();
    this.timers.set(key, timer);
  }

  /**
   * Check if cache is at max size and evict oldest if needed
   * @private
   */
  _checkMaxSize() {
    if (this.cache.size >= this.config.maxSize) {
      // Evict oldest entry (first in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
        const timer = this.timers.get(firstKey);
        if (timer) {
          clearTimeout(timer);
          this.timers.delete(firstKey);
        }
        if (this.config.enableStats) {
          this.stats.evictions++;
        }
      }
    }
  }

  /**
   * Get a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<any|null>}
   */
  async get(key) {
    const entry = this.cache.get(key);

    if (!entry) {
      if (this.config.enableStats) this.stats.misses++;
      return null;
    }

    // Check expiry
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      const timer = this.timers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(key);
      }
      if (this.config.enableStats) this.stats.misses++;
      return null;
    }

    if (this.config.enableStats) this.stats.hits++;
    return entry.value;
  }

  /**
   * Set a value in cache with optional TTL
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async set(key, value, ttl) {
    this._checkMaxSize();

    const expiresAt = ttl ? Date.now() + (ttl * 1000) : null;

    this.cache.set(key, {
      value,
      expiresAt,
      createdAt: Date.now(),
    });

    if (ttl) {
      this._setExpiryTimer(key, ttl);
    }

    if (this.config.enableStats) this.stats.sets++;
    return true;
  }

  /**
   * Delete a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>}
   */
  async delete(key) {
    const existed = this.cache.has(key);

    this.cache.delete(key);

    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }

    if (this.config.enableStats) this.stats.deletes++;
    return existed;
  }

  /**
   * Check if a key exists in cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>}
   */
  async has(key) {
    const entry = this.cache.get(key);

    if (!entry) return false;

    // Check expiry
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      const timer = this.timers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(key);
      }
      return false;
    }

    return true;
  }

  /**
   * Clear all cache entries
   * @returns {Promise<void>}
   */
  async clear() {
    // Clear all timers
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.cache.clear();

    if (this.config.enableStats) {
      this.stats = {
        hits: 0,
        misses: 0,
        sets: 0,
        deletes: 0,
        evictions: 0,
      };
    }
  }

  /**
   * Get multiple values at once
   * @param {string[]} keys - Array of cache keys
   * @returns {Promise<Object>}
   */
  async mget(keys) {
    const result = {};

    for (const key of keys) {
      const value = await this.get(key);
      if (value !== null) {
        result[key] = value;
      }
    }

    return result;
  }

  /**
   * Set multiple values at once
   * @param {Object} keyValuePairs - Object with key-value pairs
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async mset(keyValuePairs, ttl) {
    for (const [key, value] of Object.entries(keyValuePairs)) {
      await this.set(key, value, ttl);
    }
    return true;
  }

  /**
   * Increment a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to increment by
   * @returns {Promise<number>}
   */
  async increment(key, amount = 1) {
    const current = await this.get(key);
    const newValue = (typeof current === 'number' ? current : 0) + amount;
    await this.set(key, newValue);
    return newValue;
  }

  /**
   * Decrement a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to decrement by
   * @returns {Promise<number>}
   */
  async decrement(key, amount = 1) {
    const current = await this.get(key);
    const newValue = (typeof current === 'number' ? current : 0) - amount;
    await this.set(key, newValue);
    return newValue;
  }

  /**
   * Get remaining TTL for a key
   * @param {string} key - Cache key
   * @returns {Promise<number>}
   */
  async ttl(key) {
    const entry = this.cache.get(key);

    if (!entry) return -2; // Key doesn't exist

    if (!entry.expiresAt) return -1; // No expiry

    const remaining = Math.ceil((entry.expiresAt - Date.now()) / 1000);
    return remaining > 0 ? remaining : -2;
  }

  /**
   * Set expiry on a key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async expire(key, ttl) {
    const entry = this.cache.get(key);

    if (!entry) return false;

    entry.expiresAt = Date.now() + (ttl * 1000);
    this._setExpiryTimer(key, ttl);

    return true;
  }

  /**
   * Get keys matching a pattern
   * @param {string} pattern - Key pattern (supports * wildcard)
   * @returns {Promise<string[]>}
   */
  async keys(pattern) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const matchingKeys = [];

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        // Check if not expired
        const entry = this.cache.get(key);
        if (!entry.expiresAt || entry.expiresAt >= Date.now()) {
          matchingKeys.push(key);
        }
      }
    }

    return matchingKeys;
  }

  /**
   * Health check
   * @returns {Promise<Object>}
   */
  async healthCheck() {
    return {
      status: 'healthy',
      provider: this.getProviderName(),
      connected: true,
      entries: this.cache.size,
      maxSize: this.config.maxSize,
      stats: this.config.enableStats ? { ...this.stats } : undefined,
    };
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Clear all timers
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.cache.clear();

    console.log('[MemoryCacheProvider] Shutdown complete');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'memory';
  }

  /**
   * Get cache statistics
   * @returns {Object}
   */
  getStats() {
    return {
      ...this.stats,
      hitRate: this.stats.hits + this.stats.misses > 0
        ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(2) + '%'
        : '0%',
      entries: this.cache.size,
      maxSize: this.config.maxSize,
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
    };
  }
}

module.exports = MemoryCacheProvider;