/**
 * Tests for Cache Providers and CacheManager
 */

const MemoryCacheProvider = require('../MemoryCacheProvider');
const CacheManager = require('../CacheManager');
const CacheFactory = require('../CacheFactory');
const { PROVIDER_TYPES } = require('../CacheFactory');

describe('MemoryCacheProvider', () => {
  let cache;

  beforeEach(async () => {
    cache = new MemoryCacheProvider();
    await cache.initialize({ maxSize: 100, defaultTtl: 60 });
  });

  afterEach(async () => {
    await cache.shutdown();
  });

  describe('basic operations', () => {
    test('set and get a value', async () => {
      await cache.set('key1', 'value1');
      const value = await cache.get('key1');
      expect(value).toBe('value1');
    });

    test('get non-existent key returns null', async () => {
      const value = await cache.get('nonexistent');
      expect(value).toBeNull();
    });

    test('delete a key', async () => {
      await cache.set('key1', 'value1');
      const deleted = await cache.delete('key1');
      expect(deleted).toBe(true);
      const value = await cache.get('key1');
      expect(value).toBeNull();
    });

    test('delete non-existent key returns false', async () => {
      const deleted = await cache.delete('nonexistent');
      expect(deleted).toBe(false);
    });

    test('has returns true for existing key', async () => {
      await cache.set('key1', 'value1');
      const exists = await cache.has('key1');
      expect(exists).toBe(true);
    });

    test('has returns false for non-existent key', async () => {
      const exists = await cache.has('nonexistent');
      expect(exists).toBe(false);
    });
  });

  describe('TTL operations', () => {
    test('set with TTL expires', async () => {
      await cache.set('key1', 'value1', 1); // 1 second TTL
      expect(await cache.get('key1')).toBe('value1');

      // Wait for expiry
      await new Promise(resolve => setTimeout(resolve, 1100));
      expect(await cache.get('key1')).toBeNull();
    });

    test('ttl returns remaining time', async () => {
      await cache.set('key1', 'value1', 60);
      const ttl = await cache.ttl('key1');
      expect(ttl).toBeGreaterThan(50);
      expect(ttl).toBeLessThanOrEqual(60);
    });

    test('ttl returns -1 for no expiry', async () => {
      await cache.set('key1', 'value1'); // No TTL
      const ttl = await cache.ttl('key1');
      expect(ttl).toBe(-1);
    });

    test('ttl returns -2 for non-existent key', async () => {
      const ttl = await cache.ttl('nonexistent');
      expect(ttl).toBe(-2);
    });

    test('expire sets TTL on existing key', async () => {
      await cache.set('key1', 'value1');
      const result = await cache.expire('key1', 30);
      expect(result).toBe(true);
      const ttl = await cache.ttl('key1');
      expect(ttl).toBeGreaterThan(25);
      expect(ttl).toBeLessThanOrEqual(30);
    });

    test('expire returns false for non-existent key', async () => {
      const result = await cache.expire('nonexistent', 30);
      expect(result).toBe(false);
    });
  });

  describe('complex values', () => {
    test('store and retrieve objects', async () => {
      const obj = { name: 'test', count: 42, nested: { a: 1 } };
      await cache.set('obj', obj);
      const retrieved = await cache.get('obj');
      expect(retrieved).toEqual(obj);
    });

    test('store and retrieve arrays', async () => {
      const arr = [1, 2, 3, 'test', { a: 1 }];
      await cache.set('arr', arr);
      const retrieved = await cache.get('arr');
      expect(retrieved).toEqual(arr);
    });

    test('store and retrieve numbers', async () => {
      await cache.set('num', 42);
      const retrieved = await cache.get('num');
      expect(retrieved).toBe(42);
    });

    test('store and retrieve booleans', async () => {
      await cache.set('bool', true);
      const retrieved = await cache.get('bool');
      expect(retrieved).toBe(true);
    });
  });

  describe('bulk operations', () => {
    test('mget retrieves multiple keys', async () => {
      await cache.set('key1', 'value1');
      await cache.set('key2', 'value2');
      await cache.set('key3', 'value3');

      const result = await cache.mget(['key1', 'key2', 'key3', 'key4']);
      expect(result).toEqual({
        key1: 'value1',
        key2: 'value2',
        key3: 'value3',
      });
    });

    test('mset sets multiple keys', async () => {
      await cache.mset({
        key1: 'value1',
        key2: 'value2',
        key3: 'value3',
      }, 60);

      expect(await cache.get('key1')).toBe('value1');
      expect(await cache.get('key2')).toBe('value2');
      expect(await cache.get('key3')).toBe('value3');
    });
  });

  describe('increment/decrement', () => {
    test('increment creates key if not exists', async () => {
      const value = await cache.increment('counter');
      expect(value).toBe(1);
    });

    test('increment increases existing value', async () => {
      await cache.set('counter', 5);
      const value = await cache.increment('counter', 3);
      expect(value).toBe(8);
    });

    test('decrement decreases value', async () => {
      await cache.set('counter', 10);
      const value = await cache.decrement('counter', 3);
      expect(value).toBe(7);
    });
  });

  describe('keys pattern matching', () => {
    test('keys returns matching keys', async () => {
      await cache.set('user:1', 'a');
      await cache.set('user:2', 'b');
      await cache.set('product:1', 'c');
      await cache.set('product:2', 'd');

      const userKeys = await cache.keys('user:*');
      expect(userKeys.sort()).toEqual(['user:1', 'user:2']);

      const productKeys = await cache.keys('product:*');
      expect(productKeys.sort()).toEqual(['product:1', 'product:2']);
    });

    test('keys returns empty array for no matches', async () => {
      const keys = await cache.keys('nonexistent:*');
      expect(keys).toEqual([]);
    });
  });

  describe('clear', () => {
    test('clear removes all keys', async () => {
      await cache.set('key1', 'value1');
      await cache.set('key2', 'value2');
      await cache.clear();

      expect(await cache.get('key1')).toBeNull();
      expect(await cache.get('key2')).toBeNull();
    });
  });

  describe('health check', () => {
    test('health check returns healthy status', async () => {
      const health = await cache.healthCheck();
      expect(health.status).toBe('healthy');
      expect(health.provider).toBe('memory');
      expect(health.connected).toBe(true);
      expect(health.entries).toBe(0);
    });
  });

  describe('statistics', () => {
    test('tracks hits and misses', async () => {
      await cache.set('key1', 'value1');
      await cache.get('key1'); // hit
      await cache.get('key2'); // miss

      const stats = cache.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBe('50.00%');
    });

    test('resetStats clears statistics', async () => {
      await cache.set('key1', 'value1');
      await cache.get('key1');
      cache.resetStats();

      const stats = cache.getStats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });
  });

  describe('max size eviction', () => {
    test('evicts oldest when max size reached', async () => {
      const smallCache = new MemoryCacheProvider();
      await smallCache.initialize({ maxSize: 3, defaultTtl: 60 });

      await smallCache.set('key1', 'value1');
      await smallCache.set('key2', 'value2');
      await smallCache.set('key3', 'value3');
      await smallCache.set('key4', 'value4'); // Should evict key1

      expect(await smallCache.get('key1')).toBeNull();
      expect(await smallCache.get('key2')).toBe('value2');
      expect(await smallCache.get('key3')).toBe('value3');
      expect(await smallCache.get('key4')).toBe('value4');

      await smallCache.shutdown();
    });
  });
});

