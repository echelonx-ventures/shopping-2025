/**
 * ValkeyCacheProvider - Valkey cache implementation
 *
 * Valkey is a Redis fork, fully compatible with Redis protocol.
 * This provider extends RedisCacheProvider with Valkey-specific defaults.
 */

const RedisCacheProvider = require('./RedisCacheProvider');

class ValkeyCacheProvider extends RedisCacheProvider {
  constructor() {
    super();
    this._valkeySpecificOptions = {};
  }

  /**
   * Initialize Valkey connection
   * @param {Object} config - Configuration options
   * @param {string} [config.host='localhost'] - Valkey host
   * @param {number} [config.port=6379] - Valkey port
   * @param {string} [config.password] - Valkey password (optional)
   * @param {number} [config.db=0] - Database number
   * @param {string} [config.username] - Username for ACL
   * @param {boolean} [config.enableReadyCheck=true] - Enable ready check
   * @param {number} [config.maxRetriesPerRequest=3] - Max retries per request
   * @param {boolean} [config.enableOfflineQueue=true] - Enable offline queue
   * @param {string} [config.name='easyshop-cache'] - Connection name
   * @param {number} [config.connectTimeout=10000] - Connection timeout in ms
   * @param {number} [config.commandTimeout=5000] - Command timeout in ms
   * @param {Object} [config.tls] - TLS options
   * @param {Array} [config.sentinels] - Sentinel configuration
   * @param {string} [config.sentinelName] - Sentinel master name
   * @param {Array} [config.clusterNodes] - Cluster nodes
   * @param {boolean} [config.readOnly=false] - Read from replicas
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    // Valkey-specific defaults
    const valkeyConfig = {
      ...config,
      host: config.host || process.env.VALKEY_HOST || process.env.REDIS_HOST || 'localhost',
      port: config.port || parseInt(process.env.VALKEY_PORT) || parseInt(process.env.REDIS_PORT) || 6379,
      password: config.password || process.env.VALKEY_PASSWORD || process.env.REDIS_PASSWORD || undefined,
      name: config.name || 'easyshop-valkey-cache',
    };

    // Call parent initialize with Valkey config
    await super.initialize(valkeyConfig);

    console.log('[ValkeyCacheProvider] Connected to Valkey');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'valkey';
  }
}

// Export both the class and a factory function for easy use
module.exports = ValkeyCacheProvider;

// Also export as default for consistency
module.exports.default = ValkeyCacheProvider;