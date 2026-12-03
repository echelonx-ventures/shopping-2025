/**
 * Search Provider Adapters
 *
 * Unified interface for search providers: Elasticsearch, Meilisearch, Database, etc.
 */

const crypto = require('crypto');

/**
 * Base Search Adapter Interface
 */
class SearchAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Index a document
   * @param {Object} params - Index parameters
   * @returns {Promise<Object>} Index result
   */
  async index(params) {
    throw new Error('index not implemented');
  }

  /**
   * Bulk index documents
   * @param {Object[]} documents - Documents to index
   * @returns {Promise<Object>} Bulk index result
   */
  async bulkIndex(documents) {
    throw new Error('bulkIndex not implemented');
  }

  /**
   * Search documents
   * @param {Object} params - Search parameters
   * @returns {Promise<Object>} Search results
   */
  async search(params) {
    throw new Error('search not implemented');
  }

  /**
   * Get document by ID
   * @param {Object} params - Get parameters
   * @returns {Promise<Object>} Document
   */
  async get(params) {
    throw new Error('get not implemented');
  }

  /**
   * Update document
   * @param {Object} params - Update parameters
   * @returns {Promise<Object>} Update result
   */
  async update(params) {
    throw new Error('update not implemented');
  }

  /**
   * Delete document
   * @param {Object} params - Delete parameters
   * @returns {Promise<Object>} Delete result
   */
  async delete(params) {
    throw new Error('delete not implemented');
  }

  /**
   * Create index
   * @param {Object} params - Index creation parameters
   * @returns {Promise<Object>} Create result
   */
  async createIndex(params) {
    throw new Error('createIndex not implemented');
  }

  /**
   * Delete index
   * @param {Object} params - Delete index parameters
   * @returns {Promise<Object>} Delete result
   */
  async deleteIndex(params) {
    throw new Error('deleteIndex not implemented');
  }

  /**
   * Check if index exists
   * @param {string} index - Index name
   * @returns {Promise<boolean>} Exists
   */
  async indexExists(index) {
    throw new Error('indexExists not implemented');
  }

  /**
   * Get index stats
   * @param {string} index - Index name
   * @returns {Promise<Object>} Index stats
   */
  async getIndexStats(index) {
    throw new Error('getIndexStats not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }
}

/**
 * Elasticsearch Search Adapter
 */
class ElasticsearchSearchAdapter extends SearchAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { Client } = require('@elastic/elasticsearch');

    this.client = new Client({
      node: config.node || 'http://localhost:9200',
      auth: config.auth ? {
        username: config.auth.username,
        password: config.auth.password
      } : undefined,
      ssl: config.ssl,
      maxRetries: config.maxRetries || 3,
      requestTimeout: config.requestTimeout || 30000,
      sniffOnStart: config.sniffOnStart !== false
    });
  }

  async index(params) {
    this._validateParams(params, ['index', 'id', 'document']);

    const response = await this.client.index({
      index: params.index,
      id: params.id,
      document: params.document,
      refresh: params.refresh || 'wait_for',
      routing: params.routing,
      pipeline: params.pipeline
    });

    return {
      id: response._id,
      index: response._index,
      version: response._version,
      result: response.result,
      provider: 'elasticsearch'
    };
  }

  async bulkIndex(documents) {
    const body = documents.flatMap(doc => [
      { index: { _index: doc.index, _id: doc.id, routing: doc.routing } },
      doc.document
    ]);

    const response = await this.client.bulk({ body, refresh: 'wait_for' });

    return {
      took: response.took,
      errors: response.errors,
      items: response.items.map(item => ({
        index: item.index._index,
        id: item.index._id,
        status: item.index.status,
        error: item.index.error
      })),
      provider: 'elasticsearch'
    };
  }

  async search(params) {
    this._validateParams(params, ['index', 'query']);

    const response = await this.client.search({
      index: params.index,
      query: params.query,
      size: params.size || 10,
      from: params.from || 0,
      sort: params.sort,
      aggs: params.aggs,
      highlight: params.highlight,
      suggest: params.suggest,
      track_total_hits: params.trackTotalHits !== false,
      timeout: params.timeout
    });

    return {
      hits: response.hits.hits.map(hit => ({
        id: hit._id,
        index: hit._index,
        score: hit._score,
        source: hit._source,
        highlight: hit.highlight,
        sort: hit.sort
      })),
      total: response.hits.total,
      maxScore: response.hits.max_score,
      took: response.took,
      timedOut: response.timed_out,
      aggregations: response.aggregations,
      suggest: response.suggest,
      provider: 'elasticsearch'
    };
  }

  async get(params) {
    this._validateParams(params, ['index', 'id']);

    const response = await this.client.get({
      index: params.index,
      id: params.id,
      routing: params.routing,
      _source: params.source,
      _source_excludes: params.sourceExcludes
    });

    return {
      id: response._id,
      index: response._index,
      version: response._version,
      source: response._source,
      found: response.found,
      provider: 'elasticsearch'
    };
  }

  async update(params) {
    this._validateParams(params, ['index', 'id', 'document']);

    const response = await this.client.update({
      index: params.index,
      id: params.id,
      doc: params.document,
      doc_as_upsert: params.upsert || false,
      refresh: params.refresh || 'wait_for',
      routing: params.routing,
      script: params.script
    });

    return {
      id: response._id,
      index: response._index,
      version: response._version,
      result: response.result,
      provider: 'elasticsearch'
    };
  }

  async delete(params) {
    this._validateParams(params, ['index', 'id']);

    const response = await this.client.delete({
      index: params.index,
      id: params.id,
      refresh: params.refresh || 'wait_for',
      routing: params.routing
    });

    return {
      id: response._id,
      index: response._index,
      version: response._version,
      result: response.result,
      provider: 'elasticsearch'
    };
  }

  async createIndex(params) {
    this._validateParams(params, ['index']);

    const response = await this.client.indices.create({
      index: params.index,
      settings: params.settings,
      mappings: params.mappings,
      aliases: params.aliases
    });

    return {
      index: params.index,
      acknowledged: response.acknowledged,
      shardsAcknowledged: response.shards_acknowledged,
      provider: 'elasticsearch'
    };
  }

  async deleteIndex(params) {
    this._validateParams(params, ['index']);

    const response = await this.client.indices.delete({
      index: params.index
    });

    return {
      index: params.index,
      acknowledged: response.acknowledged,
      provider: 'elasticsearch'
    };
  }

  async indexExists(index) {
    const response = await this.client.indices.exists({ index });
    return response.statusCode === 200;
  }

  async getIndexStats(index) {
    const response = await this.client.indices.stats({ index });
    const stats = response.indices[index];

    return {
      index,
      docs: stats.total.docs.count,
      size: stats.total.store.size_in_bytes,
      shards: stats.shards,
      provider: 'elasticsearch'
    };
  }

  async healthCheck() {
    try {
      const health = await this.client.cluster.health();
      return {
        status: health.status === 'green' ? 'healthy' : health.status === 'yellow' ? 'degraded' : 'unhealthy',
        provider: 'elasticsearch',
        cluster: health.cluster_name,
        nodes: health.number_of_nodes,
        shards: health.active_shards
      };
    } catch (error) {
      return { status: 'unhealthy', provider: 'elasticsearch', error: error.message };
    }
  }

  async shutdown() {
    await this.client.close();
    this.initialized = false;
  }
}

