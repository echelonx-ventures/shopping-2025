/**
 * SendGrid Email Provider
 * Uses @sendgrid/mail to send emails via SendGrid API
 */

const EmailProviderInterface = require('./EmailProviderInterface');

class SendGridProvider extends EmailProviderInterface {
  constructor(config = {}) {
    super();
    this.apiKey = config.apiKey || process.env.SENDGRID_API_KEY;
    this.defaultFrom = config.defaultFrom || process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER;
    this.client = null;
    this._initialized = false;
  }

  /**
   * Initialize the SendGrid client
   */
  _initialize() {
    if (this._initialized) return;

    if (!this.apiKey) {
      throw new Error('SendGrid API key is required. Set SENDGRID_API_KEY environment variable or pass in config.');
    }

    // Dynamic import to avoid requiring @sendgrid/mail if not used
    const sgMail = require('@sendgrid/mail');
    sgMail.setApiKey(this.apiKey);
    this.client = sgMail;
    this._initialized = true;
  }

  /**
   * Send an email via SendGrid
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
      attachments = []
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
      const msg = {
        to: recipients,
        from: senderEmail,
        subject,
        html,
        text,
        replyTo
      };

      // Add attachments if provided
      if (attachments.length > 0) {
        msg.attachments = attachments.map(att => ({
          content: att.content,
          filename: att.filename,
          type: att.type || 'application/octet-stream',
          disposition: att.disposition || 'attachment',
          contentId: att.contentId
        }));
      }

      const [response] = await this.client.send(msg);

      // SendGrid returns message ID in the header
      const messageId = response.headers['x-message-id'] || `sendgrid_${Date.now()}`;

      return {
        success: true,
        messageId,
        provider: 'sendgrid',
        statusCode: response.statusCode
      };
    } catch (error) {
      console.error('SendGrid email error:', error);

      // Extract meaningful error message
      let errorMessage = error.message;
      if (error.response && error.response.body && error.response.body.errors) {
        errorMessage = error.response.body.errors.map(e => e.message).join(', ');
      }

      return {
        success: false,
        error: errorMessage,
        provider: 'sendgrid'
      };
    }
  }

  /**
   * Validate SendGrid configuration
   * @returns {Promise<Object>} Validation result
   */
  async validateConfig() {
    this._initialize();

    try {
      // Try to make a simple API call to validate the key
      // We'll just check if the API key is set and looks valid
      if (!this.apiKey || this.apiKey.length < 10) {
        return { valid: false, message: 'Invalid or missing SendGrid API key' };
      }

      // The API key format for SendGrid is typically "SG.xxxxx"
      if (!this.apiKey.startsWith('SG.')) {
        return { valid: false, message: 'SendGrid API key should start with "SG."' };
      }

      return { valid: true, message: 'SendGrid configuration is valid' };
    } catch (error) {
      return { valid: false, message: `SendGrid validation failed: ${error.message}` };
    }
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getProviderName() {
    return 'SendGrid';
  }
}

module.exports = SendGridProvider;