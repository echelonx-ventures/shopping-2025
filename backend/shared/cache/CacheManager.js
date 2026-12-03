/**
 * CacheManager - High-level cache management with namespaces and decorators
 *
 * Provides a convenient API for caching with:
 * - Key namespaces/prefixes
 * - Default TTL per namespace
 * - Cache decorators for methods
 * - Cache warming
 * - Tag-based invalidation
 */

const CacheFactory = require('./CacheFactory');
const CacheProviderInterface = require('./CacheProviderInterface');

class CacheManager {
  /**
   * Create a new CacheManager
   * @param {Object} options - Manager options
   * @param {CacheProviderInterface} [options.provider] - Pre-initialized provider
   * @param {Object} [options.providerOptions] - Options for auto-creating provider
   * @param {string} [options.defaultPrefix=''] - Default key prefix
   * @param {number} [options.defaultTtl=3600] - Default TTL in seconds
   * @param {boolean} [options.enableTagging=false] - Enable cache tagging for invalidation
   */
  constructor(options = {}) {
    this.provider = options.provider || null;
    this.providerOptions = options.providerOptions || {};
    this.defaultPrefix = options.defaultPrefix || '';
    this.defaultTtl = options.defaultTtl || 3600;
    this.enableTagging = options.enableTagging || false;

    // Tag to keys mapping (for tag-based invalidation)
    this.tagMap = new Map();

    // Namespace configurations
    this.namespaces = new Map();

    // Initialization state
    this.initialized = false;
    this.initPromise = null;
  }

  /**
   * Initialize the cache manager
   * @returns {Promise<void>}
   */
  async initialize() {
    if (this.initialized) return;

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._doInitialize();
    return this.initPromise;
  }

  /**
   * Internal initialization
   * @private
   */
  async _doInitialize() {
    if (!this.provider) {
      this.provider = await CacheFactory.createFromEnv(this.providerOptions);
    }

    if (!this.provider) {
      throw new Error('Failed to initialize cache provider');
    }

    this.initialized = true;
    console.log(`[CacheManager] Initialized with ${this.provider.getProviderName()} provider`);
  }

  /**
   * Ensure manager is initialized
   * @private
   */
  _ensureInitialized() {
    if (!this.initialized) {
      throw new Error('CacheManager not initialized. Call initialize() first.');
    }
  }

  /**
   * Build full key with prefix
   * @param {string} key - Cache key
   * @param {string} [prefix] - Optional prefix override
   * @returns {string}
   */
  _buildKey(key, prefix) {
    const effectivePrefix = prefix !== undefined ? prefix : this.defaultPrefix;
    return effectivePrefix ? `${effectivePrefix}:${key}` : key;
  }

  /**
   * Register a namespace with default TTL
   * @param {string} namespace - Namespace name
   * @param {Object} options - Namespace options
   * @param {number} [options.ttl] - Default TTL for this namespace
   * @param {string} [options.prefix] - Key prefix for this namespace
   */
  registerNamespace(namespace, options = {}) {
    this.namespaces.set(namespace, {
      ttl: options.ttl || this.defaultTtl,
      prefix: options.prefix || namespace,
    });
  }

  /**
   * Get namespace configuration
   * @param {string} namespace - Namespace name
   * @returns {Object|null}
   */
  getNamespace(namespace) {
    return this.namespaces.get(namespace) || null;
  }

  /**
   * Get a value from cache
   * @param {string} key - Cache key
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<any|null>}
   */
  async get(key, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const prefix = namespace ? this.namespaces.get(namespace)?.prefix : options.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.get(fullKey);
  }

  /**
   * Set a value in cache
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {Object} [options] - Options
   * @param {number} [options.ttl] - Time to live in seconds
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @param {string[]} [options.tags] - Tags for invalidation
   * @returns {Promise<boolean>}
   */
  async set(key, value, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const ttl = options.ttl || nsConfig?.ttl || this.defaultTtl;
    const fullKey = this._buildKey(key, prefix);

    const result = await this.provider.set(fullKey, value, ttl);

    // Handle tagging
    if (this.enableTagging && options.tags && options.tags.length > 0) {
      for (const tag of options.tags) {
        if (!this.tagMap.has(tag)) {
          this.tagMap.set(tag, new Set());
        }
        this.tagMap.get(tag).add(fullKey);
      }
    }

    return result;
  }

