/**
 * Tests for ElasticsearchProvider
 *
 * These tests use a mock Elasticsearch client to test the provider logic
 * without requiring a running Elasticsearch instance.
 */

const ElasticsearchProvider = require('../providers/ElasticsearchProvider');

// Mock the Elasticsearch client
jest.mock('@elastic/elasticsearch', () => {
  return {
    Client: jest.fn().mockImplementation(() => ({
      ping: jest.fn().mockResolvedValue(true),
      cluster: {
        health: jest.fn().mockResolvedValue({ status: 'green' })
      },
      index: jest.fn().mockImplementation((params) => Promise.resolve({
        _id: params.id,
        _index: params.index,
        _version: 1,
        result: 'created'
      })),
      bulk: jest.fn().mockResolvedValue({
        errors: false,
        items: [{ index: { _id: '1', result: 'created' } }],
        took: 10
      }),
      update: jest.fn().mockImplementation((params) => Promise.resolve({
        _id: params.id,
        _index: params.index,
        _version: 2,
        result: 'updated'
      })),
      delete: jest.fn().mockImplementation((params) => Promise.resolve({
        _id: params.id,
        _index: params.index,
        _version: 2,
        result: 'deleted'
      })),
      search: jest.fn().mockResolvedValue({
        hits: {
          hits: [
            { _id: '1', _score: 1.0, _source: { name: 'Test Product', price: 100 } }
          ],
          total: { value: 1 },
          max_score: 1.0
        },
        took: 5,
        timed_out: false
      }),
      get: jest.fn().mockImplementation((params) => {
        if (params.id === '999') {
          return Promise.reject({ meta: { statusCode: 404 } });
        }
        return Promise.resolve({
          _id: params.id,
          _source: { name: 'Test Product', price: 100 }
        });
      }),
      indices: {
        exists: jest.fn().mockResolvedValue(false),
        create: jest.fn().mockResolvedValue({ acknowledged: true, shards_acknowledged: true }),
        delete: jest.fn().mockResolvedValue({ acknowledged: true }),
        getMapping: jest.fn().mockResolvedValue({}),
        getSettings: jest.fn().mockResolvedValue({}),
        stats: jest.fn().mockResolvedValue({
          indices: {
            'test-index': {
              total: { docs: { count: 10 }, store: { size_in_bytes: 1024 } }
            }
          }
        }),
        refresh: jest.fn().mockResolvedValue({ _shards: { total: 1, successful: 1 } })
      },
      close: jest.fn().mockResolvedValue(undefined)
    }))
  };
});

describe('ElasticsearchProvider', () => {
  let provider;
  const mockConfig = {
    node: 'http://localhost:9200',
    username: 'elastic',
    password: 'password'
  };

  beforeEach(() => {
    provider = new ElasticsearchProvider();
  });

  afterEach(async () => {
    if (provider.client) {
      await provider.close();
    }
  });

  describe('initialize', () => {
    test('should initialize with valid config', async () => {
      await provider.initialize(mockConfig);
      expect(provider.isConnected).toBe(true);
      expect(provider.client).toBeDefined();
    });

    test('should initialize with default node when not provided', async () => {
      // Provider has default node, so it should initialize without throwing
      await provider.initialize({});
      expect(provider.isConnected).toBe(true);
      expect(provider.config.node).toBe('http://localhost:9200');
    });
  });

  describe('healthCheck', () => {
    test('should return true when healthy', async () => {
      await provider.initialize(mockConfig);
      const healthy = await provider.healthCheck();
      expect(healthy).toBe(true);
    });

    test('should return false when not connected', async () => {
      const healthy = await provider.healthCheck();
      expect(healthy).toBe(false);
    });
  });

  describe('getName', () => {
    test('should return Elasticsearch', () => {
      expect(provider.getName()).toBe('Elasticsearch');
    });
  });

  describe('indexDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should index a document with id', async () => {
      const result = await provider.indexDocument('products', {
        id: 'prod-1',
        name: 'Test Product',
        price: 100
      });

      expect(result.success).toBe(true);
      expect(result.id).toBe('prod-1');
    });

    test('should throw error for document without id', async () => {
      await expect(provider.indexDocument('products', {
        name: 'Test Product'
      })).rejects.toThrow('Document must have an id field');
    });
  });

  describe('bulkIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should bulk index multiple documents', async () => {
      const result = await provider.bulkIndex('products', [
        { id: '1', name: 'Product 1' },
        { id: '2', name: 'Product 2' }
      ]);

      expect(result.success).toBe(true);
      expect(result.indexed).toBe(2);
    });

    test('should handle empty array', async () => {
      const result = await provider.bulkIndex('products', []);
      expect(result.success).toBe(true);
      expect(result.indexed).toBe(0);
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should search with query', async () => {
      const results = await provider.search('products', { match: { name: 'test' } });

      expect(results.hits).toBeDefined();
      expect(results.total).toBeDefined();
      expect(results.pagination).toBeDefined();
    });

    test('should support pagination options', async () => {
      const results = await provider.search('products', { match_all: {} }, {
        from: 10,
        size: 5
      });

      expect(results.pagination.from).toBe(10);
      expect(results.pagination.size).toBe(5);
    });
  });

  describe('getDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should get document by id', async () => {
      const doc = await provider.getDocument('products', '1');
      expect(doc).toBeDefined();
      expect(doc.id).toBe('1');
    });

    test('should return null for non-existent document', async () => {
      const doc = await provider.getDocument('products', '999');
      expect(doc).toBeNull();
    });
  });

  describe('createIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should create index with mapping', async () => {
      const result = await provider.createIndex('products', {
        properties: {
          name: { type: 'text' },
          price: { type: 'float' }
        }
      });

      expect(result.success).toBe(true);
      expect(result.index).toBe('products');
    });
  });

  describe('advancedSearch', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should perform advanced search with filters and aggregations', async () => {
      // Mock advanced search response
      provider.client.search.mockResolvedValueOnce({
        hits: {
          hits: [{ _id: '1', _score: 1.0, _source: { name: 'Product' } }],
          total: { value: 1 },
          max_score: 1.0
        },
        took: 10,
        timed_out: false,
        aggregations: {
          categories: { buckets: [] }
        }
      });

      const results = await provider.advancedSearch('products', {
        query: { match: { name: 'test' } },
        filters: [{ term: { category_id: 1 } }],
        aggs: { categories: { terms: { field: 'category_id' } } }
      });

      expect(results.hits).toBeDefined();
      expect(results.aggregations).toBeDefined();
    });
  });
});