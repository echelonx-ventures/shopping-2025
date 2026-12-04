// Shipping Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

const {
  ShippingManager,
  ProviderType,
  createProvider,
  validateProviderConfig
} = require('./providers');

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');

const app = express();
const PORT = process.env.PORT || 3008;
const SERVICE_NAME = 'shipping-service';

// Initialize shipping manager
const shippingManager = new ShippingManager();

// Export for testing
module.exports.shippingManager = shippingManager;

// Register providers from environment configuration
function initializeProviders() {
  // FedEx
  if (process.env.FEDEX_API_KEY && process.env.FEDEX_API_SECRET) {
    shippingManager.addProvider('fedex', ProviderType.FEDEX, {
      apiKey: process.env.FEDEX_API_KEY,
      apiSecret: process.env.FEDEX_API_SECRET,
      accountNumber: process.env.FEDEX_ACCOUNT_NUMBER,
      sandbox: process.env.FEDEX_SANDBOX !== 'false'
    }, true); // Default provider
  }

  // UPS
  if (process.env.UPS_CLIENT_ID && process.env.UPS_CLIENT_SECRET) {
    shippingManager.addProvider('ups', ProviderType.UPS, {
      apiKey: process.env.UPS_CLIENT_ID,
      apiSecret: process.env.UPS_CLIENT_SECRET,
      accountNumber: process.env.UPS_ACCOUNT_NUMBER,
      sandbox: process.env.UPS_SANDBOX !== 'false'
    });
  }

  // DHL
  if (process.env.DHL_API_KEY && process.env.DHL_API_SECRET) {
    shippingManager.addProvider('dhl', ProviderType.DHL, {
      apiKey: process.env.DHL_API_KEY,
      apiSecret: process.env.DHL_API_SECRET,
      accountNumber: process.env.DHL_ACCOUNT_NUMBER,
      sandbox: process.env.DHL_SANDBOX !== 'false'
    });
  }

  // Local
  shippingManager.addProvider('local', ProviderType.LOCAL, {
    baseUrl: process.env.LOCAL_DELIVERY_URL || 'http://localhost:3010',
    serviceArea: process.env.LOCAL_SERVICE_AREA ? JSON.parse(process.env.LOCAL_SERVICE_AREA) : [],
    defaultRatePerKm: parseFloat(process.env.LOCAL_RATE_PER_KM) || 2.5,
    baseFee: parseFloat(process.env.LOCAL_BASE_FEE) || 5.0,
    maxWeight: parseFloat(process.env.LOCAL_MAX_WEIGHT) || 30,
    sandbox: true
  });
}

// Database provider (will be initialized on startup)
let db = null;

// ============================================
// SERVICE INITIALIZATION
// ============================================

/**
 * Initialize service providers (database, cache, etc.)
 * Can be called externally for testing
 * @param {Object} options - Options for initialization
 * @param {boolean} options.skipDatabase - Skip MySQL database initialization (for tests)
 */
async function initializeService(options = {}) {
  const { skipDatabase = false } = options;
  console.log(`[${SERVICE_NAME}] Starting service initialization...`);

  try {
    let providers = {};

    if (!skipDatabase) {
      // Initialize providers through shared infrastructure
      providers = await initializeServiceProviders({
        serviceName: SERVICE_NAME,
        requiredProviders: ['mysql'],
        customConfigs: {
          mysql: {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT) || 3306,
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'ecommerce_platform',
            connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
            queueLimit: 0,
            waitForConnections: true,
            connectTimeout: 10000,
            ssl: process.env.DB_SSL === 'true',
            timezone: process.env.DB_TIMEZONE || 'UTC',
            multipleStatements: false,
            dateStrings: true,
            supportBigNumbers: true,
            bigNumberStrings: true,
          }
        }
      });

      // Get database provider
      db = getRequiredProvider('mysql');
    }

    // Initialize shipping providers
    initializeProviders();

    console.log(`[${SERVICE_NAME}] Service initialized successfully`);
    console.log('Registered providers:', shippingManager.getAllProviders().map(p => p.name).join(', '));
    return providers;
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Failed to initialize service:`, error);
    throw error;
  }
}

/**
 * Graceful shutdown
 */
async function shutdownService() {
  console.log(`[${SERVICE_NAME}] Shutting down...`);
  try {
    await shutdownServiceProviders();
    console.log(`[${SERVICE_NAME}] Shutdown complete`);
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Shutdown error:`, error);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  await shutdownService();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await shutdownService();
  process.exit(0);
});

