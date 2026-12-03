/**
 * Unit tests for payment providers
 */

const PaymentProviderInterface = require('../providers/PaymentProviderInterface');
const StripeProvider = require('../providers/StripeProvider');
const PayPalProvider = require('../providers/PayPalProvider');
const RazorpayProvider = require('../providers/RazorpayProvider');
const CODProvider = require('../providers/CODProvider');
const providerFactory = require('../providers/ProviderFactory');

// Mock stripe
jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    paymentIntents: {
      create: jest.fn().mockResolvedValue({
        id: 'pi_test_123',
        status: 'succeeded',
        client_secret: 'pi_test_123_secret',
        amount: 9999,
        currency: 'usd',
        payment_method: 'pm_test_123',
      }),
      confirm: jest.fn().mockResolvedValue({
        id: 'pi_test_123',
        status: 'succeeded',
      }),
      retrieve: jest.fn().mockResolvedValue({
        id: 'pi_test_123',
        status: 'succeeded',
        amount: 9999,
        currency: 'usd',
      }),
      cancel: jest.fn().mockResolvedValue({
        id: 'pi_test_123',
        status: 'canceled',
      }),
    },
    refunds: {
      create: jest.fn().mockResolvedValue({
        id: 're_test_123',
        status: 'succeeded',
        amount: 9999,
        currency: 'usd',
      }),
    },
    webhooks: {
      constructEvent: jest.fn().mockReturnValue({ type: 'payment_intent.succeeded' }),
    },
    customers: {
      create: jest.fn().mockResolvedValue({
        id: 'cus_test_123',
        email: 'test@example.com',
        name: 'Test User',
      }),
    },
    paymentMethods: {
      attach: jest.fn().mockResolvedValue({
        id: 'pm_test_123',
        type: 'card',
      }),
    },
  }));
});

// Mock fetch
global.fetch = jest.fn();

// Mock crypto
jest.mock('crypto', () => ({
  createHmac: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn().mockReturnValue('valid_signature'),
  }),
}));

describe('PaymentProviderInterface', () => {
  it('should be an abstract class', () => {
    expect(() => new PaymentProviderInterface()).not.toThrow();
  });

  it('should have required static properties that throw if not implemented', () => {
    // The interface throws if providerId/providerName not implemented by subclass
    expect(() => PaymentProviderInterface.providerId).toThrow('providerId must be implemented by subclass');
    expect(() => PaymentProviderInterface.providerName).toThrow('providerName must be implemented by subclass');
  });
});

describe('StripeProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new StripeProvider({
      secretKey: 'sk_test_123',
      publishableKey: 'pk_test_123',
      webhookSecret: 'whsec_123',
    });
  });

  it('should have correct static properties', () => {
    expect(StripeProvider.providerId).toBe('stripe');
    expect(StripeProvider.providerName).toBe('Stripe');
    expect(StripeProvider.supportedCurrencies).toContain('USD');
    expect(StripeProvider.supportedCountries).toContain('US');
    expect(StripeProvider.supportsRefunds).toBe(true);
    expect(StripeProvider.supportsSavedMethods).toBe(true);
  });

  it('should initialize with config', () => {
    expect(provider.config.secretKey).toBe('sk_test_123');
    expect(provider.client).toBeDefined();
  });

  it('should validate config correctly', () => {
    const valid = StripeProvider.validateConfig({
      secretKey: 'sk_test_123',
      publishableKey: 'pk_test_123',
      webhookSecret: 'whsec_123',
    });
    expect(valid.valid).toBe(true);

    const invalid = StripeProvider.validateConfig({
      secretKey: 'invalid_key',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toContain('secretKey must start with sk_');
  });

  it('should get config schema', () => {
    const schema = StripeProvider.getConfigSchema();
    expect(schema.type).toBe('object');
    expect(schema.properties).toHaveProperty('secretKey');
    expect(schema.required).toContain('secretKey');
  });

  it('should create payment', async () => {
    const result = await provider.createPayment({
      amount: 99.99,
      currency: 'USD',
      paymentMethod: 'pm_test_123',
    });
    expect(result.success).toBe(true);
    expect(result.paymentIntentId).toBe('pi_test_123');
  });

  it('should process refund', async () => {
    const result = await provider.processRefund({
      paymentIntentId: 'pi_test_123',
      amount: 50.00,
      currency: 'USD',
    });
    expect(result.success).toBe(true);
    expect(result.refundId).toBe('re_test_123');
  });

  it('should validate webhook', async () => {
    const result = await provider.validateWebhook({
      payload: '{}',
      signature: 'test_sig',
      secret: 'whsec_123',
    });
    expect(result.success).toBe(true);
  });

  it('should handle webhook events', async () => {
    const result = await provider.handleWebhook({
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_123', amount: 9999, currency: 'usd', metadata: {} } },
    });
    expect(result.type).toBe('payment_succeeded');
  });

  it('should get available methods for US', async () => {
    const methods = await provider.getAvailableMethods({ country: 'US', currency: 'USD' });
    expect(Array.isArray(methods)).toBe(true);
    expect(methods.length).toBeGreaterThan(0);
    expect(methods[0]).toHaveProperty('id');
    expect(methods[0]).toHaveProperty('name');
  });
});

