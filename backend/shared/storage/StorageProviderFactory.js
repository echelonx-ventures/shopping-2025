/**
 * StorageProviderFactory - Factory for creating storage provider instances
 *
 * Creates and configures storage providers based on configuration.
 * Supports S3, R2, Cloudinary, and Local storage providers.
 */

const StorageProviderInterface = require('./StorageProviderInterface');

class StorageProviderFactory {
  constructor() {
    this.providers = new Map();
    this.defaultProvider = null;
    this._providerClasses = null;
  }

  /**
   * Get provider classes (lazy loaded)
   * @private
   */
  _getProviderClasses() {
    if (!this._providerClasses) {
      // Use require for synchronous loading (Jest compatible)
      const S3StorageProvider = require('./S3StorageProvider');
      const R2StorageProvider = require('./R2StorageProvider');
      const CloudinaryStorageProvider = require('./CloudinaryStorageProvider');
      const LocalStorageProvider = require('./LocalStorageProvider');

      this._providerClasses = {
        s3: S3StorageProvider,
        aws: S3StorageProvider, // Alias
        r2: R2StorageProvider,
        cloudflare: R2StorageProvider, // Alias
        cloudinary: CloudinaryStorageProvider,
        local: LocalStorageProvider,
        filesystem: LocalStorageProvider, // Alias
      };
    }
    return this._providerClasses;
  }

  /**
   * Create a storage provider instance
   * @param {string} type - Provider type ('s3', 'r2', 'cloudinary', 'local')
   * @param {Object} config - Provider configuration
   * @returns {Promise<StorageProviderInterface>} - Initialized provider instance
   */
  async createProvider(type, config = {}) {
    const providerClasses = this._getProviderClasses();
    const normalizedType = type.toLowerCase();

    const ProviderClass = providerClasses[normalizedType];
    if (!ProviderClass) {
      const availableTypes = [...new Set(Object.values(providerClasses).map(c => c.name))];
      throw new Error(`Unknown storage provider type: ${type}. Available types: ${availableTypes.join(', ')}`);
    }

    const provider = new ProviderClass();
    await provider.initialize(config);

    return provider;
  }

  /**
   * Register a custom provider class
   * @param {string} type - Provider type identifier
   * @param {Class} ProviderClass - Provider class extending StorageProviderInterface
   */
  registerProvider(type, ProviderClass) {
    if (!this._providerClasses) {
      this._providerClasses = {};
    }

    // Verify it extends the interface
    const instance = new ProviderClass();
    if (!(instance instanceof StorageProviderInterface)) {
      throw new Error('Provider class must extend StorageProviderInterface');
    }

    this._providerClasses[type.toLowerCase()] = ProviderClass;
  }

  /**
   * Get or create a provider (singleton per type+config)
   * @param {string} type - Provider type
   * @param {Object} config - Provider configuration
   * @param {string} [key] - Optional custom key for caching
   * @returns {Promise<StorageProviderInterface>} - Provider instance
   */
  async getProvider(type, config = {}, key = null) {
    const cacheKey = key || `${type}:${JSON.stringify(config)}`;

    if (this.providers.has(cacheKey)) {
      return this.providers.get(cacheKey);
    }

    const provider = await this.createProvider(type, config);
    this.providers.set(cacheKey, provider);

    return provider;
  }

  /**
   * Set the default provider
   * @param {StorageProviderInterface} provider - Provider instance
   * @param {string} [name] - Optional name for the default provider
   */
  setDefaultProvider(provider, name = 'default') {
    if (!(provider instanceof StorageProviderInterface)) {
      throw new Error('Provider must be an instance of StorageProviderInterface');
    }
    this.defaultProvider = provider;
    this.providers.set(name, provider);
  }

  /**
   * Get the default provider
   * @returns {StorageProviderInterface|null} - Default provider or null
   */
  getDefaultProvider() {
    return this.defaultProvider;
  }

