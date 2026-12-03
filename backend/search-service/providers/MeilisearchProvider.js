/**
 * MeilisearchProvider - Meilisearch implementation of SearchProviderInterface
 *
 * Uses the official meilisearch JavaScript SDK
 */

const { MeiliSearch } = require('meilisearch');
const SearchProviderInterface = require('./SearchProviderInterface');

class MeilisearchProvider extends SearchProviderInterface {
  constructor() {
    super();
    this.client = null;
    this.config = null;
    this.isConnected = false;
  }

  /**
   * Initialize Meilisearch client
   * @param {Object} config - Configuration object
   * @param {string} config.host - Meilisearch host URL (e.g., 'http://localhost:7700')
   * @param {string} [config.apiKey] - API key for authentication
   * @param {number} [config.timeout=30000] - Request timeout in ms
   * @returns {Promise<void>}
   */
  async initialize(config) {
    this.config = {
      host: config.host || 'http://localhost:7700',
      apiKey: config.apiKey,
      timeout: config.timeout || 30000
    };

    this.client = new MeiliSearch({
      host: this.config.host,
      apiKey: this.config.apiKey,
      timeout: this.config.timeout
    });

    // Test connection
    try {
      await this.client.getVersion();
      this.isConnected = true;
      console.log(`[${this.getName()}] Connected to Meilisearch at ${this.config.host}`);
    } catch (error) {
      this.isConnected = false;
      console.error(`[${this.getName()}] Failed to connect to Meilisearch:`, error.message);
      throw error;
    }
  }

  /**
   * Check if Meilisearch is healthy
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    if (!this.client || !this.isConnected) {
      return false;
    }

    try {
      const health = await this.client.health();
      return health.status === 'available';
    } catch (error) {
      console.error(`[${this.getName()}] Health check failed:`, error.message);
      return false;
    }
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getName() {
    return 'Meilisearch';
  }

  /**
   * Get or create an index
   * @param {string} indexName - Name of the index
   * @param {Object} [options] - Index options
   * @returns {Promise<Object>} Index instance
   * @private
   */
  async _getIndex(indexName, options = {}) {
    this._ensureConnected();

    try {
      return await this.client.getIndex(indexName);
    } catch (error) {
      // Index doesn't exist, create it
      if (error.message.includes('not found') || error.message.includes('404')) {
        const index = await this.client.createIndex(indexName, options);
        await index.waitForPendingUpdate(index.updateId);
        return index;
      }
      throw error;
    }
  }

