/**
 * Cache Provider Adapters
 *
 * Unified interface for cache providers: Redis, Valkey, Memory, etc.
 */

const crypto = require('crypto');

/**
 * Base Cache Adapter Interface
 */
class CacheAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Get a value
   * @param {string} key - Cache key
   * @returns {Promise<any|null>} Cached value
   */
  async get(key) {
    throw new Error('get not implemented');
  }

  /**
   * Set a value
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>} Success
   */
  async set(key, value, ttl) {
    throw new Error('set not implemented');
  }

  /**
   * Delete a key
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} Deleted
   */
  async delete(key) {
    throw new Error('delete not implemented');
  }

  /**
   * Check if key exists
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} Exists
   */
  async has(key) {
    throw new Error('has not implemented');
  }

  /**
   * Clear all keys
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('clear not implemented');
  }

  /**
   * Get multiple values
   * @param {string[]} keys - Cache keys
   * @returns {Promise<Object>} Key-value pairs
   */
  async mget(keys) {
    throw new Error('mget not implemented');
  }

  /**
   * Set multiple values
   * @param {Object} keyValuePairs - Key-value pairs
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>} Success
   */
  async mset(keyValuePairs, ttl) {
    throw new Error('mset not implemented');
  }

  /**
   * Increment a value
   * @param {string} key - Cache key
   * @param {number} amount - Amount to increment
   * @returns {Promise<number>} New value
   */
  async increment(key, amount = 1) {
    throw new Error('increment not implemented');
  }

  /**
   * Decrement a value
   * @param {string} key - Cache key
   * @param {number} amount - Amount to decrement
   * @returns {Promise<number>} New value
   */
  async decrement(key, amount = 1) {
    throw new Error('decrement not implemented');
  }

  /**
   * Get TTL for a key
   * @param {string} key - Cache key
   * @returns {Promise<number>} TTL in seconds
   */
  async ttl(key) {
    throw new Error('ttl not implemented');
  }

  /**
   * Set expiry on a key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>} Success
   */
  async expire(key, ttl) {
    throw new Error('expire not implemented');
  }

  /**
   * Get keys matching pattern
   * @param {string} pattern - Key pattern
   * @returns {Promise<string[]>} Matching keys
   */
  async keys(pattern) {
    throw new Error('keys not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _serialize(value) {
    return JSON.stringify(value);
  }

  _deserialize(value) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
}

/**
 * Redis Cache Adapter
 */
class RedisCacheAdapter extends CacheAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { createClient } = require('redis');

    this.client = createClient({
      socket: {
        host: config.host || 'localhost',
        port: config.port || 6379
      },
      password: config.password,
      database: config.db || 0,
      username: config.username,
      name: config.name || 'easyshop-cache'
    });

    this.client.on('error', (err) => {
      console.error('[RedisCacheAdapter] Error:', err);
    });

    await this.client.connect();
  }

  async get(key) {
    const value = await this.client.get(this._prefixKey(key));
    return value ? this._deserialize(value) : null;
  }

  async set(key, value, ttl) {
    const serialized = this._serialize(value);
    const prefixedKey = this._prefixKey(key);

    if (ttl) {
      await this.client.setEx(prefixedKey, ttl, serialized);
    } else {
      await this.client.set(prefixedKey, serialized);
    }
    return true;
  }

  async delete(key) {
    const result = await this.client.del(this._prefixKey(key));
    return result > 0;
  }

  async has(key) {
    const result = await this.client.exists(this._prefixKey(key));
    return result > 0;
  }

  async clear() {
    const keys = await this.client.keys(this._prefixKey('*'));
    if (keys.length > 0) {
      await this.client.del(keys);
    }
  }

  async mget(keys) {
    const prefixedKeys = keys.map(k => this._prefixKey(k));
    const values = await this.client.mGet(prefixedKeys);

    const result = {};
    keys.forEach((key, index) => {
      if (values[index] !== null) {
        result[key] = this._deserialize(values[index]);
      }
    });
    return result;
  }

  async mset(keyValuePairs, ttl) {
    const pipeline = this.client.multi();

    for (const [key, value] of Object.entries(keyValuePairs)) {
      const serialized = this._serialize(value);
      const prefixedKey = this._prefixKey(key);

      if (ttl) {
        pipeline.setEx(prefixedKey, ttl, serialized);
      } else {
        pipeline.set(prefixedKey, serialized);
      }
    }

    await pipeline.exec();
    return true;
  }

  async increment(key, amount = 1) {
    return await this.client.incrBy(this._prefixKey(key), amount);
  }

  async decrement(key, amount = 1) {
    return await this.client.decrBy(this._prefixKey(key), amount);
  }

  async ttl(key) {
    return await this.client.ttl(this._prefixKey(key));
  }

  async expire(key, ttl) {
    return await this.client.expire(this._prefixKey(key), ttl);
  }

  async keys(pattern) {
    return await this.client.keys(this._prefixKey(pattern));
  }

  async healthCheck() {
    try {
      const result = await this.client.ping();
      return {
        status: result === 'PONG' ? 'healthy' : 'unhealthy',
        provider: 'redis',
        latency: 'low'
      };
    } catch (error) {
      return { status: 'unhealthy', provider: 'redis', error: error.message };
    }
  }

  async shutdown() {
    if (this.client) {
      await this.client.quit();
    }
    this.initialized = false;
  }

  _prefixKey(key) {
    return `${this.config.keyPrefix || 'easyshop:'}${key}`;
  }
}

