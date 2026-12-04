// Multi-Country, Multi-Currency Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js, and MySQL
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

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
const SERVICE_NAME = 'currency-service';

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

// Database provider (will be initialized on startup)
let db = null;

// ============================================
// SERVICE INITIALIZATION
// ============================================

/**
 * Initialize service providers (database, cache, etc.)
 */
async function initializeService() {
  console.log(`[${SERVICE_NAME}] Starting service initialization...`);

  try {
    // Initialize providers through shared infrastructure
    const providers = await initializeServiceProviders({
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

    console.log(`[${SERVICE_NAME}] Service initialized successfully`);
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


// JWT middleware for admin access
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token is required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Authorization middleware for specific user types
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.user_type)) {
      return res.status(403).json({ message: 'Access denied. Insufficient privileges.' });
    }
    next();
  };
};

// Currency conversion rates (these would be updated in real-time in production)
const currencyRates = {
  'USD': 1.0,
  'EUR': 0.85,
  'GBP': 0.73,
  'JPY': 110.0,
  'CAD': 1.25,
  'AUD': 1.35,
  'CHF': 0.92,
  'CNY': 6.45,
  'INR': 74.5,
  'BRL': 5.25,
  'MXN': 20.0,
  'KRW': 1180.0,
  'SGD': 1.35,
  'NZD': 1.42,
  'TRY': 18.0,
  'ZAR': 15.5
};

// Countries and their currencies
const countries = {
  'US': { name: 'United States', currency: 'USD', symbol: '$', tax_rate: 0.08 },
  'CA': { name: 'Canada', currency: 'CAD', symbol: 'C$', tax_rate: 0.05 },
  'GB': { name: 'United Kingdom', currency: 'GBP', symbol: '£', tax_rate: 0.20 },
  'DE': { name: 'Germany', currency: 'EUR', symbol: '€', tax_rate: 0.19 },
  'FR': { name: 'France', currency: 'EUR', symbol: '€', tax_rate: 0.20 },
  'JP': { name: 'Japan', currency: 'JPY', symbol: '¥', tax_rate: 0.10 },
  'AU': { name: 'Australia', currency: 'AUD', symbol: 'A$', tax_rate: 0.10 },
  'IN': { name: 'India', currency: 'INR', symbol: '₹', tax_rate: 0.18 },
  'BR': { name: 'Brazil', currency: 'BRL', symbol: 'R$', tax_rate: 0.12 },
  'MX': { name: 'Mexico', currency: 'MXN', symbol: '$', tax_rate: 0.16 },
  'KR': { name: 'South Korea', currency: 'KRW', symbol: '₩', tax_rate: 0.10 },
  'SG': { name: 'Singapore', currency: 'SGD', symbol: 'S$', tax_rate: 0.07 },
  'ZA': { name: 'South Africa', currency: 'ZAR', symbol: 'R', tax_rate: 0.15 },
  'TR': { name: 'Turkey', currency: 'TRY', symbol: '₺', tax_rate: 0.18 },
  'CH': { name: 'Switzerland', currency: 'CHF', symbol: 'CHF', tax_rate: 0.078 },
  'CN': { name: 'China', currency: 'CNY', symbol: '¥', tax_rate: 0.13 }
};

// Currency names for display
const currencyNames = {
  'USD': 'US Dollar',
  'EUR': 'Euro',
  'GBP': 'British Pound Sterling',
  'JPY': 'Japanese Yen',
  'CAD': 'Canadian Dollar',
  'AUD': 'Australian Dollar',
  'CHF': 'Swiss Franc',
  'CNY': 'Chinese Yuan',
  'INR': 'Indian Rupee',
  'BRL': 'Brazilian Real',
  'MXN': 'Mexican Peso',
  'KRW': 'South Korean Won',
  'SGD': 'Singapore Dollar',
  'NZD': 'New Zealand Dollar',
  'TRY': 'Turkish Lira',
  'ZAR': 'South African Rand'
};


