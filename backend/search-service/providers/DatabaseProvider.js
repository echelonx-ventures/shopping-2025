/**
 * DatabaseProvider - MySQL Database implementation of SearchProviderInterface
 *
 * Fallback provider that uses MySQL full-text search and LIKE queries
 * for when Elasticsearch or Meilisearch are not available.
 */

const mysql = require('mysql2/promise');
const SearchProviderInterface = require('./SearchProviderInterface');

class DatabaseProvider extends SearchProviderInterface {
  constructor() {
    super();
    this.pool = null;
    this.config = null;
    this.isConnected = false;
    this.searchableTables = new Map(); // Track which tables have full-text indexes
  }

  /**
   * Initialize MySQL connection pool
   * @param {Object} config - Configuration object
   * @param {string} config.host - Database host
   * @param {number} config.port - Database port
   * @param {string} config.user - Database user
   * @param {string} config.password - Database password
   * @param {string} config.database - Database name
   * @param {number} [config.connectionLimit=10] - Connection pool limit
   * @returns {Promise<void>}
   */
  async initialize(config) {
    this.config = {
      host: config.host || 'localhost',
      port: config.port || 3306,
      user: config.user || 'root',
      password: config.password || '',
      database: config.database || 'ecommerce_platform',
      connectionLimit: config.connectionLimit || 10,
      waitForConnections: true,
      queueLimit: 0
    };

    this.pool = mysql.createPool(this.config);

    // Test connection
    try {
      const connection = await this.pool.getConnection();
      await connection.ping();
      connection.release();
      this.isConnected = true;
      console.log(`[${this.getName()}] Connected to MySQL at ${this.config.host}:${this.config.port}/${this.config.database}`);
    } catch (error) {
      this.isConnected = false;
      console.error(`[${this.getName()}] Failed to connect to MySQL:`, error.message);
      throw error;
    }
  }

  /**
   * Check if MySQL is healthy
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    if (!this.pool || !this.isConnected) {
      return false;
    }

    try {
      const connection = await this.pool.getConnection();
      await connection.ping();
      connection.release();
      return true;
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
    return 'Database (MySQL)';
  }

  /**
   * Register a table as searchable with its searchable columns
   * @param {string} tableName - Table name
   * @param {Array<string>} searchableColumns - Columns to search
   * @param {string} primaryKey - Primary key column (default: 'id')
   * @returns {Promise<void>}
   */
  async registerSearchableTable(tableName, searchableColumns, primaryKey = 'id') {
    this.searchableTables.set(tableName, {
      columns: searchableColumns,
      primaryKey
    });

    // Try to create full-text index if it doesn't exist
    await this._createFullTextIndex(tableName, searchableColumns);
  }

  /**
   * Create full-text index on a table
   * @param {string} tableName - Table name
   * @param {Array<string>} columns - Columns to index
   * @returns {Promise<void>}
   * @private
   */
  async _createFullTextIndex(tableName, columns) {
    if (!this.pool) return;

    const indexName = `ft_idx_${tableName}_${columns.join('_')}`;
    const columnList = columns.map(c => `\`${c}\``).join(', ');

    try {
      // Check if full-text index exists
      const [indexes] = await this.pool.execute(
        `SHOW INDEX FROM \`${tableName}\` WHERE Index_type = 'FULLTEXT'`
      );

      const exists = indexes.some(idx => idx.Key_name === indexName);

      if (!exists) {
        await this.pool.execute(
          `ALTER TABLE \`${tableName}\` ADD FULLTEXT INDEX \`${indexName}\` (${columnList})`
        );
        console.log(`[${this.getName()}] Created full-text index ${indexName} on ${tableName}`);
      }
    } catch (error) {
      // Full-text index creation might fail if columns don't support it
      // Fall back to LIKE queries
      console.warn(`[${this.getName()}] Could not create full-text index on ${tableName}:`, error.message);
    }
  }

