/**
 * AWS SES (Simple Email Service) Provider
 * Uses @aws-sdk/client-ses to send emails via AWS SES
 */

const EmailProviderInterface = require('./EmailProviderInterface');

class SESProvider extends EmailProviderInterface {
  constructor(config = {}) {
    super();
    this.region = config.region || process.env.AWS_SES_REGION || process.env.AWS_REGION || 'us-east-1';
    this.accessKeyId = config.accessKeyId || process.env.AWS_ACCESS_KEY_ID;
    this.secretAccessKey = config.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY;
    this.defaultFrom = config.defaultFrom || process.env.SES_FROM_EMAIL || process.env.EMAIL_USER;
    this.client = null;
    this._initialized = false;
  }

  /**
   * Initialize the AWS SES client
   */
  _initialize() {
    if (this._initialized) return;

    if (!this.accessKeyId || !this.secretAccessKey) {
      throw new Error('AWS credentials are required. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY environment variables or pass in config.');
    }

    // Dynamic import to avoid requiring @aws-sdk/client-ses if not used
    const { SESClient, SendEmailCommand, SendRawEmailCommand } = require('@aws-sdk/client-ses');

    this.client = new SESClient({
      region: this.region,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey
      }
    });

    this.SendEmailCommand = SendEmailCommand;
    this.SendRawEmailCommand = SendRawEmailCommand;
    this._initialized = true;
  }

  /**
   * Send an email via AWS SES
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
      let result;

      if (attachments.length > 0) {
        // Use SendRawEmail for attachments
        result = await this._sendRawEmail({
          to: recipients,
          from: senderEmail,
          subject,
          html,
          text,
          replyTo,
          attachments
        });
      } else {
        // Use SendEmail for simple emails
        result = await this._sendSimpleEmail({
          to: recipients,
          from: senderEmail,
          subject,
          html,
          text,
          replyTo
        });
      }

      return {
        success: true,
        messageId: result.MessageId,
        provider: 'ses',
        requestId: result.$metadata.requestId
      };
    } catch (error) {
      console.error('SES email error:', error);

      let errorMessage = error.message;
      if (error.Code) {
        errorMessage = `${error.Code}: ${error.message}`;
      }

      return {
        success: false,
        error: errorMessage,
        provider: 'ses',
        code: error.Code
      };
    }
  }

  /**
   * Send a simple email (without attachments)
   */
  async _sendSimpleEmail({ to, from, subject, html, text, replyTo }) {
    const command = new this.SendEmailCommand({
      Source: from,
      Destination: {
        ToAddresses: to
      },
      Message: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8'
        },
        Body: {}
      }
    });

    if (html) {
      command.input.Message.Body.Html = {
        Data: html,
        Charset: 'UTF-8'
      };
    }

    if (text) {
      command.input.Message.Body.Text = {
        Data: text,
        Charset: 'UTF-8'
      };
    }

    if (replyTo) {
      command.input.ReplyToAddresses = [replyTo];
    }

    return await this.client.send(command);
  }

  /**
   * Send raw email (with attachments)
   */
  async _sendRawEmail({ to, from, subject, html, text, replyTo, attachments }) {
    // Build raw email message
    const boundary = `boundary_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    let rawMessage = '';

    // Headers
    rawMessage += `From: ${from}\r\n`;
    rawMessage += `To: ${to.join(', ')}\r\n`;
    rawMessage += `Subject: ${subject}\r\n`;
    if (replyTo) {
      rawMessage += `Reply-To: ${replyTo}\r\n`;
    }
    rawMessage += `MIME-Version: 1.0\r\n`;
    rawMessage += `Content-Type: multipart/mixed; boundary="${boundary}"\r\n`;
    rawMessage += `\r\n`;

    // Text part
    if (text) {
      rawMessage += `--${boundary}\r\n`;
      rawMessage += `Content-Type: text/plain; charset=UTF-8\r\n`;
      rawMessage += `Content-Transfer-Encoding: 7bit\r\n`;
      rawMessage += `\r\n`;
      rawMessage += `${text}\r\n`;
    }

    // HTML part
    if (html) {
      if (text) rawMessage += `\r\n`;
      rawMessage += `--${boundary}\r\n`;
      rawMessage += `Content-Type: text/html; charset=UTF-8\r\n`;
      rawMessage += `Content-Transfer-Encoding: 7bit\r\n`;
      rawMessage += `\r\n`;
      rawMessage += `${html}\r\n`;
    }

    // Attachments
    for (const att of attachments) {
      rawMessage += `\r\n--${boundary}\r\n`;
      rawMessage += `Content-Type: ${att.type || 'application/octet-stream'}; name="${att.filename}"\r\n`;
      rawMessage += `Content-Transfer-Encoding: base64\r\n`;
      rawMessage += `Content-Disposition: ${att.disposition || 'attachment'}; filename="${att.filename}"\r\n`;
      if (att.contentId) {
        rawMessage += `Content-ID: <${att.contentId}>\r\n`;
      }
      rawMessage += `\r\n`;
      rawMessage += `${att.content}\r\n`;
    }

    rawMessage += `\r\n--${boundary}--\r\n`;

    const command = new this.SendRawEmailCommand({
      Source: from,
      Destinations: to,
      RawMessage: {
        Data: Buffer.from(rawMessage)
      }
    });

    return await this.client.send(command);
  }

  /**
   * Validate SES configuration
   * @returns {Promise<Object>} Validation result
   */
  async validateConfig() {
    this._initialize();

    try {
      if (!this.accessKeyId || !this.secretAccessKey) {
        return { valid: false, message: 'AWS credentials are required' };
      }

      // Try to verify the configuration by getting send quota
      const { SESClient, GetSendQuotaCommand } = require('@aws-sdk/client-ses');
      const testClient = new SESClient({
        region: this.region,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey
        }
      });

      await testClient.send(new GetSendQuotaCommand({}));

      return { valid: true, message: 'SES configuration is valid' };
    } catch (error) {
      return { valid: false, message: `SES validation failed: ${error.message}` };
    }
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getProviderName() {
    return 'AWS SES';
  }
}

module.exports = SESProvider;