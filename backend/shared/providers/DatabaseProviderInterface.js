/**
 * DatabaseProviderInterface - Abstract base class for database providers
 *
 * Extends ProviderInterface with database-specific methods.
 */

const ProviderInterface = require('./ProviderInterface');

class DatabaseProviderInterface extends ProviderInterface {
  /**
   * Get a database connection
   * @returns {Promise<Object>} - Database connection
   */
  async getConnection() {
    throw new Error('getConnection() must be implemented by subclass');
  }

  /**
   * Execute a query
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Object>} - Query result
   */
  async query(sql, params) {
    throw new Error('query() must be implemented by subclass');
  }

  /**
   * Execute a query and return first row
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Object|null>} - First row or null
   */
  async queryOne(sql, params) {
    throw new Error('queryOne() must be implemented by subclass');
  }

  /**
   * Execute a query and return all rows
   * @param {string} sql - SQL query
   * @param {Array} [params] - Query parameters
   * @returns {Promise<Array>} - Array of rows
   */
  async queryAll(sql, params) {
    throw new Error('queryAll() must be implemented by subclass');
  }

  /**
   * Execute a transaction
   * @param {Function} callback - Transaction callback
   * @returns {Promise<any>} - Transaction result
   */
  async transaction(callback) {
    throw new Error('transaction() must be implemented by subclass');
  }

  /**
   * Begin a transaction
   * @returns {Promise<Object>} - Transaction object
   */
  async beginTransaction() {
    throw new Error('beginTransaction() must be implemented by subclass');
  }

  /**
   * Commit a transaction
   * @param {Object} transaction - Transaction object
   * @returns {Promise<void>}
   */
  async commit(transaction) {
    throw new Error('commit() must be implemented by subclass');
  }

  /**
   * Rollback a transaction
   * @param {Object} transaction - Transaction object
   * @returns {Promise<void>}
   */
  async rollback(transaction) {
    throw new Error('rollback() must be implemented by subclass');
  }

  /**
   * Check if connected
   * @returns {boolean}
   */
  isConnected() {
    throw new Error('isConnected() must be implemented by subclass');
  }

  /**
   * Get pool statistics
   * @returns {Promise<Object>}
   */
  async getPoolStats() {
    throw new Error('getPoolStats() must be implemented by subclass');
  }
}

module.exports = DatabaseProviderInterface;