describe('CacheManager', () => {
  let manager;

  beforeEach(async () => {
    manager = new CacheManager({
      defaultPrefix: 'test',
      defaultTtl: 60,
      enableTagging: true,
    });
    await manager.initialize();
  });

  afterEach(async () => {
    await manager.shutdown();
  });

  describe('namespaces', () => {
    test('registerNamespace sets custom TTL and prefix', () => {
      manager.registerNamespace('products', { ttl: 300, prefix: 'prod' });
      const ns = manager.getNamespace('products');
      expect(ns.ttl).toBe(300);
      expect(ns.prefix).toBe('prod');
    });

    test('uses namespace prefix for keys', async () => {
      manager.registerNamespace('products', { prefix: 'prod' });
      await manager.set('123', { name: 'Product 1' }, { namespace: 'products' });

      const value = await manager.get('123', { namespace: 'products' });
      expect(value).toEqual({ name: 'Product 1' });
    });

    test('uses namespace TTL', async () => {
      manager.registerNamespace('short', { ttl: 1, prefix: 'short' });
      await manager.set('key1', 'value1', { namespace: 'short' });

      expect(await manager.get('key1', { namespace: 'short' })).toBe('value1');

      await new Promise(resolve => setTimeout(resolve, 1100));
      expect(await manager.get('key1', { namespace: 'short' })).toBeNull();
    });
  });

  describe('tagging', () => {
    test('invalidateByTag removes tagged keys', async () => {
      await manager.set('key1', 'value1', { tags: ['tag1'] });
      await manager.set('key2', 'value2', { tags: ['tag1', 'tag2'] });
      await manager.set('key3', 'value3', { tags: ['tag2'] });

      expect(await manager.get('key1')).toBe('value1');
      expect(await manager.get('key2')).toBe('value2');
      expect(await manager.get('key3')).toBe('value3');

      const count = await manager.invalidateByTag('tag1');
      expect(count).toBe(2);

      expect(await manager.get('key1')).toBeNull();
      expect(await manager.get('key2')).toBeNull();
      expect(await manager.get('key3')).toBe('value3');
    });

    test('invalidateByTags removes keys with any of the tags', async () => {
      await manager.set('key1', 'value1', { tags: ['tag1'] });
      await manager.set('key2', 'value2', { tags: ['tag2'] });
      await manager.set('key3', 'value3', { tags: ['tag3'] });

      await manager.invalidateByTags(['tag1', 'tag2']);

      expect(await manager.get('key1')).toBeNull();
      expect(await manager.get('key2')).toBeNull();
      expect(await manager.get('key3')).toBe('value3');
    });
  });

  describe('prefix filtering', () => {
    test('clear with prefix only removes matching keys', async () => {
      await manager.set('key1', 'value1', { prefix: 'prefix1' });
      await manager.set('key2', 'value2', { prefix: 'prefix2' });

      await manager.clear({ prefix: 'prefix1' });

      expect(await manager.get('key1', { prefix: 'prefix1' })).toBeNull();
      expect(await manager.get('key2', { prefix: 'prefix2' })).toBe('value2');
    });
  });

  describe('health check', () => {
    test('includes namespace and tag info', async () => {
      manager.registerNamespace('products', { ttl: 300 });
      await manager.set('key1', 'value1', { tags: ['tag1'] });

      const health = await manager.healthCheck();
      expect(health.initialized).toBe(true);
      expect(health.namespaces).toContain('products');
      expect(health.taggingEnabled).toBe(true);
      expect(health.tagCount).toBe(1);
    });
  });

  describe('memoize', () => {
    test('caches function results', async () => {
      let callCount = 0;
      const fn = manager.memoize(
        async (x) => {
          callCount++;
          return x * 2;
        },
        { keyPrefix: 'double', ttl: 60 }
      );

      const result1 = await fn(5);
      const result2 = await fn(5);
      const result3 = await fn(10);

      expect(result1).toBe(10);
      expect(result2).toBe(10);
      expect(result3).toBe(20);
      expect(callCount).toBe(2); // Called once for 5, once for 10
    });
  });
});

