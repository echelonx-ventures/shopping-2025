/**
 * Tests for MeilisearchProvider
 *
 * These tests use a mock Meilisearch client to test the provider logic
 * without requiring a running Meilisearch instance.
 */

const MeilisearchProvider = require('../providers/MeilisearchProvider');

// Create mock index methods that can be controlled per test
const mockAddDocuments = jest.fn().mockResolvedValue({ taskUid: 1 });
const mockUpdateDocuments = jest.fn().mockResolvedValue({ taskUid: 2 });
const mockDeleteDocument = jest.fn().mockResolvedValue({ taskUid: 3 });
const mockSearch = jest.fn().mockResolvedValue({
  hits: [{ id: '1', name: 'Test Product', price: 100, _rankingScore: 1.0 }],
  estimatedTotalHits: 1,
  processingTimeMs: 5,
  facetDistribution: {}
});
const mockGetDocument = jest.fn().mockResolvedValue({ id: '1', name: 'Test Product', price: 100 });
const mockGetStats = jest.fn().mockResolvedValue({
  numberOfDocuments: 10,
  size: 1024,
  isIndexing: false,
  fieldDistribution: {}
});
const mockGetSettings = jest.fn().mockResolvedValue({});
const mockUpdateSettings = jest.fn().mockResolvedValue({ taskUid: 4 });
const mockGetTasks = jest.fn().mockResolvedValue({ results: [] });
const mockWaitForPendingUpdate = jest.fn().mockResolvedValue({});

const mockIndex = {
  addDocuments: mockAddDocuments,
  updateDocuments: mockUpdateDocuments,
  deleteDocument: mockDeleteDocument,
  search: mockSearch,
  getDocument: mockGetDocument,
  getStats: mockGetStats,
  getSettings: mockGetSettings,
  updateSettings: mockUpdateSettings,
  getTasks: mockGetTasks,
  waitForPendingUpdate: mockWaitForPendingUpdate
};

// Mock the Meilisearch client
jest.mock('meilisearch', () => {
  return {
    MeiliSearch: jest.fn().mockImplementation(() => ({
      getVersion: jest.fn().mockResolvedValue({ version: '1.0.0' }),
      health: jest.fn().mockResolvedValue({ status: 'available' }),
      getIndex: jest.fn().mockImplementation((name) => mockIndex),
      createIndex: jest.fn().mockResolvedValue({
        name: 'test-index',
        primaryKey: 'id',
        updateId: 1,
        waitForPendingUpdate: jest.fn().mockResolvedValue({})
      }),
      deleteIndex: jest.fn().mockResolvedValue({ taskUid: 1 }),
      waitForTask: jest.fn().mockResolvedValue({})
    }))
  };
});

describe('MeilisearchProvider', () => {
  let provider;
  const mockConfig = {
    host: 'http://localhost:7700',
    apiKey: 'master-key'
  };

  beforeEach(() => {
    provider = new MeilisearchProvider();
    // Reset all mocks
    mockAddDocuments.mockClear();
    mockUpdateDocuments.mockClear();
    mockDeleteDocument.mockClear();
    mockSearch.mockClear();
    mockGetDocument.mockClear();
    mockGetStats.mockClear();
    mockGetSettings.mockClear();
    mockUpdateSettings.mockClear();
    mockGetTasks.mockClear();
    mockWaitForPendingUpdate.mockClear();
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

    test('should initialize with default host when not provided', async () => {
      // Provider has default host, so it should initialize without throwing
      await provider.initialize({});
      expect(provider.isConnected).toBe(true);
      expect(provider.config.host).toBe('http://localhost:7700');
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
    test('should return Meilisearch', () => {
      expect(provider.getName()).toBe('Meilisearch');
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
      expect(result.taskUid).toBeDefined();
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

    test('should search with query string', async () => {
      const results = await provider.search('products', { q: 'test' });

      expect(results.hits).toBeDefined();
      expect(results.total).toBeDefined();
      expect(results.pagination).toBeDefined();
    });

    test('should support pagination options', async () => {
      const results = await provider.search('products', { q: '' }, {
        limit: 5,
        offset: 10
      });

      expect(results.pagination.from).toBe(10);
      expect(results.pagination.size).toBe(5);
    });

    test('should support filter option', async () => {
      const results = await provider.search('products', { q: '' }, {
        filter: 'category_id = 1'
      });

      expect(results.hits).toBeDefined();
    });

    test('should support sort option', async () => {
      const results = await provider.search('products', { q: '' }, {
        sort: ['price:asc']
      });

      expect(results.hits).toBeDefined();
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
      // Mock getDocument to throw 404-like error
      mockGetDocument.mockRejectedValueOnce(new Error('Document not found'));

      const doc = await provider.getDocument('products', '999');
      expect(doc).toBeNull();

      // Reset mock for next test
      mockGetDocument.mockResolvedValue({ id: '1', name: 'Test Product', price: 100 });
    });
  });

  describe('createIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should create index with settings', async () => {
      const result = await provider.createIndex('products', {
        primaryKey: 'prod_id',
        settings: {
          searchableAttributes: ['name', 'description'],
          filterableAttributes: ['category_id', 'brand']
        }
      });

      expect(result.success).toBe(true);
      expect(result.index).toBe('products');
    });
  });

  describe('updateSettings', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should update index settings', async () => {
      const result = await provider.updateSettings('products', {
        searchableAttributes: ['name', 'description', 'brand']
      });

      expect(result.success).toBe(true);
      expect(result.taskUid).toBeDefined();
    });
  });
});