// ============================================
// ROUTES
// ============================================

// Get all supported countries
app.get('/countries', async (req, res) => {
  try {
    res.json(countries);
  } catch (error) {
    console.error('Get countries error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get country by code
app.get('/countries/:country_code', async (req, res) => {
  try {
    const country_code = req.params.country_code.toUpperCase();

    if (!countries[country_code]) {
      return res.status(404).json({ message: 'Country not supported' });
    }

    res.json(countries[country_code]);
  } catch (error) {
    console.error('Get country error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all supported currencies
app.get('/currencies', async (req, res) => {
  try {
    const currencies = Object.keys(currencyRates).map(code => ({
      code,
      symbol: countries[code]?.symbol || code,
      name: currencyNames[code] || code,
      rate_to_usd: currencyRates[code]
    }));

    res.json(currencies);
  } catch (error) {
    console.error('Get currencies error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get currency conversion rates
app.get('/currencies/rates', async (req, res) => {
  try {
    res.json({
      base_currency: 'USD',
      rates: currencyRates,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get currency rates error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Convert price between currencies
app.get('/currencies/convert', async (req, res) => {
  try {
    const { from, to, amount } = req.query;

    if (!from || !to || !amount) {
      return res.status(400).json({ message: 'From currency, to currency, and amount are required' });
    }

    if (!currencyRates[from] || !currencyRates[to]) {
      return res.status(400).json({ message: 'Unsupported currency code' });
    }

    const fromRate = currencyRates[from];
    const toRate = currencyRates[to];

    // Convert through USD as base
    const usdAmount = parseFloat(amount) / fromRate;
    const convertedAmount = usdAmount * toRate;

    res.json({
      original_amount: parseFloat(amount),
      original_currency: from,
      converted_amount: parseFloat(convertedAmount.toFixed(2)),
      converted_currency: to,
      exchange_rate: parseFloat((toRate / fromRate).toFixed(6))
    });
  } catch (error) {
    console.error('Convert currency error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get shipping options for a country
app.get('/shipping/:country_code', async (req, res) => {
  try {
    const country_code = req.params.country_code.toUpperCase();

    if (!countries[country_code]) {
      return res.status(404).json({ message: 'Country not supported' });
    }

    // Shipping options by country (simplified)
    const shippingOptions = {
      'US': [
        { id: 'standard', name: 'Standard Shipping', cost: 5.99, delivery_time: '5-7 business days' },
        { id: 'express', name: 'Express Shipping', cost: 12.99, delivery_time: '2-3 business days' },
        { id: 'overnight', name: 'Overnight Shipping', cost: 24.99, delivery_time: '1 business day' }
      ],
      'CA': [
        { id: 'standard', name: 'Standard Shipping', cost: 7.99, delivery_time: '7-10 business days' },
        { id: 'express', name: 'Express Shipping', cost: 15.99, delivery_time: '3-5 business days' }
      ],
      'GB': [
        { id: 'standard', name: 'Standard Shipping', cost: 4.99, delivery_time: '5-7 business days' },
        { id: 'express', name: 'Express Shipping', cost: 9.99, delivery_time: '2-3 business days' }
      ],
      'DE': [
        { id: 'standard', name: 'Standard Shipping', cost: 5.99, delivery_time: '3-5 business days' },
        { id: 'express', name: 'Express Shipping', cost: 9.99, delivery_time: '1-2 business days' }
      ],
      'default': [
        { id: 'standard', name: 'Standard Shipping', cost: 8.99, delivery_time: '7-14 business days' },
        { id: 'express', name: 'Express Shipping', cost: 15.99, delivery_time: '5-7 business days' }
      ]
    };

    const options = shippingOptions[country_code] || shippingOptions.default;

    res.json({
      country: country_code,
      options
    });
  } catch (error) {
    console.error('Get shipping options error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Calculate taxes for a country
app.get('/tax/:country_code', async (req, res) => {
  try {
    const country_code = req.params.country_code.toUpperCase();

    if (!countries[country_code]) {
      return res.status(404).json({ message: 'Country not supported' });
    }

    const country = countries[country_code];

    res.json({
      country: country.name,
      country_code: country_code,
      tax_rate: country.tax_rate,
      currency: country.currency,
      tax_info: `Tax rate for ${country.name} is ${country.tax_rate * 100}%`
    });
  } catch (error) {
    console.error('Get tax information error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all taxes for all countries
app.get('/taxes', async (req, res) => {
  try {
    const taxes = {};
    for (const [country_code, country] of Object.entries(countries)) {
      taxes[country_code] = {
        country: country.name,
        tax_rate: country.tax_rate,
        currency: country.currency
      };
    }

    res.json(taxes);
  } catch (error) {
    console.error('Get all taxes error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get localized pricing for a product
app.get('/pricing/:prod_id', async (req, res) => {
  try {
    const { prod_id } = req.params;
    const { country_code = 'US' } = req.query;

    // Get product from database
    const product = await db.queryOne(
      'SELECT prod_id, name, price, sale_price, currency as base_currency FROM products WHERE prod_id = ?',
      [prod_id]
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const targetCountry = countries[country_code.toUpperCase()];

    if (!targetCountry) {
      return res.status(400).json({ message: 'Country not supported' });
    }

    // Convert prices to target country's currency
    const convertPrice = (price, fromCurrency, toCurrency) => {
      if (!price) return null;
      const fromRate = currencyRates[fromCurrency] || 1;
      const toRate = currencyRates[toCurrency] || 1;

      // Convert through USD as base
      const usdAmount = price / fromRate;
      return parseFloat((usdAmount * toRate).toFixed(2));
    };

    const localizedPrice = convertPrice(product.price, product.base_currency || 'USD', targetCountry.currency);
    const localizedSalePrice = convertPrice(product.sale_price, product.base_currency || 'USD', targetCountry.currency);

    res.json({
      product_id: product.prod_id,
      product_name: product.name,
      original_price: product.price,
      original_currency: product.base_currency || 'USD',
      localized_price: localizedPrice,
      localized_sale_price: localizedSalePrice,
      target_currency: targetCountry.currency,
      target_country: targetCountry.name,
      tax_rate: targetCountry.tax_rate,
      tax_amount: localizedPrice ? parseFloat((localizedPrice * targetCountry.tax_rate).toFixed(2)) : null,
      total_price_incl_tax: localizedPrice ? parseFloat((localizedPrice * (1 + targetCountry.tax_rate)).toFixed(2)) : null
    });
  } catch (error) {
    console.error('Get localized pricing error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get locale-specific product listings
app.get('/products', async (req, res) => {
  try {
    const {
      country_code = 'US',
      currency = 'USD',
      category_id,
      min_price,
      max_price,
      search,
      sort_by = 'created_at',
      order = 'DESC',
      page = 1,
      limit = 20
    } = req.query;

    const targetCountry = countries[country_code.toUpperCase()] || countries.US;
    const targetCurrency = currency || targetCountry.currency;

    // Build query for products
    let query = `SELECT p.*, c.name as category_name FROM products p
                 LEFT JOIN categories c ON p.category_id = c.cat_id
                 WHERE p.is_active = TRUE AND p.is_deleted = FALSE`;
    const params = [];

    if (category_id) {
      query += ' AND p.category_id = ?';
      params.push(category_id);
    }

    // Price range filtering happens in target currency
    if (min_price || max_price) {
      // Convert min/max prices from target currency to USD for database comparison
      const usdMinPrice = min_price ? parseFloat(min_price) / currencyRates[targetCurrency] : null;
      const usdMaxPrice = max_price ? parseFloat(max_price) / currencyRates[targetCurrency] : null;

      if (usdMinPrice) {
        query += ' AND p.price >= ?';
        params.push(usdMinPrice);
      }
      if (usdMaxPrice) {
        query += ' AND p.price <= ?';
        params.push(usdMaxPrice);
      }
    }

    if (search) {
      query += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.short_description LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    // Add sorting
    const validSortFields = ['name', 'price', 'rating', 'created_at', 'updated_at'];
    const validOrder = ['ASC', 'DESC'];

    if (!validSortFields.includes(sort_by)) {
      return res.status(400).json({ message: 'Invalid sort field' });
    }
    if (!validOrder.includes(order.toUpperCase())) {
      return res.status(400).json({ message: 'Invalid order value' });
    }

    query += ` ORDER BY p.${sort_by} ${order}`;

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const products = await db.queryAll(query, params);

    // Apply currency conversion to prices
    const localizedProducts = products.map(product => {
      const convertPrice = (price) => {
        if (!price) return null;
        return parseFloat((price * currencyRates[targetCurrency]).toFixed(2));
      };

      return {
        ...product,
        localized_price: convertPrice(product.price),
        localized_sale_price: convertPrice(product.sale_price),
        currency: targetCurrency,
        tax_rate: targetCountry.tax_rate,
        price_incl_tax: convertPrice(product.price * (1 + targetCountry.tax_rate))
      };
    });

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM products p WHERE p.is_active = TRUE AND p.is_deleted = FALSE';
    const countParams = [...params.slice(0, params.length - 2)]; // Remove limit and offset params
    if (category_id) {
      countQuery += ' AND p.category_id = ?';
    }
    if (min_price || max_price) {
      const usdMinPrice = min_price ? parseFloat(min_price) / currencyRates[targetCurrency] : null;
      const usdMaxPrice = max_price ? parseFloat(max_price) / currencyRates[targetCurrency] : null;
      if (usdMinPrice) {
        countQuery += ' AND p.price >= ?';
      }
      if (usdMaxPrice) {
        countQuery += ' AND p.price <= ?';
      }
    }
    if (search) {
      countQuery += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.short_description LIKE ?)';
    }

    const countResult = await db.queryOne(countQuery, countParams);
    const total = countResult.total;

    res.json({
      products: localizedProducts,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_items: total,
        items_per_page: parseInt(limit)
      },
      locale: {
        country: targetCountry.name,
        country_code: country_code.toUpperCase(),
        currency: targetCurrency,
        tax_rate: targetCountry.tax_rate
      }
    });
  } catch (error) {
    console.error('Get localized products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update currency settings (admin only)
app.put('/settings/currency', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { rates } = req.body;

    if (!rates || typeof rates !== 'object') {
      return res.status(400).json({ message: 'Valid currency rates object is required' });
    }

    // Update currency rates (in production, rates would come from external API)
    for (const [currency, rate] of Object.entries(rates)) {
      if (typeof rate === 'number' && rate > 0) {
        currencyRates[currency] = rate;
      }
    }

    res.json({
      message: 'Currency rates updated successfully',
      updated_rates: currencyRates,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Update currency settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get all available locale settings
app.get('/locales', async (req, res) => {
  try {
    const locales = {};

    for (const [countryCode, country] of Object.entries(countries)) {
      locales[countryCode] = {
        country_name: country.name,
        currency_code: country.currency,
        currency_symbol: country.symbol,
        tax_rate: country.tax_rate,
        supported: true
      };
    }

    res.json(locales);
  } catch (error) {
    console.error('Get locales error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Multi-Country, Multi-Currency Service',
      timestamp: new Date().toISOString(),
      supported_countries: Object.keys(countries).length,
      supported_currencies: Object.keys(currencyRates).length,
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Multi-Country, Multi-Currency Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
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

// Export app and initialization functions for testing
module.exports = app;
module.exports.initializeService = initializeService;
module.exports.shutdownService = shutdownService;

// Allow setting db for testing
module.exports.__setDb = (database) => {
  db = database;
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Multi-Country, Multi-Currency Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}