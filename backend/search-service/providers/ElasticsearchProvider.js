/**
 * ElasticsearchProvider - Elasticsearch implementation of SearchProviderInterface
 *
 * Uses the official @elastic/elasticsearch client
 */

const { Client } = require('@elastic/elasticsearch');
const SearchProviderInterface = require('./SearchProviderInterface');

class ElasticsearchProvider extends SearchProviderInterface {
  constructor() {
    super();
    this.client = null;
    this.config = null;
    this.isConnected = false;
  }

  /**
   * Initialize Elasticsearch client
   * @param {Object} config - Configuration object
   * @param {string} config.node - Elasticsearch node URL (e.g., 'http://localhost:9200')
   * @param {string} [config.username] - Username for authentication
   * @param {string} [config.password] - Password for authentication
   * @param {string} [config.apiKey] - API key for authentication
   * @param {Object} [config.ssl] - SSL configuration
   * @param {number} [config.maxRetries=3] - Maximum retry attempts
   * @param {number} [config.requestTimeout=30000] - Request timeout in ms
   * @returns {Promise<void>}
   */
  async initialize(config) {
    this.config = {
      node: config.node || 'http://localhost:9200',
      maxRetries: config.maxRetries || 3,
      requestTimeout: config.requestTimeout || 30000,
      ...config
    };

    // Set up authentication
    if (config.apiKey) {
      this.config.auth = { apiKey: config.apiKey };
    } else if (config.username && config.password) {
      this.config.auth = { username: config.username, password: config.password };
    }

    // SSL configuration
    if (config.ssl) {
      this.config.ssl = config.ssl;
    }

    this.client = new Client(this.config);

    // Test connection
    try {
      await this.client.ping();
      this.isConnected = true;
      console.log(`[${this.getName()}] Connected to Elasticsearch at ${this.config.node}`);
    } catch (error) {
      this.isConnected = false;
      console.error(`[${this.getName()}] Failed to connect to Elasticsearch:`, error.message);
      throw error;
    }
  }

