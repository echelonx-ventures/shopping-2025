/**
 * ProviderRegistry Tests
 * Tests the ProviderRegistry, ProviderFactory, Health Checks, and Tenant Resolution
 */

const {
  ProviderRegistry: ProviderRegistryInstance,
  ProviderFactory: ProviderFactoryInstance,
  ProviderInterface,
  MySQLProvider,
  MemoryCacheProvider,
  HealthCheckManager,
  HealthStatus,
  HealthCheckResult,
  tenantContext,
  createTenantResolver,
  requireTenant,
  validateTenantAccess,
  getTenantId,
  getTenant,
  resolveFromSubdomain,
} = require('../index');

// The classes are attached as properties on the singleton instances
const ProviderRegistryClass = ProviderRegistryInstance.ProviderRegistry;
const ProviderFactoryClass = ProviderFactoryInstance.ProviderFactory;

// Mock Express request/response for testing
const mockRequest = (overrides = {}) => ({
  headers: {},
  hostname: 'localhost',
  query: {},
  user: null,
  path: '/',
  protocol: 'http',
  get: (header) => overrides.headers?.[header.toLowerCase()],
  ...overrides,
});

const mockResponse = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
    redirect(url) { this.body = { redirect: url }; return this; },
  };
  return res;
};

const mockNext = jest.fn();

// Helper to get a fresh ProviderRegistry instance for testing
function createTestRegistry() {
  // Reset the singleton
  ProviderRegistryClass.instance = null;
  // Create new instance using the class constructor
  const registry = new ProviderRegistryClass();
  // The constructor sets itself as instance, but we need to ensure it's the exported one
  ProviderRegistryInstance.providers = registry.providers;
  ProviderRegistryInstance.providerConfigs = registry.providerConfigs;
  ProviderRegistryInstance.initialized = registry.initialized;
  ProviderRegistryInstance.initializationOrder = registry.initializationOrder;
  ProviderRegistryInstance.shutdownOrder = registry.shutdownOrder;
  return registry;
}

