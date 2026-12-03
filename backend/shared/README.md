# Shared Components

This directory contains shared components for all EasyShop microservices.

## Components

### 1. Provider Registry (`providers/ProviderRegistry.js`)

Singleton registry for managing all service providers (database, cache, message queue, HTTP clients, etc.) with lifecycle management and health monitoring.

```javascript
const { ProviderRegistry } = require('@easyshop/shared');

// Get singleton instance
const registry = ProviderRegistry.getInstance();

// Register provider instance
registry.register('database', mySqlProvider, { host: 'localhost', ... });

// Register provider class (lazy initialization)
registry.registerClass('cache:redis', RedisCacheProvider, { host: 'localhost', ... });

// Initialize all providers
await registry.initializeAll({ serviceName: 'my-service' });

// Get provider
const db = registry.getRequired('database');

// Health check all providers
const health = await registry.healthCheckAll();

// Shutdown all providers
await registry.shutdownAll();
```

### 2. Provider Factory (`providers/ProviderFactory.js`)

Factory for creating provider instances based on configuration. Supports built-in provider types and custom provider classes.

```javascript
const { ProviderFactory } = require('@easyshop/shared');

// Create a provider
const cache = await ProviderFactory.create('cache:memory', { maxSize: 1000 });

// Create multiple providers
const providers = await ProviderFactory.createMultiple([
  { type: 'cache:memory', name: 'cache1' },
  { type: 'cache:redis', name: 'cache2', config: { host: 'localhost' } },
]);

// Create from config object
const providers = await ProviderFactory.createFromConfig({
  cache1: 'cache:memory',
  cache2: { type: 'cache:redis', host: 'localhost' },
});

// Register custom provider type
ProviderFactory.registerProviderType('database:postgres', () => require('./PostgresProvider'));
```

### 3. Health Checks (`health/HealthCheckInterface.js`)

Standardized health check interface with `HealthCheckManager` for orchestrating multiple health checks.

```javascript
const { HealthCheckManager, HealthStatus, HealthCheckResult } = require('@easyshop/shared');

const manager = new HealthCheckManager();

// Register health checks
manager.register('database', async () => {
  const result = await db.healthCheck();
  return HealthCheckResult.healthy('database', result);
});

manager.register('cache', async () => {
  const result = await cache.healthCheck();
  if (result.status === 'healthy') {
    return HealthCheckResult.healthy('cache', result);
  }
  return HealthCheckResult.degraded('cache', result);
});

// Run all health checks
const health = await manager.runAll({ request: req });
// Returns: { status: 'healthy|degraded|unhealthy', timestamp: ..., checks: {...} }

// Run specific check
const dbHealth = await manager.run('database');
```

### 4. Tenant Resolution (`tenant/TenantResolver.js`)

Express middleware for multi-tenant resolution from various sources (headers, subdomain, JWT, etc.)

```javascript
const { createTenantResolver, requireTenant, tenantContext, getTenantId } = require('@easyshop/shared');

// Create resolver middleware
app.use(createTenantResolver({
  headerName: 'x-tenant-id',
  useSubdomain: true,
  baseDomain: 'easyshop.echelonxventures.org',
  jwtClaim: 'tenant_id',
  skipPaths: ['/health', '/favicon.ico'],
  defaultTenant: { id: 'default', name: 'Default' },
  throwOnMissing: false,
}));

// Require tenant middleware (for protected routes)
app.get('/api/data', requireTenant(), (req, res) => {
  const tenantId = getTenantId(req); // or req.tenant.id
  res.json({ tenantId });
});

// Access tenant in context (anywhere in request lifecycle)
const tenant = tenantContext.getCurrentTenant();
```

### 5. Database Provider (`providers/MySQLProvider.js`)

MySQL database provider with connection pooling, transactions, and health checks.

```javascript
const { MySQLProvider, ProviderRegistry } = require('@easyshop/shared');

// Using with registry
registry.registerClass('database', MySQLProvider, {
  host: process.env.DB_HOST,
  port: 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,
});

await registry.initializeAll();
const db = registry.getRequired('database');

// Query methods
const users = await db.queryAll('SELECT * FROM users WHERE tenant_id = ?', [tenantId]);
const user = await db.queryOne('SELECT * FROM users WHERE id = ?', [id]);

// Transactions
await db.transaction(async (connection) => {
  await connection.execute('INSERT INTO orders ...', [data]);
  await connection.execute('UPDATE inventory ...', [data]);
});

// Health check
const health = await db.healthCheck();
```

### 6. Cache Providers

- **MemoryCacheProvider** - In-memory cache (single instance)
- **RedisCacheProvider** - Redis/Valkey cache (distributed)

```javascript
const { MemoryCacheProvider, RedisCacheProvider } = require('@easyshop/shared');

// Memory cache
const memoryCache = new MemoryCacheProvider();
await memoryCache.initialize({ maxSize: 10000, defaultTtl: 3600 });

await memoryCache.set('key', { data: 'value' }, 300); // 5 min TTL
const value = await memoryCache.get('key');

// Redis cache (if configured)
const redisCache = new RedisCacheProvider();
await redisCache.initialize({ host: 'localhost', port: 6379 });

await redisCache.set('session:123', { userId: 456 }, 3600);
const session = await redisCache.get('session:123');
```

## Installation

```bash
# From project root
npm install

# The shared module is included as a workspace
```

## Usage in Services

### Option 1: Import from shared module (recommended)

```javascript
const {
  ProviderRegistry,
  ProviderFactory,
  MySQLProvider,
  MemoryCacheProvider,
  RedisCacheProvider,
  HealthCheckManager,
  HealthStatus,
  createTenantResolver,
  requireTenant,
  tenantContext,
  getTenantId,
} = require('@easyshop/shared');
```

### Option 2: Direct file imports

```javascript
const ProviderRegistry = require('@easyshop/shared/providers/ProviderRegistry');
const { createTenantResolver } = require('@easyshop/shared/tenant/TenantResolver');
```

## Architecture

```
backend/shared/
├── index.js                           # Main entry point - exports all components
├── package.json                       # Package configuration
├── providers/
│   ├── ProviderInterface.js          # Base interface for all providers
│   ├── ProviderRegistry.js           # Singleton registry
│   ├── ProviderFactory.js            # Factory for creating providers
│   ├── DatabaseProviderInterface.js  # Database-specific interface
│   ├── MySQLProvider.js              # MySQL implementation
│   └── cache/
│       ├── CacheProviderInterface.js # Cache interface
│       ├── MemoryCacheProvider.js    # In-memory implementation
│       └── RedisCacheProvider.js     # Redis implementation
├── health/
│   └── HealthCheckInterface.js       # Health check types & manager
├── tenant/
│   ├── TenantContext.js              # AsyncLocalStorage-based context
│   └── TenantResolver.js             # Express middleware
├── examples/
│   └── ServiceExample.js             # Complete service example
└── tests/
    ├── setup.js                      # Jest setup
    └── ProviderRegistry.test.js      # Comprehensive tests
```

## Running Tests

```bash
cd backend/shared
npm test
```

## Integration Examples

See `examples/ServiceExample.js` for a complete service implementation using all shared components.

See `../api-gateway/server.enhanced.js` for an enhanced API Gateway using the shared components.