  /**
   * Build search query for a table
   * @param {string} tableName - Table name
   * @param {Object} query - Search query
   * @param {Object} options - Search options
   * @returns {Object} { sql, params }
   * @private
   */
  _buildSearchQuery(tableName, query, options = {}) {
    const tableConfig = this.searchableTables.get(tableName);

    if (!tableConfig) {
      throw new Error(`Table ${tableName} is not registered as searchable`);
    }

    const { columns, primaryKey } = tableConfig;
    const { from = 0, size = 20, sort, order = 'DESC' } = options;

    let whereClause = 'WHERE 1=1';
    const params = [];

    // Build search condition
    if (query) {
      if (query.q || query.query) {
        const searchTerm = query.q || query.query;
        const useFullText = columns.length > 0;

        if (useFullText) {
          // Try full-text search first
          const matchColumns = columns.map(c => `\`${c}\``).join(', ');
          whereClause += ` AND MATCH(${matchColumns}) AGAINST(? IN NATURAL LANGUAGE MODE)`;
          params.push(searchTerm);
        } else {
          // Fallback to LIKE queries
          const likeConditions = columns.map(c => `\`${c}\` LIKE ?`).join(' OR ');
          whereClause += ` AND (${likeConditions})`;
          columns.forEach(() => params.push(`%${searchTerm}%`));
        }
      }

      // Handle filters
      if (query.filter) {
        if (Array.isArray(query.filter)) {
          query.filter.forEach(filter => {
            if (filter.field && filter.value !== undefined) {
              const operator = filter.operator || '=';
              whereClause += ` AND \`${filter.field}\` ${operator} ?`;
              params.push(filter.value);
            }
          });
        } else if (typeof query.filter === 'object') {
          Object.entries(query.filter).forEach(([field, value]) => {
            whereClause += ` AND \`${field}\` = ?`;
            params.push(value);
          });
        }
      }

      // Handle category filter
      if (query.category_id) {
        whereClause += ` AND \`category_id\` = ?`;
        params.push(query.category_id);
      }

      // Handle price range
      if (query.min_price !== undefined) {
        whereClause += ` AND \`price\` >= ?`;
        params.push(query.min_price);
      }
      if (query.max_price !== undefined) {
        whereClause += ` AND \`price\` <= ?`;
        params.push(query.max_price);
      }
    }

    // Build ORDER BY
    let orderBy = '';
    if (sort) {
      const sortField = Array.isArray(sort) ? sort[0] : sort;
      const sortOrder = Array.isArray(sort) && sort[1] ? sort[1] : order;
      orderBy = `ORDER BY \`${sortField}\` ${sortOrder}`;
    } else {
      orderBy = `ORDER BY \`${primaryKey}\` ${order}`;
    }

    // Build SELECT
    const selectFields = options.attributesToRetrieve
      ? options.attributesToRetrieve.map(f => `\`${f}\``).join(', ')
      : '*';

    // Main query
    const sql = `SELECT ${selectFields} FROM \`${tableName}\` ${whereClause} ${orderBy} LIMIT ? OFFSET ?`;
    params.push(size, from);

    // Count query
    const countSql = `SELECT COUNT(*) as total FROM \`${tableName}\` ${whereClause}`;
    const countParams = params.slice(0, -2); // Remove limit and offset

    return { sql, params, countSql, countParams };
  }

