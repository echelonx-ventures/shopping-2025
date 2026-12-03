/**
 * UCOS - Universal Configuration System
 *
 * Main entry point for the Universal Configuration System.
 * Exports all core engines, registries, and provider adapters.
 */

// Core Engines
const ConfigurationRegistry = require('./registry/ConfigurationRegistry');
const ContextResolutionEngine = require('./context/ContextResolutionEngine');
const RuleEngine = require('./rules/RuleEngine');
const DependencyEngine = require('./compatibility/DependencyEngine');
const VersioningEngine = require('./versioning/VersioningEngine');
const ValidationEngine = require('./validation/ValidationEngine');

// Provider System
const ProviderRegistry = require('./providers/ProviderRegistry');

// Provider Adapters
const PaymentAdapters = require('./providers/adapters/PaymentAdapter');
const EmailAdapters = require('./providers/adapters/EmailAdapter');
const SMSAdapters = require('./providers/adapters/SMSAdapter');
const StorageAdapters = require('./providers/adapters/StorageAdapter');
const CacheAdapters = require('./providers/adapters/CacheAdapter');
const SearchAdapters = require('./providers/adapters/SearchAdapter');
const ShippingAdapters = require('./providers/adapters/ShippingAdapter');
const AuthAdapters = require('./providers/adapters/AuthAdapter');
const AnalyticsAdapters = require('./providers/adapters/AnalyticsAdapter');

// Utility functions
const crypto = require('crypto');

// Encryption utilities for secrets
const ENCRYPTION_KEY = process.env.UCOS_ENCRYPTION_KEY || crypto.randomBytes(32);
const IV_LENGTH = 16;

function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

