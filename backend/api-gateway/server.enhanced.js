/**
 * API Gateway Service for EasyShop Platform - Enhanced with Shared Components
 *
 * This enhanced version demonstrates usage of:
 * - ProviderRegistry for managing service providers
 * - HealthCheckManager for comprehensive health monitoring
 * - TenantResolver for multi-tenant support
 * - Cache providers for response caching
 *
 * Domain: api.easyshop.echelonxventures.org
 */

const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Import shared components
const {
  ProviderRegistry,
  ProviderFactory,
  MemoryCacheProvider,
  RedisCacheProvider,
  HealthCheckManager,
  HealthStatus,
  createTenantResolver,
  requireTenant,
  tenantContext,
} = require('@easyshop/shared');

const app = express();
const PORT = process.env.PORT || 8080;

// ============================================
// SHARED COMPONENTS INITIALIZATION
// ============================================

// Initialize Provider Registry
const registry = ProviderRegistry.getInstance();

// Initialize Health Check Manager
const healthManager = new HealthCheckManager();

// Initialize Provider Factory
const factory = ProviderFactory;

// ============================================
// REGISTER PROVIDERS
// ============================================

// Register cache providers
registry.registerClass('cache:memory', MemoryCacheProvider, {
  maxSize: 5000,
  defaultTtl: 300, // 5 minutes
  enableStats: true,
});

if (process.env.REDIS_HOST) {
  registry.registerClass('cache:redis', RedisCacheProvider, {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB) || 0,
  });
}

// ============================================
// SETUP HEALTH CHECKS
// ============================================

// Global health check - checks all registered providers
healthManager.registerGlobal(async () => {
  const registryHealth = await registry.healthCheckAll();
  return {
    component: 'registry',
    ...registryHealth,
  };
});

// Memory cache health check
healthManager.register('cache:memory', async () => {
  const cache = registry.get('cache:memory');
  if (!cache) {
    return { component: 'cache:memory', status: HealthStatus.UNHEALTHY, error: 'Not initialized' };
  }
  return await cache.healthCheck();
});

// Redis cache health check (if available)
healthManager.register('cache:redis', async () => {
  const cache = registry.get('cache:redis');
  if (!cache) {
    return { component: 'cache:redis', status: HealthStatus.HEALTHY, details: { message: 'Not configured' } };
  }
  return await cache.healthCheck();
});

// ============================================
// MIDDLEWARE SETUP
// ============================================

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for API gateway
}));

// Enable CORS for specified origins
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      'https://easyshop.echelonxventures.org',
      'https://www.easyshop.echelonxventures.org',
      'https://api.easyshop.echelonxventures.org',
      'http://localhost:3000',
      'http://localhost:3001',
      'capacitor://localhost',
      'ionic://localhost'
    ];

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // Unlisted origin: send no CORS headers (browsers then block cross-site
      // reads) instead of failing the request, so same-origin requests still work
      callback(null, false);
    }
  },
  credentials: true
};
app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Parse JSON bodies with size limit
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// Tenant resolution middleware
app.use(createTenantResolver({
  headerName: 'x-tenant-id',
  headerDomain: 'x-tenant-domain',
  useSubdomain: true,
  baseDomain: process.env.BASE_DOMAIN || 'easyshop.echelonxventures.org',
  jwtClaim: 'tenant_id',
  jwtDomainClaim: 'tenant_domain',
  skipPaths: ['/health', '/health/detailed', '/health/:provider', '/favicon.ico', '/'],
  defaultTenant: {
    id: 'default',
    name: 'Default Tenant',
    domain: 'easyshop.echelonxventures.org',
  },
  throwOnMissing: false,
}));

// Make registry and health manager available in request
app.use((req, res, next) => {
  req.registry = registry;
  req.healthManager = healthManager;
  next();
});

// JWT validation middleware
const validateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    // Not all requests require authentication
    return next();
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key', (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
};

// ============================================
// SERVICE ENDPOINTS CONFIGURATION
// ============================================

const SERVICES = {
  user: process.env.USER_SERVICE_URL || 'http://localhost:3001',
  product: process.env.PRODUCT_SERVICE_URL || 'http://localhost:3002',
  order: process.env.ORDER_SERVICE_URL || 'http://localhost:3003',
  payment: process.env.PAYMENT_SERVICE_URL || 'http://localhost:3004',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3005',
  admin: process.env.ADMIN_CONFIG_SERVICE_URL || 'http://localhost:3006',
  reviews: process.env.REVIEWS_SERVICE_URL || 'http://localhost:3007',
  currency: process.env.CURRENCY_SERVICE_URL || 'http://localhost:3008',
  language: process.env.LANGUAGE_SERVICE_URL || 'http://localhost:3009',
  loyalty: process.env.LOYALTY_SERVICE_URL || 'http://localhost:3010',
  ai: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  adminSeller: process.env.ADMIN_SELLER_SERVICE_URL || 'http://localhost:3011'
};

