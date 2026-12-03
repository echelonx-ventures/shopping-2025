/**
 * Shared Cache Module - Unified cache interface for EasyShop Platform
 *
 * Provides:
 * - CacheProviderInterface: Abstract base class for cache providers
 * - RedisCacheProvider: Redis/Valkey implementation
 * - ValkeyCacheProvider: Valkey-specific implementation
 * - MemoryCacheProvider: In-memory fallback implementation
 * - CacheFactory: Factory for creating providers with fallback
 * - CacheManager: High-level cache management with namespaces and decorators
 *
 * Usage:
 *
 * // Simple usage with auto-detection
 * const { CacheFactory } = require('@easyshop/cache');
 * const cache = await CacheFactory.createFromEnv();
 * await cache.set('key', 'value', 3600);
 * const value = await cache.get('key');
 *
 * // With CacheManager for namespaces and tagging
 * const { CacheManager } = require('@easyshop/cache');
 * const manager = new CacheManager({ enableTagging: true });
 * await manager.initialize();
 * manager.registerNamespace('products', { ttl: 300, prefix: 'prod' });
 * await manager.set('123', productData, { namespace: 'products', tags: ['product', 'catalog'] });
 * await manager.invalidateByTag('product');
 */

const CacheProviderInterface = require('./CacheProviderInterface');
const RedisCacheProvider = require('./RedisCacheProvider');
const ValkeyCacheProvider = require('./ValkeyCacheProvider');
const MemoryCacheProvider = require('./MemoryCacheProvider');
const CacheFactory = require('./CacheFactory');
const CacheManager = require('./CacheManager');

// Provider types
const PROVIDER_TYPES = CacheFactory.PROVIDER_TYPES;
const DEFAULT_PROVIDER_PRIORITY = CacheFactory.DEFAULT_PROVIDER_PRIORITY;

module.exports = {
  // Interfaces
  CacheProviderInterface,

  // Providers
  RedisCacheProvider,
  ValkeyCacheProvider,
  MemoryCacheProvider,

  // Factory & Manager
  CacheFactory,
  CacheManager,

  // Constants
  PROVIDER_TYPES,
  DEFAULT_PROVIDER_PRIORITY,

  // Convenience factory function
  createCache: CacheFactory.createFromEnv.bind(CacheFactory),
  createCacheManager: (options) => new CacheManager(options),
};

// Default export
module.exports.default = module.exports;