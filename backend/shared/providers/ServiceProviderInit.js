/**
 * ServiceProviderInit - Standardized provider initialization for all services
 *
 * This module provides a consistent way for all services to register and retrieve
 * providers (database, cache, storage, etc.) through the ProviderRegistry.
 */

const ProviderRegistry = require('./ProviderRegistry');
const MySQLProvider = require('./MySQLProvider');
const ProviderFactory = require('./ProviderFactory');
const ProviderInterface = require('./ProviderInterface');

// Cache providers
const CacheProviderInterface = require('../cache/CacheProviderInterface');
const MemoryCacheProvider = require('../cache/MemoryCacheProvider');
const RedisCacheProvider = require('../cache/RedisCacheProvider');
const ValkeyCacheProvider = require('../cache/ValkeyCacheProvider');

// Storage providers
const StorageProviderInterface = require('../storage/StorageProviderInterface');
const LocalStorageProvider = require('../storage/LocalStorageProvider');
const S3StorageProvider = require('../storage/S3StorageProvider');
const R2StorageProvider = require('../storage/R2StorageProvider');
const CloudinaryStorageProvider = require('../storage/CloudinaryStorageProvider');

// Health checks
const { HealthCheckManager, HealthStatus } = require('../health/HealthCheckInterface');

/**
 * Default provider configurations from environment variables
 */
function getDefaultProviderConfigs() {
  return {
    // Database provider
    mysql: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ecommerce_platform',
      connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
      queueLimit: 0,
      waitForConnections: true,
      connectTimeout: 10000,
      ssl: process.env.DB_SSL === 'true',
      timezone: process.env.DB_TIMEZONE || '+00:00',
      multipleStatements: false,
      dateStrings: true,
      decimalNumbers: true,
      supportBigNumbers: true,
      bigNumberStrings: false,
    },

    // Cache providers
    'cache:memory': {
      maxSize: parseInt(process.env.MEMORY_CACHE_MAX_SIZE) || 10000,
      defaultTtl: parseInt(process.env.MEMORY_CACHE_DEFAULT_TTL) || 3600,
      enableStats: process.env.MEMORY_CACHE_ENABLE_STATS !== 'false',
    },
    'cache:redis': {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB) || 0,
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'easyshop:',
      enableOfflineQueue: true,
      retryStrategy: (times) => Math.min(times * 50, 2000),
      maxRetriesPerRequest: 3,
    },
    'cache:valkey': {
      host: process.env.VALKEY_HOST || 'localhost',
      port: parseInt(process.env.VALKEY_PORT) || 6379,
      password: process.env.VALKEY_PASSWORD || undefined,
      db: parseInt(process.env.VALKEY_DB) || 0,
      keyPrefix: process.env.VALKEY_KEY_PREFIX || 'easyshop:',
    },

    // Storage providers
    'storage:local': {
      basePath: process.env.LOCAL_STORAGE_PATH || './uploads',
      baseUrl: process.env.LOCAL_STORAGE_URL || '/uploads',
      maxFileSize: parseInt(process.env.LOCAL_STORAGE_MAX_SIZE) || 10485760, // 10MB
    },
    'storage:s3': {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1',
      bucket: process.env.AWS_S3_BUCKET,
      endpoint: process.env.AWS_S3_ENDPOINT,
      forcePathStyle: process.env.AWS_S3_FORCE_PATH_STYLE === 'true',
    },
    'storage:r2': {
      accountId: process.env.CLOUDFLARE_R2_ACCOUNT_ID,
      accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
      bucket: process.env.CLOUDFLARE_R2_BUCKET,
      publicUrl: process.env.CLOUDFLARE_R2_PUBLIC_URL,
    },
    'storage:cloudinary': {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      apiSecret: process.env.CLOUDINARY_API_SECRET,
      folder: process.env.CLOUDINARY_FOLDER || 'easyshop',
    },
  };
}

/**
 * Register built-in provider types with the factory
 */
function registerBuiltInProviders(factory = ProviderFactory) {
  // Database providers
  factory.registerProviderClass('database:mysql', MySQLProvider);
  // Services request their database as 'mysql' (requiredProviders: ['mysql'],
  // getRequiredProvider('mysql')), so register that name too.
  factory.registerProviderClass('mysql', MySQLProvider);

  // Cache providers
  factory.registerProviderClass('cache:memory', MemoryCacheProvider);
  factory.registerProviderClass('cache:redis', RedisCacheProvider);
  factory.registerProviderClass('cache:valkey', ValkeyCacheProvider);

  // Storage providers
  factory.registerProviderClass('storage:local', LocalStorageProvider);
  factory.registerProviderClass('storage:s3', S3StorageProvider);
  factory.registerProviderClass('storage:r2', R2StorageProvider);
  factory.registerProviderClass('storage:cloudinary', CloudinaryStorageProvider);

  return factory;
}

/**
 * Initialize all standard providers for a service
 * @param {Object} options - Initialization options
 * @param {string} options.serviceName - Name of the service (for logging)
 * @param {Object} options.customConfigs - Custom provider configurations
 * @param {Array<string>} options.requiredProviders - List of required provider names
 * @param {Object} options.factory - Provider factory instance (optional)
 * @param {Object} options.registry - Provider registry instance (optional)
 * @returns {Promise<Object>} - Map of initialized providers
 */