function decrypt(encryptedText) {
  const buffer = Buffer.from(encryptedText, 'base64');
  const iv = buffer.slice(0, IV_LENGTH);
  const authTag = buffer.slice(IV_LENGTH, IV_LENGTH + 16);
  const encrypted = buffer.slice(IV_LENGTH + 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/**
 * Create a fully configured UCOS instance
 * @param {Object} options - Configuration options
 * @returns {Object} UCOS instance with all engines initialized
 */
function createUCOS(options = {}) {
  const encryptionKey = options.encryptionKey || ENCRYPTION_KEY;

  // Initialize core engines
  const configRegistry = new ConfigurationRegistry({
    encryptionKey,
    ...options.registry
  });

  const contextEngine = new ContextResolutionEngine(configRegistry, options.context);
  const ruleEngine = new RuleEngine(options.rules);
  const dependencyEngine = new DependencyEngine(options.dependencies);
  const versioningEngine = new VersioningEngine({
    ...options.versioning,
    configRegistry
  });
  const validationEngine = new ValidationEngine(options.validation);
  const providerRegistry = new ProviderRegistry(options.providers);

  // Register built-in providers if requested
  if (options.registerBuiltins !== false) {
    registerBuiltinProviders(providerRegistry);
  }

  return {
    // Core engines
    configRegistry,
    contextEngine,
    ruleEngine,
    dependencyEngine,
    versioningEngine,
    validationEngine,
    providerRegistry,

    // Adapters
    adapters: {
      payment: PaymentAdapters,
      email: EmailAdapters,
      sms: SMSAdapters,
      storage: StorageAdapters,
      cache: CacheAdapters,
      search: SearchAdapters,
      shipping: ShippingAdapters,
      auth: AuthAdapters,
      analytics: AnalyticsAdapters
    },

    // Utilities
    encrypt,
    decrypt,

    // Lifecycle
    async shutdown() {
      await providerRegistry.shutdown();
      versioningEngine.shutdown();
    },

    // Health check
    async healthCheck() {
      const providerHealth = await providerRegistry.healthCheckAll();
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        engines: {
          configRegistry: configRegistry.getStats(),
          contextEngine: contextEngine.getCacheStats(),
          ruleEngine: ruleEngine.getStats(),
          dependencyEngine: dependencyEngine.getStats(),
          versioningEngine: versioningEngine.getStats(),
          validationEngine: validationEngine.getStats(),
          providerRegistry: providerRegistry.getStats()
        },
        providers: providerHealth
      };
    },

    // Export/Import
    export() {
      return {
        configRegistry: configRegistry.export(),
        ruleEngine: ruleEngine.export(),
        dependencyEngine: dependencyEngine.exportGraph(),
        versioningEngine: versioningEngine.export(),
        validationEngine: validationEngine.export(),
        providerRegistry: providerRegistry.export(),
        exportedAt: new Date().toISOString()
      };
    },

    async import(data) {
      if (data.configRegistry) await configRegistry.import(data.configRegistry);
      if (data.ruleEngine) ruleEngine.import(data.ruleEngine);
      if (data.dependencyEngine) dependencyEngine.importGraph(data.dependencyEngine);
      if (data.versioningEngine) versioningEngine.import(data.versioningEngine);
      if (data.validationEngine) validationEngine.import(data.validationEngine);
      if (data.providerRegistry) providerRegistry.import(data.providerRegistry);
    }
  };
}

/**
 * Register all built-in providers
 * @param {ProviderRegistry} registry - Provider registry instance
 */
function registerBuiltinProviders(registry) {
  // Payment
  registry.registerProvider('stripe', {
    name: 'Stripe',
    type: 'payment',
    category: 'payment',
    adapter: 'stripe',
    capabilities: ['payment', 'refund', 'customer', 'webhook', 'subscription'],
    configSchema: {
      type: 'object',
      properties: {
        secretKey: { type: 'string', format: 'api-key' },
        webhookSecret: { type: 'string', format: 'secret' },
        apiVersion: { type: 'string' }
      },
      required: ['secretKey']
    }
  });
  registry.registerAdapter('stripe', PaymentAdapters.StripePaymentAdapter);

  registry.registerProvider('paypal', {
    name: 'PayPal',
    type: 'payment',
    category: 'payment',
    adapter: 'paypal',
    capabilities: ['payment', 'refund', 'webhook'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        clientSecret: { type: 'string', format: 'secret' },
        environment: { type: 'string', enum: ['sandbox', 'live'] }
      },
      required: ['clientId', 'clientSecret']
    }
  });
  registry.registerAdapter('paypal', PaymentAdapters.PayPalPaymentAdapter);

  registry.registerProvider('razorpay', {
    name: 'Razorpay',
    type: 'payment',
    category: 'payment',
    adapter: 'razorpay',
    capabilities: ['payment', 'refund', 'webhook'],
    configSchema: {
      type: 'object',
      properties: {
        keyId: { type: 'string' },
        keySecret: { type: 'string', format: 'secret' },
        webhookSecret: { type: 'string', format: 'secret' }
      },
      required: ['keyId', 'keySecret']
    }
  });
  registry.registerAdapter('razorpay', PaymentAdapters.RazorpayPaymentAdapter);

  registry.registerProvider('cod', {
    name: 'Cash on Delivery',
    type: 'payment',
    category: 'payment',
    adapter: 'cod',
    capabilities: ['payment'],
    configSchema: { type: 'object', properties: {} }
  });
  registry.registerAdapter('cod', PaymentAdapters.CODPaymentAdapter);

  // Email
  registry.registerProvider('sendgrid', {
    name: 'SendGrid',
    type: 'email',
    category: 'communication',
    adapter: 'sendgrid',
    capabilities: ['email', 'template', 'bulk', 'webhook', 'validation'],
    configSchema: {
      type: 'object',
      properties: {
        apiKey: { type: 'string', format: 'api-key' },
        domain: { type: 'string' }
      },
      required: ['apiKey']
    }
  });
  registry.registerAdapter('sendgrid', EmailAdapters.SendGridEmailAdapter);

  registry.registerProvider('ses', {
    name: 'AWS SES',
    type: 'email',
    category: 'communication',
    adapter: 'ses',
    capabilities: ['email', 'template', 'bulk', 'webhook'],
    configSchema: {
      type: 'object',
      properties: {
        region: { type: 'string' },
        credentials: { type: 'object' }
      },
      required: ['region']
    }
  });
  registry.registerAdapter('ses', EmailAdapters.SesEmailAdapter);

  registry.registerProvider('mailgun', {
    name: 'Mailgun',
    type: 'email',
    category: 'communication',
    adapter: 'mailgun',
    capabilities: ['email', 'template', 'webhook', 'validation'],
    configSchema: {
      type: 'object',
      properties: {
        apiKey: { type: 'string', format: 'api-key' },
        domain: { type: 'string' },
        apiUrl: { type: 'string' }
      },
      required: ['apiKey', 'domain']
    }
  });
  registry.registerAdapter('mailgun', EmailAdapters.MailgunEmailAdapter);

  registry.registerProvider('smtp', {
    name: 'SMTP',
    type: 'email',
    category: 'communication',
    adapter: 'smtp',
    capabilities: ['email', 'template', 'bulk'],
    configSchema: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        port: { type: 'number' },
        secure: { type: 'boolean' },
        auth: { type: 'object' }
      },
      required: ['host', 'port']
    }
  });
  registry.registerAdapter('smtp', EmailAdapters.SMTPEmailAdapter);

  // SMS
  registry.registerProvider('twilio', {
    name: 'Twilio',
    type: 'sms',
    category: 'communication',
    adapter: 'twilio',
    capabilities: ['sms', 'bulk', 'template', 'webhook', 'validation'],
    configSchema: {
      type: 'object',
      properties: {
        accountSid: { type: 'string' },
        authToken: { type: 'string', format: 'secret' },
        fromNumber: { type: 'string' }
      },
      required: ['accountSid', 'authToken', 'fromNumber']
    }
  });
  registry.registerAdapter('twilio', SMSAdapters.TwilioSMSAdapter);

  registry.registerProvider('vonage', {
    name: 'Vonage',
    type: 'sms',
    category: 'communication',
    adapter: 'vonage',
    capabilities: ['sms', 'bulk', 'webhook', 'validation'],
    configSchema: {
      type: 'object',
      properties: {
        apiKey: { type: 'string' },
        apiSecret: { type: 'string', format: 'secret' },
        fromNumber: { type: 'string' }
      },
      required: ['apiKey', 'apiSecret', 'fromNumber']
    }
  });
  registry.registerAdapter('vonage', SMSAdapters.VonageSMSAdapter);

  // Storage
  registry.registerProvider('s3', {
    name: 'AWS S3',
    type: 'storage',
    category: 'storage',
    adapter: 's3',
    capabilities: ['upload', 'download', 'delete', 'list', 'signed-url', 'multipart'],
    configSchema: {
      type: 'object',
      properties: {
        region: { type: 'string' },
        bucket: { type: 'string' },
        credentials: { type: 'object' },
        endpoint: { type: 'string' }
      },
      required: ['region', 'bucket']
    }
  });
  registry.registerAdapter('s3', StorageAdapters.S3StorageAdapter);

  registry.registerProvider('r2', {
    name: 'Cloudflare R2',
    type: 'storage',
    category: 'storage',
    adapter: 'r2',
    capabilities: ['upload', 'download', 'delete', 'list', 'signed-url', 'multipart'],
    configSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string' },
        bucket: { type: 'string' },
        credentials: { type: 'object' }
      },
      required: ['accountId', 'bucket']
    }
  });
  registry.registerAdapter('r2', StorageAdapters.R2StorageAdapter);

  registry.registerProvider('cloudinary', {
    name: 'Cloudinary',
    type: 'storage',
    category: 'storage',
    adapter: 'cloudinary',
    capabilities: ['upload', 'download', 'delete', 'list', 'signed-url', 'transform'],
    configSchema: {
      type: 'object',
      properties: {
        cloudName: { type: 'string' },
        apiKey: { type: 'string' },
        apiSecret: { type: 'string', format: 'secret' }
      },
      required: ['cloudName', 'apiKey', 'apiSecret']
    }
  });
  registry.registerAdapter('cloudinary', StorageAdapters.CloudinaryStorageAdapter);

  registry.registerProvider('local', {
    name: 'Local Filesystem',
    type: 'storage',
    category: 'storage',
    adapter: 'local',
    capabilities: ['upload', 'download', 'delete', 'list', 'copy', 'move'],
    configSchema: {
      type: 'object',
      properties: {
        basePath: { type: 'string' }
      },
      required: ['basePath']
    }
  });
  registry.registerAdapter('local', StorageAdapters.LocalStorageAdapter);

  // Cache
  registry.registerProvider('redis', {
    name: 'Redis',
    type: 'cache',
    category: 'cache',
    adapter: 'redis',
    capabilities: ['get', 'set', 'delete', 'mget', 'mset', 'increment', 'ttl', 'keys'],
    configSchema: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        port: { type: 'number' },
        password: { type: 'string', format: 'secret' },
        db: { type: 'number' }
      },
      required: ['host', 'port']
    }
  });
  registry.registerAdapter('redis', CacheAdapters.RedisCacheAdapter);

  registry.registerProvider('valkey', {
    name: 'Valkey',
    type: 'cache',
    category: 'cache',
    adapter: 'valkey',
    capabilities: ['get', 'set', 'delete', 'mget', 'mset', 'increment', 'ttl', 'keys'],
    configSchema: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        port: { type: 'number' },
        password: { type: 'string', format: 'secret' }
      },
      required: ['host', 'port']
    }
  });
  registry.registerAdapter('valkey', CacheAdapters.ValkeyCacheAdapter);

  registry.registerProvider('memory', {
    name: 'In-Memory',
    type: 'cache',
    category: 'cache',
    adapter: 'memory',
    capabilities: ['get', 'set', 'delete', 'mget', 'mset', 'increment', 'ttl', 'keys'],
    configSchema: {
      type: 'object',
      properties: {
        maxSize: { type: 'number' },
        defaultTtl: { type: 'number' }
      }
    }
  });
  registry.registerAdapter('memory', CacheAdapters.MemoryCacheAdapter);

  // Search
  registry.registerProvider('elasticsearch', {
    name: 'Elasticsearch',
    type: 'search',
    category: 'search',
    adapter: 'elasticsearch',
    capabilities: ['index', 'search', 'bulk', 'aggregations', 'highlight'],
    configSchema: {
      type: 'object',
      properties: {
        node: { type: 'string' },
        auth: { type: 'object' }
      },
      required: ['node']
    }
  });
  registry.registerAdapter('elasticsearch', SearchAdapters.ElasticsearchSearchAdapter);

  registry.registerProvider('meilisearch', {
    name: 'Meilisearch',
    type: 'search',
    category: 'search',
    adapter: 'meilisearch',
    capabilities: ['index', 'search', 'bulk', 'facets', 'typo-tolerance'],
    configSchema: {
      type: 'object',
      properties: {
        host: { type: 'string' },
        apiKey: { type: 'string', format: 'secret' }
      },
      required: ['host']
    }
  });
  registry.registerAdapter('meilisearch', SearchAdapters.MeilisearchSearchAdapter);

  registry.registerProvider('database', {
    name: 'Database Full-Text',
    type: 'search',
    category: 'search',
    adapter: 'database',
    capabilities: ['index', 'search', 'bulk'],
    configSchema: {
      type: 'object',
      properties: {
        dialect: { type: 'string', enum: ['mysql', 'postgresql'] }
      }
    }
  });
  registry.registerAdapter('database', SearchAdapters.DatabaseSearchAdapter);

  // Shipping
  registry.registerProvider('fedex', {
    name: 'FedEx',
    type: 'shipping',
    category: 'shipping',
    adapter: 'fedex',
    capabilities: ['create', 'rates', 'track', 'label', 'cancel', 'validate-address'],
    configSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        password: { type: 'string', format: 'secret' },
        accountNumber: { type: 'string' },
        meterNumber: { type: 'string' }
      },
      required: ['key', 'password', 'accountNumber']
    }
  });
  registry.registerAdapter('fedex', ShippingAdapters.FedExShippingAdapter);

  registry.registerProvider('ups', {
    name: 'UPS',
    type: 'shipping',
    category: 'shipping',
    adapter: 'ups',
    capabilities: ['create', 'rates', 'track', 'label', 'cancel', 'validate-address'],
    configSchema: {
      type: 'object',
      properties: {
        accessKey: { type: 'string' },
        username: { type: 'string' },
        password: { type: 'string', format: 'secret' },
        accountNumber: { type: 'string' }
      },
      required: ['accessKey', 'username', 'password', 'accountNumber']
    }
  });
  registry.registerAdapter('ups', ShippingAdapters.UPSShippingAdapter);

  registry.registerProvider('dhl', {
    name: 'DHL',
    type: 'shipping',
    category: 'shipping',
    adapter: 'dhl',
    capabilities: ['create', 'rates', 'track', 'label', 'cancel'],
    configSchema: {
      type: 'object',
      properties: {
        apiKey: { type: 'string' },
        apiSecret: { type: 'string', format: 'secret' },
        accountNumber: { type: 'string' }
      },
      required: ['apiKey', 'apiSecret', 'accountNumber']
    }
  });
  registry.registerAdapter('dhl', ShippingAdapters.DHLShippingAdapter);

  registry.registerProvider('local-delivery', {
    name: 'Local Delivery',
    type: 'shipping',
    category: 'shipping',
    adapter: 'local',
    capabilities: ['create', 'rates', 'track', 'assign-driver'],
    configSchema: {
      type: 'object',
      properties: {
        serviceArea: { type: 'array', items: { type: 'string' } },
        maxDistance: { type: 'number' },
        baseFee: { type: 'number' },
        perKmFee: { type: 'number' }
      }
    }
  });
  registry.registerAdapter('local', ShippingAdapters.LocalShippingAdapter);

  // Auth
  registry.registerProvider('google', {
    name: 'Google OAuth',
    type: 'auth',
    category: 'auth',
    adapter: 'google',
    capabilities: ['oauth', 'oidc', 'userinfo'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        clientSecret: { type: 'string', format: 'secret' },
        redirectUri: { type: 'string' }
      },
      required: ['clientId', 'clientSecret', 'redirectUri']
    }
  });
  registry.registerAdapter('google', AuthAdapters.GoogleAuthAdapter);

  registry.registerProvider('facebook', {
    name: 'Facebook OAuth',
    type: 'auth',
    category: 'auth',
    adapter: 'facebook',
    capabilities: ['oauth', 'userinfo'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        clientSecret: { type: 'string', format: 'secret' },
        redirectUri: { type: 'string' }
      },
      required: ['clientId', 'clientSecret', 'redirectUri']
    }
  });
  registry.registerAdapter('facebook', AuthAdapters.FacebookAuthAdapter);

  registry.registerProvider('apple', {
    name: 'Apple Sign In',
    type: 'auth',
    category: 'auth',
    adapter: 'apple',
    capabilities: ['oauth', 'oidc'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        teamId: { type: 'string' },
        keyId: { type: 'string' },
        privateKey: { type: 'string', format: 'secret' },
        redirectUri: { type: 'string' }
      },
      required: ['clientId', 'teamId', 'keyId', 'privateKey', 'redirectUri']
    }
  });
  registry.registerAdapter('apple', AuthAdapters.AppleAuthAdapter);

  registry.registerProvider('github', {
    name: 'GitHub OAuth',
    type: 'auth',
    category: 'auth',
    adapter: 'github',
    capabilities: ['oauth', 'userinfo'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        clientSecret: { type: 'string', format: 'secret' },
        redirectUri: { type: 'string' }
      },
      required: ['clientId', 'clientSecret', 'redirectUri']
    }
  });
  registry.registerAdapter('github', AuthAdapters.GitHubAuthAdapter);

  registry.registerProvider('oidc', {
    name: 'Generic OIDC',
    type: 'auth',
    category: 'auth',
    adapter: 'oidc',
    capabilities: ['oauth', 'oidc', 'userinfo'],
    configSchema: {
      type: 'object',
      properties: {
        clientId: { type: 'string' },
        clientSecret: { type: 'string', format: 'secret' },
        redirectUri: { type: 'string' },
        issuer: { type: 'string' }
      },
      required: ['clientId', 'clientSecret', 'redirectUri', 'issuer']
    }
  });
  registry.registerAdapter('oidc', AuthAdapters.OIDCAuthAdapter);

  // Analytics
  registry.registerProvider('ga4', {
    name: 'Google Analytics 4',
    type: 'analytics',
    category: 'analytics',
    adapter: 'ga4',
    capabilities: ['track', 'pageview', 'identify', 'ecommerce'],
    configSchema: {
      type: 'object',
      properties: {
        measurementId: { type: 'string' },
        apiSecret: { type: 'string', format: 'secret' }
      },
      required: ['measurementId', 'apiSecret']
    }
  });
  registry.registerAdapter('ga4', AnalyticsAdapters.GA4AnalyticsAdapter);

  registry.registerProvider('matomo', {
    name: 'Matomo',
    type: 'analytics',
    category: 'analytics',
    adapter: 'matomo',
    capabilities: ['track', 'pageview', 'identify', 'ecommerce'],
    configSchema: {
      type: 'object',
      properties: {
        trackerUrl: { type: 'string' },
        siteId: { type: 'number' },
        tokenAuth: { type: 'string', format: 'secret' }
      },
      required: ['trackerUrl', 'siteId']
    }
  });
  registry.registerAdapter('matomo', AnalyticsAdapters.MatomoAnalyticsAdapter);

  registry.registerProvider('mixpanel', {
    name: 'Mixpanel',
    type: 'analytics',
    category: 'analytics',
    adapter: 'mixpanel',
    capabilities: ['track', 'pageview', 'identify', 'revenue', 'alias', 'profile'],
    configSchema: {
      type: 'object',
      properties: {
        token: { type: 'string', format: 'secret' }
      },
      required: ['token']
    }
  });
  registry.registerAdapter('mixpanel', AnalyticsAdapters.MixpanelAnalyticsAdapter);

  // Set defaults
  registry.setDefaultProvider('payment', 'stripe');
  registry.setDefaultProvider('email', 'sendgrid');
  registry.setDefaultProvider('sms', 'twilio');
  registry.setDefaultProvider('storage', 's3');
  registry.setDefaultProvider('cache', 'redis');
  registry.setDefaultProvider('search', 'elasticsearch');
  registry.setDefaultProvider('shipping', 'fedex');
  registry.setDefaultProvider('auth', 'google');
  registry.setDefaultProvider('analytics', 'ga4');
}

module.exports = {
  // Core
  ConfigurationRegistry,
  ContextResolutionEngine,
  RuleEngine,
  DependencyEngine,
  VersioningEngine,
  ValidationEngine,
  ProviderRegistry,
  createUCOS,
  registerBuiltinProviders,

  // Adapters
  PaymentAdapters,
  EmailAdapters,
  SMSAdapters,
  StorageAdapters,
  CacheAdapters,
  SearchAdapters,
  ShippingAdapters,
  AuthAdapters,
  AnalyticsAdapters,

  // Utilities
  encrypt,
  decrypt
};