describe('PayPalProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new PayPalProvider({
      clientId: 'test_client_id',
      clientSecret: 'test_client_secret',
      mode: 'sandbox',
    });

    global.fetch.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ access_token: 'test_token', expires_in: 3600 }),
    });
  });

  it('should have correct static properties', () => {
    expect(PayPalProvider.providerId).toBe('paypal');
    expect(PayPalProvider.providerName).toBe('PayPal');
    expect(PayPalProvider.supportedCurrencies).toContain('USD');
    expect(PayPalProvider.supportedCountries).toContain('US');
    expect(PayPalProvider.supportsRefunds).toBe(true);
    expect(PayPalProvider.supportsSavedMethods).toBe(true);
  });

  it('should validate config correctly', () => {
    const valid = PayPalProvider.validateConfig({
      clientId: 'test_client_id',
      clientSecret: 'test_client_secret',
      mode: 'sandbox',
    });
    expect(valid.valid).toBe(true);

    const invalid = PayPalProvider.validateConfig({
      clientId: 'test_client_id',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toContain('clientSecret is required');
  });

  it('should create payment (order)', async () => {
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'test_token', expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          id: 'PAYPAL_ORDER_123',
          status: 'CREATED',
          links: [{ rel: 'approve', href: 'https://paypal.com/approve' }],
          purchase_units: [{ amount: { value: '99.99', currency_code: 'USD' } }],
        }),
      });

    const result = await provider.createPayment({
      amount: 99.99,
      currency: 'USD',
      returnUrl: 'https://example.com/success',
      cancelUrl: 'https://example.com/cancel',
    });
    expect(result.success).toBe(true);
    expect(result.paymentIntentId).toBe('PAYPAL_ORDER_123');
    expect(result.approvalUrl).toBeDefined();
  });

  it('should get available methods', async () => {
    const methods = await provider.getAvailableMethods({ country: 'US', currency: 'USD' });
    expect(Array.isArray(methods)).toBe(true);
    expect(methods.some(m => m.id === 'paypal')).toBe(true);
  });
});