  /**
   * Create provider from environment variables
   * @param {Object} [overrides] - Configuration overrides
   * @returns {Promise<StorageProviderInterface>} - Initialized provider
   */
  async createFromEnv(overrides = {}) {
    // Determine provider type from environment
    const providerType = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

    let config = { ...overrides };

    switch (providerType) {
      case 's3':
      case 'aws':
        config = {
          region: process.env.AWS_REGION || process.env.S3_REGION,
          bucket: process.env.S3_BUCKET || process.env.AWS_S3_BUCKET,
          accessKeyId: process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY,
          endpoint: process.env.S3_ENDPOINT,
          forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
          sessionToken: process.env.AWS_SESSION_TOKEN,
          ...config,
        };
        break;

      case 'r2':
      case 'cloudflare':
        config = {
          accountId: process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID,
          bucket: process.env.R2_BUCKET,
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
          region: process.env.R2_REGION || 'auto',
          publicUrl: process.env.R2_PUBLIC_URL,
          ...config,
        };
        break;

      case 'cloudinary':
        config = {
          cloudName: process.env.CLOUDINARY_CLOUD_NAME,
          apiKey: process.env.CLOUDINARY_API_KEY,
          apiSecret: process.env.CLOUDINARY_API_SECRET,
          folder: process.env.CLOUDINARY_FOLDER,
          cname: process.env.CLOUDINARY_CNAME,
          secure: process.env.CLOUDINARY_SECURE !== 'false',
          uploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET,
          ...config,
        };
        break;

      case 'local':
      case 'filesystem':
      default:
        config = {
          basePath: process.env.LOCAL_STORAGE_PATH || './uploads',
          publicUrl: process.env.LOCAL_STORAGE_PUBLIC_URL,
          createDirectories: process.env.LOCAL_STORAGE_CREATE_DIRS !== 'false',
          maxFileSize: parseInt(process.env.LOCAL_STORAGE_MAX_SIZE) || 100 * 1024 * 1024,
          allowedMimeTypes: process.env.LOCAL_STORAGE_ALLOWED_TYPES
            ? process.env.LOCAL_STORAGE_ALLOWED_TYPES.split(',')
            : [],
          ...config,
        };
        break;
    }

    return this.createProvider(providerType, config);
  }

  /**
   * Create multiple providers from configuration
   * @param {Object} config - Configuration object with provider configs
   * @returns {Promise<Object>} - Object with provider instances keyed by name
   */
  async createProviders(config) {
    const providers = {};

    for (const [name, providerConfig] of Object.entries(config)) {
      const { type, ...providerOptions } = providerConfig;
      if (!type) {
        throw new Error(`Provider config for '${name}' must include 'type'`);
      }

      providers[name] = await this.createProvider(type, providerOptions);
    }

    return providers;
  }

  /**
   * Get all cached providers
   * @returns {Map} - Map of cached providers
   */
  getCachedProviders() {
    return this.providers;
  }

  /**
   * Clear cached providers
   */
  clearCache() {
    this.providers.clear();
    this.defaultProvider = null;
  }

  /**
   * Shutdown all cached providers
   * @returns {Promise<void>}
   */
  async shutdownAll() {
    const shutdownPromises = [];

    for (const [key, provider] of this.providers.entries()) {
      shutdownPromises.push(
        provider.shutdown().catch(err => {
          console.error(`[StorageProviderFactory] Error shutting down provider ${key}:`, err.message);
        })
      );
    }

    await Promise.all(shutdownPromises);
    this.clearCache();
  }

  /**
   * Health check all cached providers
   * @returns {Promise<Object>} - Health status for all providers
   */
  async healthCheckAll() {
    const results = {};

    for (const [key, provider] of this.providers.entries()) {
      try {
        results[key] = await provider.healthCheck();
      } catch (error) {
        results[key] = {
          status: 'unhealthy',
          provider: provider.getProviderName(),
          error: error.message,
        };
      }
    }

    return results;
  }

  /**
   * Get available provider types
   * @returns {Promise<string[]>} - Array of available provider types
   */
  async getAvailableTypes() {
    const providerClasses = await this._getProviderClasses();
    return [...new Set(Object.keys(providerClasses))];
  }
}

// Export singleton instance
const factory = new StorageProviderFactory();

module.exports = StorageProviderFactory;
module.exports.default = factory;