// Create proxy middlewares for each service
const createServiceProxy = (serviceName, target, pathPrefix) => {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: {
      [`^/api/${serviceName}`]: '/',
    },
    onProxyReq: (proxyReq, req, res) => {
      proxyReq.setHeader('x-forwarded-host', req.headers.host);
      proxyReq.setHeader('x-forwarded-for', req.connection?.remoteAddress || req.ip);
      // Forward tenant context
      if (req.tenant) {
        proxyReq.setHeader('x-tenant-id', req.tenant.id);
        if (req.tenant.domain) {
          proxyReq.setHeader('x-tenant-domain', req.tenant.domain);
        }
      }
      // Forward user context
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.user_id);
        proxyReq.setHeader('x-user-type', req.user.user_type);
      }
    },
    onProxyRes: (proxyRes, req, res) => {
      // Add security headers to responses
      proxyRes.headers['X-Frame-Options'] = 'DENY';
      proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
      proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
    },
    onError: (err, req, res) => {
      console.error(`[API Gateway] Proxy error for ${serviceName}:`, err.message);
      if (!res.headersSent) {
        res.status(502).json({
          message: 'Bad Gateway',
          service: serviceName,
          error: process.env.NODE_ENV === 'production' ? 'Service temporarily unavailable' : err.message,
        });
      }
    },
  });
};

// Register all service proxies
Object.entries(SERVICES).forEach(([serviceName, target]) => {
  const proxy = createServiceProxy(serviceName, target, `/api/${serviceName}`);
  app.use(`/api/${serviceName}`, proxy);
});

// ============================================
// ROUTES
// ============================================

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'EasyShop API Gateway - AI-Powered E-Commerce Platform',
    domain: 'api.easyshop.echelonxventures.org',
    services: Object.keys(SERVICES),
    status: 'healthy',
    timestamp: new Date().toISOString(),
    tenant: req.tenant ? { id: req.tenant.id, name: req.tenant.name } : null,
  });
});

// Basic health check (lightweight)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'API Gateway Healthy',
    domain: 'api.easyshop.echelonxventures.org',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    tenant: req.tenant ? { id: req.tenant.id } : null,
  });
});

// Detailed health check with all providers
app.get('/health/detailed', async (req, res) => {
  try {
    const health = await healthManager.runAll({ request: req });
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
app.get('/health/:provider', async (req, res) => {
  const { provider } = req.params;
  try {
    const health = await registry.healthCheck(provider);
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

// Registry stats endpoint (admin only)
app.get('/admin/registry', validateJWT, requireTenant(), async (req, res) => {
  // Check admin access
  if (req.user?.user_type !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  res.json(registry.getStats());
});

// Cache stats endpoint (admin only)
app.get('/admin/cache/stats', validateJWT, requireTenant(), async (req, res) => {
  if (req.user?.user_type !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  const memoryCache = registry.get('cache:memory');
  const redisCache = registry.get('cache:redis');

  res.json({
    memory: memoryCache ? memoryCache.getStats() : null,
    redis: redisCache ? await redisCache.healthCheck() : null,
  });
});

// Favicon handler
app.get('/favicon.ico', (req, res) => {
  res.status(204); // No content
});

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    message: 'API endpoint not found',
    domain: 'api.easyshop.echelonxventures.org',
    available_services: Object.keys(SERVICES),
    path: req.path,
    tenant: req.tenant ? req.tenant.id : null,
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('API Gateway Error:', error);
  res.status(500).json({
    message: 'Internal Server Error',
    domain: 'api.easyshop.echelonxventures.org',
    error: process.env.NODE_ENV === 'production' ? 'An error occurred' : error.message,
  });
});

// ============================================
// INITIALIZATION & STARTUP
// ============================================

async function initialize() {
  console.log('[API Gateway] Initializing shared components...');

  try {
    // Initialize all providers
    await registry.initializeAll({
      serviceName: 'api-gateway',
    });

    console.log('[API Gateway] All providers initialized');
    console.log('[API Gateway] Registered providers:', registry.getProviderNames().join(', '));
  } catch (error) {
    console.error('[API Gateway] Initialization failed:', error);
    throw error;
  }
}

// Graceful shutdown
async function shutdown() {
  console.log('[API Gateway] Shutting down...');
  await registry.shutdownAll();
  console.log('[API Gateway] Shutdown complete');
}

// Handle shutdown signals
process.on('SIGTERM', async () => {
  await shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await shutdown();
  process.exit(0);
});

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  initialize()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`API Gateway is running on port ${PORT}`);
        console.log(`Domain: https://api.easyshop.echelonxventures.org`);
        console.log(`Available services: ${Object.keys(SERVICES).join(', ')}`);
      });
    })
    .catch((error) => {
      console.error('Failed to start API Gateway:', error);
      process.exit(1);
    });
}

module.exports = app;