  /**
   * Delete a value from cache
   * @param {string} key - Cache key
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<boolean>}
   */
  async delete(key, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    // Remove from tag map
    if (this.enableTagging) {
      for (const [tag, keys] of this.tagMap.entries()) {
        keys.delete(fullKey);
        if (keys.size === 0) {
          this.tagMap.delete(tag);
        }
      }
    }

    return this.provider.delete(fullKey);
  }

  /**
   * Check if a key exists in cache
   * @param {string} key - Cache key
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<boolean>}
   */
  async has(key, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.has(fullKey);
  }

  /**
   * Clear all cache entries (with optional prefix filter)
   * @param {Object} [options] - Options
   * @param {string} [options.prefix] - Only clear keys with this prefix
   * @returns {Promise<void>}
   */
  async clear(options = {}) {
    this._ensureInitialized();

    if (options.prefix) {
      const keys = await this.provider.keys(`${options.prefix}:*`);
      for (const key of keys) {
        await this.provider.delete(key);
      }
    } else {
      await this.provider.clear();
    }

    // Clear tag map
    if (this.enableTagging) {
      this.tagMap.clear();
    }
  }

  /**
   * Invalidate cache by tag
   * @param {string} tag - Tag to invalidate
   * @returns {Promise<number>} - Number of keys invalidated
   */
  async invalidateByTag(tag) {
    this._ensureInitialized();

    if (!this.enableTagging) {
      console.warn('[CacheManager] Tagging not enabled. Call constructor with enableTagging: true');
      return 0;
    }

    const keys = this.tagMap.get(tag);
    if (!keys || keys.size === 0) {
      return 0;
    }

    let count = 0;
    for (const key of keys) {
      const deleted = await this.provider.delete(key);
      if (deleted) count++;
    }

    this.tagMap.delete(tag);
    return count;
  }

  /**
   * Invalidate cache by multiple tags
   * @param {string[]} tags - Tags to invalidate
   * @returns {Promise<number>} - Number of keys invalidated
   */
  async invalidateByTags(tags) {
    let total = 0;
    for (const tag of tags) {
      total += await this.invalidateByTag(tag);
    }
    return total;
  }

  /**
   * Get multiple values at once
   * @param {string[]} keys - Array of cache keys
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<Object>}
   */
  async mget(keys, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;

    const fullKeys = keys.map(key => this._buildKey(key, prefix));
    const result = await this.provider.mget(fullKeys);

    // Map back to original keys
    const mappedResult = {};
    keys.forEach((key, index) => {
      const fullKey = fullKeys[index];
      if (result[fullKey] !== undefined) {
        mappedResult[key] = result[fullKey];
      }
    });

    return mappedResult;
  }

  /**
   * Set multiple values at once
   * @param {Object} keyValuePairs - Object with key-value pairs
   * @param {Object} [options] - Options
   * @param {number} [options.ttl] - Time to live in seconds
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @param {string[]} [options.tags] - Tags for invalidation
   * @returns {Promise<boolean>}
   */
  async mset(keyValuePairs, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const ttl = options.ttl || nsConfig?.ttl || this.defaultTtl;

    const fullKeyPairs = {};
    for (const [key, value] of Object.entries(keyValuePairs)) {
      fullKeyPairs[this._buildKey(key, prefix)] = value;
    }

    const result = await this.provider.mset(fullKeyPairs, ttl);

    // Handle tagging
    if (this.enableTagging && options.tags && options.tags.length > 0) {
      for (const fullKey of Object.keys(fullKeyPairs)) {
        for (const tag of options.tags) {
          if (!this.tagMap.has(tag)) {
            this.tagMap.set(tag, new Set());
          }
          this.tagMap.get(tag).add(fullKey);
        }
      }
    }

    return result;
  }

  /**
   * Increment a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to increment by
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<number>}
   */
  async increment(key, amount = 1, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.increment(fullKey, amount);
  }

  /**
   * Decrement a numeric value
   * @param {string} key - Cache key
   * @param {number} [amount=1] - Amount to decrement by
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<number>}
   */
  async decrement(key, amount = 1, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.decrement(fullKey, amount);
  }

