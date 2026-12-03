/**
 * Integration tests for Search Service
 *
 * These tests verify the main search service endpoints
 */

const request = require('supertest');

// Mock the providers BEFORE importing server
jest.mock('../providers/ElasticsearchProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Elasticsearch'),
    healthCheck: jest.fn().mockResolvedValue(true),
    search: jest.fn().mockResolvedValue({
      hits: [],
      total: 0,
      maxScore: null,
      took: 5,
      timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 0 }
    }),
    getDocument: jest.fn().mockResolvedValue(null),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
    initialize: jest.fn().mockResolvedValue(undefined),
  }));
});

jest.mock('../providers/MeilisearchProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Meilisearch'),
    healthCheck: jest.fn().mockResolvedValue(true),
    search: jest.fn().mockResolvedValue({
      hits: [],
      total: 0,
      maxScore: null,
      took: 5,
      timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 0 }
    }),
    getDocument: jest.fn().mockResolvedValue(null),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
    initialize: jest.fn().mockResolvedValue(undefined),
  }));
});

jest.mock('../providers/DatabaseProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Database (MySQL)'),
    healthCheck: jest.fn().mockResolvedValue(true),
    search: jest.fn().mockResolvedValue({
      hits: [{ prod_id: 1, name: 'Test Product', price: 100 }],
      total: 1,
      maxScore: 1.0,
      took: 5,
      timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 1 }
    }),
    getDocument: jest.fn().mockResolvedValue({ prod_id: 1, name: 'Test Product' }),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
    initialize: jest.fn().mockResolvedValue(undefined),
    registerSearchableTable: jest.fn().mockResolvedValue(undefined),
  }));
});

// Mock the shared module
jest.mock('../../shared', () => {
  const mockDb = {
    queryAll: jest.fn().mockResolvedValue([]),
    queryOne: jest.fn().mockResolvedValue(null),
    query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
    execute: jest.fn().mockResolvedValue([[], []]),
    getConnection: jest.fn().mockResolvedValue({
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      query: jest.fn().mockResolvedValue({ rows: { affectedRows: 0, insertId: 0 }, fields: [] }),
      execute: jest.fn().mockResolvedValue([[], []]),
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    }),
    shutdown: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue({ status: 'healthy' }),
  };

  return {
    initializeServiceProviders: jest.fn().mockResolvedValue({
      mysql: mockDb,
      health: { registerProvider: jest.fn() },
    }),
    getRequiredProvider: jest.fn().mockReturnValue(mockDb),
    getProvider: jest.fn().mockReturnValue(mockDb),
    shutdownServiceProviders: jest.fn().mockResolvedValue(undefined),
    healthCheckAll: jest.fn().mockResolvedValue({ mysql: { status: 'healthy' } }),
    ProviderRegistry: jest.fn().mockImplementation(() => ({
      register: jest.fn(),
      get: jest.fn(),
      getRequired: jest.fn(),
      shutdownAll: jest.fn().mockResolvedValue(undefined),
      healthCheckAll: jest.fn().mockResolvedValue({ mysql: { status: 'healthy' } }),
    })),
    ProviderFactory: jest.fn(),
    ProviderInterface: jest.fn(),
    DatabaseProviderInterface: jest.fn(),
    MySQLProvider: jest.fn(),
    CacheProviderInterface: jest.fn(),
    RedisCacheProvider: jest.fn(),
    MemoryCacheProvider: jest.fn(),
    HealthCheckInterface: jest.fn(),
    HealthCheckResult: jest.fn(),
    HealthCheckManager: jest.fn(),
    HealthStatus: jest.fn(),
    tenantContext: {},
    createTenantResolver: jest.fn(),
    requireTenant: jest.fn(),
    validateTenantAccess: jest.fn(),
    getTenantId: jest.fn(),
    getTenant: jest.fn(),
    resolveFromSubdomain: jest.fn(),
    TENANT_RESOLVER_DEFAULT_CONFIG: {},
  };
});

// Import server after mocks are set up
const app = require('../server');

