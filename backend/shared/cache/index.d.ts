/**
 * TypeScript definitions for @easyshop/cache
 * Unified cache interface with Redis, Valkey, and Memory providers
 */

// ============================================================================
// CacheProviderInterface
// ============================================================================

export interface CacheProviderConfig {
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  username?: string;
  enableReadyCheck?: boolean;
  maxRetriesPerRequest?: number;
  enableOfflineQueue?: boolean;
  name?: string;
  connectTimeout?: number;
  commandTimeout?: number;
  tls?: object;
  sentinels?: Array<{ host: string; port: number }>;
  sentinelName?: string;
  clusterNodes?: Array<{ host: string; port: number }>;
  readOnly?: boolean;
}

export interface MemoryCacheConfig {
  maxSize?: number;
  defaultTtl?: number;
  enableStats?: boolean;
}

export interface HealthCheckResult {
  status: 'healthy' | 'unhealthy';
  provider: string;
  connected: boolean;
  latencyMs?: number;
  memory?: object;
  error?: string;
  entries?: number;
  maxSize?: number;
  stats?: CacheStats;
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  hitRate: string;
  entries: number;
  maxSize: number;
}

export abstract class CacheProviderInterface {
  abstract initialize(config: CacheProviderConfig | MemoryCacheConfig): Promise<void>;
  abstract get(key: string): Promise<any | null>;
  abstract set(key: string, value: any, ttl?: number): Promise<boolean>;
  abstract delete(key: string): Promise<boolean>;
  abstract has(key: string): Promise<boolean>;
  abstract clear(): Promise<void>;
  abstract mget(keys: string[]): Promise<Record<string, any>>;
  abstract mset(keyValuePairs: Record<string, any>, ttl?: number): Promise<boolean>;
  abstract increment(key: string, amount?: number): Promise<number>;
  abstract decrement(key: string, amount?: number): Promise<number>;
  abstract ttl(key: string): Promise<number>;
  abstract expire(key: string, ttl: number): Promise<boolean>;
  abstract keys(pattern: string): Promise<string[]>;
  abstract healthCheck(): Promise<HealthCheckResult>;
  abstract shutdown(): Promise<void>;
  abstract getProviderName(): string;
}

// ============================================================================
// RedisCacheProvider
// ============================================================================

export interface RedisConfig extends CacheProviderConfig {
  // Redis-specific options
}

export class RedisCacheProvider extends CacheProviderInterface {
  constructor();
  initialize(config?: RedisConfig): Promise<void>;
  get(key: string): Promise<any | null>;
  set(key: string, value: any, ttl?: number): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  has(key: string): Promise<boolean>;
  clear(): Promise<void>;
  mget(keys: string[]): Promise<Record<string, any>>;
  mset(keyValuePairs: Record<string, any>, ttl?: number): Promise<boolean>;
  increment(key: string, amount?: number): Promise<number>;
  decrement(key: string, amount?: number): Promise<number>;
  ttl(key: string): Promise<number>;
  expire(key: string, ttl: number): Promise<boolean>;
  keys(pattern: string): Promise<string[]>;
  healthCheck(): Promise<HealthCheckResult>;
  shutdown(): Promise<void>;
  getProviderName(): string;
  getClient(): any;
  execute(command: string, ...args: any[]): Promise<any>;
}

// ============================================================================
// ValkeyCacheProvider
// ============================================================================

export interface ValkeyConfig extends CacheProviderConfig {
  // Valkey-specific options (same as Redis)
}

export class ValkeyCacheProvider extends RedisCacheProvider {
  constructor();
  initialize(config?: ValkeyConfig): Promise<void>;
  getProviderName(): string;
}

// ============================================================================
// MemoryCacheProvider
// ============================================================================

export class MemoryCacheProvider extends CacheProviderInterface {
  constructor();
  initialize(config?: MemoryCacheConfig): Promise<void>;
  get(key: string): Promise<any | null>;
  set(key: string, value: any, ttl?: number): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  has(key: string): Promise<boolean>;
  clear(): Promise<void>;
  mget(keys: string[]): Promise<Record<string, any>>;
  mset(keyValuePairs: Record<string, any>, ttl?: number): Promise<boolean>;
  increment(key: string, amount?: number): Promise<number>;
  decrement(key: string, amount?: number): Promise<number>;
  ttl(key: string): Promise<number>;
  expire(key: string, ttl: number): Promise<boolean>;
  keys(pattern: string): Promise<string[]>;
  healthCheck(): Promise<HealthCheckResult>;
  shutdown(): Promise<void>;
  getProviderName(): string;
  getStats(): CacheStats;
  resetStats(): void;
}

// ============================================================================
// CacheFactory
// ============================================================================

export type ProviderType = 'redis' | 'valkey' | 'memory';

