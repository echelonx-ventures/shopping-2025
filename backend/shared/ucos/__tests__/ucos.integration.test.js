/**
 * UCOS Integration Tests
 *
 * Tests the complete UCOS system integration including all engines,
 * provider registry, and adapter interfaces.
 */

const { createUCOS } = require('../index');

describe('UCOS Integration', () => {
  let ucos;

  beforeAll(() => {
    ucos = createUCOS({
      registerBuiltins: true,
      versioning: { autoSnapshot: false }
    });
  });

  afterAll(async () => {
    await ucos.shutdown();
  });

  describe('Core Engines', () => {
    test('should initialize all core engines', () => {
      expect(ucos.configRegistry).toBeDefined();
      expect(ucos.contextEngine).toBeDefined();
      expect(ucos.ruleEngine).toBeDefined();
      expect(ucos.dependencyEngine).toBeDefined();
      expect(ucos.versioningEngine).toBeDefined();
      expect(ucos.validationEngine).toBeDefined();
      expect(ucos.providerRegistry).toBeDefined();
    });

    test('should have all adapters registered', () => {
      expect(ucos.adapters.payment).toBeDefined();
      expect(ucos.adapters.email).toBeDefined();
      expect(ucos.adapters.sms).toBeDefined();
      expect(ucos.adapters.storage).toBeDefined();
      expect(ucos.adapters.cache).toBeDefined();
      expect(ucos.adapters.search).toBeDefined();
      expect(ucos.adapters.shipping).toBeDefined();
      expect(ucos.adapters.auth).toBeDefined();
      expect(ucos.adapters.analytics).toBeDefined();
    });
  });

  describe('Provider Registry', () => {
    test('should have built-in providers registered', () => {
      const providers = ucos.providerRegistry.listProviders();
      expect(providers.length).toBeGreaterThan(0);

      // Check specific providers
      const stripe = ucos.providerRegistry.getProvider('stripe');
      expect(stripe).toBeDefined();
      expect(stripe.type).toBe('payment');
      expect(stripe.capabilities).toContain('payment');

      const sendgrid = ucos.providerRegistry.getProvider('sendgrid');
      expect(sendgrid).toBeDefined();
      expect(sendgrid.type).toBe('email');
    });

    test('should have default providers set', () => {
      expect(ucos.providerRegistry.getDefaultProvider('payment')?.key).toBe('stripe');
      expect(ucos.providerRegistry.getDefaultProvider('email')?.key).toBe('sendgrid');
      expect(ucos.providerRegistry.getDefaultProvider('sms')?.key).toBe('twilio');
      expect(ucos.providerRegistry.getDefaultProvider('storage')?.key).toBe('s3');
      expect(ucos.providerRegistry.getDefaultProvider('cache')?.key).toBe('redis');
    });

    test('should list providers by capability', () => {
      const paymentProviders = ucos.providerRegistry.getProvidersByCapability('payment');
      expect(paymentProviders.length).toBeGreaterThan(0);
      expect(paymentProviders.some(p => p.key === 'stripe')).toBe(true);
      expect(paymentProviders.some(p => p.key === 'paypal')).toBe(true);
      expect(paymentProviders.some(p => p.key === 'cod')).toBe(true);
    });
  });

  describe('Configuration Registry', () => {
    test('should register and retrieve configuration', async () => {
      const config = {
        apiKey: 'test-key',
        endpoint: 'https://api.example.com'
      };

      await ucos.configRegistry.registerConfig('payment', 'stripe', config, {
        tenantId: 'tenant-1',
        environment: 'test'
      });

      const retrieved = await ucos.configRegistry.getConfig('payment', 'stripe', {
        tenantId: 'tenant-1'
      });

      expect(retrieved).toBeDefined();
      expect(retrieved.config).toEqual(config);
    });

    test('should register schema and validate config', async () => {
      const schema = {
        type: 'object',
        properties: {
          apiKey: { type: 'string', minLength: 10 },
          endpoint: { type: 'string', format: 'uri' }
        },
        required: ['apiKey']
      };

      ucos.configRegistry.registerSchema('payment:stripe', schema);

      // Valid config
      const validResult = await ucos.configRegistry.validateConfig('payment', 'stripe', {
        apiKey: 'valid-api-key-123',
        endpoint: 'https://api.example.com'
      });
      expect(validResult.valid).toBe(true);

      // Invalid config
      const invalidResult = await ucos.configRegistry.validateConfig('payment', 'stripe', {
        apiKey: 'short'
      });
      expect(invalidResult.valid).toBe(false);
    });
  });

  describe('Context Resolution Engine', () => {
    test('should resolve configuration with context', async () => {
      await ucos.configRegistry.registerConfig('payment', 'stripe', {
        apiKey: 'global-key',
        mode: 'global'
      }, { environment: 'all' });

      await ucos.configRegistry.registerConfig('payment', 'stripe', {
        apiKey: 'tenant-specific-key',
        mode: 'tenant'
      }, {
        tenantId: 'tenant-1',
        environment: 'production'
      });

      const resolved = await ucos.contextEngine.resolve({
        dimension: 'payment',
        key: 'stripe',
        tenantId: 'tenant-1',
        environment: 'production'
      });

      expect(resolved.configuration).toBeDefined();
      // Should get tenant-specific config
      expect(resolved.configuration.payment?.config?.mode).toBe('tenant');
    });
  });

  describe('Rule Engine', () => {
    test('should evaluate simple rule', async () => {
      ucos.ruleEngine.registerRule('test:rule1', {
        type: 'feature_flag',
        conditionType: 'expression',
        condition: {
          op: 'eq',
          left: 'context.environment',
          right: 'production'
        }
      });

      const result = await ucos.ruleEngine.evaluateRule('test:rule1', {
        environment: 'production'
      });

      expect(result.result).toBe(true);

      const result2 = await ucos.ruleEngine.evaluateRule('test:rule1', {
        environment: 'development'
      });

      expect(result2.result).toBe(false);
    });

    test('should evaluate composite rule', async () => {
      ucos.ruleEngine.registerRule('test:composite', {
        type: 'access_control',
        conditionType: 'composite',
        condition: {
          operator: 'and',
          conditions: [
            { op: 'eq', left: 'context.userRole', right: 'admin' },
            { op: 'eq', left: 'context.tenantActive', right: true }
          ]
        }
      });

      const result = await ucos.ruleEngine.evaluateRule('test:composite', {
        userRole: 'admin',
        tenantActive: true
      });

      expect(result.result).toBe(true);
    });

    test('should check feature flags', async () => {
      ucos.ruleEngine.registerRule('flag:new-checkout', {
        type: 'feature_flag',
        conditionType: 'expression',
        condition: {
          op: 'and',
          args: [
            { op: 'eq', left: 'context.tenantTier', right: 'premium' },
            { op: 'eq', left: 'context.featureEnabled', right: true }
          ]
        }
      });

      const result = await ucos.ruleEngine.checkFeatureFlag('new-checkout', {
        tenantTier: 'premium',
        featureEnabled: true
      });

      expect(result.enabled).toBe(true);
    });
  });

  describe('Dependency Engine', () => {
    test('should register provider dependencies', () => {
      ucos.dependencyEngine.registerProvider('test-provider', {
        type: 'payment',
        name: 'Test Provider',
        capabilities: ['payment'],
        dependencies: ['cache', 'storage']
      });

      ucos.dependencyEngine.registerDependency('test-provider', {
        dependsOn: [
          { key: 'cache', type: 'hard', required: true },
          { key: 'storage', type: 'hard', required: true }
        ]
      });

      const chain = ucos.dependencyEngine.getDependencyChain('test-provider');
      expect(chain.chain.length).toBe(2);
    });

    test('should check compatibility', async () => {
      ucos.dependencyEngine.registerProvider('payment-provider', {
        type: 'payment',
        capabilities: ['payment'],
        metadata: {
          environments: ['production', 'staging']
        }
      });

      const result = await ucos.dependencyEngine.checkCompatibility('payment-provider', {
        environment: 'production'
      });

      expect(result.compatible).toBe(true);
    });
  });

  describe('Versioning Engine', () => {
    test('should create and manage versions', () => {
      const v1 = ucos.versioningEngine.createVersion('payment', 'stripe', {
        apiKey: 'v1-key'
      }, { message: 'Version 1' });

      expect(v1.version).toBe(1);

      const v2 = ucos.versioningEngine.createVersion('payment', 'stripe', {
        apiKey: 'v2-key'
      }, { message: 'Version 2' });

      expect(v2.version).toBe(2);

      const versions = ucos.versioningEngine.getVersions('payment', 'stripe');
      expect(versions.length).toBe(2);
    });

    test('should activate and rollback versions', () => {
      ucos.versioningEngine.createVersion('test', 'config', { value: 'v1' });
      ucos.versioningEngine.createVersion('test', 'config', { value: 'v2' });

      ucos.versioningEngine.activateVersion('test', 'config', 1);

      const active = ucos.versioningEngine.getVersion('test', 'config', 'active');
      expect(active.config.value).toBe('v1');

      const rollback = ucos.versioningEngine.rollback('test', 'config', 2, {
        rolledBackBy: 'test-user'
      });

      expect(rollback.newVersion).toBe(3);
      const newActive = ucos.versioningEngine.getVersion('test', 'config', 'active');
      expect(newActive.config.value).toBe('v2');
    });

    test('should create and restore snapshots', async () => {
      await ucos.configRegistry.registerConfig('payment', 'stripe', { key: 'v1' });
      await ucos.configRegistry.registerConfig('email', 'sendgrid', { key: 'v1' });

      const snapshot = ucos.versioningEngine.createSnapshot({ name: 'Test snapshot' });
      expect(snapshot.versions.payment).toBeDefined();
      expect(snapshot.versions.email).toBeDefined();

      // Modify configs
      await ucos.configRegistry.registerConfig('payment', 'stripe', { key: 'v2' });

      // Restore
      const restore = ucos.versioningEngine.restoreSnapshot(snapshot.snapshotId);
      // Should restore at least the two we care about (payment:stripe and email:sendgrid)
      expect(restore.restored.length).toBeGreaterThanOrEqual(2);
      const restoredPayment = restore.restored.find(r => r.dimension === 'payment' && r.key === 'stripe');
      const restoredEmail = restore.restored.find(r => r.dimension === 'email' && r.key === 'sendgrid');
      expect(restoredPayment).toBeDefined();
      expect(restoredEmail).toBeDefined();
    });
  });

  describe('Validation Engine', () => {
    test('should validate configuration against schema', async () => {
      const schema = {
        type: 'object',
        properties: {
          apiKey: { type: 'string', minLength: 20 },
          endpoint: { type: 'string', format: 'uri' },
          timeout: { type: 'number', minimum: 1000 }
        },
        required: ['apiKey', 'endpoint']
      };

      ucos.validationEngine.registerSchema('test:provider', schema);

      const validResult = await ucos.validationEngine.validate('test:provider', {
        apiKey: 'valid-api-key-1234567890',
        endpoint: 'https://api.example.com',
        timeout: 5000
      });

      expect(validResult.valid).toBe(true);

      const invalidResult = await ucos.validationEngine.validate('test:provider', {
        apiKey: 'short',
        endpoint: 'not-a-url'
      });

      expect(invalidResult.valid).toBe(false);
      expect(invalidResult.errors.length).toBeGreaterThan(0);
    });

    test('should use built-in validators', async () => {
      const schema = {
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email' },
          url: { type: 'string', format: 'url' },
          country: { type: 'string', format: 'countryCode' },
          currency: { type: 'string', format: 'currencyCode' }
        }
      };

      ucos.validationEngine.registerSchema('test:formats', schema);

      const result = await ucos.validationEngine.validate('test:formats', {
        email: 'test@example.com',
        url: 'https://example.com',
        country: 'US',
        currency: 'USD'
      });

      expect(result.valid).toBe(true);
    });
  });

  describe('Encryption Utilities', () => {
    test('should encrypt and decrypt secrets', () => {
      const secret = 'sk_test_1234567890abcdef';
      const encrypted = ucos.encrypt(secret);
      const decrypted = ucos.decrypt(encrypted);

      expect(encrypted).not.toBe(secret);
      expect(decrypted).toBe(secret);
    });

    test('should produce different ciphertext each time', () => {
      const secret = 'test-secret';
      const encrypted1 = ucos.encrypt(secret);
      const encrypted2 = ucos.encrypt(secret);

      expect(encrypted1).not.toBe(encrypted2);
      expect(ucos.decrypt(encrypted1)).toBe(secret);
      expect(ucos.decrypt(encrypted2)).toBe(secret);
    });
  });

  describe('Export/Import', () => {
    test('should export and import complete state', async () => {
      // Add some data
      await ucos.configRegistry.registerConfig('test', 'config1', { value: 'test' });
      ucos.ruleEngine.registerRule('test:rule', { condition: true });
      ucos.versioningEngine.createVersion('test', 'config1', { value: 'test' });

      // Export
      const exported = ucos.export();
      expect(exported.configRegistry).toBeDefined();
      expect(exported.ruleEngine).toBeDefined();
      expect(exported.versioningEngine).toBeDefined();

      // Create new UCOS instance and import
      const ucos2 = createUCOS({ registerBuiltins: false });
      await ucos2.import(exported);

      // Verify imported data
      const config = await ucos2.configRegistry.getConfig('test', 'config1');
      expect(config.config.value).toBe('test');

      const rule = ucos2.ruleEngine.rules.get('test:rule');
      expect(rule).toBeDefined();
    });
  });

  describe('Health Check', () => {
    test('should return health status for all engines', async () => {
      const health = await ucos.healthCheck();

      expect(health.status).toBe('healthy');
      expect(health.engines).toBeDefined();
      expect(health.providers).toBeDefined();
      expect(health.timestamp).toBeDefined();
    });
  });

  describe('End-to-End Flow', () => {
    test('should support complete provider configuration flow', async () => {
      // 1. Register a new provider
      ucos.providerRegistry.registerProvider('custom-payment', {
        name: 'Custom Payment',
        type: 'payment',
        category: 'payment',
        adapter: 'custom',
        capabilities: ['payment', 'refund'],
        configSchema: {
          type: 'object',
          properties: {
            apiKey: { type: 'string' },
            merchantId: { type: 'string' }
          },
          required: ['apiKey', 'merchantId']
        }
      });

      // 2. Register adapter (mock)
      class CustomPaymentAdapter extends ucos.adapters.payment.PaymentAdapter {
        async initialize(config) {
          this.config = config;
        }
        async createPayment(params) {
          return { id: 'custom-' + Date.now(), status: 'created' };
        }
        async healthCheck() { return { status: 'healthy' }; }
      }

      ucos.providerRegistry.registerAdapter('custom', CustomPaymentAdapter);

      // 3. Validate configuration
      const validation = ucos.providerRegistry.validateConfig('custom-payment', {
        apiKey: 'test-key-123',
        merchantId: 'merchant-456'
      });
      expect(validation.valid).toBe(true);

      // 4. Create version
      const version = ucos.versioningEngine.createVersion('providers', 'custom-payment', {
        apiKey: 'test-key-123',
        merchantId: 'merchant-456'
      });
      expect(version.version).toBe(1);

      // 5. Set as default for capability
      ucos.providerRegistry.setDefaultProvider('payment', 'custom-payment');
      expect(ucos.providerRegistry.getDefaultProvider('payment')?.key).toBe('custom-payment');

      // 6. Resolve with context
      const resolved = await ucos.contextEngine.resolve({
        dimension: 'providers',
        key: 'custom-payment',
        tenantId: 'tenant-1'
      });
      expect(resolved.configuration).toBeDefined();
    });
  });
});