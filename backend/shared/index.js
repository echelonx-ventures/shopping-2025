/**
 * Shared Module - Centralized exports for all shared components
 *
 * Provides easy imports for ProviderRegistry, ProviderFactory,
 * Health Checks, Tenant Resolution, and Providers.
 */

// Providers
const ProviderRegistry = require('./providers/ProviderRegistry');
const ProviderFactory = require('./providers/ProviderFactory');
const ProviderInterface = require('./providers/ProviderInterface');
const DatabaseProviderInterface = require('./providers/DatabaseProviderInterface');
const MySQLProvider = require('./providers/MySQLProvider');

// Service provider initialization
const {
  initializeServiceProviders,
  getProvider,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
} = require('./providers/ServiceProviderInit');

// Cache providers
const CacheProviderInterface = require('./cache/CacheProviderInterface');
const RedisCacheProvider = require('./cache/RedisCacheProvider');
const MemoryCacheProvider = require('./cache/MemoryCacheProvider');

// Health checks
const {
  HealthCheckInterface,
  HealthCheckResult,
  HealthCheckManager,
  HealthStatus,
} = require('./health/HealthCheckInterface');

// Tenant resolution
const tenantContext = require('./tenant/TenantContext');
const {
  createTenantResolver,
  requireTenant,
  validateTenantAccess,
  getTenantId,
  getTenant,
  resolveFromSubdomain,
  DEFAULT_CONFIG: TENANT_RESOLVER_DEFAULT_CONFIG,
} = require('./tenant/TenantResolver');

module.exports = {
  // Provider Registry & Factory
  ProviderRegistry,
  ProviderFactory,
  ProviderInterface,
  DatabaseProviderInterface,
  MySQLProvider,

  // Service Provider Initialization
  initializeServiceProviders,
  getProvider,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,

  // Cache Providers
  CacheProviderInterface,
  RedisCacheProvider,
  MemoryCacheProvider,

  // Health Checks
  HealthCheckInterface,
  HealthCheckResult,
  HealthCheckManager,
  HealthStatus,

  // Tenant Resolution
  tenantContext,
  createTenantResolver,
  requireTenant,
  validateTenantAccess,
  getTenantId,
  getTenant,
  resolveFromSubdomain,
  TENANT_RESOLVER_DEFAULT_CONFIG,
};