export interface FactoryOptions {
  priority?: ProviderType[];
  redisConfig?: RedisConfig;
  valkeyConfig?: ValkeyConfig;
  memoryConfig?: MemoryCacheConfig;
  throwOnFailure?: boolean;
}

export interface EnvConfig {
  redis?: RedisConfig;
  valkey?: ValkeyConfig;
  memory?: MemoryCacheConfig;
}

export class CacheFactory {
  static createProvider(type: ProviderType, config?: RedisConfig | MemoryCacheConfig): Promise<CacheProviderInterface>;
  static createWithFallback(options: FactoryOptions): Promise<CacheProviderInterface | null>;
  static createFromEnv(overrides?: EnvConfig): Promise<CacheProviderInterface>;
  static getSupportedProviders(): ProviderType[];
  static validateConfig(type: ProviderType, config: any): { valid: boolean; errors: string[] };

  static readonly PROVIDER_TYPES: {
    REDIS: 'redis';
    VALKEY: 'valkey';
    MEMORY: 'memory';
  };
  static readonly DEFAULT_PROVIDER_PRIORITY: ProviderType[];
}

export const PROVIDER_TYPES: CacheFactory['PROVIDER_TYPES'];
export const DEFAULT_PROVIDER_PRIORITY: ProviderType[];

// ============================================================================
// CacheManager
// ============================================================================

export interface NamespaceConfig {
  ttl?: number;
  prefix?: string;
}

export interface CacheManagerOptions {
  provider?: CacheProviderInterface;
  providerOptions?: FactoryOptions;
  defaultPrefix?: string;
  defaultTtl?: number;
  enableTagging?: boolean;
}

export interface GetOptions {
  namespace?: string;
  prefix?: string;
}

export interface SetOptions extends GetOptions {
  ttl?: number;
  tags?: string[];
}

export interface ClearOptions {
  prefix?: string;
}

export class CacheManager {
  constructor(options?: CacheManagerOptions);
  initialize(): Promise<void>;

  registerNamespace(namespace: string, options?: NamespaceConfig): void;
  getNamespace(namespace: string): NamespaceConfig | null;

  get(key: string, options?: GetOptions): Promise<any | null>;
  set(key: string, value: any, options?: SetOptions): Promise<boolean>;
  delete(key: string, options?: GetOptions): Promise<boolean>;
  has(key: string, options?: GetOptions): Promise<boolean>;
  clear(options?: ClearOptions): Promise<void>;

  invalidateByTag(tag: string): Promise<number>;
  invalidateByTags(tags: string[]): Promise<number>;

  mget(keys: string[], options?: GetOptions): Promise<Record<string, any>>;
  mset(keyValuePairs: Record<string, any>, options?: SetOptions): Promise<boolean>;

  increment(key: string, amount?: number, options?: GetOptions): Promise<number>;
  decrement(key: string, amount?: number, options?: GetOptions): Promise<number>;

  ttl(key: string, options?: GetOptions): Promise<number>;
  expire(key: string, ttl: number, options?: GetOptions): Promise<boolean>;

  keys(pattern: string, options?: GetOptions): Promise<string[]>;

  healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    initialized: boolean;
    provider: string | null;
    providerHealth: HealthCheckResult;
    namespaces: string[];
    taggingEnabled: boolean;
    tagCount: number;
  }>;

  shutdown(): Promise<void>;
  getProvider(): CacheProviderInterface;

  memoize<T extends (...args: any[]) => Promise<any>>(
    fn: T,
    options: {
      keyPrefix?: string;
      ttl?: number;
      keyGenerator?: (...args: Parameters<T>) => string;
    }
  ): T;

  cache(options?: {
    prefix?: string;
    ttl?: number;
    keyGenerator?: (...args: any[]) => string;
    cacheNull?: boolean;
  }): (target: any, propertyKey: string, descriptor: TypedPropertyDescriptor<any>) => TypedPropertyDescriptor<any>;
}

// ============================================================================
// Convenience functions
// ============================================================================

export function createCache(overrides?: EnvConfig): Promise<CacheProviderInterface>;
export function createCacheManager(options?: CacheManagerOptions): CacheManager;

// ============================================================================
// Default export
// ============================================================================

declare const cacheModule: {
  CacheProviderInterface: typeof CacheProviderInterface;
  RedisCacheProvider: typeof RedisCacheProvider;
  ValkeyCacheProvider: typeof ValkeyCacheProvider;
  MemoryCacheProvider: typeof MemoryCacheProvider;
  CacheFactory: typeof CacheFactory;
  CacheManager: typeof CacheManager;
  PROVIDER_TYPES: CacheFactory['PROVIDER_TYPES'];
  DEFAULT_PROVIDER_PRIORITY: ProviderType[];
  createCache: typeof createCache;
  createCacheManager: typeof createCacheManager;
};

export default cacheModule;