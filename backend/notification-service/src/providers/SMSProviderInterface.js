/**
 * SMS Provider Interface
 *
 * Abstract base class defining the contract for all SMS providers.
 * All SMS providers must implement this interface.
 */

class SMSProviderInterface {
  /**
   * Initialize the SMS provider
   * @param {Object} config - Provider-specific configuration
   */
  constructor(config) {
    if (this.constructor === SMSProviderInterface) {
      throw new Error('SMSProviderInterface is an abstract class and cannot be instantiated directly');
    }
    this.config = config;
    this.initialized = false;
  }

  /**
   * Initialize the provider (connect, validate credentials, etc.)
   * Must be called before sending messages
   * @returns {Promise<void>}
   */
  async initialize() {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Send an SMS message
   * @param {Object} params - Message parameters
   * @param {string} params.to - Recipient phone number (E.164 format recommended)
   * @param {string} params.body - Message body
   * @param {string} [params.from] - Sender ID/phone number (optional, uses default if not provided)
   * @param {Object} [params.options] - Additional provider-specific options
   * @returns {Promise<Object>} Result with success status and provider-specific identifiers
   */
  async sendSMS(params) {
    throw new Error('sendSMS() must be implemented by subclass');
  }

  /**
   * Send multiple SMS messages in batch
   * @param {Array<Object>} messages - Array of message parameters
   * @returns {Promise<Array<Object>>} Array of results
   */
  async sendBatchSMS(messages) {
    throw new Error('sendBatchSMS() must be implemented by subclass');
  }

  /**
   * Get message delivery status
   * @param {string} messageId - Provider-specific message ID
   * @returns {Promise<Object>} Delivery status information
   */
  async getDeliveryStatus(messageId) {
    throw new Error('getDeliveryStatus() must be implemented by subclass');
  }

  /**
   * Validate phone number format for this provider
   * @param {string} phoneNumber - Phone number to validate
   * @returns {boolean} True if valid
   */
  validatePhoneNumber(phoneNumber) {
    throw new Error('validatePhoneNumber() must be implemented by subclass');
  }

  /**
   * Get provider name
   * @returns {string} Provider identifier
   */
  getProviderName() {
    throw new Error('getProviderName() must be implemented by subclass');
  }

  /**
   * Get provider capabilities
   * @returns {Object} Capabilities object
   */
  getCapabilities() {
    return {
      batchSend: false,
      deliveryReceipts: false,
      senderId: false,
      unicode: false,
      maxLength: 160,
      supportsMMS: false
    };
  }

  /**
   * Check if provider is healthy/operational
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Cleanup resources (close connections, etc.)
   * @returns {Promise<void>}
   */
  async cleanup() {
    // Default no-op implementation
  }
}

module.exports = SMSProviderInterface;