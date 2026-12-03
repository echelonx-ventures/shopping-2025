/**
 * ServiceExample - Example service demonstrating usage of all shared components
 *
 * This example shows how to use:
 * - ProviderRegistry for managing service providers
 * - ProviderFactory for creating providers
 * - HealthCheckManager for health monitoring
 * - TenantResolver for multi-tenant support
 * - MySQLProvider for database access
 * - Cache providers for caching
 */

const express = require('express');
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
} = require('../index');

class ExampleService {
  constructor(config = {}) {
    this.config = {
      port: config.port || 3000,
      serviceName: config.serviceName || 'example-service',
      ...config,
    };

    this.app = express();
    this.registry = ProviderRegistry.getInstance();
    this.factory = ProviderFactory;
    this.healthManager = new HealthCheckManager();
    this.initialized = false;
  }

  /**
   * Initialize the service with all providers
   */
  async initialize() {
    if (this.initialized) {
      console.warn('[ExampleService] Already initialized');
      return;
    }

    console.log(`[${this.config.serviceName}] Initializing...`);

    // 1. Register providers with the registry
    await this._registerProviders();

    // 2. Initialize all providers
    await this.registry.initializeAll({
      serviceName: this.config.serviceName,
    });

    // 3. Set up health checks
    this._setupHealthChecks();

    // 4. Set up Express middleware
    this._setupMiddleware();

    // 5. Set up routes
    this._setupRoutes();

    this.initialized = true;
    console.log(`[${this.config.serviceName}] Initialized successfully`);
  }

  /**
   * Register all providers
   */
  async _registerProviders() {
    // Register MySQL database provider
    this.registry.registerClass('database', MySQLProvider, {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ecommerce_platform',
      connectionLimit: 10,
    });

    // Register memory cache provider (always available)
    this.registry.registerClass('cache:memory', MemoryCacheProvider, {
      maxSize: 10000,
      defaultTtl: 3600,
    });

    // Register Redis cache provider (if configured)
    if (process.env.REDIS_HOST) {
      this.registry.registerClass('cache:redis', RedisCacheProvider, {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
        db: parseInt(process.env.REDIS_DB) || 0,
      });
    }

    console.log(`[${this.config.serviceName}] Providers registered: ${this.registry.getProviderNames().join(', ')}`);
  }

  /**
   * Set up health checks
   */
  _setupHealthChecks() {
    // Global health check (runs on every check)
    this.healthManager.registerGlobal(async () => {
      const registryHealth = await this.registry.healthCheckAll();
      return {
        component: 'registry',
        ...registryHealth,
      };
    });

    // Database health check
    this.healthManager.register('database', async () => {
      const db = this.registry.get('database');
      if (!db) {
        return { component: 'database', status: HealthStatus.UNHEALTHY, error: 'Not registered' };
      }
      return await db.healthCheck();
    });

    // Cache health check
    this.healthManager.register('cache', async () => {
      // Check memory cache
      const memoryCache = this.registry.get('cache:memory');
      if (memoryCache) {
        return await memoryCache.healthCheck();
      }

      // Check Redis cache
      const redisCache = this.registry.get('cache:redis');
      if (redisCache) {
        return await redisCache.healthCheck();
      }

      return { component: 'cache', status: HealthStatus.UNHEALTHY, error: 'No cache provider registered' };
    });
  }

  /**
   * Set up Express middleware
   */
  _setupMiddleware() {
    // CORS
    this.app.use(require('cors')({
      origin: [
        'https://easyshop.echelonxventures.org',
        'https://www.easyshop.echelonxventures.org',
        'http://localhost:3000',
        'http://localhost:3001',
      ],
      credentials: true,
    }));

    // Security headers
    this.app.use(require('helmet')());

    // Rate limiting
    this.app.use(require('express-rate-limit')({
      windowMs: 15 * 60 * 1000,
      max: 1000,
    }));

    // Body parsing
    this.app.use(express.json({ limit: '10kb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Tenant resolution middleware
    this.app.use(createTenantResolver({
      headerName: 'x-tenant-id',
      useSubdomain: true,
      baseDomain: process.env.BASE_DOMAIN || 'easyshop.echelonxventures.org',
      skipPaths: ['/health', '/health/detailed', '/favicon.ico'],
      defaultTenant: {
        id: 'default',
        name: 'Default Tenant',
        domain: 'easyshop.echelonxventures.org',
      },
    }));

    // Make registry available in request
    this.app.use((req, res, next) => {
      req.registry = this.registry;
      req.healthManager = this.healthManager;
      next();
    });
  }

  /**
   * Set up routes
   */
  _setupRoutes() {
    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: `EasyShop ${this.config.serviceName}`,
        service: this.config.serviceName,
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        status: 'healthy',
        tenant: req.tenant ? { id: req.tenant.id, name: req.tenant.name } : null,
      });
    });

