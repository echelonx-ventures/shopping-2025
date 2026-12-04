const { encrypt, decrypt, isEncrypted, describeSecret } = require('../integrations/secrets');
const { CATEGORIES, getProviderDef, isSecretField } = require('../integrations/catalog');

describe('integration secrets', () => {
  const saved = { key: process.env.INTEGRATIONS_ENCRYPTION_KEY, jwt: process.env.JWT_SECRET };
  // Assigning undefined to process.env stores the string "undefined", so delete instead
  const restore = (name, value) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  };
  beforeEach(() => { delete process.env.INTEGRATIONS_ENCRYPTION_KEY; });
  afterEach(() => {
    restore('INTEGRATIONS_ENCRYPTION_KEY', saved.key);
    restore('JWT_SECRET', saved.jwt);
  });

  it('round-trips a secret and never stores the plaintext', () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    const stored = encrypt('sk_test_1234567890');
    expect(isEncrypted(stored)).toBe(true);
    expect(stored).not.toContain('sk_test_1234567890');
    expect(decrypt(stored)).toBe('sk_test_1234567890');
  });

  it('uses a fresh IV each time', () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    expect(encrypt('same')).not.toBe(encrypt('same'));
  });

  it('rejects tampered ciphertext', () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    const stored = encrypt('secret-value');
    const raw = Buffer.from(stored.slice('enc:v1:'.length), 'base64');
    raw[raw.length - 1] ^= 0xff;
    expect(() => decrypt('enc:v1:' + raw.toString('base64'))).toThrow();
  });

  it('cannot read secrets after the key changes', () => {
    process.env.JWT_SECRET = 'key-one';
    const stored = encrypt('secret-value');
    process.env.JWT_SECRET = 'key-two';
    expect(() => decrypt(stored)).toThrow();
    expect(describeSecret(stored)).toEqual({ set: true, unreadable: true });
  });

  it('describes a secret with only its last 4 characters', () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    expect(describeSecret(encrypt('sk_test_abcdef4242'))).toEqual({ set: true, hint: '4242' });
    expect(describeSecret(undefined)).toEqual({ set: false });
  });

  it('refuses to encrypt without a key source', () => {
    delete process.env.INTEGRATIONS_ENCRYPTION_KEY;
    delete process.env.JWT_SECRET;
    expect(() => encrypt('x')).toThrow(/INTEGRATIONS_ENCRYPTION_KEY or JWT_SECRET/);
  });
});

describe('integration catalog', () => {
  it('has unique category, provider and field ids', () => {
    const categoryIds = CATEGORIES.map((c) => c.id);
    expect(new Set(categoryIds).size).toBe(categoryIds.length);
    for (const category of CATEGORIES) {
      expect(['single', 'multiple']).toContain(category.mode);
      const providerIds = category.providers.map((p) => p.id);
      expect(new Set(providerIds).size).toBe(providerIds.length);
      for (const provider of category.providers) {
        const keys = provider.fields.map((f) => f.key);
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });

  it('never marks a secret field as public', () => {
    for (const category of CATEGORIES) {
      for (const provider of category.providers) {
        for (const field of provider.fields) {
          if (isSecretField(field)) expect(field.public).toBeFalsy();
        }
      }
    }
  });

  it('gives every select field options that include its default', () => {
    for (const category of CATEGORIES) {
      for (const provider of category.providers) {
        for (const field of provider.fields.filter((f) => f.type === 'select')) {
          expect(field.options.length).toBeGreaterThan(0);
          if (field.default) expect(field.options.map((o) => o.value)).toContain(field.default);
        }
      }
    }
  });

  it('looks up providers by category', () => {
    expect(getProviderDef('payment', 'stripe').name).toBe('Stripe');
    expect(getProviderDef('ai', 'anthropic').fields.find((f) => f.key === 'model').default).toBe('claude-opus-5-5');
    expect(getProviderDef('payment', 'nope')).toBeNull();
    expect(getProviderDef('nope', 'stripe')).toBeNull();
  });
});