/**
 * Valkey Cache Adapter (Redis-compatible)
 */
class ValkeyCacheAdapter extends RedisCacheAdapter {
  async initialize(config) {
    await super.initialize({
      ...config,
      name: config.name || 'easyshop-valkey-cache'
    });
  }
}

/**
 * Memory Cache Adapter
 */
class MemoryCacheAdapter extends CacheAdapter {
  constructor() {
    super();
    this.cache = new Map();
    this.timers = new Map();
    this.stats = { hits: 0, misses: 0, sets: 0, deletes: 0, evictions: 0 };
  }

  async initialize(config) {
    await super.initialize(config);
    this.maxSize = config.maxSize || 10000;
    this.defaultTtl = config.defaultTtl || 3600;

    this.cleanupInterval = setInterval(() => this._cleanupExpired(), 60000);
    this.cleanupInterval.unref();
  }

  async get(key) {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.cache.delete(key);
      const timer = this.timers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(key);
      }
      this.stats.misses++;
      return null;
    }

    this.stats.hits++;
    return entry.value;
  }

  async set(key, value, ttl) {
    this._checkMaxSize();

    const expiresAt = ttl ? Date.now() + (ttl * 1000) : (this.defaultTtl ? Date.now() + (this.defaultTtl * 1000) : null);

    this.cache.set(key, {
      value,
      expiresAt,
      createdAt: Date.now()
    });

    if (ttl || this.defaultTtl) {
      this._setExpiryTimer(key, ttl || this.defaultTtl);
    }

    this.stats.sets++;
    return true;
  }

  async delete(key) {
    const existed = this.cache.has(key);
    this.cache.delete(key);

    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }

    this.stats.deletes++;
    return existed;
  }

  async has(key) {
    const entry = this.cache.get(key);

    if (!entry) return false;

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

  async clear() {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.cache.clear();

    this.stats = { hits: 0, misses: 0, sets: 0, deletes: 0, evictions: 0 };
  }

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

  async mset(keyValuePairs, ttl) {
    for (const [key, value] of Object.entries(keyValuePairs)) {
      await this.set(key, value, ttl);
    }
    return true;
  }

  async increment(key, amount = 1) {
    const current = await this.get(key);
    const newValue = (typeof current === 'number' ? current : 0) + amount;
    await this.set(key, newValue);
    return newValue;
  }

  async decrement(key, amount = 1) {
    const current = await this.get(key);
    const newValue = (typeof current === 'number' ? current : 0) - amount;
    await this.set(key, newValue);
    return newValue;
  }

  async ttl(key) {
    const entry = this.cache.get(key);

    if (!entry) return -2;
    if (!entry.expiresAt) return -1;

    const remaining = Math.ceil((entry.expiresAt - Date.now()) / 1000);
    return remaining > 0 ? remaining : -2;
  }

  async expire(key, ttl) {
    const entry = this.cache.get(key);
    if (!entry) return false;

    entry.expiresAt = Date.now() + (ttl * 1000);
    this._setExpiryTimer(key, ttl);
    return true;
  }

  async keys(pattern) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const matchingKeys = [];

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        const entry = this.cache.get(key);
        if (!entry.expiresAt || entry.expiresAt >= Date.now()) {
          matchingKeys.push(key);
        }
      }
    }

    return matchingKeys;
  }

  async healthCheck() {
    return {
      status: 'healthy',
      provider: 'memory',
      entries: this.cache.size,
      maxSize: this.maxSize,
      stats: this.getStats()
    };
  }

  async shutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.cache.clear();
    this.initialized = false;
  }

  _checkMaxSize() {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
        const timer = this.timers.get(firstKey);
        if (timer) {
          clearTimeout(timer);
          this.timers.delete(firstKey);
        }
        this.stats.evictions++;
      }
    }
  }

  _setExpiryTimer(key, ttl) {
    const existingTimer = this.timers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.cache.delete(key);
      this.timers.delete(key);
      this.stats.evictions++;
    }, ttl * 1000);

    timer.unref();
    this.timers.set(key, timer);
  }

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

    if (evicted > 0) {
      this.stats.evictions += evicted;
    }
  }

  getStats() {
    return {
      ...this.stats,
      hitRate: this.stats.hits + this.stats.misses > 0
        ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(2) + '%'
        : '0%',
      entries: this.cache.size,
      maxSize: this.maxSize
    };
  }
}