  /**
   * Check if Elasticsearch is healthy
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    if (!this.client || !this.isConnected) {
      return false;
    }

    try {
      const response = await this.client.cluster.health();
      return response.status !== 'red';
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
    return 'Elasticsearch';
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

    try {
      const response = await this.client.index({
        index: indexName,
        id: documentId,
        document: docBody,
        refresh: 'wait_for'
      });

      return {
        success: true,
        id: response._id,
        index: response._index,
        version: response._version,
        result: response.result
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

    const body = documents.flatMap(doc => {
      const { id, ...docBody } = doc;
      const documentId = id || doc._id;

      if (!documentId) {
        throw new Error('All documents must have an id field');
      }

      return [
        { index: { _index: indexName, _id: documentId } },
        docBody
      ];
    });

    try {
      const response = await this.client.bulk({ body, refresh: 'wait_for' });

      const errors = [];
      let indexed = 0;
      let failed = 0;

      if (response.errors) {
        response.items.forEach((item, idx) => {
          const operation = Object.keys(item)[0];
          if (item[operation].error) {
            failed++;
            errors.push({
              index: idx,
              id: item[operation]._id,
              error: item[operation].error
            });
          } else {
            indexed++;
          }
        });
      } else {
        indexed = documents.length;
      }

      return {
        success: failed === 0,
        indexed,
        failed,
        errors,
        took: response.took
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

    try {
      const response = await this.client.update({
        index: indexName,
        id: documentId,
        doc: document,
        refresh: 'wait_for'
      });

      return {
        success: true,
        id: response._id,
        index: response._index,
        version: response._version,
        result: response.result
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
      const response = await this.client.delete({
        index: indexName,
        id: documentId,
        refresh: 'wait_for'
      });

      return {
        success: true,
        id: response._id,
        index: response._index,
        version: response._version,
        result: response.result
      };
    } catch (error) {
      if (error.meta?.statusCode === 404) {
        return { success: false, error: 'Document not found', id: documentId };
      }
      console.error(`[${this.getName()}] Delete document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Search documents
   * @param {string} indexName - Name of the index
   * @param {Object} query - Search query (Elasticsearch DSL)
   * @param {Object} options - Search options
   * @param {number} [options.from=0] - Offset for pagination
   * @param {number} [options.size=20] - Number of results per page
   * @param {Array<string>} [options.sort] - Sort fields
   * @param {Array<string>} [options._source] - Fields to return
   * @param {Object} [options.highlight] - Highlight configuration
   * @returns {Promise<Object>} Search results
   */
  async search(indexName, query, options = {}) {
    this._ensureConnected();

    const {
      from = 0,
      size = 20,
      sort,
      _source,
      highlight,
      track_total_hits = true
    } = options;

    const searchBody = {
      query: query || { match_all: {} },
      from,
      size,
      track_total_hits
    };

    if (sort) {
      searchBody.sort = sort;
    }

    if (_source) {
      searchBody._source = _source;
    }

    if (highlight) {
      searchBody.highlight = highlight;
    }

    try {
      const response = await this.client.search({
        index: indexName,
        body: searchBody
      });

      const hits = response.hits.hits.map(hit => ({
        id: hit._id,
        score: hit._score,
        ...hit._source,
        highlight: hit.highlight
      }));

      return {
        hits,
        total: typeof response.hits.total === 'object'
          ? response.hits.total.value
          : response.hits.total,
        maxScore: response.hits.max_score,
        took: response.took,
        timedOut: response.timed_out,
        pagination: {
          from,
          size,
          totalPages: Math.ceil(
            (typeof response.hits.total === 'object' ? response.hits.total.value : response.hits.total) / size
          )
        }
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
      const response = await this.client.get({
        index: indexName,
        id: documentId
      });

      return {
        id: response._id,
        ...response._source
      };
    } catch (error) {
      if (error.meta?.statusCode === 404) {
        return null;
      }
      console.error(`[${this.getName()}] Get document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Create an index with mapping
   * @param {string} indexName - Name of the index
   * @param {Object} mapping - Index mapping definition
   * @returns {Promise<Object>} Result of index creation
   */
  async createIndex(indexName, mapping = {}) {
    this._ensureConnected();

    try {
      const exists = await this.client.indices.exists({ index: indexName });
      if (exists) {
        return { success: true, message: 'Index already exists', index: indexName };
      }

      const body = {
        mappings: mapping.properties ? mapping : { properties: mapping },
        settings: mapping.settings || {
          number_of_shards: 1,
          number_of_replicas: 1,
          analysis: {
            analyzer: {
              default: {
                type: 'standard',
                stopwords: '_english_'
              },
              autocomplete: {
                type: 'custom',
                tokenizer: 'standard',
                filter: ['lowercase', 'autocomplete_filter']
              }
            },
            filter: {
              autocomplete_filter: {
                type: 'edge_ngram',
                min_gram: 1,
                max_gram: 20
              }
            }
          }
        }
      };

      const response = await this.client.indices.create({ index: indexName, body });

      return {
        success: true,
        index: indexName,
        acknowledged: response.acknowledged,
        shardsAcknowledged: response.shards_acknowledged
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
      const response = await this.client.indices.delete({ index: indexName });
      return {
        success: true,
        index: indexName,
        acknowledged: response.acknowledged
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
      return await this.client.indices.exists({ index: indexName });
    } catch (error) {
      console.error(`[${this.getName()}] Index exists check failed:`, error.message);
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
      const [stats, mapping, settings] = await Promise.all([
        this.client.indices.stats({ index: indexName }),
        this.client.indices.getMapping({ index: indexName }),
        this.client.indices.getSettings({ index: indexName })
      ]);

      const indexStats = stats.indices[indexName];

      return {
        index: indexName,
        documentCount: indexStats.total.docs.count,
        sizeInBytes: indexStats.total.store.size_in_bytes,
        mapping: mapping[indexName].mappings,
        settings: settings[indexName].settings
      };
    } catch (error) {
      console.error(`[${this.getName()}] Get index stats failed:`, error.message);
      throw error;
    }
  }

  /**
   * Refresh index
   * @param {string} indexName - Name of the index
   * @returns {Promise<Object>} Result of refresh operation
   */
  async refreshIndex(indexName) {
    this._ensureConnected();

    try {
      const response = await this.client.indices.refresh({ index: indexName });
      return {
        success: true,
        index: indexName,
        shards: response._shards
      };
    } catch (error) {
      console.error(`[${this.getName()}] Refresh index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Close Elasticsearch client
   * @returns {Promise<void>}
   */
  async close() {
    if (this.client) {
      await this.client.close();
      this.isConnected = false;
      console.log(`[${this.getName()}] Connection closed`);
    }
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
   * Advanced search with filters, facets, and aggregation
   * @param {string} indexName - Name of the index
   * @param {Object} searchParams - Search parameters
   * @returns {Promise<Object>} Search results with aggregations
   */
  async advancedSearch(indexName, searchParams) {
    this._ensureConnected();

    const {
      query = { match_all: {} },
      filters = [],
      from = 0,
      size = 20,
      sort,
      _source,
      highlight,
      aggs,
      track_total_hits = true
    } = searchParams;

    // Build bool query with filters
    const boolQuery = { must: query };

    if (filters.length > 0) {
      boolQuery.filter = filters;
    }

    const searchBody = {
      query: { bool: boolQuery },
      from,
      size,
      track_total_hits
    };

    if (sort) searchBody.sort = sort;
    if (_source) searchBody._source = _source;
    if (highlight) searchBody.highlight = highlight;
    if (aggs) searchBody.aggs = aggs;

    try {
      const response = await this.client.search({ index: indexName, body: searchBody });

      const hits = response.hits.hits.map(hit => ({
        id: hit._id,
        score: hit._score,
        ...hit._source,
        highlight: hit.highlight
      }));

      return {
        hits,
        total: typeof response.hits.total === 'object'
          ? response.hits.total.value
          : response.hits.total,
        maxScore: response.hits.max_score,
        took: response.took,
        timedOut: response.timed_out,
        aggregations: response.aggregations,
        pagination: {
          from,
          size,
          totalPages: Math.ceil(
            (typeof response.hits.total === 'object' ? response.hits.total.value : response.hits.total) / size
          )
        }
      };
    } catch (error) {
      console.error(`[${this.getName()}] Advanced search failed:`, error.message);
      throw error;
    }
  }
}

module.exports = ElasticsearchProvider;