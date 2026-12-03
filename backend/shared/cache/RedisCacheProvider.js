/**
 * RedisCacheProvider - Redis/Valkey cache implementation
 *
 * Compatible with both Redis and Valkey (Redis fork).
 * Uses ioredis for robust connection handling.
 */

const CacheProviderInterface = require('./CacheProviderInterface');

class RedisCacheProvider extends CacheProviderInterface {
  constructor() {
    super();
    this.client = null;
    this.config = null;
    this.isConnected = false;
    this.connectionPromise = null;
  }

  /**
   * Initialize Redis connection
   * @param {Object} config - Configuration options
   * @param {string} [config.host='localhost'] - Redis host
   * @param {number} [config.port=6379] - Redis port
   * @param {string} [config.password] - Redis password (optional)
   * @param {number} [config.db=0] - Database number
   * @param {string} [config.username] - Username for ACL (Redis 6+)
   * @param {boolean} [config.enableReadyCheck=true] - Enable ready check
   * @param {number} [config.maxRetriesPerRequest=3] - Max retries per request
   * @param {number} [config.retryStrategy] - Retry strategy function
   * @param {boolean} [config.enableOfflineQueue=true] - Enable offline queue
   * @param {string} [config.name] - Connection name
   * @param {number} [config.connectTimeout=10000] - Connection timeout in ms
   * @param {number} [config.commandTimeout=5000] - Command timeout in ms
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      host: config.host || process.env.REDIS_HOST || 'localhost',
      port: config.port || parseInt(process.env.REDIS_PORT) || 6379,
      password: config.password || process.env.REDIS_PASSWORD || undefined,
      db: config.db || parseInt(process.env.REDIS_DB) || 0,
      username: config.username || process.env.REDIS_USERNAME || undefined,
      enableReadyCheck: config.enableReadyCheck !== false,
      maxRetriesPerRequest: config.maxRetriesPerRequest || 3,
      retryStrategy: config.retryStrategy || this._defaultRetryStrategy,
      enableOfflineQueue: config.enableOfflineQueue !== false,
      name: config.name || 'easyshop-cache',
      connectTimeout: config.connectTimeout || 10000,
      commandTimeout: config.commandTimeout || 5000,
      // TLS options for managed Redis services
      tls: config.tls || (process.env.REDIS_TLS === 'true' ? {} : undefined),
      // Sentinel support
      sentinels: config.sentinels,
      sentinelName: config.sentinelName,
      // Cluster support
      clusterNodes: config.clusterNodes,
      // Read replica
      readOnly: config.readOnly || false,
    };

    // Dynamic import to avoid requiring ioredis if not used
    const Redis = (await import('ioredis')).default;

    // Create client based on configuration
    if (this.config.clusterNodes) {
      this.client = new Redis.Cluster(this.config.clusterNodes, {
        ...this.config,
        redisOptions: this.config,
      });
    } else if (this.config.sentinels) {
      this.client = new Redis({
        ...this.config,
        sentinels: this.config.sentinels,
        sentinelName: this.config.sentinelName,
        role: this.config.readOnly ? 'slave' : 'master',
      });
    } else {
      this.client = new Redis(this.config);
    }

    // Set up event handlers
    this._setupEventHandlers();

    // Wait for connection
    this.connectionPromise = this._waitForConnection();
    await this.connectionPromise;
  }

  /**
   * Default retry strategy
   * @param {number} times - Retry attempt number
   * @returns {number|Error} - Delay in ms or Error to stop retrying
   */
  _defaultRetryStrategy(times) {
    const delay = Math.min(times * 100, 3000);
    return delay;
  }

  /**
   * Set up Redis event handlers
   */
  _setupEventHandlers() {
    this.client.on('connect', () => {
      this.isConnected = true;
      console.log('[RedisCacheProvider] Connected to Redis');
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      console.log('[RedisCacheProvider] Redis ready');
    });

    this.client.on('error', (err) => {
      console.error('[RedisCacheProvider] Redis error:', err.message);
    });

    this.client.on('close', () => {
      this.isConnected = false;
      console.log('[RedisCacheProvider] Redis connection closed');
    });

    this.client.on('reconnecting', () => {
      console.log('[RedisCacheProvider] Reconnecting to Redis...');
    });
  }