/**
 * Memcached Adapter
 */
class MemcachedCacheAdapter extends CacheAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const Memcached = require('memcached');

    const servers = config.servers || [`${config.host || 'localhost'}:${config.port || 11211}`];
    this.client = new Memcached(servers, config.options || {});
  }

  async get(key) {
    return new Promise((resolve, reject) => {
      this.client.get(this._prefixKey(key), (err, data) => {
        if (err) reject(err);
        else resolve(data ? this._deserialize(data) : null);
      });
    });
  }

  async set(key, value, ttl) {
    return new Promise((resolve, reject) => {
      this.client.set(this._prefixKey(key), this._serialize(value), ttl || 0, (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  async delete(key) {
    return new Promise((resolve, reject) => {
      this.client.del(this._prefixKey(key), (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  async has(key) {
    const value = await this.get(key);
    return value !== null;
  }

  async clear() {
    return new Promise((resolve, reject) => {
      this.client.flush((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  async mget(keys) {
    const prefixedKeys = keys.map(k => this._prefixKey(k));
    return new Promise((resolve, reject) => {
      this.client.getMulti(prefixedKeys, (err, data) => {
        if (err) reject(err);
        else {
          const result = {};
          keys.forEach((key, index) => {
            const prefixed = prefixedKeys[index];
            if (data[prefixed] !== undefined) {
              result[key] = this._deserialize(data[prefixed]);
            }
          });
          resolve(result);
        }
      });
    });
  }

  async mset(keyValuePairs, ttl) {
    const data = {};
    for (const [key, value] of Object.entries(keyValuePairs)) {
      data[this._prefixKey(key)] = this._serialize(value);
    }

    return new Promise((resolve, reject) => {
      this.client.setMulti(data, ttl || 0, (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  async increment(key, amount = 1) {
    return new Promise((resolve, reject) => {
      this.client.incr(this._prefixKey(key), amount, (err, value) => {
        if (err) reject(err);
        else resolve(value);
      });
    });
  }

  async decrement(key, amount = 1) {
    return new Promise((resolve, reject) => {
      this.client.decr(this._prefixKey(key), amount, (err, value) => {
        if (err) reject(err);
        else resolve(value);
      });
    });
  }

  async ttl(key) {
    // Memcached doesn't support TTL query directly
    return -1;
  }

  async expire(key, ttl) {
    // Touch command to update expiry
    return new Promise((resolve, reject) => {
      this.client.touch(this._prefixKey(key), ttl, (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  async keys(pattern) {
    // Memcached doesn't support pattern matching
    return [];
  }

  async healthCheck() {
    return new Promise((resolve) => {
      this.client.version((err, version) => {
        if (err) {
          resolve({ status: 'unhealthy', provider: 'memcached', error: err.message });
        } else {
          resolve({ status: 'healthy', provider: 'memcached', version });
        }
      });
    });
  }

  async shutdown() {
    this.client.end();
    this.initialized = false;
  }

  _prefixKey(key) {
    return `${this.config.keyPrefix || 'easyshop:'}${key}`;
  }
}

/**
 * Redis Cluster Adapter
 */
class RedisClusterCacheAdapter extends CacheAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { createCluster } = require('redis');

    this.client = createCluster({
      rootNodes: config.nodes.map(n => ({
        socket: { host: n.host, port: n.port }
      })),
      password: config.password,
      name: config.name || 'easyshop-redis-cluster'
    });

    this.client.on('error', (err) => {
      console.error('[RedisClusterCacheAdapter] Error:', err);
    });

    await this.client.connect();
  }

  // Delegate all methods to cluster client (same API as Redis)
  async get(key) {
    const value = await this.client.get(this._prefixKey(key));
    return value ? this._deserialize(value) : null;
  }

  async set(key, value, ttl) {
    const serialized = this._serialize(value);
    if (ttl) {
      await this.client.setEx(this._prefixKey(key), ttl, serialized);
    } else {
      await this.client.set(this._prefixKey(key), serialized);
    }
    return true;
  }

  async delete(key) {
    return await this.client.del(this._prefixKey(key)) > 0;
  }

  async has(key) {
    return await this.client.exists(this._prefixKey(key)) > 0;
  }

  async clear() {
    // Cluster doesn't support FLUSHALL easily, would need SCAN
    const keys = await this.keys('*');
    if (keys.length > 0) {
      await this.client.del(keys);
    }
  }

  async mget(keys) {
    const prefixedKeys = keys.map(k => this._prefixKey(k));
    const values = await this.client.mGet(prefixedKeys);

    const result = {};
    keys.forEach((key, index) => {
      if (values[index] !== null) {
        result[key] = this._deserialize(values[index]);
      }
    });
    return result;
  }

  async mset(keyValuePairs, ttl) {
    const pipeline = this.client.multi();
    for (const [key, value] of Object.entries(keyValuePairs)) {
      const serialized = this._serialize(value);
      if (ttl) {
        pipeline.setEx(this._prefixKey(key), ttl, serialized);
      } else {
        pipeline.set(this._prefixKey(key), serialized);
      }
    }
    await pipeline.exec();
    return true;
  }

  async increment(key, amount = 1) {
    return await this.client.incrBy(this._prefixKey(key), amount);
  }

  async decrement(key, amount = 1) {
    return await this.client.decrBy(this._prefixKey(key), amount);
  }

  async ttl(key) {
    return await this.client.ttl(this._prefixKey(key));
  }

  async expire(key, ttl) {
    return await this.client.expire(this._prefixKey(key), ttl);
  }

  async keys(pattern) {
    // Cluster keys scan across all nodes
    let allKeys = [];
    for (const node of this.client.nodes.values()) {
      const keys = await node.keys(this._prefixKey(pattern));
      allKeys = allKeys.concat(keys);
    }
    return [...new Set(allKeys)];
  }

  async healthCheck() {
    try {
      const results = await Promise.all(
        Array.from(this.client.nodes.values()).map(node => node.ping())
      );
      return {
        status: results.every(r => r === 'PONG') ? 'healthy' : 'degraded',
        provider: 'redis-cluster',
        nodes: results.length
      };
    } catch (error) {
      return { status: 'unhealthy', provider: 'redis-cluster', error: error.message };
    }
  }

  async shutdown() {
    if (this.client) {
      await this.client.quit();
    }
    this.initialized = false;
  }

  _prefixKey(key) {
    return `${this.config.keyPrefix || 'easyshop:'}${key}`;
  }
}

// Export all adapters
module.exports = {
  CacheAdapter,
  RedisCacheAdapter,
  ValkeyCacheAdapter,
  MemoryCacheAdapter,
  MemcachedCacheAdapter,
  RedisClusterCacheAdapter
};