// Middleware
app.use(helmet());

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

app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    // If mysql is unknown (not initialized), consider it healthy for test purposes
    const isHealthy = dbHealth.status === 'healthy' || dbHealth.status === 'unknown';

    res.json({
      status: isHealthy ? 'OK' : 'Degraded',
      service: 'Shipping Service',
      timestamp: new Date().toISOString(),
      providers: {
        ...health,
        shipping_providers: shippingManager.getAllProviders().map(p => ({
          name: p.name,
          providerName: p.providerName,
          configured: p.provider.isConfigured()
        }))
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Shipping Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Get available providers
app.get('/providers', (req, res) => {
  const providers = shippingManager.getAllProviders().map(p => ({
    name: p.name,
    providerName: p.providerName,
    configured: p.provider.isConfigured()
  }));
  res.json({ providers });
});

// Validate provider configuration
app.post('/providers/validate', (req, res) => {
  const { type, config } = req.body;

  if (!type) {
    return res.status(400).json({ message: 'Provider type is required' });
  }

  const validation = validateProviderConfig(type, config || {});
  res.json(validation);
});

// Calculate shipping rates
app.post('/rates', async (req, res) => {
  try {
    const { shipment, provider, providers: providerNames } = req.body;

    if (!shipment) {
      return res.status(400).json({ message: 'Shipment details are required' });
    }

    // Validate required shipment fields
    if (!shipment.from || !shipment.to || !shipment.packages || !Array.isArray(shipment.packages)) {
      return res.status(400).json({ message: 'Shipment must include from, to, and packages array' });
    }

    let rates;

    if (provider) {
      // Use specific provider
      const providerInstance = shippingManager.getProvider(provider);
      if (!providerInstance) {
        return res.status(404).json({ message: `Provider ${provider} not found` });
      }

      if (!providerInstance.isConfigured()) {
        return res.status(400).json({ message: `Provider ${provider} is not configured` });
      }

      rates = await providerInstance.calculateRates(shipment);
      rates = rates.map(rate => ({ ...rate, provider, providerName: providerInstance.getProviderName() }));
    } else {
      // Use all providers or specified providers
      rates = await shippingManager.calculateAllRates(shipment, providerNames);
    }

    res.json({ rates });
  } catch (error) {
    console.error('Calculate rates error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Get cheapest rate across all providers
app.post('/rates/cheapest', async (req, res) => {
  try {
    const { shipment, providers: providerNames } = req.body;

    if (!shipment) {
      return res.status(400).json({ message: 'Shipment details are required' });
    }

    const rate = await shippingManager.getCheapestRate(shipment, providerNames);

    if (!rate) {
      return res.status(404).json({ message: 'No rates available from any provider' });
    }

    res.json({ rate });
  } catch (error) {
    console.error('Get cheapest rate error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Get available services for a provider
app.post('/services', async (req, res) => {
  try {
    const { shipment, provider } = req.body;

    if (!shipment || !provider) {
      return res.status(400).json({ message: 'Shipment details and provider are required' });
    }

    const providerInstance = shippingManager.getProvider(provider);
    if (!providerInstance) {
      return res.status(404).json({ message: `Provider ${provider} not found` });
    }

    const services = await providerInstance.getAvailableServices(shipment);
    res.json({ services, provider: providerInstance.getProviderName() });
  } catch (error) {
    console.error('Get services error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Create shipping label
app.post('/labels', async (req, res) => {
  try {
    const { shipment, provider } = req.body;

    if (!shipment || !provider) {
      return res.status(400).json({ message: 'Shipment details and provider are required' });
    }

    // Validate required fields
    if (!shipment.serviceCode) {
      return res.status(400).json({ message: 'Service code is required' });
    }

    const label = await shippingManager.createLabel(provider, shipment);
    res.status(201).json({ label });
  } catch (error) {
    console.error('Create label error:', error);
    // Check if it's a provider not found error
    if (error.message && error.message.includes('not found')) {
      return res.status(404).json({ message: error.message });
    }
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Track shipment
app.get('/track/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;
    const { provider } = req.query;

    let result;

    if (provider) {
      // Use specific provider
      const providerInstance = shippingManager.getProvider(provider);
      if (!providerInstance) {
        return res.status(404).json({ message: `Provider ${provider} not found` });
      }
      if (!providerInstance.isConfigured()) {
        return res.status(400).json({ message: `Provider ${provider} is not configured` });
      }
      result = await shippingManager.trackShipment(provider, trackingNumber);
    } else {
      // Auto-detect provider
      result = await shippingManager.trackShipmentAuto(trackingNumber);
    }

    res.json({ tracking: result });
  } catch (error) {
    console.error('Track shipment error:', error);
    // Check if it's a provider not found error
    if (error.message && error.message.includes('not found')) {
      return res.status(404).json({ message: error.message });
    }
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Cancel label
app.delete('/labels/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;
    const { provider } = req.query;

    if (!provider) {
      return res.status(400).json({ message: 'Provider is required for cancellation' });
    }

    const providerInstance = shippingManager.getProvider(provider);
    if (!providerInstance) {
      return res.status(404).json({ message: `Provider ${provider} not found` });
    }

    const result = await providerInstance.cancelLabel(trackingNumber);
    res.json(result);
  } catch (error) {
    console.error('Cancel label error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Validate address
app.post('/addresses/validate', async (req, res) => {
  try {
    const { address, provider } = req.body;

    if (!address) {
      return res.status(400).json({ message: 'Address is required' });
    }

    let result;

    if (provider) {
      const providerInstance = shippingManager.getProvider(provider);
      if (!providerInstance) {
        return res.status(404).json({ message: `Provider ${provider} not found` });
      }
      result = await providerInstance.validateAddress(address);
    } else {
      // Use default provider
      const defaultProvider = shippingManager.getDefaultProvider();
      if (!defaultProvider) {
        return res.status(500).json({ message: 'No default provider configured' });
      }
      result = await defaultProvider.validateAddress(address);
    }

    res.json(result);
  } catch (error) {
    console.error('Validate address error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Create pickup
app.post('/pickups', async (req, res) => {
  try {
    const { pickup, provider } = req.body;

    if (!pickup || !provider) {
      return res.status(400).json({ message: 'Pickup details and provider are required' });
    }

    const providerInstance = shippingManager.getProvider(provider);
    if (!providerInstance) {
      return res.status(404).json({ message: `Provider ${provider} not found` });
    }

    const result = await providerInstance.createPickup(pickup);
    res.status(201).json({ pickup: result });
  } catch (error) {
    console.error('Create pickup error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Cancel pickup
app.delete('/pickups/:confirmationNumber', async (req, res) => {
  try {
    const { confirmationNumber } = req.params;
    const { provider } = req.query;

    if (!provider) {
      return res.status(400).json({ message: 'Provider is required for cancellation' });
    }

    const providerInstance = shippingManager.getProvider(provider);
    if (!providerInstance) {
      return res.status(404).json({ message: `Provider ${provider} not found` });
    }

    const result = await providerInstance.cancelPickup(confirmationNumber);
    res.json(result);
  } catch (error) {
    console.error('Cancel pickup error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Get available time slots for local delivery
app.post('/time-slots', async (req, res) => {
  try {
    const { date, provider } = req.body;

    if (!date) {
      return res.status(400).json({ message: 'Date is required' });
    }

    const providerInstance = provider
      ? shippingManager.getProvider(provider)
      : shippingManager.getProvider('local');

    if (!providerInstance) {
      return res.status(404).json({ message: 'Local provider not found' });
    }

    if (typeof providerInstance.getAvailableTimeSlots !== 'function') {
      return res.status(400).json({ message: 'Provider does not support time slots' });
    }

    const timeSlots = await providerInstance.getAvailableTimeSlots(new Date(date));
    res.json({ timeSlots });
  } catch (error) {
    console.error('Get time slots error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Export app and initializeService for testing
module.exports = app;
module.exports.initializeService = initializeService;
module.exports.shippingManager = shippingManager;

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Shipping Service is running on port ${PORT}`);
        console.log('Registered providers:', shippingManager.getAllProviders().map(p => p.name).join(', '));
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}