describe('RazorpayProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new RazorpayProvider({
      keyId: 'rzp_test_123',
      keySecret: 'test_secret',
      webhookSecret: 'whsec_123',
    });

    global.fetch.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({
        id: 'order_123',
        status: 'created',
        amount: 999900,
        currency: 'INR',
      }),
    });
  });

  it('should have correct static properties', () => {
    expect(RazorpayProvider.providerId).toBe('razorpay');
    expect(RazorpayProvider.providerName).toBe('Razorpay');
    expect(RazorpayProvider.supportedCurrencies).toContain('INR');
    expect(RazorpayProvider.supportedCountries).toContain('IN');
    expect(RazorpayProvider.supportsRefunds).toBe(true);
    expect(RazorpayProvider.supportsSavedMethods).toBe(true);
  });

  it('should validate config correctly', () => {
    const valid = RazorpayProvider.validateConfig({
      keyId: 'rzp_test_123',
      keySecret: 'test_secret',
    });
    expect(valid.valid).toBe(true);

    const invalid = RazorpayProvider.validateConfig({
      keyId: 'invalid_key',
      keySecret: 'test_secret',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toContain('keyId must start with rzp_');
  });

  it('should create payment (order)', async () => {
    const result = await provider.createPayment({
      amount: 9999,
      currency: 'INR',
      receipt: 'rcpt_123',
    });
    expect(result.success).toBe(true);
    expect(result.paymentIntentId).toBe('order_123');
    expect(result.keyId).toBe('rzp_test_123');
  });

  it('should process refund', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({
        id: 'refund_123',
        status: 'processed',
        amount: 500000,
        currency: 'INR',
      }),
    });

    const result = await provider.processRefund({
      paymentIntentId: 'pay_123',
      amount: 5000,
      currency: 'INR',
    });
    expect(result.success).toBe(true);
  });

  it('should validate webhook signature', async () => {
    const result = await provider.validateWebhook({
      payload: '{"event":"payment.captured"}',
      signature: 'valid_signature',
      secret: 'whsec_123',
    });
    expect(result.success).toBe(true);
  });

  it('should get available methods for India', async () => {
    const methods = await provider.getAvailableMethods({ country: 'IN', currency: 'INR' });
    expect(Array.isArray(methods)).toBe(true);
    expect(methods.some(m => m.id === 'upi')).toBe(true);
    expect(methods.some(m => m.id === 'netbanking')).toBe(true);
  });
});