/**
 * Meilisearch Search Adapter
 */
class MeilisearchSearchAdapter extends SearchAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { MeiliSearch } = require('meilisearch');

    this.client = new MeiliSearch({
      host: config.host || 'http://localhost:7700',
      apiKey: config.apiKey
    });
  }

  async index(params) {
    this._validateParams(params, ['index', 'document']);

    const index = this.client.index(params.index);
    const document = { ...params.document, id: params.id || crypto.randomUUID() };

    const task = await index.addDocuments([document], { primaryKey: 'id' });
    await this._waitForTask(task.taskUid);

    return {
      id: document.id,
      index: params.index,
      provider: 'meilisearch'
    };
  }

  async bulkIndex(documents) {
    const results = [];

    for (const doc of documents) {
      const index = this.client.index(doc.index);
      const documentsToAdd = Array.isArray(doc.document) ? doc.document : [doc.document];
      const task = await index.addDocuments(documentsToAdd, { primaryKey: 'id' });
      await this._waitForTask(task.taskUid);
      results.push({ index: doc.index, taskUid: task.taskUid });
    }

    return { results, provider: 'meilisearch' };
  }

  async search(params) {
    this._validateParams(params, ['index', 'query']);

    const index = this.client.index(params.index);
    const searchParams = {
      q: params.query,
      limit: params.size || 20,
      offset: params.from || 0,
      sort: params.sort,
      filter: params.filter,
      facets: params.facets,
      attributesToRetrieve: params.attributesToRetrieve,
      attributesToCrop: params.attributesToCrop,
      cropLength: params.cropLength,
      showMatchesPosition: params.showMatchesPosition,
      highlightPreTag: params.highlightPreTag,
      highlightPostTag: params.highlightPostTag,
      showRankingScore: params.showRankingScore
    };

    const response = await index.search('', searchParams);

    return {
      hits: response.hits.map(hit => ({
        id: hit.id,
        score: hit._rankingScore,
        source: hit,
        highlights: hit._formatted
      })),
      total: response.estimatedTotalHits,
      took: response.processingTimeMs,
      facets: response.facetDistribution,
      provider: 'meilisearch'
    };
  }

  async get(params) {
    this._validateParams(params, ['index', 'id']);

    const index = this.client.index(params.index);
    const document = await index.getDocument(params.id);

    return {
      id: document.id,
      index: params.index,
      source: document,
      provider: 'meilisearch'
    };
  }

  async update(params) {
    this._validateParams(params, ['index', 'document']);

    const index = this.client.index(params.index);
    const task = await index.updateDocuments([params.document], { primaryKey: 'id' });
    await this._waitForTask(task.taskUid);

    return {
      id: params.document.id,
      index: params.index,
      provider: 'meilisearch'
    };
  }

  async delete(params) {
    this._validateParams(params, ['index', 'id']);

    const index = this.client.index(params.index);
    const task = await index.deleteDocument(params.id);
    await this._waitForTask(task.taskUid);

    return {
      id: params.id,
      index: params.index,
      provider: 'meilisearch'
    };
  }

  async createIndex(params) {
    this._validateParams(params, ['index']);

    const task = await this.client.createIndex(params.index, { primaryKey: 'id' });
    await this._waitForTask(task.taskUid);

    // Apply settings if provided
    if (params.settings) {
      const index = this.client.index(params.index);
      if (params.settings.searchableAttributes) {
        await index.updateSearchableAttributes(params.settings.searchableAttributes);
      }
      if (params.settings.filterableAttributes) {
        await index.updateFilterableAttributes(params.settings.filterableAttributes);
      }
      if (params.settings.sortableAttributes) {
        await index.updateSortableAttributes(params.settings.sortableAttributes);
      }
      if (params.settings.rankingRules) {
        await index.updateRankingRules(params.settings.rankingRules);
      }
    }

    return {
      index: params.index,
      provider: 'meilisearch'
    };
  }

  async deleteIndex(params) {
    this._validateParams(params, ['index']);

    const task = await this.client.deleteIndex(params.index);
    await this._waitForTask(task.taskUid);

    return {
      index: params.index,
      provider: 'meilisearch'
    };
  }

  async indexExists(index) {
    try {
      await this.client.getIndex(index);
      return true;
    } catch {
      return false;
    }
  }

  async getIndexStats(index) {
    const idx = this.client.index(index);
    const stats = await idx.getStats();

    return {
      index,
      docs: stats.numberOfDocuments,
      size: stats.size,
      provider: 'meilisearch'
    };
  }

  async healthCheck() {
    try {
      const health = await this.client.health();
      return {
        status: health.status === 'available' ? 'healthy' : 'degraded',
        provider: 'meilisearch',
        status: health.status
      };
    } catch (error) {
      return { status: 'unhealthy', provider: 'meilisearch', error: error.message };
    }
  }

  async _waitForTask(taskUid) {
    while (true) {
      const task = await this.client.getTask(taskUid);
      if (task.status === 'succeeded') return;
      if (task.status === 'failed') throw new Error(`Task failed: ${task.error}`);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}

/**
 * Database Search Adapter (Full-text search via SQL)
 */
class DatabaseSearchAdapter extends SearchAdapter {
  constructor() {
    super();
    this.db = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.db = config.db; // Expecting a database connection pool
    this.dialect = config.dialect || 'mysql'; // mysql, postgresql, sqlite
  }

  async index(params) {
    this._validateParams(params, ['index', 'document']);
    // Table name = index
    const table = params.index;
    const doc = params.document;
    const id = params.id || doc.id || crypto.randomUUID();

    const columns = Object.keys(doc);
    const values = Object.values(doc);
    const placeholders = columns.map(() => '?').join(', ');

    const query = `INSERT INTO \`${table}\` (\`id\`, ${columns.map(c => `\`${c}\``).join(', ')}) VALUES (?, ${placeholders}) ON DUPLICATE KEY UPDATE ${columns.map(c => `\`${c}\` = VALUES(\`${c}\`)`).join(', ')}`;

    await this.db.execute(query, [id, ...values]);

    return { id, index: table, provider: 'database' };
  }

  async bulkIndex(documents) {
    // Batch insert
    for (const doc of documents) {
      await this.index(doc);
    }
    return { count: documents.length, provider: 'database' };
  }

  async search(params) {
    this._validateParams(params, ['index', 'query']);

    const table = params.index;
    const query = params.query;
    const size = params.size || 10;
    const from = params.from || 0;

    // Simple LIKE search - in production would use full-text search
    const whereClause = this._buildWhereClause(query, params.filter);
    const orderBy = params.sort ? this._buildOrderBy(params.sort) : '';

    const countQuery = `SELECT COUNT(*) as total FROM \`${table}\` WHERE ${whereClause}`;
    const [countResult] = await this.db.execute(countQuery);
    const total = countResult[0].total;

    const searchQuery = `SELECT * FROM \`${table}\` WHERE ${whereClause} ${orderBy} LIMIT ? OFFSET ?`;
    const [rows] = await this.db.execute(searchQuery, [size, from]);

    return {
      hits: rows.map(row => ({ id: row.id, source: row })),
      total,
      provider: 'database'
    };
  }

  async get(params) {
    this._validateParams(params, ['index', 'id']);

    const [rows] = await this.db.execute(`SELECT * FROM \`${params.index}\` WHERE \`id\` = ?`, [params.id]);

    return {
      id: params.id,
      index: params.index,
      source: rows[0],
      found: rows.length > 0,
      provider: 'database'
    };
  }

  async update(params) {
    this._validateParams(params, ['index', 'id', 'document']);

    const table = params.index;
    const doc = params.document;
    const columns = Object.keys(doc).filter(k => k !== 'id');
    const values = columns.map(c => doc[c]);

    const query = `UPDATE \`${table}\` SET ${columns.map(c => `\`${c}\` = ?`).join(', ')} WHERE \`id\` = ?`;
    await this.db.execute(query, [...values, params.id]);

    return { id: params.id, index: table, provider: 'database' };
  }

  async delete(params) {
    this._validateParams(params, ['index', 'id']);

    await this.db.execute(`DELETE FROM \`${params.index}\` WHERE \`id\` = ?`, [params.id]);

    return { id: params.id, index: params.index, provider: 'database' };
  }

  async createIndex(params) {
    this._validateParams(params, ['index']);

    // Create table with full-text index
    const columns = params.mappings || { id: 'VARCHAR(36) PRIMARY KEY' };
    const columnDefs = Object.entries(columns).map(([name, type]) => `\`${name}\` ${type}`).join(', ');
    const fulltextCols = Object.keys(columns).filter(k => k !== 'id').join(', ');

    let query = `CREATE TABLE IF NOT EXISTS \`${params.index}\` (${columnDefs})`;
    if (fulltextCols) {
      query += `, FULLTEXT(${fulltextCols})`;
    }

    await this.db.execute(query);

    return { index: params.index, provider: 'database' };
  }

  async deleteIndex(params) {
    this._validateParams(params, ['index']);

    await this.db.execute(`DROP TABLE IF EXISTS \`${params.index}\``);

    return { index: params.index, provider: 'database' };
  }

  async indexExists(index) {
    const [rows] = await this.db.execute(`SHOW TABLES LIKE ?`, [index]);
    return rows.length > 0;
  }

  async getIndexStats(index) {
    const [rows] = await this.db.execute(`SELECT COUNT(*) as count FROM \`${index}\``);
    return { index, docs: rows[0].count, provider: 'database' };
  }

  _buildWhereClause(query, filters) {
    // Simple implementation - would use full-text search in production
    if (this.dialect === 'mysql') {
      return `MATCH(${Object.keys(filters || {}).join(',')}) AGAINST(? IN BOOLEAN MODE)`;
    }
    return `1=1`; // Placeholder
  }

  _buildOrderBy(sort) {
    if (!sort) return '';
    const orders = Array.isArray(sort) ? sort : [sort];
    return `ORDER BY ${orders.map(s => `\`${s.field}\` ${s.order || 'ASC'}`).join(', ')}`;
  }

  async healthCheck() {
    try {
      await this.db.execute('SELECT 1');
      return { status: 'healthy', provider: 'database' };
    } catch (error) {
      return { status: 'unhealthy', provider: 'database', error: error.message };
    }
  }
}

/**
 * Algolia Search Adapter
 */
class AlgoliaSearchAdapter extends SearchAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const algoliasearch = require('algoliasearch');
    this.client = algoliasearch(config.applicationId, config.apiKey);
  }

  async index(params) {
    this._validateParams(params, ['index', 'document']);

    const index = this.client.initIndex(params.index);
    const document = { ...params.document, objectID: params.id || params.document.objectID };

    const response = await index.saveObject(document, { autoGenerateObjectIDIfNotExist: true });

    return {
      id: response.objectID,
      index: params.index,
      taskID: response.taskID,
      provider: 'algolia'
    };
  }

  async bulkIndex(documents) {
    const operations = documents.map(doc => ({
      action: 'addObject',
      indexName: doc.index,
      body: doc.document
    }));

    const response = await this.client.batch(operations);

    return {
      taskIDs: response.taskIDs,
      objectIDs: response.objectIDs,
      provider: 'algolia'
    };
  }

  async search(params) {
    this._validateParams(params, ['index', 'query']);

    const index = this.client.initIndex(params.index);
    const response = await index.search(params.query, {
      hitsPerPage: params.size || 20,
      page: Math.floor((params.from || 0) / (params.size || 20)),
      attributesToRetrieve: params.attributesToRetrieve,
      attributesToHighlight: params.attributesToHighlight,
      facets: params.facets,
      filters: params.filter,
      sortBy: params.sort
    });

    return {
      hits: response.hits.map(hit => ({
        id: hit.objectID,
        source: hit,
        highlights: hit._highlightResult
      })),
      total: response.nbHits,
      page: response.page,
      hitsPerPage: response.hitsPerPage,
      processingTimeMS: response.processingTimeMS,
      facets: response.facets,
      provider: 'algolia'
    };
  }

  async get(params) {
    this._validateParams(params, ['index', 'id']);

    const index = this.client.initIndex(params.index);
    const object = await index.getObject(params.id);

    return {
      id: params.id,
      index: params.index,
      source: object,
      provider: 'algolia'
    };
  }

  async update(params) {
    this._validateParams(params, ['index', 'document']);

    const index = this.client.initIndex(params.index);
    const response = await index.partialUpdateObject(params.document, { createIfNotExists: true });

    return {
      id: params.document.objectID,
      index: params.index,
      taskID: response.taskID,
      provider: 'algolia'
    };
  }

  async delete(params) {
    this._validateParams(params, ['index', 'id']);

    const index = this.client.initIndex(params.index);
    const response = await index.deleteObject(params.id);

    return {
      id: params.id,
      index: params.index,
      taskID: response.taskID,
      provider: 'algolia'
    };
  }

  async createIndex(params) {
    this._validateParams(params, ['index']);

    const index = this.client.initIndex(params.index);
    if (params.settings) {
      await index.setSettings(params.settings);
    }

    return { index: params.index, provider: 'algolia' };
  }

  async deleteIndex(params) {
    this._validateParams(params, ['index']);

    const index = this.client.initIndex(params.index);
    await index.delete();

    return { index: params.index, provider: 'algolia' };
  }

  async indexExists(index) {
    try {
      const indices = await this.client.listIndices();
      return indices.items.some(i => i.name === index);
    } catch {
      return false;
    }
  }

  async getIndexStats(index) {
    const idx = this.client.initIndex(index);
    const settings = await idx.getSettings();

    return {
      index,
      provider: 'algolia',
      settings
    };
  }

  async healthCheck() {
    try {
      // Algolia doesn't have a direct health endpoint
      // Try a simple operation
      const indices = await this.client.listIndices();
      return { status: 'healthy', provider: 'algolia', indicesCount: indices.items.length };
    } catch (error) {
      return { status: 'unhealthy', provider: 'algolia', error: error.message };
    }
  }
}

// Export all adapters
module.exports = {
  SearchAdapter,
  ElasticsearchSearchAdapter,
  MeilisearchSearchAdapter,
  DatabaseSearchAdapter,
  AlgoliaSearchAdapter
};