    // Basic health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        service: this.config.serviceName,
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    });

    // Detailed health check with all providers
    this.app.get('/health/detailed', async (req, res) => {
      try {
        const health = await this.healthManager.runAll({ request: req });
        const statusCode = health.status === HealthStatus.HEALTHY ? 200 :
                          health.status === HealthStatus.DEGRADED ? 200 : 503;
        res.status(statusCode).json(health);
      } catch (error) {
        res.status(503).json({
          status: HealthStatus.UNHEALTHY,
          timestamp: new Date().toISOString(),
          error: error.message,
        });
      }
    });

    // Provider-specific health checks
    this.app.get('/health/:provider', async (req, res) => {
      const { provider } = req.params;
      try {
        const health = await this.registry.healthCheck(provider);
        const statusCode = health.status === HealthStatus.HEALTHY ? 200 : 503;
        res.status(statusCode).json(health);
      } catch (error) {
        res.status(503).json({
          status: HealthStatus.UNHEALTHY,
          provider,
          error: error.message,
        });
      }
    });

    // Example protected route requiring tenant
    this.app.get('/api/data', requireTenant(), async (req, res) => {
      try {
        const db = req.registry.getRequired('database');
        const cache = req.registry.get('cache:memory') || req.registry.get('cache:redis');

        const tenantId = getTenantId(req);

        // Try to get from cache first
        let data = null;
        if (cache) {
          data = await cache.get(`tenant:${tenantId}:data`);
        }

        // If not in cache, query database
        if (!data) {
          data = await db.queryOne(
            'SELECT * FROM tenant_data WHERE tenant_id = ?',
            [tenantId]
          );

          // Cache the result
          if (data && cache) {
            await cache.set(`tenant:${tenantId}:data`, data, 300); // 5 min TTL
          }
        }

        res.json({
          tenant: req.tenant,
          data,
          cached: !!data,
        });
      } catch (error) {
        console.error('[ExampleService] Error fetching data:', error);
        res.status(500).json({ error: 'Failed to fetch data' });
      }
    });

    // Example: Create data with cache invalidation
    this.app.post('/api/data', requireTenant(), async (req, res) => {
      try {
        const db = req.registry.getRequired('database');
        const cache = req.registry.get('cache:memory') || req.registry.get('cache:redis');

        const tenantId = getTenantId(req);
        const { key, value } = req.body;

        if (!key || !value) {
          return res.status(400).json({ error: 'Key and value required' });
        }

        // Insert into database
        await db.query(
          'INSERT INTO tenant_data (tenant_id, data_key, data_value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE data_value = ?',
          [tenantId, key, value, value]
        );

        // Invalidate cache
        if (cache) {
          await cache.delete(`tenant:${tenantId}:data`);
        }

        res.json({ success: true, key, value });
      } catch (error) {
        console.error('[ExampleService] Error creating data:', error);
        res.status(500).json({ error: 'Failed to create data' });
      }
    });

    // Registry stats endpoint
    this.app.get('/admin/registry', (req, res) => {
      res.json(this.registry.getStats());
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        message: 'API endpoint not found',
        service: this.config.serviceName,
        path: req.originalUrl,
      });
    });

    // Error handler
    this.app.use((error, req, res, next) => {
      console.error(`[${this.config.serviceName}] Error:`, error);
      res.status(500).json({
        message: 'Internal Server Error',
        service: this.config.serviceName,
        error: process.env.NODE_ENV === 'production' ? 'An error occurred' : error.message,
      });
    });
  }

  /**
   * Start the service
   */
  async start() {
    if (!this.initialized) {
      await this.initialize();
    }

    return new Promise((resolve) => {
      this.server = this.app.listen(this.config.port, () => {
        console.log(`[${this.config.serviceName}] Running on port ${this.config.port}`);
        resolve(this.server);
      });
    });
  }

  /**
   * Stop the service
   */
  async stop() {
    console.log(`[${this.config.serviceName}] Shutting down...`);

    if (this.server) {
      await new Promise((resolve) => this.server.close(resolve));
    }

    await this.registry.shutdownAll();
    this.initialized = false;

    console.log(`[${this.config.serviceName}] Stopped`);
  }
}

// Convenience function to get tenant ID from request
function getTenantId(req) {
  return req.tenant?.id || tenantContext.getCurrentTenantId();
}

// Export for use as module
module.exports = { ExampleService, getTenantId };

// If run directly, start the service
if (require.main === module) {
  const service = new ExampleService({
    port: process.env.PORT || 3000,
    serviceName: 'example-service',
  });

  // Handle graceful shutdown
  process.on('SIGTERM', async () => {
    await service.stop();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    await service.stop();
    process.exit(0);
  });

  service.start().catch((error) => {
    console.error('Failed to start service:', error);
    process.exit(1);
  });
}