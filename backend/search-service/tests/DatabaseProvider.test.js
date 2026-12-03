/**
 * Tests for DatabaseProvider
 *
 * These tests use a mock MySQL pool to test the provider logic
 * without requiring a running MySQL instance.
 */

// Mock mysql2/promise BEFORE importing DatabaseProvider
const mockPool = {
  getConnection: jest.fn().mockResolvedValue({
    ping: jest.fn().mockResolvedValue(true),
    release: jest.fn()
  }),
  execute: jest.fn(),
  end: jest.fn().mockResolvedValue(undefined),
  on: jest.fn()
};

jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => mockPool)
}));

const DatabaseProvider = require('../providers/DatabaseProvider');

describe('DatabaseProvider', () => {
  let provider;
  const mockConfig = {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'password',
    database: 'ecommerce_platform'
  };

  beforeEach(() => {
    provider = new DatabaseProvider();
    mockPool.getConnection.mockResolvedValue({
      ping: jest.fn().mockResolvedValue(true),
      release: jest.fn()
    });
    mockPool.execute.mockReset();
    mockPool.end.mockResolvedValue(undefined);
    jest.clearAllMocks();
  });

  afterEach(async () => {
    if (provider.pool) {
      await provider.close();
    }
  });

  describe('initialize', () => {
    test('should initialize with valid config', async () => {
      await provider.initialize(mockConfig);
      expect(provider.isConnected).toBe(true);
      expect(provider.pool).toBeDefined();
    });

    test('should throw error for connection failure', async () => {
      mockPool.getConnection.mockRejectedValueOnce(new Error('Connection failed'));
      await expect(provider.initialize(mockConfig)).rejects.toThrow('Connection failed');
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
    test('should return Database (MySQL)', () => {
      expect(provider.getName()).toBe('Database (MySQL)');
    });
  });

  describe('registerSearchableTable', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should register a table with searchable columns', async () => {
      await provider.registerSearchableTable('products', [
        'name', 'description', 'sku'
      ], 'prod_id');

      const tables = provider.searchableTables;
      expect(tables.has('products')).toBe(true);
      expect(tables.get('products').columns).toEqual(['name', 'description', 'sku']);
      expect(tables.get('products').primaryKey).toBe('prod_id');
    });
  });

  describe('search', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      // Register the table first
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      // Mock the execute method to return sample data
      mockPool.execute
        .mockResolvedValueOnce([[
          { prod_id: 1, name: 'Test Product', description: 'Test', price: 100 }
        ], []]) // search results
        .mockResolvedValueOnce([[{ total: 1 }], []]); // count results
    });

    test('should search products', async () => {
      const results = await provider.search('products', { q: 'test' }, 0, 10);
      expect(results.hits).toBeDefined();
      expect(results.total).toBe(1);
      expect(results.took).toBeDefined();
    });
  });

  describe('getDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      mockPool.execute.mockResolvedValue([[
        { prod_id: 1, name: 'Test Product', description: 'Test', price: 100 }
      ], []]);
    });

    test('should get document by ID', async () => {
      const doc = await provider.getDocument('products', 1);
      expect(doc).toBeDefined();
      expect(doc.prod_id).toBe(1);
    });

    test('should return null for non-existent document', async () => {
      mockPool.execute.mockResolvedValue([[], []]);
      const doc = await provider.getDocument('products', 999);
      expect(doc).toBeNull();
    });
  });

  describe('indexDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      mockPool.execute.mockResolvedValue([{ insertId: 1 }, []]);
    });

    test('should index a document with id', async () => {
      const result = await provider.indexDocument('products', { prod_id: 1, name: 'New Product', price: 50 });
      expect(result.success).toBe(true);
      expect(result.id).toBe(1);
    });
  });

  describe('bulkIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      mockPool.execute.mockResolvedValue([{ affectedRows: 2 }, []]);
    });

    test('should bulk index documents with ids', async () => {
      const result = await provider.bulkIndex('products', [
        { prod_id: 1, name: 'Product 1', price: 10 },
        { prod_id: 2, name: 'Product 2', price: 20 }
      ]);
      expect(result.success).toBe(true);
      expect(result.indexed).toBe(2);
    });
  });

  describe('updateDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);
    });

    test('should update a document', async () => {
      const result = await provider.updateDocument('products', 1, { name: 'Updated Product' });
      expect(result.success).toBe(true);
      expect(result.id).toBe(1);
    });
  });

  describe('deleteDocument', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      provider.searchableTables.set('products', {
        columns: ['name', 'description', 'sku'],
        primaryKey: 'prod_id'
      });
      mockPool.execute.mockResolvedValue([{ affectedRows: 1 }, []]);
    });

    test('should delete a document', async () => {
      const result = await provider.deleteDocument('products', 1);
      expect(result.success).toBe(true);
      expect(result.id).toBe(1);
    });
  });

  describe('createIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      mockPool.execute.mockResolvedValue([{ affectedRows: 0 }, []]);
    });

    test('should create an index', async () => {
      const result = await provider.createIndex('products', {});
      expect(result.success).toBe(true);
    });
  });

  describe('deleteIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
    });

    test('should return safety message instead of dropping table', async () => {
      const result = await provider.deleteIndex('products');
      expect(result.success).toBe(false);
      expect(result.message).toContain('Dropping tables is not supported');
    });
  });

  describe('indexExists', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      mockPool.execute.mockResolvedValue([[{ table_name: 'products' }], []]);
    });

    test('should return true for existing index', async () => {
      const exists = await provider.indexExists('products');
      expect(exists).toBe(true);
    });

    test('should return false for non-existent index', async () => {
      mockPool.execute.mockResolvedValue([[], []]);
      const exists = await provider.indexExists('nonexistent');
      expect(exists).toBe(false);
    });
  });

  describe('getIndexStats', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      // The provider executes two queries: SHOW TABLE STATUS and SELECT COUNT(*)
      mockPool.execute
        .mockResolvedValueOnce([[{ Data_length: 1024, Index_length: 512, Engine: 'InnoDB', Auto_increment: 11 }], []]) // table status
        .mockResolvedValueOnce([[{ count: 10 }], []]); // row count
    });

    test('should return index stats', async () => {
      const stats = await provider.getIndexStats('products');
      expect(stats.documentCount).toBe(10);
      expect(stats.sizeInBytes).toBe(1536); // Data_length + Index_length
      expect(stats.engine).toBe('InnoDB');
    });
  });

  describe('refreshIndex', () => {
    beforeEach(async () => {
      await provider.initialize(mockConfig);
      mockPool.execute.mockResolvedValue([{ affectedRows: 0 }, []]);
    });

    test('should refresh an index', async () => {
      const result = await provider.refreshIndex('products');
      expect(result.success).toBe(true);
    });
  });

  describe('close', () => {
    test('should close the connection pool', async () => {
      await provider.initialize(mockConfig);
      await provider.close();
      expect(mockPool.end).toHaveBeenCalled();
      expect(provider.isConnected).toBe(false);
    });
  });
});