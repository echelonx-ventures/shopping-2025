const request = require('supertest');

// Mock fetch for provider API calls
global.fetch = jest.fn();

// Mock environment variables
process.env.FEDEX_API_KEY = 'test-fedex-key';
process.env.FEDEX_API_SECRET = 'test-fedex-secret';
process.env.FEDEX_ACCOUNT_NUMBER = '123456789';
process.env.FEDEX_SANDBOX = 'true';
process.env.UPS_CLIENT_ID = 'test-ups-id';
process.env.UPS_CLIENT_SECRET = 'test-ups-secret';
process.env.UPS_SANDBOX = 'true';
process.env.DHL_API_KEY = 'test-dhl-key';
process.env.DHL_API_SECRET = 'test-dhl-secret';
process.env.DHL_ACCOUNT_NUMBER = '987654321';
process.env.DHL_SANDBOX = 'true';
process.env.LOCAL_DELIVERY_URL = 'http://localhost:3010';
process.env.LOCAL_SERVICE_AREA = '[]';
process.env.NODE_ENV = 'test';

// Import the app, initializeService function, and shippingManager
const { initializeService, shippingManager } = require('../server');
const app = require('../server');

// Pickups must fall within the provider's operating hours (08:00-22:00), so use a
// fixed window tomorrow instead of "now + 1h", which fails when tests run at night.
const pickupWindow = () => {
  const ready = new Date();
  ready.setDate(ready.getDate() + 1);
  ready.setHours(10, 0, 0, 0);
  const close = new Date(ready);
  close.setHours(12, 0, 0, 0);
  return { ready, close };
};