  /**
   * Wait for Redis connection to be ready
   * @returns {Promise<void>}
   */
  async _waitForConnection() {
    if (this.client.status === 'ready') {
      this.isConnected = true;
      return;
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Redis connection timeout'));
      }, this.config.connectTimeout);

      this.client.once('ready', () => {
        clearTimeout(timeout);
        this.isConnected = true;
        resolve();
      });

      this.client.once('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  /**
   * Get a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<any|null>}
   */
  async get(key) {
    this._ensureConnected();
    try {
      const value = await this.client.get(key);
      if (value === null) return null;

      // Try to parse JSON, return as-is if not valid JSON
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    } catch (error) {
      console.error('[RedisCacheProvider] Get error:', error.message);
      throw error;
    }
  }

  /**
   * Set a value in cache with optional TTL
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async set(key, value, ttl) {
    this._ensureConnected();
    try {
      const serializedValue = typeof value === 'object' ? JSON.stringify(value) : String(value);

      if (ttl) {
        await this.client.setex(key, ttl, serializedValue);
      } else {
        await this.client.set(key, serializedValue);
      }
      return true;
    } catch (error) {
      console.error('[RedisCacheProvider] Set error:', error.message);
      throw error;
    }
  }

  /**
   * Delete a value from cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>}
   */
  async delete(key) {
    this._ensureConnected();
    try {
      const result = await this.client.del(key);
      return result > 0;
    } catch (error) {
      console.error('[RedisCacheProvider] Delete error:', error.message);
      throw error;
    }
  }

  /**
   * Check if a key exists in cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>}
   */
  async has(key) {
    this._ensureConnected();
    try {
      const result = await this.client.exists(key);
      return result > 0;
    } catch (error) {
      console.error('[RedisCacheProvider] Has error:', error.message);
      throw error;
    }
  }

  /**
   * Clear all cache entries (flush current database)
   * @returns {Promise<void>}
   */
  async clear() {
    this._ensureConnected();
    try {
      await this.client.flushdb();
    } catch (error) {
      console.error('[RedisCacheProvider] Clear error:', error.message);
      throw error;
    }
  }

  /**
   * Get multiple values at once
   * @param {string[]} keys - Array of cache keys
   * @returns {Promise<Object>}
   */
  async mget(keys) {
    this._ensureConnected();
    try {
      if (!keys || keys.length === 0) return {};

      const values = await this.client.mget(...keys);
      const result = {};

      keys.forEach((key, index) => {
        const value = values[index];
        if (value !== null) {
          try {
            result[key] = JSON.parse(value);
          } catch {
            result[key] = value;
          }
        }
      });

      return result;
    } catch (error) {
      console.error('[RedisCacheProvider] MGet error:', error.message);
      throw error;
    }
  }

  /**
   * Set multiple values at once
   * @param {Object} keyValuePairs - Object with key-value pairs
   * @param {number} [ttl] - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async mset(keyValuePairs, ttl) {
    this._ensureConnected();
    try {
      const entries = [];
      for (const [key, value] of Object.entries(keyValuePairs)) {
        const serializedValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
        entries.push(key, serializedValue);
      }

      if (ttl) {
        // Use pipeline for atomic mset with expiry
        const pipeline = this.client.pipeline();
        for (const [key, value] of Object.entries(keyValuePairs)) {
          const serializedValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
          pipeline.setex(key, ttl, serializedValue);
        }
        await pipeline.exec();
      } else {
        await this.client.mset(...entries);
      }
      return true;
    } catch (error) {
      console.error('[RedisCacheProvider] MSet error:', error.message);
      throw error;
    }
  }

  /**
   * Increment a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to increment by
   * @returns {Promise<number>}
   */
  async increment(key, amount = 1) {
    this._ensureConnected();
    try {
      if (amount === 1) {
        return await this.client.incr(key);
      }
      return await this.client.incrby(key, amount);
    } catch (error) {
      console.error('[RedisCacheProvider] Increment error:', error.message);
      throw error;
    }
  }

