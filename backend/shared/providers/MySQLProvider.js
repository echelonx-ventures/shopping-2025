/**
 * MySQLProvider - MySQL database provider implementation
 *
 * Uses mysql2/promise for connection pooling and query execution.
 */

const DatabaseProviderInterface = require('./DatabaseProviderInterface');

class MySQLProvider extends DatabaseProviderInterface {
  constructor() {
    super();
    this.pool = null;
    this.config = null;
    this.isInitialized = false;
  }

  /**
   * Initialize MySQL connection pool
   * @param {Object} config - Configuration options
   * @param {string} [config.host='localhost'] - Database host
   * @param {number} [config.port=3306] - Database port
   * @param {string} [config.user='root'] - Database user
   * @param {string} [config.password=''] - Database password
   * @param {string} [config.database] - Database name
   * @param {number} [config.connectionLimit=10] - Connection pool limit
   * @param {number} [config.queueLimit=0] - Queue limit (0 = unlimited)
   * @param {number} [config.waitForConnections=true] - Wait for connections
   * @param {number} [config.connectTimeout=10000] - Connection timeout (ms)
   * @param {boolean} [config.ssl=false] - Use SSL
   * @param {Object} [config.sslOptions] - SSL options
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      host: config.host || process.env.DB_HOST || 'localhost',
      port: config.port || parseInt(process.env.DB_PORT) || 3306,
      user: config.user || process.env.DB_USER || 'root',
      password: config.password || process.env.DB_PASSWORD || '',
      database: config.database || process.env.DB_NAME,
      connectionLimit: config.connectionLimit || parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
      queueLimit: config.queueLimit || 0,
      waitForConnections: config.waitForConnections !== false,
      connectTimeout: config.connectTimeout || 10000,
      ssl: config.ssl || process.env.DB_SSL === 'true',
      // mysql2 accepts 'local', 'Z' or '+HH:MM' ('UTC' only produced a warning)
      timezone: (() => {
        const tz = config.timezone || process.env.DB_TIMEZONE || '+00:00';
        return tz === 'UTC' ? '+00:00' : tz;
      })(),
      // Support for multiple statements
      multipleStatements: config.multipleStatements ?? false,
      // Date strings instead of Date objects
      dateStrings: config.dateStrings ?? true,
      // DECIMAL columns (prices, totals) as numbers, not strings: the frontend
      // does arithmetic and .toFixed() on them
      decimalNumbers: config.decimalNumbers ?? true,
      // BIGINT (e.g. COUNT(*)) as numbers; values beyond 2^53 still come back as strings
      supportBigNumbers: config.supportBigNumbers ?? true,
      bigNumberStrings: config.bigNumberStrings ?? false,
    };

    // Dynamic import to avoid requiring mysql2 if not used
    const mysql = await import('mysql2/promise');

    // Create connection pool
    this.pool = mysql.createPool(this.config);

    // Test connection
    try {
      const connection = await this.pool.getConnection();
      connection.release();
      this.isInitialized = true;
      console.log(`[MySQLProvider] Connected to ${this.config.host}:${this.config.port}/${this.config.database}`);
    } catch (error) {
      console.error('[MySQLProvider] Connection failed:', error.message);
      throw error;
    }
  }

  /**
   * Get a connection from the pool
   * @returns {Promise<Object>} - Database connection
   */
  async getConnection() {
    this._ensureInitialized();
    return this.pool.getConnection();
  }

  /**
   * Execute a query
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Object>} - Query result
   */
  async query(sql, params) {
    this._ensureInitialized();
    try {
      // mysql2 rejects undefined bind values; services often pass optional
      // request fields straight through, so treat undefined as SQL NULL.
      const safeParams = Array.isArray(params)
        ? params.map((p) => (p === undefined ? null : p))
        : params;
      const [rows, fields] = await this.pool.execute(sql, safeParams);
      if (!Array.isArray(rows)) {
        // INSERT/UPDATE/DELETE: services read result.insertId / result.affectedRows
        // directly (as with mysql2), so expose them next to rows.
        return {
          rows,
          fields,
          insertId: rows.insertId,
          affectedRows: rows.affectedRows,
          changedRows: rows.changedRows,
        };
      }
      return { rows, fields };
    } catch (error) {
      console.error('[MySQLProvider] Query error:', error.message);
      throw error;
    }
  }

  /**
   * Execute a query and return first row
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Object|null>} - First row or null
   */
  async queryOne(sql, params) {
    const { rows } = await this.query(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Execute a query and return all rows
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Array>} - Array of rows
   */
  async queryAll(sql, params) {
    const { rows } = await this.query(sql, params);
    return rows;
  }

  /**
   * Execute a transaction
   * @param {Function} callback - Transaction callback
   * @returns {Promise<any>} - Transaction result
   */
  async transaction(callback) {
    this._ensureInitialized();

    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Begin a transaction
   * @returns {Promise<Object>} - Transaction connection
   */
  async beginTransaction() {
    this._ensureInitialized();
    const connection = await this.pool.getConnection();
    await connection.beginTransaction();
    return connection;
  }

  /**
   * Commit a transaction
   * @param {Object} connection - Transaction connection
   * @returns {Promise<void>}
   */
  async commit(connection) {
    await connection.commit();
    connection.release();
  }

  /**
   * Rollback a transaction
   * @param {Object} connection - Transaction connection
   * @returns {Promise<void>}
   */
  async rollback(connection) {
    await connection.rollback();
    connection.release();
  }

  /**
   * Check if connected
   * @returns {boolean}
   */
  isConnected() {
    return this.isInitialized && this.pool !== null;
  }

  /**
   * Get pool statistics
   * @returns {Promise<Object>}
   */
  async getPoolStats() {
    this._ensureInitialized();
    // mysql2 doesn't expose pool stats directly
    // This is a placeholder for custom pool monitoring
    return {
      initialized: this.isInitialized,
      config: {
        host: this.config.host,
        port: this.config.port,
        database: this.config.database,
        connectionLimit: this.config.connectionLimit,
      },
    };
  }

  /**
   * Health check
   * @returns {Promise<Object>}
   */
  async healthCheck() {
    try {
      if (!this.isInitialized || !this.pool) {
        return {
          status: 'unhealthy',
          provider: this.getProviderName(),
          connected: false,
          error: 'Not initialized',
        };
      }

      const start = Date.now();
      await this.pool.execute('SELECT 1 as health_check');
      const latency = Date.now() - start;

      return {
        status: 'healthy',
        provider: this.getProviderName(),
        connected: true,
        latencyMs: latency,
        database: this.config.database,
        host: this.config.host,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: this.getProviderName(),
        connected: false,
        error: error.message,
      };
    }
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
      this.isInitialized = false;
      console.log('[MySQLProvider] Connection pool closed');
    }
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'mysql';
  }

  /**
   * Ensure provider is initialized
   * @private
   */
  _ensureInitialized() {
    if (!this.isInitialized || !this.pool) {
      throw new Error('MySQLProvider not initialized. Call initialize() first.');
    }
  }

  /**
   * Execute raw query (for advanced use cases)
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Object>}
   */
  async execute(sql, params) {
    return this.query(sql, params);
  }
}

module.exports = MySQLProvider;