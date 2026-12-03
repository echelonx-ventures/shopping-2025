/**
 * EmailProviderInterface - Abstract base class for email providers
 * All email providers must implement the sendEmail method
 */

class EmailProviderInterface {
  /**
   * Send an email
   * @param {Object} options - Email options
   * @param {string|string[]} options.to - Recipient email address(es)
   * @param {string} options.subject - Email subject
   * @param {string} options.html - HTML content
   * @param {string} [options.text] - Plain text content (optional)
   * @param {string} [options.from] - Sender email address (optional, uses default if not provided)
   * @param {string} [options.replyTo] - Reply-to email address (optional)
   * @param {Array} [options.attachments] - Array of attachments (optional)
   * @returns {Promise<Object>} Result with success, messageId, and/or error
   */
  async sendEmail(options) {
    throw new Error('sendEmail() must be implemented by subclass');
  }

  /**
   * Validate email configuration
   * @returns {Promise<Object>} Validation result with valid boolean and message
   */
  async validateConfig() {
    throw new Error('validateConfig() must be implemented by subclass');
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getProviderName() {
    throw new Error('getProviderName() must be implemented by subclass');
  }
}

module.exports = EmailProviderInterface;