  /**
   * Index a single document
   * @param {string} indexName - Name of the index
   * @param {Object} document - Document to index (must have id field)
   * @returns {Promise<Object>} Result of indexing operation
   */
  async indexDocument(indexName, document) {
    this._ensureConnected();

    const { id, ...docBody } = document;
    const documentId = id || document._id;

    if (!documentId) {
      throw new Error('Document must have an id field');
    }

    const docWithId = { ...docBody, id: documentId };

    try {
      const index = await this._getIndex(indexName);
      const task = await index.addDocuments([docWithId], { primaryKey: 'id' });
      await index.waitForPendingUpdate(task.taskUid);

      return {
        success: true,
        id: documentId,
        index: indexName,
        taskUid: task.taskUid
      };
    } catch (error) {
      console.error(`[${this.getName()}] Index document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Bulk index multiple documents
   * @param {string} indexName - Name of the index
   * @param {Array<Object>} documents - Array of documents to index
   * @returns {Promise<Object>} Result of bulk indexing operation
   */
  async bulkIndex(indexName, documents) {
    this._ensureConnected();

    if (!documents || documents.length === 0) {
      return { success: true, indexed: 0, failed: 0, errors: [] };
    }

    // Validate all documents have IDs
    const docsWithIds = documents.map(doc => {
      const { id, ...docBody } = doc;
      const documentId = id || doc._id;

      if (!documentId) {
        throw new Error('All documents must have an id field');
      }

      return { ...docBody, id: documentId };
    });

    try {
      const index = await this._getIndex(indexName);
      const task = await index.addDocuments(docsWithIds, { primaryKey: 'id' });
      await index.waitForPendingUpdate(task.taskUid);

      return {
        success: true,
        indexed: docsWithIds.length,
        failed: 0,
        errors: [],
        taskUid: task.taskUid
      };
    } catch (error) {
      console.error(`[${this.getName()}] Bulk index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Update a document
   * @param {string} indexName - Name of the index
   * @param {string} documentId - Document ID
   * @param {Object} document - Updated document data
   * @returns {Promise<Object>} Result of update operation
   */
  async updateDocument(indexName, documentId, document) {
    this._ensureConnected();

    const docWithId = { ...document, id: documentId };

    try {
      const index = await this._getIndex(indexName);
      const task = await index.updateDocuments([docWithId], { primaryKey: 'id' });
      await index.waitForPendingUpdate(task.taskUid);

      return {
        success: true,
        id: documentId,
        index: indexName,
        taskUid: task.taskUid
      };
    } catch (error) {
      console.error(`[${this.getName()}] Update document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Delete a document
   * @param {string} indexName - Name of the index
   * @param {string} documentId - Document ID
   * @returns {Promise<Object>} Result of delete operation
   */
  async deleteDocument(indexName, documentId) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      const task = await index.deleteDocument(documentId);
      await index.waitForPendingUpdate(task.taskUid);

      return {
        success: true,
        id: documentId,
        index: indexName,
        taskUid: task.taskUid
      };
    } catch (error) {
      if (error.message.includes('not found') || error.message.includes('404')) {
        return { success: false, error: 'Document not found', id: documentId };
      }
      console.error(`[${this.getName()}] Delete document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Search documents
   * @param {string} indexName - Name of the index
   * @param {Object} query - Search query
   * @param {string} [query.q] - Search query string
   * @param {Object} [query.filter] - Filter expressions
   * @param {Object} options - Search options
   * @param {number} [options.limit=20] - Number of results per page
   * @param {number} [options.offset=0] - Offset for pagination
   * @param {Array<string>} [options.sort] - Sort fields
   * @param {Array<string>} [options.attributesToRetrieve] - Fields to return
   * @param {Object} [options.highlight] - Highlight configuration
   * @returns {Promise<Object>} Search results
   */
  async search(indexName, query, options = {}) {
    this._ensureConnected();

    const {
      limit = 20,
      offset = 0,
      sort,
      attributesToRetrieve,
      highlight,
      filter,
      facets
    } = options;

    // Build search parameters
    const searchParams = {
      q: query?.q || '',
      limit,
      offset,
      attributesToRetrieve: attributesToRetrieve || ['*'],
      filter: filter || query?.filter,
      sort,
      facets,
      highlightPreTag: highlight?.preTag || '<mark>',
      highlightPostTag: highlight?.postTag || '</mark>',
      showMatchesPosition: highlight !== false,
      attributesToHighlight: highlight?.attributes || ['*']
    };

    // Remove undefined values
    Object.keys(searchParams).forEach(key => {
      if (searchParams[key] === undefined) {
        delete searchParams[key];
      }
    });

    try {
      const index = await this._getIndex(indexName);
      const response = await index.search(searchParams);

      const hits = response.hits.map(hit => ({
        id: hit.id,
        score: hit._rankingScore || 1.0,
        ...hit,
        _formatted: hit._formatted,
        _matchesPosition: hit._matchesPosition
      }));

      return {
        hits,
        total: response.estimatedTotalHits || response.hits.length,
        maxScore: response.hits.length > 0 ? (response.hits[0]._rankingScore || 1.0) : null,
        took: response.processingTimeMs,
        timedOut: false,
        pagination: {
          from: offset,
          size: limit,
          totalPages: Math.ceil((response.estimatedTotalHits || response.hits.length) / limit)
        },
        facets: response.facetDistribution
      };
    } catch (error) {
      console.error(`[${this.getName()}] Search failed:`, error.message);
      throw error;
    }
  }

  /**
   * Get a document by ID
   * @param {string} indexName - Name of the index
   * @param {string} documentId - Document ID
   * @returns {Promise<Object|null>} Document or null if not found
   */
  async getDocument(indexName, documentId) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      const document = await index.getDocument(documentId);
      return document;
    } catch (error) {
      if (error.message.includes('not found') || error.message.includes('404')) {
        return null;
      }
      console.error(`[${this.getName()}] Get document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Create an index with settings
   * @param {string} indexName - Name of the index
   * @param {Object} settings - Index settings (Meilisearch settings)
   * @returns {Promise<Object>} Result of index creation
   */
  async createIndex(indexName, settings = {}) {
    this._ensureConnected();

    try {
      // Check if index exists
      try {
        await this.client.getIndex(indexName);
        return { success: true, message: 'Index already exists', index: indexName };
      } catch (e) {
        // Index doesn't exist, create it
      }

      const indexOptions = {
        primaryKey: settings.primaryKey || 'id'
      };

      const index = await this.client.createIndex(indexName, indexOptions);

      // Wait for index creation
      await index.waitForPendingUpdate(index.updateId);

      // Apply settings if provided
      if (settings.settings) {
        const settingsTask = await index.updateSettings(settings.settings);
        await index.waitForPendingUpdate(settingsTask.taskUid);
      }

      return {
        success: true,
        index: indexName,
        primaryKey: indexOptions.primaryKey
      };
    } catch (error) {
      console.error(`[${this.getName()}] Create index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Delete an index
   * @param {string} indexName - Name of the index
   * @returns {Promise<Object>} Result of index deletion
   */
  async deleteIndex(indexName) {
    this._ensureConnected();

    try {
      const task = await this.client.deleteIndex(indexName);
      await this.client.waitForTask(task.taskUid);

      return {
        success: true,
        index: indexName,
        taskUid: task.taskUid
      };
    } catch (error) {
      console.error(`[${this.getName()}] Delete index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Check if index exists
   * @param {string} indexName - Name of the index
   * @returns {Promise<boolean>}
   */
  async indexExists(indexName) {
    this._ensureConnected();

    try {
      await this.client.getIndex(indexName);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get index statistics
   * @param {string} indexName - Name of the index
   * @returns {Promise<Object>} Index statistics
   */
  async getIndexStats(indexName) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      const stats = await index.getStats();

      return {
        index: indexName,
        documentCount: stats.numberOfDocuments,
        sizeInBytes: stats.size,
        isIndexing: stats.isIndexing,
        fieldDistribution: stats.fieldDistribution
      };
    } catch (error) {
      console.error(`[${this.getName()}] Get index stats failed:`, error.message);
      throw error;
    }
  }

  /**
   * Refresh index (wait for pending tasks)
   * @param {string} indexName - Name of the index
   * @returns {Promise<Object>} Result of refresh operation
   */
  async refreshIndex(indexName) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      const tasks = await index.getTasks({ status: 'enqueued', limit: 100 });

      for (const task of tasks.results) {
        await index.waitForPendingUpdate(task.uid);
      }

      return {
        success: true,
        index: indexName,
        message: 'All pending tasks completed'
      };
    } catch (error) {
      console.error(`[${this.getName()}] Refresh index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Close Meilisearch client
   * @returns {Promise<void>}
   */
  async close() {
    // Meilisearch client doesn't have a close method
    this.client = null;
    this.isConnected = false;
    console.log(`[${this.getName()}] Connection closed`);
  }

  /**
   * Ensure client is connected
   * @private
   */
  _ensureConnected() {
    if (!this.client || !this.isConnected) {
      throw new Error(`${this.getName()} provider is not initialized or connected`);
    }
  }

  /**
   * Update index settings
   * @param {string} indexName - Name of the index
   * @param {Object} settings - Settings to update
   * @returns {Promise<Object>} Result of settings update
   */
  async updateSettings(indexName, settings) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      const task = await index.updateSettings(settings);
      await index.waitForPendingUpdate(task.taskUid);

      return {
        success: true,
        index: indexName,
        taskUid: task.taskUid
      };
    } catch (error) {
      console.error(`[${this.getName()}] Update settings failed:`, error.message);
      throw error;
    }
  }

  /**
   * Get index settings
   * @param {string} indexName - Name of the index
   * @returns {Promise<Object>} Index settings
   */
  async getSettings(indexName) {
    this._ensureConnected();

    try {
      const index = await this._getIndex(indexName);
      return await index.getSettings();
    } catch (error) {
      console.error(`[${this.getName()}] Get settings failed:`, error.message);
      throw error;
    }
  }
}

module.exports = MeilisearchProvider;