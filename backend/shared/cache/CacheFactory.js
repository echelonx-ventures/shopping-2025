/**
 * CacheFactory - Factory for creating cache providers
 *
 * Supports creating Redis, Valkey, and Memory cache providers
 * based on configuration and availability.
 */

const CacheProviderInterface = require('./CacheProviderInterface');
const RedisCacheProvider = require('./RedisCacheProvider');
const ValkeyCacheProvider = require('./ValkeyCacheProvider');
const MemoryCacheProvider = require('./MemoryCacheProvider');

/**
 * Supported cache provider types
 */
const PROVIDER_TYPES = {
  REDIS: 'redis',
  VALKEY: 'valkey',
  MEMORY: 'memory',
};

/**
 * Default provider priority order (first available will be used)
 */
const DEFAULT_PROVIDER_PRIORITY = [
  PROVIDER_TYPES.REDIS,
  PROVIDER_TYPES.VALKEY,
  PROVIDER_TYPES.MEMORY,
];

class CacheFactory {
  /**
   * Create a cache provider instance
   * @param {string} type - Provider type ('redis', 'valkey', 'memory')
   * @param {Object} config - Provider configuration
   * @returns {Promise<CacheProviderInterface>} - Initialized cache provider
   */
  static async createProvider(type, config = {}) {
    let provider;

    switch (type.toLowerCase()) {
      case PROVIDER_TYPES.REDIS:
        provider = new RedisCacheProvider();
        break;
      case PROVIDER_TYPES.VALKEY:
        provider = new ValkeyCacheProvider();
        break;
      case PROVIDER_TYPES.MEMORY:
        provider = new MemoryCacheProvider();
        break;
      default:
        throw new Error(`Unknown cache provider type: ${type}. Supported: ${Object.values(PROVIDER_TYPES).join(', ')}`);
    }

    await provider.initialize(config);
    return provider;
  }

  /**
   * Create a cache provider with automatic fallback
   * @param {Object} options - Factory options
   * @param {string[]} [options.priority] - Provider priority order
   * @param {Object} [options.redisConfig] - Redis configuration
   * @param {Object} [options.valkeyConfig] - Valkey configuration
   * @param {Object} [options.memoryConfig] - Memory configuration
   * @param {boolean} [options.throwOnFailure=true] - Throw if all providers fail
   * @returns {Promise<CacheProviderInterface>} - Initialized cache provider
   */
  static async createWithFallback(options = {}) {
    const {
      priority = DEFAULT_PROVIDER_PRIORITY,
      redisConfig = {},
      valkeyConfig = {},
      memoryConfig = {},
      throwOnFailure = true,
    } = options;

    const configs = {
      [PROVIDER_TYPES.REDIS]: redisConfig,
      [PROVIDER_TYPES.VALKEY]: valkeyConfig,
      [PROVIDER_TYPES.MEMORY]: memoryConfig,
    };

    let lastError = null;

    for (const providerType of priority) {
      try {
        console.log(`[CacheFactory] Attempting to initialize ${providerType} cache provider...`);
        const provider = await this.createProvider(providerType, configs[providerType] || {});

        // Verify connection with health check
        const health = await provider.healthCheck();
        if (health.status === 'healthy' || providerType === PROVIDER_TYPES.MEMORY) {
          console.log(`[CacheFactory] Successfully initialized ${providerType} cache provider`);
          return provider;
        }

        console.warn(`[CacheFactory] ${providerType} health check failed:`, health.error);
        await provider.shutdown();
      } catch (error) {
        lastError = error;
        console.warn(`[CacheFactory] Failed to initialize ${providerType}:`, error.message);
      }
    }

    if (throwOnFailure) {
      throw new Error(`Failed to initialize any cache provider. Last error: ${lastError?.message}`);
    }

    return null;
  }

