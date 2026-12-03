/**
 * UCOS Provider Adapter Tests
 *
 * Tests for all provider adapter implementations.
 */

const { createUCOS } = require('../index');

describe('UCOS Provider Adapters', () => {
  let ucos;

  beforeAll(() => {
    ucos = createUCOS({ registerBuiltins: false });
  });

  afterAll(async () => {
    await ucos.shutdown();
  });

  describe('Payment Adapters', () => {
    test('should have all payment adapter classes', () => {
      expect(ucos.adapters.payment.PaymentAdapter).toBeDefined();
      expect(ucos.adapters.payment.StripePaymentAdapter).toBeDefined();
      expect(ucos.adapters.payment.PayPalPaymentAdapter).toBeDefined();
      expect(ucos.adapters.payment.RazorpayPaymentAdapter).toBeDefined();
      expect(ucos.adapters.payment.CODPaymentAdapter).toBeDefined();
      expect(ucos.adapters.payment.BankTransferPaymentAdapter).toBeDefined();
    });

    test('should instantiate COD adapter', async () => {
      const adapter = new ucos.adapters.payment.CODPaymentAdapter();
      await adapter.initialize({});

      const result = await adapter.createPayment({
        amount: 10000,
        currency: 'USD'
      });

      expect(result.id).toMatch(/^cod_/);
      expect(result.status).toBe('pending');
      expect(result.method).toBe('cash_on_delivery');

      const health = await adapter.healthCheck();
      expect(health.status).toBe('healthy');
    });

    test('should instantiate Bank Transfer adapter', async () => {
      const adapter = new ucos.adapters.payment.BankTransferPaymentAdapter();
      await adapter.initialize({
        bankDetails: {
          accountName: 'Test Corp',
          accountNumber: '1234567890',
          routingNumber: '123456789'
        }
      });

      const result = await adapter.createPayment({
        amount: 50000,
        currency: 'USD'
      });

      expect(result.id).toMatch(/^bt_/);
      expect(result.reference).toMatch(/^REF/);
      expect(result.bankDetails).toBeDefined();
    });
  });

  describe('Email Adapters', () => {
    test('should have all email adapter classes', () => {
      expect(ucos.adapters.email.EmailAdapter).toBeDefined();
      expect(ucos.adapters.email.SendGridEmailAdapter).toBeDefined();
      expect(ucos.adapters.email.SesEmailAdapter).toBeDefined();
      expect(ucos.adapters.email.MailgunEmailAdapter).toBeDefined();
      expect(ucos.adapters.email.SMTPEmailAdapter).toBeDefined();
      expect(ucos.adapters.email.PostmarkEmailAdapter).toBeDefined();
    });

    test('should have proper interface methods', () => {
      const adapter = new ucos.adapters.email.EmailAdapter();

      expect(typeof adapter.sendEmail).toBe('function');
      expect(typeof adapter.sendBulkEmail).toBe('function');
      expect(typeof adapter.sendTemplateEmail).toBe('function');
      expect(typeof adapter.getEmailStatus).toBe('function');
      expect(typeof adapter.manageSuppression).toBe('function');
      expect(typeof adapter.validateEmail).toBe('function');
    });
  });

  describe('SMS Adapters', () => {
    test('should have all SMS adapter classes', () => {
      expect(ucos.adapters.sms.SMSAdapter).toBeDefined();
      expect(ucos.adapters.sms.TwilioSMSAdapter).toBeDefined();
      expect(ucos.adapters.sms.VonageSMSAdapter).toBeDefined();
      expect(ucos.adapters.sms.PlivoSMSAdapter).toBeDefined();
      expect(ucos.adapters.sms.SinchSMSAdapter).toBeDefined();
      expect(ucos.adapters.sms.GenericHTTPSMSAdapter).toBeDefined();
    });

    test('should format phone numbers to E.164', () => {
      const adapter = new ucos.adapters.sms.TwilioSMSAdapter();

      expect(adapter._formatPhoneNumber('5551234567')).toBe('+5551234567');
      expect(adapter._formatPhoneNumber('+15551234567')).toBe('+15551234567');
      expect(adapter._formatPhoneNumber('(555) 123-4567')).toBe('+5551234567');
    });
  });

  describe('Storage Adapters', () => {
    test('should have all storage adapter classes', () => {
      expect(ucos.adapters.storage.StorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.S3StorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.R2StorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.CloudinaryStorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.LocalStorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.AzureBlobStorageAdapter).toBeDefined();
      expect(ucos.adapters.storage.GCSStorageAdapter).toBeDefined();
    });

    test('should generate unique keys', () => {
      const adapter = new ucos.adapters.storage.StorageAdapter();

      const key1 = adapter._generateKey('test-');
      const key2 = adapter._generateKey('test-');

      expect(key1).toMatch(/^test-/);
      expect(key1).not.toBe(key2);
      expect(key1.length).toBeGreaterThan(30);
    });
  });

  describe('Cache Adapters', () => {
    test('should have all cache adapter classes', () => {
      expect(ucos.adapters.cache.CacheAdapter).toBeDefined();
      expect(ucos.adapters.cache.RedisCacheAdapter).toBeDefined();
      expect(ucos.adapters.cache.ValkeyCacheAdapter).toBeDefined();
      expect(ucos.adapters.cache.MemoryCacheAdapter).toBeDefined();
      expect(ucos.adapters.cache.MemcachedCacheAdapter).toBeDefined();
      expect(ucos.adapters.cache.RedisClusterCacheAdapter).toBeDefined();
    });

    test('MemoryCacheAdapter should store and retrieve values', async () => {
      const adapter = new ucos.adapters.cache.MemoryCacheAdapter();
      await adapter.initialize({ maxSize: 100, defaultTtl: 60 });

      await adapter.set('test-key', { value: 'test-data' }, 10);
      const result = await adapter.get('test-key');

      expect(result).toEqual({ value: 'test-data' });

      const has = await adapter.has('test-key');
      expect(has).toBe(true);

      await adapter.delete('test-key');
      const afterDelete = await adapter.get('test-key');
      expect(afterDelete).toBeNull();
    });

    test('MemoryCacheAdapter should handle TTL expiration', async () => {
      const adapter = new ucos.adapters.cache.MemoryCacheAdapter();
      await adapter.initialize({ maxSize: 100, defaultTtl: 1 }); // 1 second TTL

      await adapter.set('ttl-key', 'ttl-value', 1); // 1 second

      // Immediately should exist
      expect(await adapter.get('ttl-key')).toBe('ttl-value');

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Should be expired
      expect(await adapter.get('ttl-key')).toBeNull();
    });

    test('MemoryCacheAdapter should track stats', async () => {
      const adapter = new ucos.adapters.cache.MemoryCacheAdapter();
      await adapter.initialize({ maxSize: 100 });

      await adapter.set('key1', 'value1');
      await adapter.get('key1'); // hit
      await adapter.get('key2'); // miss

      const stats = adapter.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.sets).toBe(1);
    });
  });

  describe('Search Adapters', () => {
    test('should have all search adapter classes', () => {
      expect(ucos.adapters.search.SearchAdapter).toBeDefined();
      expect(ucos.adapters.search.ElasticsearchSearchAdapter).toBeDefined();
      expect(ucos.adapters.search.MeilisearchSearchAdapter).toBeDefined();
      expect(ucos.adapters.search.DatabaseSearchAdapter).toBeDefined();
      expect(ucos.adapters.search.AlgoliaSearchAdapter).toBeDefined();
    });
  });

  describe('Shipping Adapters', () => {
    test('should have all shipping adapter classes', () => {
      expect(ucos.adapters.shipping.ShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.FedExShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.UPSShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.DHLShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.USPSShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.LocalShippingAdapter).toBeDefined();
      expect(ucos.adapters.shipping.ShippoShippingAdapter).toBeDefined();
    });

    test('should normalize addresses', () => {
      const adapter = new ucos.adapters.shipping.ShippingAdapter();

      const normalized = adapter._normalizeAddress({
        name: 'John Doe',
        street1: '123 Main St',
        city: 'New York',
        state: 'NY',
        postalCode: '10001',
        country: 'us',
        phone: '+15551234567'
      });

      expect(normalized.country).toBe('US');
      expect(normalized.name).toBe('John Doe');
      expect(normalized.residential).toBe(false);
    });

    test('LocalShippingAdapter should calculate distance', async () => {
      const adapter = new ucos.adapters.shipping.LocalShippingAdapter();
      await adapter.initialize({ maxDistance: 50, baseFee: 500, perKmFee: 20 });

      const distance = adapter._calculateDistance(
        { postalCode: '10001' },
        { postalCode: '20001' }
      );

      expect(typeof distance).toBe('number');
      expect(distance).toBeGreaterThan(0);
    });
  });

  describe('Auth Adapters', () => {
    test('should have all auth adapter classes', () => {
      expect(ucos.adapters.auth.AuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.GoogleAuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.FacebookAuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.AppleAuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.GitHubAuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.OIDCAuthAdapter).toBeDefined();
      expect(ucos.adapters.auth.JWTAuthAdapter).toBeDefined();
    });

    test('should generate PKCE challenge', () => {
      const adapter = new ucos.adapters.auth.AuthAdapter();
      const { codeVerifier, codeChallenge } = adapter._generatePKCE();

      expect(codeVerifier).toBeDefined();
      expect(codeChallenge).toBeDefined();
      expect(codeVerifier.length).toBeGreaterThan(30);
      expect(codeChallenge.length).toBeGreaterThan(30);
    });

    test('should generate state', () => {
      const adapter = new ucos.adapters.auth.AuthAdapter();
      const state = adapter._generateState();

      expect(state).toBeDefined();
      expect(state.length).toBe(64); // 32 bytes hex = 64 chars
    });

    test('JWTAuthAdapter should create and verify tokens', async () => {
      const adapter = new ucos.adapters.auth.JWTAuthAdapter();
      await adapter.initialize({
        secret: 'test-secret-key-for-testing',
        issuer: 'test-issuer',
        audience: 'test-audience'
      });

      const tokenResult = await adapter.createToken({
        userId: 'user-123',
        email: 'test@example.com',
        roles: ['admin'],
        permissions: ['read', 'write']
      });

      expect(tokenResult.accessToken).toBeDefined();
      expect(tokenResult.tokenType).toBe('Bearer');

      const verification = await adapter.verifyIdToken({
        idToken: tokenResult.accessToken
      });

      expect(verification.valid).toBe(true);
      expect(verification.payload.sub).toBe('user-123');
      expect(verification.payload.roles).toContain('admin');
    });
  });

  describe('Analytics Adapters', () => {
    test('should have all analytics adapter classes', () => {
      expect(ucos.adapters.analytics.AnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.GA4AnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.MatomoAnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.MixpanelAnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.AmplitudeAnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.SegmentAnalyticsAdapter).toBeDefined();
      expect(ucos.adapters.analytics.PostHogAnalyticsAdapter).toBeDefined();
    });

    test('should generate event IDs', () => {
      const adapter = new ucos.adapters.analytics.AnalyticsAdapter();

      const eventId1 = adapter._generateEventId();
      const eventId2 = adapter._generateEventId();

      expect(eventId1).toBeDefined();
      expect(eventId1).not.toBe(eventId2);
      // Should be valid UUID
      expect(eventId1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });
  });
});