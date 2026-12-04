/**
 * Search Service for AI-Powered E-Commerce Platform
 *
 * Unified search service that supports multiple search providers:
 * - Elasticsearch (primary for production)
 * - Meilisearch (alternative)
 * - Database (MySQL fallback)
 *
 * Built with Node.js, Express.js
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

// Import providers
const SearchProviderInterface = require('./providers/SearchProviderInterface');
const ElasticsearchProvider = require('./providers/ElasticsearchProvider');
const MeilisearchProvider = require('./providers/MeilisearchProvider');
const DatabaseProvider = require('./providers/DatabaseProvider');

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');

const app = express();
const PORT = process.env.SEARCH_SERVICE_PORT || 3012;
const SERVICE_NAME = 'search-service';

// Search provider instances
let searchProvider = null;
let fallbackProvider = null;
let currentProviderName = 'database';

// Configuration
const PROVIDER_PRIORITY = [
  'elasticsearch',
  'meilisearch',
  'database'
];

// Middleware
app.use(helmet());

// Enable CORS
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
  max: 200 // limit each IP to 200 requests per windowMs
});
app.use(limiter);

/**
 * Initialize search providers based on configuration
 */
async function initializeProviders() {
  const providerConfigs = {
    elasticsearch: {
      node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
      username: process.env.ELASTICSEARCH_USERNAME,
      password: process.env.ELASTICSEARCH_PASSWORD,
      apiKey: process.env.ELASTICSEARCH_API_KEY,
      ssl: process.env.ELASTICSEARCH_SSL ? { rejectUnauthorized: false } : undefined
    },
    meilisearch: {
      host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILISEARCH_API_KEY
    },
    database: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'ecommerce_platform'
    }
  };

  // Try providers in priority order
  for (const providerName of PROVIDER_PRIORITY) {
    const config = providerConfigs[providerName];

    // Skip if required config is missing
    if (providerName === 'elasticsearch' && !config.node) continue;
    if (providerName === 'meilisearch' && !config.host) continue;
    if (providerName === 'database' && !config.host) continue;

    try {
      let provider;

      switch (providerName) {
        case 'elasticsearch':
          provider = new ElasticsearchProvider();
          break;
        case 'meilisearch':
          provider = new MeilisearchProvider();
          break;
        case 'database':
          provider = new DatabaseProvider();
          break;
      }

      await provider.initialize(config);

      // Health check
      const healthy = await provider.healthCheck();
      if (healthy) {
        if (!searchProvider) {
          searchProvider = provider;
          currentProviderName = providerName;
          console.log(`[SearchService] Primary provider: ${provider.getName()}`);
        } else if (!fallbackProvider) {
          fallbackProvider = provider;
          console.log(`[SearchService] Fallback provider: ${provider.getName()}`);
        }
      } else {
        console.warn(`[SearchService] ${provider.getName()} health check failed`);
        if (provider.close) await provider.close();
      }
    } catch (error) {
      console.warn(`[SearchService] Failed to initialize ${providerName}:`, error.message);
    }
  }

  // Ensure we have at least one provider
  if (!searchProvider) {
    console.error('[SearchService] No search provider available!');
    throw new Error('No search provider could be initialized');
  }

  // Register default searchable tables for database provider
  if (fallbackProvider instanceof DatabaseProvider || searchProvider instanceof DatabaseProvider) {
    const dbProvider = fallbackProvider instanceof DatabaseProvider ? fallbackProvider : searchProvider;

    // Register products table
    await dbProvider.registerSearchableTable('products', [
      'name',
      'description',
      'short_description',
      'sku',
      'brand',
      'model',
      'color',
      'size',
      'material'
    ], 'prod_id');

    // Register categories table
    await dbProvider.registerSearchableTable('categories', [
      'name',
      'description'
    ], 'cat_id');
  }

  console.log('[SearchService] All providers initialized successfully');
}

/**
 * Get the active search provider
 */
function getProvider() {
  return searchProvider;
}

/**
 * Get the fallback search provider
 */
function getFallbackProvider() {
  return fallbackProvider;
}

/**
 * Execute search with fallback
 */