describe('ProviderRegistry', () => {
  let registry;

  beforeEach(() => {
    // Create a fresh registry for each test
    registry = createTestRegistry();
  });

  afterEach(async () => {
    await registry.shutdownAll();
  });

  describe('Registration', () => {
    it('should register a provider instance', () => {
      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      const provider = new TestProvider();
      registry.register('test', provider);

      expect(registry.has('test')).toBe(true);
      expect(registry.get('test')).toBe(provider);
      expect(registry.getProviderNames()).toContain('test');
    });

    it('should register a provider class for lazy initialization', () => {
      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      registry.registerClass('test', TestProvider);

      // registerClass stores in providerConfigs, not providers, so has() should be false before initializeAll
      expect(registry.has('test')).toBe(false);
      // getProviderNames() returns only initialized providers, check providerConfigs for registered classes
      expect(registry.providerConfigs.has('test')).toBe(true);
    });

    it('should throw when getting non-existent provider', () => {
      expect(() => registry.getRequired('nonexistent')).toThrow('not found');
    });

    it('should return null for non-existent provider with get()', () => {
      expect(registry.get('nonexistent')).toBeNull();
    });
  });

  describe('Initialization', () => {
    it('should initialize all registered providers', async () => {
      let initCount = 0;

      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() { initCount++; }
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      registry.registerClass('provider1', TestProvider);
      registry.registerClass('provider2', TestProvider);

      await registry.initializeAll();

      expect(initCount).toBe(2);
      expect(registry.initialized).toBe(true);
      expect(registry.has('provider1')).toBe(true);
      expect(registry.has('provider2')).toBe(true);
    });

    it('should not re-initialize if already initialized', async () => {
      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      registry.registerClass('test', TestProvider);
      await registry.initializeAll();
      await registry.initializeAll(); // Should not throw or re-init

      expect(registry.initialized).toBe(true);
    });
  });

  describe('Health Checks', () => {
    it('should run health checks on all providers', async () => {
      class HealthyProvider extends ProviderInterface {
        getProviderName() { return 'healthy'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy', provider: 'healthy' }; }
        async shutdown() {}
      }

      class UnhealthyProvider extends ProviderInterface {
        getProviderName() { return 'unhealthy'; }
        async initialize() {}
        async healthCheck() { return { status: 'unhealthy', provider: 'unhealthy', error: 'Failed' }; }
        async shutdown() {}
      }

      registry.register('healthy', new HealthyProvider());
      registry.register('unhealthy', new UnhealthyProvider());

      const health = await registry.healthCheckAll();

      expect(health.status).toBe('unhealthy');
      expect(health.providers.healthy.status).toBe('healthy');
      expect(health.providers.unhealthy.status).toBe('unhealthy');
    });

    it('should handle health check errors gracefully', async () => {
      class ErrorProvider extends ProviderInterface {
        getProviderName() { return 'error'; }
        async initialize() {}
        async healthCheck() { throw new Error('Health check failed'); }
        async shutdown() {}
      }

      registry.register('error', new ErrorProvider());

      const health = await registry.healthCheckAll();

      expect(health.status).toBe('unhealthy');
      expect(health.providers.error.status).toBe('unhealthy');
      expect(health.providers.error.error).toBe('Health check failed');
    });
  });

  describe('Shutdown', () => {
    it('should shutdown all providers in reverse order', async () => {
      const shutdownOrder = [];

      class TestProvider extends ProviderInterface {
        constructor(name) {
          super();
          this.name = name;
        }
        getProviderName() { return this.name; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() { shutdownOrder.push(this.name); }
      }

      registry.register('first', new TestProvider('first'));
      registry.register('second', new TestProvider('second'));
      registry.register('third', new TestProvider('third'));

      await registry.initializeAll();
      await registry.shutdownAll();

      // Should shutdown in reverse order
      expect(shutdownOrder).toEqual(['third', 'second', 'first']);
    });
  });

  describe('Configuration', () => {
    it('should store and retrieve provider configuration', () => {
      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      const provider = new TestProvider();
      registry.register('test', provider, { custom: 'config' });

      expect(registry.getConfig('test')).toEqual({ custom: 'config' });
    });

    it('should update provider configuration', () => {
      class TestProvider extends ProviderInterface {
        getProviderName() { return 'test'; }
        async initialize() {}
        async healthCheck() { return { status: 'healthy' }; }
        async shutdown() {}
      }

      const provider = new TestProvider();
      registry.register('test', provider, { original: true });
      registry.updateConfig('test', { updated: true });

      expect(registry.getConfig('test')).toEqual({ original: true, updated: true });
    });
  });
});

describe('ProviderFactory', () => {
  // ProviderFactory is exported as a singleton instance
  const factory = ProviderFactoryInstance;

  beforeEach(() => {
    // Clear any registered types
    factory.providerTypes.clear();
    factory.defaultConfigs.clear();
    // Re-register built-in providers
    factory._registerBuiltInProviders();
  });

  it('should create MemoryCacheProvider', async () => {
    const provider = await factory.create('cache:memory', { maxSize: 100 });

    expect(provider).toBeInstanceOf(MemoryCacheProvider);
    expect(provider.config.maxSize).toBe(100);
  });

  it('should throw for unknown provider type', async () => {
    await expect(factory.create('unknown:type')).rejects.toThrow('Unknown provider type');
  });

  it('should create multiple providers', async () => {
    const providers = await factory.createMultiple([
      { type: 'cache:memory', name: 'cache1' },
      { type: 'cache:memory', name: 'cache2', config: { maxSize: 200 } },
    ]);

    expect(providers.cache1).toBeInstanceOf(MemoryCacheProvider);
    expect(providers.cache2).toBeInstanceOf(MemoryCacheProvider);
    expect(providers.cache2.config.maxSize).toBe(200);
  });

  it('should create from config object', async () => {
    const providers = await factory.createFromConfig({
      cache1: 'cache:memory',
      cache2: { type: 'cache:memory', maxSize: 300 },
    });

    expect(providers.cache1).toBeInstanceOf(MemoryCacheProvider);
    expect(providers.cache2).toBeInstanceOf(MemoryCacheProvider);
    expect(providers.cache2.config.maxSize).toBe(300);
  });
});

describe('HealthCheckManager', () => {
  let manager;

  beforeEach(() => {
    manager = new HealthCheckManager();
  });

  it('should run registered health checks', async () => {
    manager.register('check1', async () => HealthCheckResult.healthy('check1'));
    manager.register('check2', async () => HealthCheckResult.degraded('check2', { reason: 'slow' }));

    const result = await manager.runAll();

    expect(result.status).toBe(HealthStatus.DEGRADED);
    expect(result.checks.check1.status).toBe(HealthStatus.HEALTHY);
    expect(result.checks.check2.status).toBe(HealthStatus.DEGRADED);
  });

  it('should run global health checks', async () => {
    manager.registerGlobal(async () => HealthCheckResult.healthy('global'));
    manager.register('check1', async () => HealthCheckResult.healthy('check1'));

    const result = await manager.runAll();

    expect(result.status).toBe(HealthStatus.HEALTHY);
    expect(result.checks.global.status).toBe(HealthStatus.HEALTHY);
  });

  it('should handle check errors', async () => {
    manager.register('failing', async () => { throw new Error('Check failed'); });

    const result = await manager.runAll();

    expect(result.status).toBe(HealthStatus.UNHEALTHY);
    expect(result.checks.failing.status).toBe(HealthStatus.UNHEALTHY);
    expect(result.checks.failing.error).toBe('Check failed');
  });

  it('should run specific health check', async () => {
    manager.register('specific', async () => HealthCheckResult.healthy('specific', { detail: 'info' }));

    const result = await manager.run('specific');

    expect(result.component).toBe('specific');
    expect(result.status).toBe(HealthStatus.HEALTHY);
    expect(result.details.detail).toBe('info');
  });

  it('should throw for non-existent check', async () => {
    await expect(manager.run('nonexistent')).rejects.toThrow('not found');
  });
});

describe('HealthCheckResult', () => {
  it('should create healthy result', () => {
    const result = HealthCheckResult.healthy('test', { info: 'data' });

    expect(result.component).toBe('test');
    expect(result.status).toBe(HealthStatus.HEALTHY);
    expect(result.details.info).toBe('data');
  });

  it('should create degraded result', () => {
    const result = HealthCheckResult.degraded('test', { reason: 'slow' });

    expect(result.status).toBe(HealthStatus.DEGRADED);
  });

  it('should create unhealthy result', () => {
    const result = HealthCheckResult.unhealthy('test', { error: 'failed' });

    expect(result.status).toBe(HealthStatus.UNHEALTHY);
  });

  it('should add sub-checks and calculate overall status', () => {
    const result = HealthCheckResult.healthy('parent')
      .addCheck('child1', HealthStatus.HEALTHY)
      .addCheck('child2', HealthStatus.DEGRADED)
      .calculateOverallStatus();

    expect(result.status).toBe(HealthStatus.DEGRADED);
    expect(result.checks).toHaveLength(2);
  });

  it('should serialize to JSON', () => {
    const result = HealthCheckResult.healthy('test', { version: '1.0' });
    const json = result.toJSON();

    expect(json.component).toBe('test');
    expect(json.status).toBe(HealthStatus.HEALTHY);
    expect(json.version).toBe('1.0');
  });
});

describe('TenantContext', () => {
  beforeEach(() => {
    tenantContext.clear();
    tenantContext.setDefaultTenant(null);
  });

  it('should store and retrieve tenant context', async () => {
    const tenant = { id: 'tenant1', name: 'Test Tenant' };

    const result = await tenantContext.runWithTenant(tenant, async () => {
      const current = tenantContext.getCurrentTenant();
      expect(current.id).toBe('tenant1');
      expect(current.name).toBe('Test Tenant');
      return 'success';
    });

    expect(result).toBe('success');
  });

  it('should return default tenant when no context', () => {
    tenantContext.setDefaultTenant({ id: 'default', name: 'Default' });

    const tenant = tenantContext.getCurrentTenant();
    expect(tenant.id).toBe('default');
  });

  it('should get tenant ID and domain', async () => {
    const tenant = { id: 'tenant1', domain: 'tenant1.example.com' };

    await tenantContext.runWithTenant(tenant, () => {
      expect(tenantContext.getCurrentTenantId()).toBe('tenant1');
      expect(tenantContext.getCurrentTenantDomain()).toBe('tenant1.example.com');
    });
  });

  it('should create normalized tenant object', () => {
    const tenant = tenantContext.constructor.createTenant({
      id: 'tenant1',
      name: 'Test',
      domain: 'test.example.com',
    });

    expect(tenant.id).toBe('tenant1');
    expect(tenant.name).toBe('Test');
    expect(tenant.domain).toBe('test.example.com');
    expect(tenant.settings).toEqual({});
    expect(tenant.features).toEqual([]);
  });

  it('should validate tenant', () => {
    expect(tenantContext.constructor.validate({ id: 'tenant1' })).toBe(true);
    expect(tenantContext.constructor.validate({})).toBe(false);
    expect(tenantContext.constructor.validate(null)).toBe(false);
  });
});

describe('TenantResolver', () => {
  beforeEach(() => {
    tenantContext.clear();
    tenantContext.setDefaultTenant(null);
  });

  it('should resolve tenant from header', async () => {
    const resolver = createTenantResolver({
      headerName: 'x-tenant-id',
      throwOnMissing: false,
    });

    const req = mockRequest({
      headers: { 'x-tenant-id': 'tenant123' },
    });
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant.id).toBe('tenant123');
        expect(req.tenant._resolutionMethod).toBe('header');
        resolve();
      });
    });
  });

  it('should resolve tenant from subdomain', async () => {
    const resolver = createTenantResolver({
      useSubdomain: true,
      baseDomain: 'example.com',
      throwOnMissing: false,
    });

    const req = mockRequest({
      hostname: 'tenant1.example.com',
    });
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant.id).toBe('tenant1');
        expect(req.tenant.subdomain).toBe('tenant1');
        expect(req.tenant._resolutionMethod).toBe('subdomain');
        resolve();
      });
    });
  });

  it('should not resolve main domain as tenant', async () => {
    const resolver = createTenantResolver({
      useSubdomain: true,
      baseDomain: 'example.com',
      throwOnMissing: false,
    });

    const req = mockRequest({
      hostname: 'example.com',
    });
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant).toBeNull();
        resolve();
      });
    });
  });

  it('should resolve tenant from JWT user', async () => {
    const resolver = createTenantResolver({
      jwtClaim: 'tenant_id',
      throwOnMissing: false,
    });

    const req = mockRequest({
      user: { tenant_id: 'jwt-tenant', user_id: 123 },
    });
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant.id).toBe('jwt-tenant');
        expect(req.tenant._resolutionMethod).toBe('jwt');
        resolve();
      });
    });
  });

  it('should use default tenant when configured', async () => {
    const resolver = createTenantResolver({
      defaultTenant: { id: 'default', name: 'Default' },
      throwOnMissing: false,
    });

    const req = mockRequest({});
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant.id).toBe('default');
        expect(req.tenant._resolutionMethod).toBe('default');
        resolve();
      });
    });
  });

  it('should skip configured paths', async () => {
    const resolver = createTenantResolver({
      skipPaths: ['/health', '/metrics'],
      throwOnMissing: true, // Would throw if not skipped
    });

    const req = mockRequest({ path: '/health' });
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(req.tenant).toBeUndefined(); // Not set for skipped paths
        resolve();
      });
    });
  });

  it('should throw when tenant required but missing', async () => {
    const resolver = createTenantResolver({
      throwOnMissing: true,
      missingTenantStatus: 400,
    });

    const req = mockRequest({});
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        // Should not call next
      });

      // Check response
      setImmediate(() => {
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe('Tenant context required');
        resolve();
      });
    });
  });

  it('should support custom resolver', async () => {
    const customResolver = jest.fn().mockResolvedValue({ id: 'custom', name: 'Custom' });

    const resolver = createTenantResolver({
      customResolver,
      throwOnMissing: false,
    });

    const req = mockRequest({});
    const res = mockResponse();

    await new Promise((resolve) => {
      resolver(req, res, () => {
        expect(customResolver).toHaveBeenCalledWith(req);
        expect(req.tenant.id).toBe('custom');
        expect(req.tenant._resolutionMethod).toBe('custom');
        resolve();
      });
    });
  });
});

describe('requireTenant middleware', () => {
  beforeEach(() => {
    tenantContext.clear();
    tenantContext.setDefaultTenant(null);
  });

  it('should pass when tenant exists', () => {
    const middleware = requireTenant();

    const req = mockRequest({ tenant: { id: 'tenant1' } });
    const res = mockResponse();

    middleware(req, res, () => {
      expect(res.statusCode).toBe(200);
    });
  });

  it('should pass when tenant in context', () => {
    const middleware = requireTenant();

    // Set tenant in context
    tenantContext.runWithTenant({ id: 'context-tenant' }, () => {
      const req = mockRequest({});
      const res = mockResponse();

      middleware(req, res, () => {
        expect(res.statusCode).toBe(200);
      });
    });
  });

  it('should return 400 when no tenant', () => {
    const middleware = requireTenant({ statusCode: 400, message: 'Custom message' });

    const req = mockRequest({});
    const res = mockResponse();

    middleware(req, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Custom message');
  });
});