  /**
   * Get remaining TTL for a key
   * @param {string} key - Cache key
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<number>}
   */
  async ttl(key, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.ttl(fullKey);
  }

  /**
   * Set expiry on a key
   * @param {string} key - Cache key
   * @param {number} ttl - Time to live in seconds
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<boolean>}
   */
  async expire(key, ttl, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullKey = this._buildKey(key, prefix);

    return this.provider.expire(fullKey, ttl);
  }

  /**
   * Get keys matching a pattern
   * @param {string} pattern - Key pattern
   * @param {Object} [options] - Options
   * @param {string} [options.namespace] - Namespace to use
   * @param {string} [options.prefix] - Custom prefix
   * @returns {Promise<string[]>}
   */
  async keys(pattern, options = {}) {
    this._ensureInitialized();

    const namespace = options.namespace;
    const nsConfig = namespace ? this.namespaces.get(namespace) : null;
    const prefix = options.prefix || nsConfig?.prefix;
    const fullPattern = this._buildKey(pattern, prefix);

    return this.provider.keys(fullPattern);
  }

  /**
   * Health check
   * @returns {Promise<Object>}
   */
  async healthCheck() {
    if (!this.initialized || !this.provider) {
      return {
        status: 'unhealthy',
        initialized: false,
        provider: null,
      };
    }

    const providerHealth = await this.provider.healthCheck();

    return {
      status: providerHealth.status,
      initialized: true,
      provider: providerHealth.provider,
      providerHealth,
      namespaces: Array.from(this.namespaces.keys()),
      taggingEnabled: this.enableTagging,
      tagCount: this.tagMap.size,
    };
  }

  /**
   * Gracefully shutdown
   * @returns {Promise<void>}
   */
  async shutdown() {
    if (this.provider) {
      await this.provider.shutdown();
      this.provider = null;
    }
    this.initialized = false;
    this.tagMap.clear();
    this.namespaces.clear();
    console.log('[CacheManager] Shutdown complete');
  }

  /**
   * Get provider instance
   * @returns {CacheProviderInterface}
   */
  getProvider() {
    return this.provider;
  }

  /**
   * Create a memoized function with caching
   * @param {Function} fn - Function to memoize
   * @param {Object} options - Memoization options
   * @param {string} options.keyPrefix - Prefix for cache keys
   * @param {number} [options.ttl] - TTL in seconds
   * @param {Function} [options.keyGenerator] - Custom key generator function
   * @returns {Function} - Memoized function
   */
  memoize(fn, options = {}) {
    const { keyPrefix = 'memo', ttl, keyGenerator } = options;

    return async (...args) => {
      const cacheKey = keyGenerator
        ? keyGenerator(...args)
        : `${keyPrefix}:${JSON.stringify(args)}`;

      const cached = await this.get(cacheKey);
      if (cached !== null) {
        return cached;
      }

      const result = await fn(...args);
      await this.set(cacheKey, result, { ttl });
      return result;
    };
  }

  /**
   * Cache decorator for class methods
   * @param {Object} options - Decorator options
   * @param {string} [options.prefix] - Key prefix
   * @param {number} [options.ttl] - TTL in seconds
   * @param {Function} [options.keyGenerator] - Custom key generator
   * @param {boolean} [options.cacheNull=false] - Cache null results
   * @returns {Function} - Decorator function
   */
  cache(options = {}) {
    const { prefix = 'cache', ttl, keyGenerator, cacheNull = false } = options;

    return (target, propertyKey, descriptor) => {
      const originalMethod = descriptor.value;

      descriptor.value = async function(...args) {
        const cacheKey = keyGenerator
          ? keyGenerator(...args)
          : `${prefix}:${propertyKey}:${JSON.stringify(args)}`;

        // Try to get from cache
        const cached = await this.get(cacheKey);
        if (cached !== null || (cacheNull && cached === null)) {
          return cached;
        }

        // Call original method
        const result = await originalMethod.apply(this, args);

        // Cache the result
        if (result !== null || cacheNull) {
          await this.set(cacheKey, result, { ttl });
        }

        return result;
      };

      return descriptor;
    };
  }
}

module.exports = CacheManager;