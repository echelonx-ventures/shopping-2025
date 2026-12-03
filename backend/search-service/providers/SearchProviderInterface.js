/**
 * SearchProviderInterface - Abstract base class for search providers
 *
 * All search providers must implement this interface to ensure
 * consistent behavior across Elasticsearch, Meilisearch, and Database providers.
 */

class SearchProviderInterface {
  /**
   * Initialize the search provider
   * @param {Object} config - Configuration object
   * @returns {Promise<void>}
   */
  async initialize(config) {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Check if the provider is healthy/connected
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Get the provider name
   * @returns {string}
   */
  getName() {
    throw new Error('getName() must be implemented by subclass');
  }

  /**
   * Index a single document
   * @param {string} indexName - Name of the index/collection
   * @param {Object} document - Document to index
   * @param {string} document.id - Unique identifier for the document
   * @returns {Promise<Object>} Result of indexing operation
   */
  async indexDocument(indexName, document) {
    throw new Error('indexDocument() must be implemented by subclass');
  }

  /**
   * Index multiple documents in bulk
   * @param {string} indexName - Name of the index/collection
   * @param {Array<Object>} documents - Array of documents to index
   * @returns {Promise<Object>} Result of bulk indexing operation
   */
  async bulkIndex(indexName, documents) {
    throw new Error('bulkIndex() must be implemented by subclass');
  }

  /**
   * Update a document
   * @param {string} indexName - Name of the index/collection
   * @param {string} documentId - Unique identifier of the document
   * @param {Object} document - Updated document data
   * @returns {Promise<Object>} Result of update operation
   */
  async updateDocument(indexName, documentId, document) {
    throw new Error('updateDocument() must be implemented by subclass');
  }

  /**
   * Delete a document
   * @param {string} indexName - Name of the index/collection
   * @param {string} documentId - Unique identifier of the document
   * @returns {Promise<Object>} Result of delete operation
   */
  async deleteDocument(indexName, documentId) {
    throw new Error('deleteDocument() must be implemented by subclass');
  }

  /**
   * Search documents
   * @param {string} indexName - Name of the index/collection
   * @param {Object} query - Search query object
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results with hits, total, pagination info
   */
  async search(indexName, query, options = {}) {
    throw new Error('search() must be implemented by subclass');
  }

  /**
   * Get a document by ID
   * @param {string} indexName - Name of the index/collection
   * @param {string} documentId - Unique identifier of the document
   * @returns {Promise<Object|null>} Document or null if not found
   */
  async getDocument(indexName, documentId) {
    throw new Error('getDocument() must be implemented by subclass');
  }

  /**
   * Create an index/collection with mapping/schema
   * @param {string} indexName - Name of the index/collection
   * @param {Object} mapping - Index mapping/schema definition
   * @returns {Promise<Object>} Result of index creation
   */
  async createIndex(indexName, mapping) {
    throw new Error('createIndex() must be implemented by subclass');
  }

  /**
   * Delete an index/collection
   * @param {string} indexName - Name of the index/collection
   * @returns {Promise<Object>} Result of index deletion
   */
  async deleteIndex(indexName) {
    throw new Error('deleteIndex() must be implemented by subclass');
  }

  /**
   * Check if an index/collection exists
   * @param {string} indexName - Name of the index/collection
   * @returns {Promise<boolean>}
   */
  async indexExists(indexName) {
    throw new Error('indexExists() must be implemented by subclass');
  }

  /**
   * Get index/collection statistics
   * @param {string} indexName - Name of the index/collection
   * @returns {Promise<Object>} Index statistics
   */
  async getIndexStats(indexName) {
    throw new Error('getIndexStats() must be implemented by subclass');
  }

  /**
   * Refresh index to make recent changes searchable
   * @param {string} indexName - Name of the index/collection
   * @returns {Promise<Object>} Result of refresh operation
   */
  async refreshIndex(indexName) {
    throw new Error('refreshIndex() must be implemented by subclass');
  }

  /**
   * Close the provider connections
   * @returns {Promise<void>}
   */
  async close() {
    throw new Error('close() must be implemented by subclass');
  }
}

module.exports = SearchProviderInterface;