/**
 * ProviderInterface - Abstract base class for all service providers
 *
 * All providers (database, cache, message queue, HTTP client, etc.) must implement
 * this interface to ensure consistent behavior and lifecycle management.
 */

class ProviderInterface {
  /**
   * Initialize the provider with configuration
   * @param {Object} config - Configuration options
   * @returns {Promise<void>}
   */
  async initialize(config) {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Check if the provider is healthy
   * @returns {Promise<Object>} - Health status object
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    throw new Error('shutdown() must be implemented by subclass');
  }

  /**
   * Get provider name/type for identification
   * @returns {string}
   */
  getProviderName() {
    throw new Error('getProviderName() must be implemented by subclass');
  }

  /**
   * Get provider version
   * @returns {string}
   */
  getVersion() {
    return '1.0.0';
  }

  /**
   * Get provider metadata
   * @returns {Object}
   */
  getMetadata() {
    return {
      name: this.getProviderName(),
      version: this.getVersion(),
    };
  }
}

module.exports = ProviderInterface;