async function executeWithFallback(operation, ...args) {
  try {
    return await operation(searchProvider, ...args);
  } catch (error) {
    console.warn(`[SearchService] Primary provider (${currentProviderName}) failed:`, error.message);

    if (fallbackProvider) {
      console.log(`[SearchService] Falling back to ${fallbackProvider.getName()}`);
      try {
        return await operation(fallbackProvider, ...args);
      } catch (fallbackError) {
        console.error(`[SearchService] Fallback provider also failed:`, fallbackError.message);
        throw fallbackError;
      }
    }

    throw error;
  }
}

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

    // Get database provider for the database search provider
    const db = getRequiredProvider('mysql');

    // We need to pass the db connection to the DatabaseProvider
    // The DatabaseProvider will need to use this connection instead of creating its own
    // For now, we'll let it use its own initialization with the config

    // Initialize search providers
    await initializeProviders();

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
    // Close search providers
    if (searchProvider) await searchProvider.close();
    if (fallbackProvider) await fallbackProvider.close();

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

// Routes

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };
    const primaryHealthy = searchProvider ? await searchProvider.healthCheck() : false;
    const fallbackHealthy = fallbackProvider ? await fallbackProvider.healthCheck() : false;

    res.json({
      status: dbHealth.status === 'healthy' && primaryHealthy ? 'OK' : (fallbackHealthy ? 'DEGRADED' : 'DOWN'),
      service: 'Search Service',
      timestamp: new Date().toISOString(),
      primaryProvider: {
        name: searchProvider?.getName() || 'None',
        healthy: primaryHealthy
      },
      fallbackProvider: {
        name: fallbackProvider?.getName() || 'None',
        healthy: fallbackHealthy
      },
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Search Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Search products
app.get('/products', async (req, res) => {
  try {
    const {
      q,
      query,
      category_id,
      min_price,
      max_price,
      sort_by = 'created_at',
      order = 'DESC',
      page = 1,
      limit = 20,
      attributes,
      highlight
    } = req.query;

    const searchQuery = {
      q: q || query,
      category_id: category_id ? parseInt(category_id) : undefined,
      min_price: min_price ? parseFloat(min_price) : undefined,
      max_price: max_price ? parseFloat(max_price) : undefined
    };

    const options = {
      from: (parseInt(page) - 1) * parseInt(limit),
      size: parseInt(limit),
      sort: sort_by ? [[sort_by, order.toUpperCase()]] : undefined,
      attributesToRetrieve: attributes ? attributes.split(',') : undefined,
      highlight: highlight !== 'false' ? {
        preTag: '<mark>',
        postTag: '</mark>',
        attributes: ['name', 'description', 'short_description']
      } : false
    };

    const results = await executeWithFallback(
      async (provider) => provider.search('products', searchQuery, options)
    );

    res.json({
      products: results.hits,
      pagination: {
        current_page: parseInt(page),
        total_pages: results.pagination.totalPages,
        total_items: results.total,
        items_per_page: parseInt(limit)
      },
      provider: currentProviderName,
      took: results.took
    });
  } catch (error) {
    console.error('Search products error:', error);
    res.status(500).json({ message: 'Search failed', error: error.message });
  }
});

// Advanced search with filters
app.post('/products/search', async (req, res) => {
  try {
    const {
      query,
      filters,
      from = 0,
      size = 20,
      sort,
      attributes,
      highlight,
      aggs
    } = req.body;

    const options = {
      from: parseInt(from),
      size: parseInt(size),
      sort,
      attributesToRetrieve: attributes,
      highlight,
      filter: filters
    };

    let results;

    if (searchProvider instanceof require('./providers/ElasticsearchProvider')) {
      // Use advanced search for Elasticsearch
      results = await executeWithFallback(
        async (provider) => provider.advancedSearch('products', { query, filters, ...options })
      );
    } else {
      // Use regular search for other providers
      results = await executeWithFallback(
        async (provider) => provider.search('products', { q: query, filter: filters }, options)
      );
    }

    res.json({
      products: results.hits,
      pagination: {
        current_page: Math.floor(from / size) + 1,
        total_pages: results.pagination.totalPages,
        total_items: results.total,
        items_per_page: size
      },
      aggregations: results.aggregations,
      provider: currentProviderName,
      took: results.took
    });
  } catch (error) {
    console.error('Advanced search error:', error);
    res.status(500).json({ message: 'Search failed', error: error.message });
  }
});

// Get product by ID
app.get('/products/:prod_id', async (req, res) => {
  try {
    const { prod_id } = req.params;

    const product = await executeWithFallback(
      async (provider) => provider.getDocument('products', prod_id)
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Failed to get product', error: error.message });
  }
});

// Index a product
app.post('/products', async (req, res) => {
  try {
    const product = req.body;

    if (!product.prod_id && !product.id) {
      return res.status(400).json({ message: 'Product ID is required' });
    }

    const result = await executeWithFallback(
      async (provider) => provider.indexDocument('products', product)
    );

    res.status(201).json({
      message: 'Product indexed successfully',
      ...result
    });
  } catch (error) {
    console.error('Index product error:', error);
    res.status(500).json({ message: 'Failed to index product', error: error.message });
  }
});

// Bulk index products
app.post('/products/bulk', async (req, res) => {
  try {
    const { products } = req.body;

    if (!products || !Array.isArray(products)) {
      return res.status(400).json({ message: 'Products array is required' });
    }

    const result = await executeWithFallback(
      async (provider) => provider.bulkIndex('products', products)
    );

    res.json({
      message: 'Bulk indexing completed',
      ...result
    });
  } catch (error) {
    console.error('Bulk index error:', error);
    res.status(500).json({ message: 'Failed to bulk index products', error: error.message });
  }
});

// Update product
app.put('/products/:prod_id', async (req, res) => {
  try {
    const { prod_id } = req.params;
    const updates = req.body;

    const result = await executeWithFallback(
      async (provider) => provider.updateDocument('products', prod_id, updates)
    );

    if (!result.success) {
      return res.status(404).json({ message: result.error || 'Product not found' });
    }

    res.json({ message: 'Product updated successfully', ...result });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Failed to update product', error: error.message });
  }
});

// Delete product
app.delete('/products/:prod_id', async (req, res) => {
  try {
    const { prod_id } = req.params;

    const result = await executeWithFallback(
      async (provider) => provider.deleteDocument('products', prod_id)
    );

    if (!result.success) {
      return res.status(404).json({ message: result.error || 'Product not found' });
    }

    res.json({ message: 'Product deleted successfully', ...result });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Failed to delete product', error: error.message });
  }
});

// Search categories
app.get('/categories', async (req, res) => {
  try {
    const {
      q,
      query,
      page = 1,
      limit = 20
    } = req.query;

    const searchQuery = {
      q: q || query
    };

    const options = {
      from: (parseInt(page) - 1) * parseInt(limit),
      size: parseInt(limit)
    };

    const results = await executeWithFallback(
      async (provider) => provider.search('categories', searchQuery, options)
    );

    res.json({
      categories: results.hits,
      pagination: {
        current_page: parseInt(page),
        total_pages: results.pagination.totalPages,
        total_items: results.total,
        items_per_page: parseInt(limit)
      },
      provider: currentProviderName
    });
  } catch (error) {
    console.error('Search categories error:', error);
    res.status(500).json({ message: 'Search failed', error: error.message });
  }
});

// Get index statistics
app.get('/stats/:indexName', async (req, res) => {
  try {
    const { indexName } = req.params;

    const stats = await executeWithFallback(
      async (provider) => provider.getIndexStats(indexName)
    );

    res.json(stats);
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Failed to get stats', error: error.message });
  }
});

// Create index
app.post('/indices/:indexName', async (req, res) => {
  try {
    const { indexName } = req.params;
    const { mapping, settings } = req.body;

    const result = await executeWithFallback(
      async (provider) => provider.createIndex(indexName, { ...mapping, settings })
    );

    res.status(201).json(result);
  } catch (error) {
    console.error('Create index error:', error);
    res.status(500).json({ message: 'Failed to create index', error: error.message });
  }
});

// Delete index
app.delete('/indices/:indexName', async (req, res) => {
  try {
    const { indexName } = req.params;

    const result = await executeWithFallback(
      async (provider) => provider.deleteIndex(indexName)
    );

    res.json(result);
  } catch (error) {
    console.error('Delete index error:', error);
    res.status(500).json({ message: 'Failed to delete index', error: error.message });
  }
});

// Refresh index
app.post('/indices/:indexName/refresh', async (req, res) => {
  try {
    const { indexName } = req.params;

    const result = await executeWithFallback(
      async (provider) => provider.refreshIndex(indexName)
    );

    res.json(result);
  } catch (error) {
    console.error('Refresh index error:', error);
    res.status(500).json({ message: 'Failed to refresh index', error: error.message });
  }
});

// Provider status
app.get('/providers', (req, res) => {
  res.json({
    current: currentProviderName,
    primary: searchProvider ? {
      name: searchProvider.getName(),
      healthy: true
    } : null,
    fallback: fallbackProvider ? {
      name: fallbackProvider.getName(),
      healthy: true
    } : null,
    available: PROVIDER_PRIORITY
  });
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

// Export app for testing
module.exports = app;

// Allow test injection of mock providers
app.__setProviders = (primary, fallback) => {
  searchProvider = primary;
  fallbackProvider = fallback;
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Search Service is running on port ${PORT}`);
        console.log(`Primary provider: ${searchProvider.getName()}`);
        if (fallbackProvider) {
          console.log(`Fallback provider: ${fallbackProvider.getName()}`);
        }
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}