async function initializeServiceProviders(options = {}) {
  const {
    serviceName = 'unknown-service',
    customConfigs = {},
    requiredProviders = ['mysql'],
    factory = ProviderFactory,
    registry = ProviderRegistry,
  } = options;

  console.log(`[${serviceName}] Initializing service providers...`);

  // Register built-in provider types
  registerBuiltInProviders(factory);

  // Merge default configs with custom configs
  const defaultConfigs = getDefaultProviderConfigs();
  const configs = { ...defaultConfigs, ...customConfigs };

  // Track which providers were successfully initialized
  const initializedProviders = {};
  const failedProviders = [];

  // Initialize required providers first
  for (const providerName of requiredProviders) {
    try {
      const config = configs[providerName] || {};
      const provider = await factory.create(providerName, config);
      registry.register(providerName, provider, config);
      initializedProviders[providerName] = provider;
      console.log(`[${serviceName}] Registered provider: ${providerName}`);
    } catch (error) {
      console.error(`[${serviceName}] Failed to initialize required provider ${providerName}:`, error.message);
      failedProviders.push({ name: providerName, error: error.message });
    }
  }

  // Initialize optional providers (those in config but not required)
  const optionalProviders = Object.keys(configs).filter(name => !requiredProviders.includes(name));
  for (const providerName of optionalProviders) {
    try {
      const config = configs[providerName];
      // Skip if config is empty or missing required fields
      if (!config || Object.keys(config).length === 0) {
        console.log(`[${serviceName}] Skipping provider ${providerName} (no config)`);
        continue;
      }

      const provider = await factory.create(providerName, config);
      registry.register(providerName, provider, config);
      initializedProviders[providerName] = provider;
      console.log(`[${serviceName}] Registered optional provider: ${providerName}`);
    } catch (error) {
      console.warn(`[${serviceName}] Optional provider ${providerName} failed to initialize:`, error.message);
    }
  }

  // Initialize health check manager if we have providers
  if (Object.keys(initializedProviders).length > 0) {
    const healthManager = new HealthCheckManager();
    for (const [name, provider] of Object.entries(initializedProviders)) {
      if (typeof provider.healthCheck === 'function') {
        healthManager.register(name, (context) => provider.healthCheck(context));
      }
    }
    // Not added to the ProviderRegistry: it only accepts ProviderInterface instances.
    initializedProviders.health = healthManager;
  }

  if (failedProviders.length > 0) {
    throw new Error(`[${serviceName}] Failed to initialize required providers: ${failedProviders.map(f => f.name).join(', ')}`);
  }

  console.log(`[${serviceName}] All providers initialized successfully`);
  console.log(`[${serviceName}] Available providers: ${Object.keys(initializedProviders).join(', ')}`);

  return initializedProviders;
}

/**
 * Get a provider from the registry
 * @param {string} name - Provider name
 * @param {Object} registry - Provider registry instance
 * @returns {ProviderInterface|null}
 */
function getProvider(name, registry = ProviderRegistry) {
  return registry.get(name);
}

/**
 * Get a required provider from the registry (throws if not found)
 * @param {string} name - Provider name
 * @param {Object} registry - Provider registry instance
 * @returns {ProviderInterface}
 */
function getRequiredProvider(name, registry = ProviderRegistry) {
  return registry.getRequired(name);
}

/**
 * Shutdown all providers for a service
 * @param {Object} registry - Provider registry instance
 * @returns {Promise<void>}
 */
async function shutdownServiceProviders(registry = ProviderRegistry) {
  console.log('[ServiceProviderInit] Shutting down all providers...');
  await registry.shutdownAll();
  console.log('[ServiceProviderInit] All providers shut down');
}

/**
 * Run health checks on all providers
 * @param {Object} registry - Provider registry instance
 * @returns {Promise<Object>} - Health check results
 */
async function healthCheckAll(registry = ProviderRegistry) {
  return await registry.healthCheckAll();
}

/**
 * Create a service-specific database provider name
 * @param {string} serviceName - Service name
 * @returns {string} - Database provider name (e.g., 'mysql:user-service')
 */
function createServiceDbProviderName(serviceName) {
  return `mysql:${serviceName}`;
}

/**
 * Initialize a service-specific database provider
 * @param {string} serviceName - Service name
 * @param {Object} config - Database configuration
 * @param {Object} registry - Provider registry instance
 * @returns {Promise<MySQLProvider>} - Initialized provider
 */
async function initializeServiceDatabase(serviceName, config = {}, registry = ProviderRegistry) {
  const providerName = createServiceDbProviderName(serviceName);
  const provider = new MySQLProvider();
  await provider.initialize(config);
  registry.register(providerName, provider, config);
  return provider;
}

/**
 * Get a service-specific database provider
 * @param {string} serviceName - Service name
 * @param {Object} registry - Provider registry instance
 * @returns {MySQLProvider|null}
 */
function getServiceDatabase(serviceName, registry = ProviderRegistry) {
  const providerName = createServiceDbProviderName(serviceName);
  return registry.get(providerName);
}

module.exports = {
  initializeServiceProviders,
  getProvider,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  createServiceDbProviderName,
  initializeServiceDatabase,
  getServiceDatabase,
  registerBuiltInProviders,
  getDefaultProviderConfigs,
  ProviderRegistry,
  ProviderFactory,
  ProviderInterface,
  MySQLProvider,
  // Cache providers
  CacheProviderInterface,
  MemoryCacheProvider,
  RedisCacheProvider,
  ValkeyCacheProvider,
  // Storage providers
  StorageProviderInterface,
  LocalStorageProvider,
  S3StorageProvider,
  R2StorageProvider,
  CloudinaryStorageProvider,
  // Health checks
  HealthCheckManager,
  HealthStatus,
};