describe('Search Service Integration', () => {
  let mockPrimaryProvider;
  let mockFallbackProvider;

  beforeEach(() => {
    // Create fresh mock providers for each test
    mockPrimaryProvider = {
      getName: jest.fn().mockReturnValue('Database (MySQL)'),
      healthCheck: jest.fn().mockResolvedValue(true),
      search: jest.fn().mockResolvedValue({
        hits: [{ prod_id: 1, name: 'Test Product', price: 100 }],
        total: 1,
        maxScore: 1.0,
        took: 5,
        timedOut: false,
        pagination: { from: 0, size: 20, totalPages: 1 }
      }),
      getDocument: jest.fn().mockResolvedValue({ prod_id: 1, name: 'Test Product' }),
      indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
      updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      createIndex: jest.fn().mockResolvedValue({ success: true }),
      deleteIndex: jest.fn().mockResolvedValue({ success: true }),
      indexExists: jest.fn().mockResolvedValue(true),
      getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
      refreshIndex: jest.fn().mockResolvedValue({ success: true }),
      close: jest.fn().mockResolvedValue(undefined),
      registerSearchableTable: jest.fn().mockResolvedValue(undefined),
    };

    mockFallbackProvider = {
      getName: jest.fn().mockReturnValue('Meilisearch'),
      healthCheck: jest.fn().mockResolvedValue(true),
      search: jest.fn().mockResolvedValue({
        hits: [],
        total: 0,
        maxScore: null,
        took: 5,
        timedOut: false,
        pagination: { from: 0, size: 20, totalPages: 0 }
      }),
      getDocument: jest.fn().mockResolvedValue(null),
      indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
      updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
      createIndex: jest.fn().mockResolvedValue({ success: true }),
      deleteIndex: jest.fn().mockResolvedValue({ success: true }),
      indexExists: jest.fn().mockResolvedValue(true),
      getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
      refreshIndex: jest.fn().mockResolvedValue({ success: true }),
      close: jest.fn().mockResolvedValue(undefined),
    };

    // Inject mock providers into the app
    app.__setProviders(mockPrimaryProvider, mockFallbackProvider);
  });

  describe('GET /health', () => {
    test('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('OK');
      expect(response.body.service).toBe('Search Service');
      expect(response.body.primaryProvider.name).toBe('Database (MySQL)');
      expect(response.body.primaryProvider.healthy).toBe(true);
    });
  });

  describe('GET /products', () => {
    test('should search products with query', async () => {
      const response = await request(app)
        .get('/products')
        .query({ q: 'test' })
        .expect(200);

      expect(response.body.products).toBeDefined();
      expect(response.body.pagination).toBeDefined();
      expect(response.body.provider).toBeDefined();
    });

    test('should support pagination', async () => {
      const response = await request(app)
        .get('/products')
        .query({ page: 2, limit: 10 })
        .expect(200);

      expect(response.body.pagination.current_page).toBe(2);
      expect(response.body.pagination.items_per_page).toBe(10);
    });

    test('should support filters', async () => {
      const response = await request(app)
        .get('/products')
        .query({ category_id: 1, min_price: 10, max_price: 100 })
        .expect(200);

      expect(response.body.products).toBeDefined();
    });
  });

  describe('POST /products/search', () => {
    test('should perform advanced search', async () => {
      const response = await request(app)
        .post('/products/search')
        .send({
          query: 'test',
          filters: [{ field: 'category_id', value: 1 }],
          from: 0,
          size: 20
        })
        .expect(200);

      expect(response.body.products).toBeDefined();
      expect(response.body.pagination).toBeDefined();
    });
  });

  describe('GET /products/:prod_id', () => {
    test('should get product by ID', async () => {
      const response = await request(app)
        .get('/products/1')
        .expect(200);

      expect(response.body.prod_id).toBe(1);
      expect(response.body.name).toBe('Test Product');
    });

    test('should return 404 for non-existent product', async () => {
      mockPrimaryProvider.getDocument.mockResolvedValueOnce(null);

      const response = await request(app)
        .get('/products/999')
        .expect(404);

      expect(response.body.message).toBe('Product not found');
    });
  });

  describe('POST /products', () => {
    test('should index a product', async () => {
      const response = await request(app)
        .post('/products')
        .send({ prod_id: 1, name: 'New Product', price: 50 })
        .expect(201);

      expect(response.body.message).toBe('Product indexed successfully');
      expect(response.body.id).toBe(1);
    });

    test('should return 400 for missing product ID', async () => {
      const response = await request(app)
        .post('/products')
        .send({ name: 'New Product' })
        .expect(400);

      expect(response.body.message).toBe('Product ID is required');
    });
  });

  describe('POST /products/bulk', () => {
    test('should bulk index products', async () => {
      const response = await request(app)
        .post('/products/bulk')
        .send({ products: [{ prod_id: 1 }, { prod_id: 2 }] })
        .expect(200);

      expect(response.body.message).toBe('Bulk indexing completed');
      expect(response.body.indexed).toBe(2);
    });
  });

  describe('PUT /products/:prod_id', () => {
    test('should update a product', async () => {
      const response = await request(app)
        .put('/products/1')
        .send({ name: 'Updated Product' })
        .expect(200);

      expect(response.body.message).toBe('Product updated successfully');
    });
  });

  describe('DELETE /products/:prod_id', () => {
    test('should delete a product', async () => {
      const response = await request(app)
        .delete('/products/1')
        .expect(200);

      expect(response.body.message).toBe('Product deleted successfully');
    });
  });

  describe('GET /categories', () => {
    test('should search categories', async () => {
      const response = await request(app)
        .get('/categories')
        .query({ q: 'electronics' })
        .expect(200);

      expect(response.body.categories).toBeDefined();
    });
  });

  describe('GET /stats/:indexName', () => {
    test('should return index stats', async () => {
      const response = await request(app)
        .get('/stats/products')
        .expect(200);

      // The endpoint returns stats directly, not wrapped in an object
      expect(response.body).toHaveProperty('documentCount');
    });
  });
});