describe('CacheFactory', () => {
  describe('validateConfig', () => {
    test('validates redis config', () => {
      const result = CacheFactory.validateConfig('redis', { port: 6379 });
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    test('rejects invalid redis port', () => {
      const result = CacheFactory.validateConfig('redis', { port: 70000 });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('port must be a number between 1 and 65535');
    });

    test('validates memory config', () => {
      const result = CacheFactory.validateConfig('memory', { maxSize: 1000 });
      expect(result.valid).toBe(true);
    });

    test('rejects invalid memory maxSize', () => {
      const result = CacheFactory.validateConfig('memory', { maxSize: -1 });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('maxSize must be a positive number');
    });

    test('rejects unknown provider', () => {
      const result = CacheFactory.validateConfig('unknown', {});
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Unknown provider type: unknown');
    });
  });

  describe('getSupportedProviders', () => {
    test('returns all provider types', () => {
      const providers = CacheFactory.getSupportedProviders();
      expect(providers).toContain('redis');
      expect(providers).toContain('valkey');
      expect(providers).toContain('memory');
    });
  });

  describe('PROVIDER_TYPES', () => {
    test('has correct values', () => {
      expect(PROVIDER_TYPES.REDIS).toBe('redis');
      expect(PROVIDER_TYPES.VALKEY).toBe('valkey');
      expect(PROVIDER_TYPES.MEMORY).toBe('memory');
    });
  });
});