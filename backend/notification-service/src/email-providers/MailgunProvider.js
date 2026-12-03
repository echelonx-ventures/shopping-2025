/**
 * Mailgun Email Provider
 * Uses mailgun.js to send emails via Mailgun API
 */

const EmailProviderInterface = require('./EmailProviderInterface');

class MailgunProvider extends EmailProviderInterface {
  constructor(config = {}) {
    super();
    this.apiKey = config.apiKey || process.env.MAILGUN_API_KEY;
    this.domain = config.domain || process.env.MAILGUN_DOMAIN;
    this.defaultFrom = config.defaultFrom || process.env.MAILGUN_FROM_EMAIL || process.env.EMAIL_USER;
    this.host = config.host || process.env.MAILGUN_HOST || 'api.mailgun.net'; // For EU region use 'api.eu.mailgun.net'
    this.client = null;
    this._initialized = false;
  }

  /**
   * Initialize the Mailgun client
   */
  _initialize() {
    if (this._initialized) return;

    if (!this.apiKey) {
      throw new Error('Mailgun API key is required. Set MAILGUN_API_KEY environment variable or pass in config.');
    }

    if (!this.domain) {
      throw new Error('Mailgun domain is required. Set MAILGUN_DOMAIN environment variable or pass in config.');
    }

    // Dynamic import to avoid requiring mailgun.js if not used
    const { Mailgun } = require('mailgun.js');
    const mailgun = new Mailgun(require('form-data'));
    this.client = mailgun.client({
      username: 'api',
      key: this.apiKey,
      url: `https://${this.host}`
    });
    this._initialized = true;
  }

  /**
   * Send an email via Mailgun
   * @param {Object} options - Email options
   * @returns {Promise<Object>} Result with success, messageId, and/or error
   */
  async sendEmail(options) {
    this._initialize();

    const {
      to,
      subject,
      html,
      text,
      from,
      replyTo,
      attachments = [],
      tags = [],
      tracking = true
    } = options;

    // Validate required fields
    if (!to) {
      return { success: false, error: 'Recipient (to) is required' };
    }
    if (!subject) {
      return { success: false, error: 'Subject is required' };
    }
    if (!html && !text) {
      return { success: false, error: 'Either html or text content is required' };
    }

    const recipients = Array.isArray(to) ? to : [to];
    const senderEmail = from || this.defaultFrom;

    if (!senderEmail) {
      return { success: false, error: 'Sender email (from) is required' };
    }

    try {
      const messageData = {
        from: senderEmail,
        to: recipients,
        subject,
        html,
        text,
        'h:Reply-To': replyTo,
        'o:tracking': tracking,
        'o:tag': tags
      };

      // Handle attachments
      if (attachments.length > 0) {
        messageData.attachment = attachments.map(att => ({
          filename: att.filename,
          data: att.content,
          contentType: att.type || 'application/octet-stream',
          disposition: att.disposition || 'attachment',
          contentId: att.contentId
        }));
      }

      const result = await this.client.messages.create(this.domain, messageData);

      return {
        success: true,
        messageId: result.id,
        provider: 'mailgun',
        message: result.message
      };
    } catch (error) {
      console.error('Mailgun email error:', error);

      let errorMessage = error.message;
      if (error.details) {
        errorMessage = error.details;
      } else if (error.response && error.response.body && error.response.body.message) {
        errorMessage = error.response.body.message;
      }

      return {
        success: false,
        error: errorMessage,
        provider: 'mailgun',
        statusCode: error.statusCode || error.response?.status
      };
    }
  }

  /**
   * Validate Mailgun configuration
   * @returns {Promise<Object>} Validation result
   */
  async validateConfig() {
    this._initialize();

    try {
      if (!this.apiKey || this.apiKey.length < 10) {
        return { valid: false, message: 'Invalid or missing Mailgun API key' };
      }

      if (!this.domain) {
        return { valid: false, message: 'Mailgun domain is required' };
      }

      // Try to verify the domain exists
      await this.client.domains.get(this.domain);

      return { valid: true, message: 'Mailgun configuration is valid' };
    } catch (error) {
      return { valid: false, message: `Mailgun validation failed: ${error.message}` };
    }
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getProviderName() {
    return 'Mailgun';
  }
}

module.exports = MailgunProvider;