describe('Shipping Service', () => {
  beforeAll(async () => {
    // Initialize the service for testing, skipping database
    await initializeService({ skipDatabase: true });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();
  });

  describe('GET /health', () => {
    it('should return health status with providers', async () => {
      const response = await request(app)
        .get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('OK');
      expect(response.body.service).toBe('Shipping Service');
      expect(response.body.providers).toBeDefined();
      expect(response.body.providers.shipping_providers).toBeDefined();
      expect(Array.isArray(response.body.providers.shipping_providers)).toBe(true);
    });
  });

  describe('GET /providers', () => {
    it('should return list of registered providers', async () => {
      const response = await request(app)
        .get('/providers');

      expect(response.status).toBe(200);
      expect(response.body.providers).toBeDefined();
      expect(Array.isArray(response.body.providers)).toBe(true);
      expect(response.body.providers.length).toBeGreaterThan(0);

      // Check for expected providers
      const providerNames = response.body.providers.map(p => p.name);
      expect(providerNames).toContain('fedex');
      expect(providerNames).toContain('ups');
      expect(providerNames).toContain('dhl');
      expect(providerNames).toContain('local');
    });
  });

  describe('POST /providers/validate', () => {
    it('should validate FedEx configuration', async () => {
      const response = await request(app)
        .post('/providers/validate')
        .send({
          type: 'fedex',
          config: {
            apiKey: 'test-key',
            apiSecret: 'test-secret',
            accountNumber: '123456789'
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.valid).toBe(true);
      expect(response.body.errors).toHaveLength(0);
    });

    it('should reject invalid FedEx configuration', async () => {
      const response = await request(app)
        .post('/providers/validate')
        .send({
          type: 'fedex',
          config: {
            apiKey: 'test-key'
            // missing apiSecret and accountNumber
          }
        });

      expect(response.status).toBe(200);
      expect(response.body.valid).toBe(false);
      expect(response.body.errors).toContain('FedEx requires apiSecret');
      expect(response.body.errors).toContain('FedEx requires accountNumber');
    });

    it('should validate Local configuration', async () => {
      const response = await request(app)
        .post('/providers/validate')
        .send({
          type: 'local',
          config: {}
        });

      expect(response.status).toBe(200);
      expect(response.body.valid).toBe(true);
    });
  });

  describe('POST /rates', () => {
    const mockShipment = {
      from: {
        name: 'John Sender',
        company: 'Sender Corp',
        street1: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
        country: 'US',
        phone: '555-123-4567',
        email: 'sender@example.com'
      },
      to: {
        name: 'Jane Recipient',
        company: 'Recipient Inc',
        street1: '456 Market St',
        city: 'Los Angeles',
        state: 'CA',
        postalCode: '90001',
        country: 'US',
        phone: '555-987-6543',
        email: 'recipient@example.com'
      },
      packages: [
        {
          weight: 2.5,
          weightUnit: 'KG',
          length: 30,
          width: 20,
          height: 15,
          dimensionUnit: 'CM'
        }
      ],
      value: 100,
      currency: 'USD'
    };

    it('should return 400 for missing shipment', async () => {
      const response = await request(app)
        .post('/rates')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Shipment details are required');
    });

    it('should return 400 for incomplete shipment', async () => {
      const response = await request(app)
        .post('/rates')
        .send({ shipment: { from: {} } });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Shipment must include from, to, and packages array');
    });

    it('should calculate rates for local provider', async () => {
      const response = await request(app)
        .post('/rates')
        .send({
          shipment: mockShipment,
          provider: 'local'
        });

      expect(response.status).toBe(200);
      expect(response.body.rates).toBeDefined();
      expect(Array.isArray(response.body.rates)).toBe(true);
      expect(response.body.rates.length).toBeGreaterThan(0);

      // Check rate structure
      const rate = response.body.rates[0];
      expect(rate).toHaveProperty('serviceCode');
      expect(rate).toHaveProperty('serviceName');
      expect(rate).toHaveProperty('rate');
      expect(rate).toHaveProperty('currency');
      expect(rate).toHaveProperty('estimatedDays');
      expect(rate).toHaveProperty('provider');
      expect(rate.provider).toBe('local');
    });

    it('should calculate rates from all providers', async () => {
      // Mock successful API responses for all providers
      fetch
        .mockResolvedValueOnce({ // FedEx token
          ok: true,
          json: async () => ({ access_token: 'fedex-token', expires_in: 3600 })
        })
        .mockResolvedValueOnce({ // FedEx rates
          ok: true,
          json: async () => ({
            output: {
              rateReplyDetails: [{
                serviceType: 'FEDEX_GROUND',
                ratedShipmentDetails: [{
                  totalNetCharge: { amount: 15.50, currency: 'USD' }
                }],
                commit: { transitTime: { value: 3 }, timestamp: new Date(Date.now() + 3*86400000).toISOString() }
              }]
            }
          })
        })
        .mockResolvedValueOnce({ // UPS token
          ok: true,
          json: async () => ({ access_token: 'ups-token', expires_in: 3600 })
        })
        .mockResolvedValueOnce({ // UPS rates
          ok: true,
          json: async () => ({
            RateResponse: {
              RatedShipment: [{
                Service: { Code: '03', Description: 'UPS Ground' },
                TotalCharges: { MonetaryValue: '12.75', CurrencyCode: 'USD' },
                GuaranteedDelivery: { BusinessDays: 2 }
              }]
            }
          })
        })
        .mockResolvedValueOnce({ // DHL rates
          ok: true,
          json: async () => ({
            products: [{
              productCode: 'P',
              totalPrice: [{ price: '18.00', currencyCode: 'USD' }],
              deliveryCapabilities: { dayDefinite: 2, deliveryDate: new Date(Date.now() + 2*86400000).toISOString() }
            }]
          })
        });

      const response = await request(app)
        .post('/rates')
        .send({ shipment: mockShipment });

      expect(response.status).toBe(200);
      expect(response.body.rates).toBeDefined();
      expect(Array.isArray(response.body.rates)).toBe(true);
    });
  });

  describe('POST /rates/cheapest', () => {
    const mockShipment = {
      from: {
        name: 'John Sender',
        street1: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
        country: 'US'
      },
      to: {
        name: 'Jane Recipient',
        street1: '456 Market St',
        city: 'Los Angeles',
        state: 'CA',
        postalCode: '90001',
        country: 'US'
      },
      packages: [
        {
          weight: 2.5,
          weightUnit: 'KG',
          length: 30,
          width: 20,
          height: 15,
          dimensionUnit: 'CM'
        }
      ]
    };

    it('should return cheapest rate', async () => {
      const response = await request(app)
        .post('/rates/cheapest')
        .send({ shipment: mockShipment });

      expect(response.status).toBe(200);
      expect(response.body.rate).toBeDefined();
      expect(response.body.rate.rate).toBeDefined();
    });

    it('should return 404 when no rates available', async () => {
      // Mock all external providers to fail
      // Also specify only those providers (not local) to ensure no rates
      fetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'));

      const response = await request(app)
        .post('/rates/cheapest')
        .send({
          shipment: mockShipment,
          providers: ['fedex', 'ups', 'dhl']  // Only external providers that will fail
        });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('No rates available from any provider');
    });
  });

  describe('POST /labels', () => {
    const mockShipment = {
      from: {
        name: 'John Sender',
        street1: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
        country: 'US'
      },
      to: {
        name: 'Jane Recipient',
        street1: '456 Market St',
        city: 'Los Angeles',
        state: 'CA',
        postalCode: '90001',
        country: 'US'
      },
      packages: [
        {
          weight: 2.5,
          weightUnit: 'KG',
          length: 30,
          width: 20,
          height: 15,
          dimensionUnit: 'CM'
        }
      ],
      serviceCode: 'STANDARD'
    };

    it('should return 400 for missing provider', async () => {
      const response = await request(app)
        .post('/labels')
        .send({ shipment: mockShipment });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Shipment details and provider are required');
    });

    it('should return 400 for missing serviceCode', async () => {
      const response = await request(app)
        .post('/labels')
        .send({
          shipment: { ...mockShipment, serviceCode: undefined },
          provider: 'local'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Service code is required');
    });

    it('should create label for local provider', async () => {
      const response = await request(app)
        .post('/labels')
        .send({
          shipment: mockShipment,
          provider: 'local'
        });

      expect(response.status).toBe(201);
      expect(response.body.label).toBeDefined();
      expect(response.body.label.trackingNumber).toBeDefined();
      expect(response.body.label.trackingNumber).toMatch(/^LOC/);
      expect(response.body.label.labelUrl).toBeDefined();
      expect(response.body.label.rate).toBeDefined();
    });

    it('should return 404 for unknown provider', async () => {
      const response = await request(app)
        .post('/labels')
        .send({
          shipment: mockShipment,
          provider: 'unknown'
        });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Provider unknown not found');
    });
  });

  describe('GET /track/:trackingNumber', () => {
    it('should track local shipment', async () => {
      const response = await request(app)
        .get('/track/LOC123456789');

      expect(response.status).toBe(200);
      expect(response.body.tracking).toBeDefined();
      expect(response.body.tracking.trackingNumber).toBe('LOC123456789');
      expect(response.body.tracking.status).toBeDefined();
      expect(response.body.tracking.events).toBeDefined();
    });

    it('should track with specific provider', async () => {
      // Clear UPS provider token cache to force new token request
      const upsProvider = shippingManager.getProvider('ups');
      if (upsProvider) {
        upsProvider.accessToken = null;
        upsProvider.tokenExpiry = null;
      }

      // Mock UPS token and tracking responses
      fetch
        .mockResolvedValueOnce({ // UPS token
          ok: true,
          json: async () => ({ access_token: 'ups-token', expires_in: 3600 })
        })
        .mockResolvedValueOnce({ // UPS tracking
          ok: true,
          json: async () => ({
            trackResponse: {
              shipment: [{
                package: [{
                  trackingNumber: '1Z999AA10123456784',
                  activity: [
                    {
                      date: '2024-01-15',
                      time: '10:30:00',
                      status: { code: 'P', description: 'Package picked up' },
                      location: { address: { city: 'San Francisco', stateProvinceCode: 'CA', countryCode: 'US' } }
                    },
                    {
                      date: '2024-01-16',
                      time: '08:15:00',
                      status: { code: 'I', description: 'In transit' },
                      location: { address: { city: 'Los Angeles', stateProvinceCode: 'CA', countryCode: 'US' } }
                    },
                    {
                      date: '2024-01-17',
                      time: '09:00:00',
                      status: { code: 'M', description: 'Out for delivery' },
                      location: { address: { city: 'Los Angeles', stateProvinceCode: 'CA', countryCode: 'US' } }
                    }
                  ],
                  deliveryDate: { date: '2024-01-17', time: '12:00:00' }
                }]
              }]
            }
          })
        });

      const response = await request(app)
        .get('/track/1Z999AA10123456784')
        .query({ provider: 'ups' });

      expect(response.status).toBe(200);
      expect(response.body.tracking).toBeDefined();
      expect(response.body.tracking.trackingNumber).toBe('1Z999AA10123456784');
      expect(response.body.tracking.status).toBeDefined();
      expect(response.body.tracking.events).toBeDefined();
      expect(Array.isArray(response.body.tracking.events)).toBe(true);
    });
  });

  describe('POST /addresses/validate', () => {
    it('should validate address with local provider', async () => {
      const response = await request(app)
        .post('/addresses/validate')
        .send({
          address: {
            name: 'John Doe',
            street1: '123 Main St',
            city: 'San Francisco',
            state: 'CA',
            postalCode: '94105',
            country: 'US'
          },
          provider: 'local'
        });

      expect(response.status).toBe(200);
      expect(response.body.isValid).toBeDefined();
      expect(response.body.validatedAddress).toBeDefined();
    });

    it('should return 400 for missing address', async () => {
      const response = await request(app)
        .post('/addresses/validate')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Address is required');
    });
  });

  describe('POST /pickups', () => {
    it('should create pickup for local provider', async () => {
      const response = await request(app)
        .post('/pickups')
        .send({
          pickup: {
            address: {
              name: 'John Sender',
              street1: '123 Main St',
              city: 'San Francisco',
              state: 'CA',
              postalCode: '94105',
              country: 'US',
              phone: '555-123-4567'
            },
            readyTime: pickupWindow().ready.toISOString(),
            closeTime: pickupWindow().close.toISOString(),
            trackingNumbers: ['LOC123456789'],
            location: 'Front door'
          },
          provider: 'local'
        });

      expect(response.status).toBe(201);
      expect(response.body.pickup).toBeDefined();
      expect(response.body.pickup.confirmationNumber).toBeDefined();
      expect(response.body.pickup.confirmationNumber).toMatch(/^LOC-PU-/);
    });

    it('should return 400 for missing provider', async () => {
      const response = await request(app)
        .post('/pickups')
        .send({
          pickup: {
            address: { name: 'Test', street1: '123 St', city: 'City', state: 'ST', postalCode: '12345', country: 'US' },
            readyTime: new Date().toISOString(),
            closeTime: new Date().toISOString()
          }
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Pickup details and provider are required');
    });
  });

  describe('POST /time-slots', () => {
    it('should return time slots for local provider', async () => {
      const response = await request(app)
        .post('/time-slots')
        .send({
          date: new Date().toISOString(),
          provider: 'local'
        });

      expect(response.status).toBe(200);
      expect(response.body.timeSlots).toBeDefined();
      expect(Array.isArray(response.body.timeSlots)).toBe(true);
      expect(response.body.timeSlots.length).toBeGreaterThan(0);
    });
  });
});

// Test the provider classes directly
describe('Shipping Provider Classes', () => {
  const {
    ShippingProviderInterface,
    FedExProvider,
    UPSProvider,
    DHLProvider,
    LocalProvider,
    createProvider,
    ProviderType
  } = require('../providers');

  describe('ShippingProviderInterface', () => {
    it('should throw when instantiated directly', () => {
      expect(() => new ShippingProviderInterface()).toThrow('abstract class');
    });
  });

  describe('LocalProvider', () => {
    let provider;

    beforeEach(() => {
      provider = new LocalProvider({
        baseUrl: 'http://localhost:3010',
        serviceArea: [],
        defaultRatePerKm: 2.5,
        baseFee: 5.0
      });
    });

    it('should have correct provider name', () => {
      expect(provider.getProviderName()).toBe('Local');
    });

    it('should be configured without API keys', () => {
      expect(provider.isConfigured()).toBe(true);
    });

    it('should calculate rates', async () => {
      const shipment = {
        from: { name: 'A', street1: '1 St', city: 'SF', state: 'CA', postalCode: '94105', country: 'US' },
        to: { name: 'B', street1: '2 St', city: 'LA', state: 'CA', postalCode: '90001', country: 'US' },
        packages: [{ weight: 2, weightUnit: 'KG', length: 30, width: 20, height: 15, dimensionUnit: 'CM' }]
      };

      const rates = await provider.calculateRates(shipment);
      expect(rates.length).toBeGreaterThan(0);
      expect(rates[0]).toHaveProperty('serviceCode');
      expect(rates[0]).toHaveProperty('rate');
    });

    it('should create label', async () => {
      const shipment = {
        from: { name: 'A', street1: '1 St', city: 'SF', state: 'CA', postalCode: '94105', country: 'US' },
        to: { name: 'B', street1: '2 St', city: 'LA', state: 'CA', postalCode: '90001', country: 'US' },
        packages: [{ weight: 2, weightUnit: 'KG', length: 30, width: 20, height: 15, dimensionUnit: 'CM' }],
        serviceCode: 'STANDARD'
      };

      const label = await provider.createLabel(shipment);
      expect(label.trackingNumber).toMatch(/^LOC/);
      expect(label.labelUrl).toBeDefined();
    });

    it('should track shipment', async () => {
      const tracking = await provider.trackShipment('LOC123456');
      expect(tracking.trackingNumber).toBe('LOC123456');
      expect(tracking.status).toBeDefined();
      expect(tracking.events).toBeDefined();
    });

    it('should validate address', async () => {
      const result = await provider.validateAddress({
        name: 'Test',
        street1: '123 St',
        city: 'SF',
        state: 'CA',
        postalCode: '94105',
        country: 'US'
      });
      expect(result.isValid).toBe(true);
    });

    it('should create pickup', async () => {
      const pickup = await provider.createPickup({
        address: { name: 'Test', street1: '123 St', city: 'SF', state: 'CA', postalCode: '94105', country: 'US', phone: '555-1234' },
        readyTime: pickupWindow().ready,
        closeTime: pickupWindow().close,
        trackingNumbers: ['LOC123']
      });
      expect(pickup.confirmationNumber).toMatch(/^LOC-PU-/);
    });
  });

  describe('createProvider factory', () => {
    it('should create FedEx provider', () => {
      const provider = createProvider('fedex', { apiKey: 'key', apiSecret: 'secret', accountNumber: '123' });
      expect(provider.getProviderName()).toBe('FedEx');
    });

    it('should create UPS provider', () => {
      const provider = createProvider('ups', { apiKey: 'key', apiSecret: 'secret' });
      expect(provider.getProviderName()).toBe('UPS');
    });

    it('should create DHL provider', () => {
      const provider = createProvider('dhl', { apiKey: 'key', apiSecret: 'secret', accountNumber: '123' });
      expect(provider.getProviderName()).toBe('DHL');
    });

    it('should create Local provider', () => {
      const provider = createProvider('local', {});
      expect(provider.getProviderName()).toBe('Local');
    });

    it('should throw for unknown provider', () => {
      expect(() => createProvider('unknown', {})).toThrow('Unknown shipping provider');
    });

    it('should be case insensitive', () => {
      const provider1 = createProvider('FEDEX', { apiKey: 'key', apiSecret: 'secret', accountNumber: '123' });
      const provider2 = createProvider('FedEx', { apiKey: 'key', apiSecret: 'secret', accountNumber: '123' });
      expect(provider1.getProviderName()).toBe(provider2.getProviderName());
    });
  });
});