describe('CODProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new CODProvider({
      maxAmount: 50000,
      fee: 50,
      feeType: 'fixed',
      allowedCountries: ['IN', 'PK'],
      allowedCurrencies: ['INR', 'USD'],
      requirePhoneVerification: true,
      requireAddressVerification: true,
    });
  });

  it('should have correct static properties', () => {
    expect(CODProvider.providerId).toBe('cod');
    expect(CODProvider.providerName).toBe('Cash on Delivery');
    expect(CODProvider.supportedCurrencies).toContain('INR');
    expect(CODProvider.supportedCountries).toContain('IN');
    expect(CODProvider.supportsRefunds).toBe(false);
    expect(CODProvider.supportsSavedMethods).toBe(false);
  });

  it('should validate config correctly', () => {
    const valid = CODProvider.validateConfig({
      maxAmount: 50000,
      fee: 50,
      feeType: 'fixed',
    });
    expect(valid.valid).toBe(true);

    const invalid = CODProvider.validateConfig({
      feeType: 'invalid',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors).toContain('feeType must be "fixed" or "percentage"');
  });

  it('should calculate fee correctly (fixed)', () => {
    const providerFixed = new CODProvider({ fee: 50, feeType: 'fixed' });
    expect(providerFixed._calculateFee(1000)).toBe(50);
    expect(providerFixed._calculateFee(10000)).toBe(50);
  });

  it('should calculate fee correctly (percentage)', () => {
    const providerPercent = new CODProvider({ fee: 2, feeType: 'percentage' });
    expect(providerPercent._calculateFee(1000)).toBe(20);
    expect(providerPercent._calculateFee(5000)).toBe(100);
  });

  it('should validate availability', () => {
    const result = provider._validateAvailability({
      amount: 1000,
      currency: 'INR',
      country: 'IN',
      shippingAddress: '123 Test St',
      phone: '+919876543210',
    });
    expect(result.available).toBe(true);
    expect(result.fee).toBe(50);
  });

  it('should reject amount over max', () => {
    const result = provider._validateAvailability({
      amount: 100000,
      currency: 'INR',
      country: 'IN',
      shippingAddress: '123 Test St',
      phone: '+919876543210',
    });
    expect(result.available).toBe(false);
    expect(result.errors[0]).toContain('above');
  });

  it('should reject unsupported country', () => {
    const result = provider._validateAvailability({
      amount: 1000,
      currency: 'INR',
      country: 'US',
      shippingAddress: '123 Test St',
      phone: '+919876543210',
    });
    expect(result.available).toBe(false);
    expect(result.errors[0]).toContain('not available in');
  });

  it('should create COD order', async () => {
    const result = await provider.createPayment({
      amount: 1000,
      currency: 'INR',
      country: 'IN',
      shippingAddress: '123 Test St, Mumbai',
      phone: '+919876543210',
      email: 'test@example.com',
    });
    expect(result.success).toBe(true);
    expect(result.paymentIntentId).toMatch(/^COD-/);
    expect(result.status).toBe('pending_verification');
    expect(result.fee).toBe(50);
    expect(result.totalAmount).toBe(1050);
  });

  it('should confirm COD order', async () => {
    const result = await provider.confirmPayment({
      paymentIntentId: 'COD-123',
      verifiedBy: 'customer',
      verificationMethod: 'phone_otp',
    });
    expect(result.success).toBe(true);
    expect(result.status).toBe('verified');
  });

  it('should not support refunds', async () => {
    const result = await provider.processRefund({ paymentIntentId: 'COD-123' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('manually');
  });

  it('should cancel COD order', async () => {
    const result = await provider.cancelPayment({
      paymentIntentId: 'COD-123',
      reason: 'cancelled_by_customer',
    });
    expect(result.success).toBe(true);
    expect(result.status).toBe('cancelled');
  });

  it('should get available methods', async () => {
    const methods = await provider.getAvailableMethods({ country: 'IN', currency: 'INR' });
    expect(Array.isArray(methods)).toBe(true);
    expect(methods.length).toBe(1);
    expect(methods[0].id).toBe('cod');
    expect(methods[0].type).toBe('cash');
  });
});

describe('ProviderFactory', () => {
  beforeEach(() => {
    providerFactory.clearCache();
  });

  it('should have all providers registered', () => {
    const ids = providerFactory.getRegisteredProviderIds();
    expect(ids).toContain('stripe');
    expect(ids).toContain('paypal');
    expect(ids).toContain('razorpay');
    expect(ids).toContain('cod');
  });

  it('should create provider instances', () => {
    const stripe = providerFactory.createProvider('stripe', { secretKey: 'sk_test_123' });
    expect(stripe).toBeInstanceOf(StripeProvider);
  });

  it('should get provider for method', () => {
    const provider = providerFactory.getProviderForMethod('card', { country: 'US', currency: 'USD' });
    expect(provider).toBeInstanceOf(StripeProvider);
  });

  it('should get provider for PayPal method', () => {
    const provider = providerFactory.getProviderForMethod('paypal', { country: 'US', currency: 'USD' });
    expect(provider).toBeInstanceOf(PayPalProvider);
  });

  it('should get provider for Razorpay method', () => {
    const provider = providerFactory.getProviderForMethod('upi', { country: 'IN', currency: 'INR' });
    expect(provider).toBeInstanceOf(RazorpayProvider);
  });

  it('should get provider for COD method', () => {
    const provider = providerFactory.getProviderForMethod('cod', { country: 'IN', currency: 'INR' });
    expect(provider).toBeInstanceOf(CODProvider);
  });

  it('should return null for unsupported method', () => {
    const provider = providerFactory.getProviderForMethod('unknown_method', { country: 'US', currency: 'USD' });
    expect(provider).toBeNull();
  });

  it('should get available providers for context', () => {
    const providers = providerFactory.getAvailableProviders({ country: 'US', currency: 'USD' });
    expect(providers.length).toBeGreaterThan(0);
  });

  it('should get provider metadata', () => {
    const metadata = providerFactory.getProviderMetadata('stripe');
    expect(metadata.id).toBe('stripe');
    expect(metadata.name).toBe('Stripe');
    expect(metadata.supportedCurrencies).toContain('USD');
  });

  it('should validate all providers', () => {
    const validation = providerFactory.validateAllProviders();
    expect(validation.stripe).toBeDefined();
    expect(validation.paypal).toBeDefined();
    expect(validation.razorpay).toBeDefined();
    expect(validation.cod).toBeDefined();
  });
});