  /**
   * Index a single document (insert into database)
   * @param {string} tableName - Table name (used as indexName)
   * @param {Object} document - Document to insert
   * @returns {Promise<Object>} Result of insert operation
   */
  async indexDocument(tableName, document) {
    this._ensureConnected();

    const tableConfig = this.searchableTables.get(tableName);
    const primaryKey = tableConfig?.primaryKey || 'id';

    const { id, ...docBody } = document;
    const documentId = id || document[primaryKey];

    if (!documentId) {
      throw new Error('Document must have an id field');
    }

    const fields = Object.keys(docBody);
    const values = Object.values(docBody);
    const placeholders = fields.map(() => '?').join(', ');
    const fieldList = fields.map(f => `\`${f}\``).join(', ');

    // Include primary key if provided
    const allFields = documentId ? [primaryKey, ...fields] : fields;
    const allValues = documentId ? [documentId, ...values] : values;
    const allPlaceholders = allFields.map(() => '?').join(', ');
    const allFieldList = allFields.map(f => `\`${f}\``).join(', ');

    try {
      const [result] = await this.pool.execute(
        `INSERT INTO \`${tableName}\` (${allFieldList}) VALUES (${allPlaceholders})
         ON DUPLICATE KEY UPDATE ${fields.map(f => `\`${f}\` = VALUES(\`${f}\`)`).join(', ')}`,
        allValues
      );

      return {
        success: true,
        id: documentId || result.insertId,
        index: tableName,
        affectedRows: result.affectedRows,
        insertId: result.insertId
      };
    } catch (error) {
      console.error(`[${this.getName()}] Index document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Bulk index multiple documents
   * @param {string} tableName - Table name
   * @param {Array<Object>} documents - Array of documents
   * @returns {Promise<Object>} Result of bulk insert
   */
  async bulkIndex(tableName, documents) {
    this._ensureConnected();

    if (!documents || documents.length === 0) {
      return { success: true, indexed: 0, failed: 0, errors: [] };
    }

    const tableConfig = this.searchableTables.get(tableName);
    const primaryKey = tableConfig?.primaryKey || 'id';

    // Validate all documents have IDs
    const validDocs = documents.map(doc => {
      const { id, ...docBody } = doc;
      const documentId = id || doc[primaryKey];

      if (!documentId) {
        throw new Error('All documents must have an id field');
      }

      return { ...docBody, [primaryKey]: documentId };
    });

    // Get all unique fields
    const allFields = [...new Set(validDocs.flatMap(doc => Object.keys(doc)))];
    const fieldList = allFields.map(f => `\`${f}\``).join(', ');
    const placeholders = allFields.map(() => '?').join(', ');

    // Build values array
    const values = validDocs.flatMap(doc =>
      allFields.map(field => doc[field] !== undefined ? doc[field] : null)
    );

    // Build ON DUPLICATE KEY UPDATE clause
    const updateFields = allFields.filter(f => f !== primaryKey);
    const updateClause = updateFields.map(f => `\`${f}\` = VALUES(\`${f}\`)`).join(', ');

    try {
      const sql = `INSERT INTO \`${tableName}\` (${fieldList}) VALUES ${validDocs.map(() => `(${placeholders})`).join(', ')}
                   ON DUPLICATE KEY UPDATE ${updateClause}`;

      const [result] = await this.pool.execute(sql, values);

      return {
        success: true,
        indexed: validDocs.length,
        failed: 0,
        errors: [],
        affectedRows: result.affectedRows,
        insertId: result.insertId
      };
    } catch (error) {
      console.error(`[${this.getName()}] Bulk index failed:`, error.message);
      throw error;
    }
  }

  /**
   * Update a document
   * @param {string} tableName - Table name
   * @param {string} documentId - Document ID
   * @param {Object} document - Updated document data
   * @returns {Promise<Object>} Result of update operation
   */
  async updateDocument(tableName, documentId, document) {
    this._ensureConnected();

    const tableConfig = this.searchableTables.get(tableName);
    const primaryKey = tableConfig?.primaryKey || 'id';

    const fields = Object.keys(document);
    const values = Object.values(document);
    const setClause = fields.map(f => `\`${f}\` = ?`).join(', ');

    try {
      const [result] = await this.pool.execute(
        `UPDATE \`${tableName}\` SET ${setClause} WHERE \`${primaryKey}\` = ?`,
        [...values, documentId]
      );

      if (result.affectedRows === 0) {
        return { success: false, error: 'Document not found', id: documentId };
      }

      return {
        success: true,
        id: documentId,
        index: tableName,
        affectedRows: result.affectedRows
      };
    } catch (error) {
      console.error(`[${this.getName()}] Update document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Delete a document
   * @param {string} tableName - Table name
   * @param {string} documentId - Document ID
   * @returns {Promise<Object>} Result of delete operation
   */
  async deleteDocument(tableName, documentId) {
    this._ensureConnected();

    const tableConfig = this.searchableTables.get(tableName);
    const primaryKey = tableConfig?.primaryKey || 'id';

    try {
      const [result] = await this.pool.execute(
        `DELETE FROM \`${tableName}\` WHERE \`${primaryKey}\` = ?`,
        [documentId]
      );

      if (result.affectedRows === 0) {
        return { success: false, error: 'Document not found', id: documentId };
      }

      return {
        success: true,
        id: documentId,
        index: tableName,
        affectedRows: result.affectedRows
      };
    } catch (error) {
      console.error(`[${this.getName()}] Delete document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Search documents
   * @param {string} tableName - Table name
   * @param {Object} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async search(tableName, query, options = {}) {
    this._ensureConnected();

    const { sql, params, countSql, countParams } = this._buildSearchQuery(tableName, query, options);

    try {
      const [rows] = await this.pool.execute(sql, params);
      const [countResult] = await this.pool.execute(countSql, countParams);

      const total = countResult[0].total;

      // Add ranking score for consistency with other providers
      const hits = rows.map((row, index) => ({
        ...row,
        score: 1.0 - (index * 0.01) // Simple ranking based on order
      }));

      return {
        hits,
        total,
        maxScore: hits.length > 0 ? hits[0].score : null,
        took: 0, // Not tracked for MySQL
        timedOut: false,
        pagination: {
          from: options.from || 0,
          size: options.size || 20,
          totalPages: Math.ceil(total / (options.size || 20))
        }
      };
    } catch (error) {
      console.error(`[${this.getName()}] Search failed:`, error.message);
      throw error;
    }
  }

  /**
   * Get a document by ID
   * @param {string} tableName - Table name
   * @param {string} documentId - Document ID
   * @returns {Promise<Object|null>} Document or null if not found
   */
  async getDocument(tableName, documentId) {
    this._ensureConnected();

    const tableConfig = this.searchableTables.get(tableName);
    const primaryKey = tableConfig?.primaryKey || 'id';

    try {
      const [rows] = await this.pool.execute(
        `SELECT * FROM \`${tableName}\` WHERE \`${primaryKey}\` = ?`,
        [documentId]
      );

      return rows.length > 0 ? rows[0] : null;
    } catch (error) {
      console.error(`[${this.getName()}] Get document failed:`, error.message);
      throw error;
    }
  }

  /**
   * Create index (create table if not exists) - Not applicable for database
   * @param {string} tableName - Table name
   * @param {Object} mapping - Table schema (not used)
   * @returns {Promise<Object>} Result
   */
  async createIndex(tableName, mapping = {}) {
    this._ensureConnected();

    // For database provider, "create index" means registering the table
    // The table should already exist in the database
    return {
      success: true,
      message: 'Database tables are managed via migrations. Use registerSearchableTable() to enable search.',
      index: tableName
    };
  }

  /**
   * Delete index (drop table) - Not recommended for database
   * @param {string} tableName - Table name
   * @returns {Promise<Object>} Result
   */
  async deleteIndex(tableName) {
    this._ensureConnected();

    // Safety: don't actually drop tables
    return {
      success: false,
      message: 'Dropping tables is not supported. Use migrations to manage database schema.',
      index: tableName
    };
  }

  /**
   * Check if index (table) exists
   * @param {string} tableName - Table name
   * @returns {Promise<boolean>}
   */
  async indexExists(tableName) {
    this._ensureConnected();

    try {
      const [rows] = await this.pool.execute(
        `SHOW TABLES LIKE ?`,
        [tableName]
      );
      return rows.length > 0;
    } catch (error) {
      console.error(`[${this.getName()}] Index exists check failed:`, error.message);
      return false;
    }
  }

  /**
   * Get index (table) statistics
   * @param {string} tableName - Table name
   * @returns {Promise<Object>} Table statistics
   */
  async getIndexStats(tableName) {
    this._ensureConnected();

    try {
      const [tableStatus] = await this.pool.execute(
        `SHOW TABLE STATUS LIKE ?`,
        [tableName]
      );

      const [rowCount] = await this.pool.execute(
        `SELECT COUNT(*) as count FROM \`${tableName}\``
      );

      return {
        index: tableName,
        documentCount: rowCount[0].count,
        sizeInBytes: tableStatus[0]?.Data_length + tableStatus[0]?.Index_length || 0,
        engine: tableStatus[0]?.Engine,
        autoIncrement: tableStatus[0]?.Auto_increment,
        tableStatus: tableStatus[0]
      };
    } catch (error) {
      console.error(`[${this.getName()}] Get index stats failed:`, error.message);
      throw error;
    }
  }

  /**
   * Refresh index (no-op for database)
   * @param {string} tableName - Table name
   * @returns {Promise<Object>} Result
   */
  async refreshIndex(tableName) {
    // No-op for database - changes are immediately visible
    return {
      success: true,
      index: tableName,
      message: 'Database changes are immediately visible'
    };
  }

  /**
   * Close database connection pool
   * @returns {Promise<void>}
   */
  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      console.log(`[${this.getName()}] Connection pool closed`);
    }
  }

  /**
   * Ensure pool is connected
   * @private
   */
  _ensureConnected() {
    if (!this.pool || !this.isConnected) {
      throw new Error(`${this.getName()} provider is not initialized or connected`);
    }
  }

  /**
   * Execute raw SQL query (for advanced use cases)
   * @param {string} sql - SQL query
   * @param {Array} params - Query parameters
   * @returns {Promise<Array>} Query results
   */
  async executeQuery(sql, params = []) {
    this._ensureConnected();

    try {
      const [rows] = await this.pool.execute(sql, params);
      return rows;
    } catch (error) {
      console.error(`[${this.getName()}] Execute query failed:`, error.message);
      throw error;
    }
  }
}

module.exports = DatabaseProvider;