  /**
   * Create cache provider from environment variables
   * @param {Object} [overrides] - Configuration overrides
   * @returns {Promise<CacheProviderInterface>} - Initialized cache provider
   */
  static async createFromEnv(overrides = {}) {
    // Determine provider from environment
    const providerType = (process.env.CACHE_PROVIDER || 'auto').toLowerCase();

    const configs = {
      redis: {
        host: process.env.REDIS_HOST,
        port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT) : undefined,
        password: process.env.REDIS_PASSWORD,
        db: process.env.REDIS_DB ? parseInt(process.env.REDIS_DB) : undefined,
        username: process.env.REDIS_USERNAME,
        tls: process.env.REDIS_TLS === 'true' ? {} : undefined,
        sentinels: process.env.REDIS_SENTINELS ? JSON.parse(process.env.REDIS_SENTINELS) : undefined,
        sentinelName: process.env.REDIS_SENTINEL_NAME,
        clusterNodes: process.env.REDIS_CLUSTER_NODES ? JSON.parse(process.env.REDIS_CLUSTER_NODES) : undefined,
        ...overrides.redis,
      },
      valkey: {
        host: process.env.VALKEY_HOST,
        port: process.env.VALKEY_PORT ? parseInt(process.env.VALKEY_PORT) : undefined,
        password: process.env.VALKEY_PASSWORD,
        db: process.env.VALKEY_DB ? parseInt(process.env.VALKEY_DB) : undefined,
        username: process.env.VALKEY_USERNAME,
        ...overrides.valkey,
      },
      memory: {
        maxSize: process.env.MEMORY_CACHE_MAX_SIZE ? parseInt(process.env.MEMORY_CACHE_MAX_SIZE) : undefined,
        defaultTtl: process.env.MEMORY_CACHE_DEFAULT_TTL ? parseInt(process.env.MEMORY_CACHE_DEFAULT_TTL) : undefined,
        ...overrides.memory,
      },
    };

    if (providerType === 'auto') {
      return this.createWithFallback({
        redisConfig: configs.redis,
        valkeyConfig: configs.valkey,
        memoryConfig: configs.memory,
      });
    }

    if (!Object.values(PROVIDER_TYPES).includes(providerType)) {
      throw new Error(`Invalid CACHE_PROVIDER: ${providerType}. Must be one of: ${Object.values(PROVIDER_TYPES).join(', ')}, auto`);
    }

    return this.createProvider(providerType, configs[providerType]);
  }

  /**
   * Get supported provider types
   * @returns {string[]}
   */
  static getSupportedProviders() {
    return Object.values(PROVIDER_TYPES);
  }

  /**
   * Validate provider configuration
   * @param {string} type - Provider type
   * @param {Object} config - Configuration to validate
   * @returns {Object} - Validation result { valid: boolean, errors: string[] }
   */
  static validateConfig(type, config) {
    const errors = [];

    switch (type.toLowerCase()) {
      case PROVIDER_TYPES.REDIS:
      case PROVIDER_TYPES.VALKEY:
        if (config.clusterNodes && !Array.isArray(config.clusterNodes)) {
          errors.push('clusterNodes must be an array');
        }
        if (config.sentinels && !Array.isArray(config.sentinels)) {
          errors.push('sentinels must be an array');
        }
        if (config.port && (typeof config.port !== 'number' || config.port < 1 || config.port > 65535)) {
          errors.push('port must be a number between 1 and 65535');
        }
        break;
      case PROVIDER_TYPES.MEMORY:
        if (config.maxSize && (typeof config.maxSize !== 'number' || config.maxSize < 1)) {
          errors.push('maxSize must be a positive number');
        }
        if (config.defaultTtl && (typeof config.defaultTtl !== 'number' || config.defaultTtl < 0)) {
          errors.push('defaultTtl must be a non-negative number');
        }
        break;
      default:
        errors.push(`Unknown provider type: ${type}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

module.exports = CacheFactory;
module.exports.PROVIDER_TYPES = PROVIDER_TYPES;
module.exports.DEFAULT_PROVIDER_PRIORITY = DEFAULT_PROVIDER_PRIORITY;