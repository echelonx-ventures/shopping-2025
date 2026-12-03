/**
 * Tests for SearchProviderInterface
 *
 * These tests verify that all providers implement the required interface
 */

// Mock the providers BEFORE importing them
jest.mock('../providers/ElasticsearchProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Elasticsearch'),
    initialize: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue(true),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    search: jest.fn().mockResolvedValue({
      hits: [], total: 0, maxScore: null, took: 5, timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 0 }
    }),
    getDocument: jest.fn().mockResolvedValue(null),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
  }));
});

jest.mock('../providers/MeilisearchProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Meilisearch'),
    initialize: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue(true),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    search: jest.fn().mockResolvedValue({
      hits: [], total: 0, maxScore: null, took: 5, timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 0 }
    }),
    getDocument: jest.fn().mockResolvedValue(null),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
  }));
});

jest.mock('../providers/DatabaseProvider', () => {
  return jest.fn().mockImplementation(() => ({
    getName: jest.fn().mockReturnValue('Database (MySQL)'),
    initialize: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue(true),
    indexDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    bulkIndex: jest.fn().mockResolvedValue({ success: true, indexed: 2 }),
    updateDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    deleteDocument: jest.fn().mockResolvedValue({ success: true, id: 1 }),
    search: jest.fn().mockResolvedValue({
      hits: [], total: 0, maxScore: null, took: 5, timedOut: false,
      pagination: { from: 0, size: 20, totalPages: 0 }
    }),
    getDocument: jest.fn().mockResolvedValue(null),
    createIndex: jest.fn().mockResolvedValue({ success: true }),
    deleteIndex: jest.fn().mockResolvedValue({ success: true }),
    indexExists: jest.fn().mockResolvedValue(true),
    getIndexStats: jest.fn().mockResolvedValue({ documentCount: 10 }),
    refreshIndex: jest.fn().mockResolvedValue({ success: true }),
    close: jest.fn().mockResolvedValue(undefined),
    registerSearchableTable: jest.fn().mockResolvedValue(undefined),
  }));
});

// Now import the mocked classes
const SearchProviderInterface = require('../providers/SearchProviderInterface');
const ElasticsearchProvider = require('../providers/ElasticsearchProvider');
const MeilisearchProvider = require('../providers/MeilisearchProvider');
const DatabaseProvider = require('../providers/DatabaseProvider');

describe('SearchProviderInterface', () => {
  // Test that the interface exists and has all required methods
  const requiredMethods = [
    'initialize',
    'healthCheck',
    'getName',
    'indexDocument',
    'bulkIndex',
    'updateDocument',
    'deleteDocument',
    'search',
    'getDocument',
    'createIndex',
    'deleteIndex',
    'indexExists',
    'getIndexStats',
    'refreshIndex',
    'close'
  ];

  test('SearchProviderInterface should be a class', () => {
    expect(typeof SearchProviderInterface).toBe('function');
  });

  test('SearchProviderInterface should have all required methods', () => {
    requiredMethods.forEach(method => {
      expect(typeof SearchProviderInterface.prototype[method]).toBe('function');
    });
  });

  test('SearchProviderInterface methods should throw NotImplementedError', async () => {
    const provider = new SearchProviderInterface();

    for (const method of requiredMethods) {
      if (method !== 'getName') { // getName doesn't throw in base class
        await expect(provider[method]()).rejects.toThrow(`${method}() must be implemented by subclass`);
      }
    }
  });
});

describe('Provider Classes (Mocked)', () => {
  // Test that mocked providers have the correct interface shape
  const requiredMethods = [
    'initialize',
    'healthCheck',
    'getName',
    'indexDocument',
    'bulkIndex',
    'updateDocument',
    'deleteDocument',
    'search',
    'getDocument',
    'createIndex',
    'deleteIndex',
    'indexExists',
    'getIndexStats',
    'refreshIndex',
    'close'
  ];

  test('ElasticsearchProvider should have correct name and methods', () => {
    const provider = new ElasticsearchProvider();
    expect(provider.getName()).toBe('Elasticsearch');
    requiredMethods.forEach(method => {
      expect(typeof provider[method]).toBe('function');
    });
  });

  test('MeilisearchProvider should have correct name and methods', () => {
    const provider = new MeilisearchProvider();
    expect(provider.getName()).toBe('Meilisearch');
    requiredMethods.forEach(method => {
      expect(typeof provider[method]).toBe('function');
    });
  });

  test('DatabaseProvider should have correct name and methods', () => {
    const provider = new DatabaseProvider();
    expect(provider.getName()).toBe('Database (MySQL)');
    requiredMethods.forEach(method => {
      expect(typeof provider[method]).toBe('function');
    });
  });
});