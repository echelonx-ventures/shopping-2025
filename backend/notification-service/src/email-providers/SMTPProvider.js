/**
 * SMTP Email Provider
 * Uses nodemailer to send emails via any SMTP server
 */

const EmailProviderInterface = require('./EmailProviderInterface');

class SMTPProvider extends EmailProviderInterface {
  constructor(config = {}) {
    super();
    this.host = config.host || process.env.SMTP_HOST;
    this.port = config.port || parseInt(process.env.SMTP_PORT) || 587;
    this.secure = config.secure !== undefined ? config.secure : (process.env.SMTP_SECURE === 'true'); // true for 465, false for other ports
    this.auth = config.auth || {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    };
    this.defaultFrom = config.defaultFrom || process.env.SMTP_FROM_EMAIL || process.env.EMAIL_USER;
    this.pool = config.pool !== undefined ? config.pool : true; // Use connection pool by default
    this.maxConnections = config.maxConnections || parseInt(process.env.SMTP_MAX_CONNECTIONS) || 5;
    this.maxMessages = config.maxMessages || parseInt(process.env.SMTP_MAX_MESSAGES) || 100;
    this.transporter = null;
    this._initialized = false;
  }

  /**
   * Initialize the nodemailer transporter
   */
  _initialize() {
    if (this._initialized) return;

    if (!this.host) {
      throw new Error('SMTP host is required. Set SMTP_HOST environment variable or pass in config.');
    }

    // Dynamic import to avoid requiring nodemailer if not used
    const nodemailer = require('nodemailer');

    const transporterConfig = {
      host: this.host,
      port: this.port,
      secure: this.secure,
      pool: this.pool,
      maxConnections: this.maxConnections,
      maxMessages: this.maxMessages,
      // Rate limiting
      rateDelta: 1000, // 1 second
      rateLimit: 10 // max 10 messages per second
    };

    // Add auth if provided
    if (this.auth && this.auth.user && this.auth.pass) {
      transporterConfig.auth = {
        user: this.auth.user,
        pass: this.auth.pass
      };
    }

    // TLS options for self-signed certificates (if needed)
    if (process.env.SMTP_TLS_REJECT_UNAUTHORIZED === 'false') {
      transporterConfig.tls = {
        rejectUnauthorized: false
      };
    }

    this.transporter = nodemailer.createTransporter(transporterConfig);
    this._initialized = true;
  }

  /**
   * Send an email via SMTP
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
      priority = 'normal',
      headers = {}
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
      const mailOptions = {
        from: senderEmail,
        to: recipients.join(', '),
        subject,
        html,
        text,
        replyTo,
        priority,
        headers,
        attachments: attachments.map(att => ({
          filename: att.filename,
          content: att.content,
          contentType: att.type || 'application/octet-stream',
          disposition: att.disposition || 'attachment',
          cid: att.contentId
        }))
      };

      const result = await this.transporter.sendMail(mailOptions);

      return {
        success: true,
        messageId: result.messageId,
        provider: 'smtp',
        response: result.response,
        accepted: result.accepted,
        rejected: result.rejected
      };
    } catch (error) {
      console.error('SMTP email error:', error);

      let errorMessage = error.message;
      if (error.code) {
        errorMessage = `${error.code}: ${error.message}`;
      }

      return {
        success: false,
        error: errorMessage,
        provider: 'smtp',
        code: error.code,
        command: error.command
      };
    }
  }

  /**
   * Validate SMTP configuration
   * @returns {Promise<Object>} Validation result
   */
  async validateConfig() {
    this._initialize();

    try {
      if (!this.host) {
        return { valid: false, message: 'SMTP host is required' };
      }

      // Verify the connection
      await this.transporter.verify();

      return { valid: true, message: 'SMTP configuration is valid' };
    } catch (error) {
      return { valid: false, message: `SMTP validation failed: ${error.message}` };
    }
  }

  /**
   * Close the transporter connection pool
   * @returns {Promise<void>}
   */
  async close() {
    if (this.transporter) {
      this.transporter.close();
      this._initialized = false;
    }
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getProviderName() {
    return 'SMTP';
  }
}

module.exports = SMTPProvider;