  /**
   * Decrement a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to decrement by
   * @returns {Promise<number>}
   */
  async decrement(key, amount = 1) {
    this._ensureConnected();
    try {
      if (amount === 1) {
        return await this.client.decr(key);
      }
      return await this.client.decrby(key, amount);
    } catch (error) {
      console.error('[RedisCacheProvider] Decrement error:', error.message);
      throw error;
    }
  }

  /**
   * Get remaining TTL for a key
   * @param {string} key - Cache key
   * @returns {Promise<number>}
   */
  async ttl(key) {
    this._ensureConnected();
    try {
      return await this.client.ttl(key);
    } catch (error) {
      console.error('[RedisCacheProvider] TTL error:', error.message);
      throw error;
    }
  }

  /**
   * Set expiry on a key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<boolean>}
   */
  async expire(key, ttl) {
    this._ensureConnected();
    try {
      const result = await this.client.expire(key, ttl);
      return result === 1;
    } catch (error) {
      console.error('[RedisCacheProvider] Expire error:', error.message);
      throw error;
    }
  }

  /**
   * Get keys matching a pattern
   * @param {string} pattern - Key pattern (supports * wildcard)
   * @returns {Promise<string[]>}
   */
  async keys(pattern) {
    this._ensureConnected();
    try {
      // Use SCAN for production-friendly key iteration
      const keys = [];
      let cursor = '0';

      do {
        const [newCursor, foundKeys] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = newCursor;
        keys.push(...foundKeys);
      } while (cursor !== '0');

      return keys;
    } catch (error) {
      console.error('[RedisCacheProvider] Keys error:', error.message);
      throw error;
    }
  }

  /**
   * Health check
   * @returns {Promise<Object>}
   */
  async healthCheck() {
    try {
      if (!this.client || this.client.status !== 'ready') {
        return {
          status: 'unhealthy',
          provider: this.getProviderName(),
          connected: false,
          error: 'Not connected',
        };
      }

      const start = Date.now();
      await this.client.ping();
      const latency = Date.now() - start;

      const info = await this.client.info('memory');
      const usedMemory = this._parseMemoryInfo(info);

      return {
        status: 'healthy',
        provider: this.getProviderName(),
        connected: true,
        latencyMs: latency,
        memory: usedMemory,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: this.getProviderName(),
        connected: false,
        error: error.message,
      };
    }
  }

  /**
   * Parse memory info from Redis INFO command
   * @param {string} info - Redis INFO output
   * @returns {Object}
   */
  _parseMemoryInfo(info) {
    const lines = info.split('\r\n');
    const memory = {};
    for (const line of lines) {
      if (line.includes(':')) {
        const [key, value] = line.split(':');
        if (key.includes('memory')) {
          memory[key] = value;
        }
      }
    }
    return memory;
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.isConnected = false;
      console.log('[RedisCacheProvider] Disconnected from Redis');
    }
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'redis';
  }

  /**
   * Ensure client is connected
   * @private
   */
  _ensureConnected() {
    if (!this.client || this.client.status !== 'ready') {
      throw new Error('Redis client not connected. Call initialize() first.');
    }
  }

  /**
   * Get raw Redis client for advanced operations
   * @returns {Object}
   */
  getClient() {
    return this.client;
  }

  /**
   * Execute a raw Redis command
   * @param {string} command - Redis command
   * @param {...any} args - Command arguments
   * @returns {Promise<any>}
   */
  async execute(command, ...args) {
    this._ensureConnected();
    return this.client[command](...args);
  }
}

module.exports = RedisCacheProvider;