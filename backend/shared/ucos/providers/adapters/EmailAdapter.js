/**
 * Email Provider Adapters
 *
 * Unified interface for email providers: SendGrid, SES, Mailgun, SMTP, etc.
 */

const crypto = require('crypto');

/**
 * Base Email Adapter Interface
 */
class EmailAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Send a single email
   * @param {Object} params - Email parameters
   * @returns {Promise<Object>} Send result
   */
  async sendEmail(params) {
    throw new Error('sendEmail not implemented');
  }

  /**
   * Send bulk emails
   * @param {Object[]} emails - Array of email parameters
   * @returns {Promise<Object[]>} Send results
   */
  async sendBulkEmail(emails) {
    throw new Error('sendBulkEmail not implemented');
  }

  /**
   * Send templated email
   * @param {Object} params - Template email parameters
   * @returns {Promise<Object>} Send result
   */
  async sendTemplateEmail(params) {
    throw new Error('sendTemplateEmail not implemented');
  }

  /**
   * Get email status
   * @param {string} messageId - Message identifier
   * @returns {Promise<Object>} Email status
   */
  async getEmailStatus(messageId) {
    throw new Error('getEmailStatus not implemented');
  }

  /**
   * Manage suppressions/unsubscribes
   * @param {Object} params - Suppression parameters
   * @returns {Promise<Object>} Result
   */
  async manageSuppression(params) {
    throw new Error('manageSuppression not implemented');
  }

  /**
   * Validate email address
   * @param {string} email - Email to validate
   * @returns {Promise<Object>} Validation result
   */
  async validateEmail(email) {
    throw new Error('validateEmail not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }

  _generateMessageId() {
    return `<${crypto.randomBytes(16).toString('hex')}@${this.config.domain || 'easyshop'}>`;
  }
}

/**
 * SendGrid Email Adapter
 */
class SendGridEmailAdapter extends EmailAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const sgMail = require('@sendgrid/mail');
    sgMail.setApiKey(config.apiKey);
    this.client = sgMail;
  }

  async sendEmail(params) {
    this._validateParams(params, ['to', 'from', 'subject']);

    const msg = {
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text,
      html: params.html,
      cc: params.cc,
      bcc: params.bcc,
      replyTo: params.replyTo,
      attachments: params.attachments?.map(a => ({
        content: a.content,
        filename: a.filename,
        type: a.type,
        disposition: a.disposition || 'attachment',
        contentId: a.contentId
      })),
      categories: params.categories || [],
      customArgs: params.metadata || {},
      trackingSettings: {
        clickTracking: { enable: params.trackClicks !== false },
        openTracking: { enable: params.trackOpens !== false }
      },
      ipPoolName: params.ipPool,
      mailSettings: {
        sandboxMode: { enable: config.sandbox || false }
      }
    };

    const response = await this.client.send(msg);

    return {
      messageId: response[0].headers['x-message-id'],
      status: 'sent',
      provider: 'sendgrid',
      timestamp: new Date().toISOString()
    };
  }

  async sendBulkEmail(emails) {
    const results = [];
    for (const email of emails) {
      try {
        const result = await this.sendEmail(email);
        results.push({ ...result, to: email.to });
      } catch (error) {
        results.push({ to: email.to, status: 'failed', error: error.message });
      }
    }
    return results;
  }

  async sendTemplateEmail(params) {
    this._validateParams(params, ['to', 'from', 'templateId']);

    const msg = {
      to: params.to,
      from: params.from,
      templateId: params.templateId,
      dynamicTemplateData: params.templateData || {},
      categories: params.categories || [],
      customArgs: params.metadata || {}
    };

    const response = await this.client.send(msg);

    return {
      messageId: response[0].headers['x-message-id'],
      status: 'sent',
      provider: 'sendgrid',
      timestamp: new Date().toISOString()
    };
  }

  async getEmailStatus(messageId) {
    // SendGrid doesn't have a direct message status API
    // Would need to use Event Webhook or Activity Feed API
    return {
      messageId,
      status: 'unknown',
      provider: 'sendgrid',
      note: 'Use Event Webhook for delivery status'
    };
  }

  async manageSuppression(params) {
    const { SuppressionManagement } = require('@sendgrid/mail');
    const suppression = new SuppressionManagement(this.config.apiKey);

    if (params.action === 'add') {
      await suppression.addUnsubscribes(params.emails);
    } else if (params.action === 'remove') {
      await suppression.deleteUnsubscribes(params.emails);
    } else if (params.action === 'list') {
      return await suppression.getUnsubscribes(params);
    }

    return { status: 'completed', action: params.action };
  }

  async validateEmail(email) {
    const { EmailValidation } = require('@sendgrid/mail');
    const validation = new EmailValidation(this.config.apiKey);
    const result = await validation.validate(email);

    return {
      email,
      valid: result.result?.verdict === 'Valid',
      score: result.result?.score,
      provider: 'sendgrid'
    };
  }
}

/**
 * AWS SES Email Adapter
 */
class SESEmailAdapter extends EmailAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { SESClient, SendEmailCommand, SendBulkEmailCommand, SendTemplatedEmailCommand } = require('@aws-sdk/client-ses');
    this.client = new SESClient({
      region: config.region || 'us-east-1',
      credentials: config.credentials
    });
  }

  async sendEmail(params) {
    this._validateParams(params, ['to', 'from', 'subject']);

    const { SendEmailCommand } = require('@aws-sdk/client-ses');

    const command = new SendEmailCommand({
      Source: params.from,
      Destination: {
        ToAddresses: Array.isArray(params.to) ? params.to : [params.to],
        CcAddresses: params.cc ? (Array.isArray(params.cc) ? params.cc : [params.cc]) : undefined,
        BccAddresses: params.bcc ? (Array.isArray(params.bcc) ? params.bcc : [params.bcc]) : undefined
      },
      Message: {
        Subject: { Data: params.subject, Charset: 'UTF-8' },
        Body: {
          Text: params.text ? { Data: params.text, Charset: 'UTF-8' } : undefined,
          Html: params.html ? { Data: params.html, Charset: 'UTF-8' } : undefined
        }
      },
      ReplyToAddresses: params.replyTo ? [params.replyTo] : undefined,
      ConfigurationSetName: params.configurationSet,
      Tags: params.tags?.map(t => ({ Name: t.key, Value: t.value }))
    });

    const response = await this.client.send(command);

    return {
      messageId: response.MessageId,
      status: 'sent',
      provider: 'ses',
      timestamp: new Date().toISOString()
    };
  }

  async sendBulkEmail(emails) {
    const { SendBulkEmailCommand } = require('@aws-sdk/client-ses');

    const entries = emails.map((email, index) => ({
      Destination: {
        ToAddresses: Array.isArray(email.to) ? email.to : [email.to],
        CcAddresses: email.cc ? (Array.isArray(email.cc) ? email.cc : [email.cc]) : undefined
      },
      ReplacementEmailContent: {
        ReplacementTemplate: {
          ReplacementTemplateData: JSON.stringify(email.templateData || {})
        }
      }
    }));

    const command = new SendBulkEmailCommand({
      BulkEmailEntries: entries,
      DefaultContent: {
        Template: {
          TemplateName: emails[0]?.templateName,
          DefaultTemplateData: JSON.stringify(emails[0]?.defaultTemplateData || {})
        }
      },
      ConfigurationSetName: emails[0]?.configurationSet
    });

    const response = await this.client.send(command);

    return response.BulkEmailEntryResults.map((result, index) => ({
      messageId: result.MessageId,
      status: result.Error ? 'failed' : 'sent',
      error: result.Error,
      to: emails[index].to,
      provider: 'ses'
    }));
  }

  async sendTemplateEmail(params) {
    this._validateParams(params, ['to', 'from', 'templateName']);

    const { SendTemplatedEmailCommand } = require('@aws-sdk/client-ses');

    const command = new SendTemplatedEmailCommand({
      Source: params.from,
      Destination: {
        ToAddresses: Array.isArray(params.to) ? params.to : [params.to],
        CcAddresses: params.cc ? (Array.isArray(params.cc) ? params.cc : [params.cc]) : undefined
      },
      Template: params.templateName,
      TemplateData: JSON.stringify(params.templateData || {}),
      ConfigurationSetName: params.configurationSet,
      Tags: params.tags?.map(t => ({ Name: t.key, Value: t.value }))
    });

    const response = await this.client.send(command);

    return {
      messageId: response.MessageId,
      status: 'sent',
      provider: 'ses',
      timestamp: new Date().toISOString()
    };
  }

  async getEmailStatus(messageId) {
    // SES doesn't have direct message status - use SNS notifications
    return {
      messageId,
      status: 'unknown',
      provider: 'ses',
      note: 'Use SNS notifications for delivery status'
    };
  }

  async manageSuppression(params) {
    const { SESClient, PutSuppressedDestinationCommand, DeleteSuppressedDestinationCommand, ListSuppressedDestinationsCommand } = require('@aws-sdk/client-ses');

    if (params.action === 'add') {
      for (const email of params.emails) {
        await this.client.send(new PutSuppressedDestinationCommand({
          EmailAddress: email,
          Reason: params.reason || 'COMPLAINT'
        }));
      }
    } else if (params.action === 'remove') {
      for (const email of params.emails) {
        await this.client.send(new DeleteSuppressedDestinationCommand({
          EmailAddress: email
        }));
      }
    } else if (params.action === 'list') {
      const response = await this.client.send(new ListSuppressedDestinationsCommand({}));
      return response.SuppressedDestinations;
    }

    return { status: 'completed', action: params.action };
  }
}

/**
 * Mailgun Email Adapter
 */
class MailgunEmailAdapter extends EmailAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const formData = require('form-data');
    const Mailgun = require('mailgun.js');
    const mailgun = new Mailgun(formData);
    this.client = mailgun.client({
      username: 'api',
      key: config.apiKey,
      url: config.apiUrl || 'https://api.mailgun.net'
    });
  }

  async sendEmail(params) {
    this._validateParams(params, ['to', 'from', 'subject']);

    const data = {
      from: params.from,
      to: Array.isArray(params.to) ? params.to.join(',') : params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
      cc: params.cc ? (Array.isArray(params.cc) ? params.cc.join(',') : params.cc) : undefined,
      bcc: params.bcc ? (Array.isArray(params.bcc) ? params.bcc.join(',') : params.bcc) : undefined,
      'h:Reply-To': params.replyTo,
      'o:tag': params.tags?.map(t => t.key) || [],
      'o:dkim': params.dkim !== false,
      'o:testmode': config.sandbox || false
    };

    if (params.attachments) {
      for (const attachment of params.attachments) {
        data.attachment = [
          attachment.filename,
          attachment.content,
          { filename: attachment.filename, contentType: attachment.type }
        ];
      }
    }

    const response = await this.client.messages.create(this.config.domain, data);

    return {
      messageId: response.id,
      status: 'sent',
      provider: 'mailgun',
      timestamp: new Date().toISOString()
    };
  }

  async sendTemplateEmail(params) {
    this._validateParams(params, ['to', 'from', 'template']);

    const data = {
      from: params.from,
      to: Array.isArray(params.to) ? params.to.join(',') : params.to,
      subject: params.subject,
      template: params.template,
      'h:X-Mailgun-Variables': JSON.stringify(params.templateData || {}),
      'o:tag': params.tags?.map(t => t.key) || []
    };

    const response = await this.client.messages.create(this.config.domain, data);

    return {
      messageId: response.id,
      status: 'sent',
      provider: 'mailgun',
      timestamp: new Date().toISOString()
    };
  }

  async getEmailStatus(messageId) {
    const events = await this.client.events.get(this.config.domain, {
      'message-id': messageId,
      limit: 1
    });

    if (events.items.length > 0) {
      return {
        messageId,
        status: events.items[0].event,
        provider: 'mailgun',
        timestamp: events.items[0].timestamp
      };
    }

    return { messageId, status: 'unknown', provider: 'mailgun' };
  }

  async manageSuppression(params) {
    if (params.action === 'add') {
      for (const email of params.emails) {
        await this.client.suppressions.create(this.config.domain, {
          address: email,
          tag: params.tag || 'unsubscribe'
        });
      }
    } else if (params.action === 'remove') {
      for (const email of params.emails) {
        await this.client.suppressions.delete(this.config.domain, email);
      }
    } else if (params.action === 'list') {
      return await this.client.suppressions.list(this.config.domain, params);
    }

    return { status: 'completed', action: params.action };
  }

  async validateEmail(email) {
    const result = await this.client.validations.validate(email);

    return {
      email,
      valid: result.is_valid,
      provider: 'mailgun',
      details: result
    };
  }
}

/**
 * SMTP Email Adapter
 */
class SMTPEmailAdapter extends EmailAdapter {
  constructor() {
    super();
    this.transporter = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const nodemailer = require('nodemailer');

    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port || 587,
      secure: config.secure || false,
      auth: config.auth ? {
        user: config.auth.user,
        pass: config.auth.pass
      } : undefined,
      tls: config.tls || { rejectUnauthorized: false },
      pool: config.pool !== false,
      maxConnections: config.maxConnections || 5,
      maxMessages: config.maxMessages || 100
    });

    // Verify connection
    await this.transporter.verify();
  }

  async sendEmail(params) {
    this._validateParams(params, ['to', 'from', 'subject']);

    const message = {
      from: params.from,
      to: Array.isArray(params.to) ? params.to.join(',') : params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
      cc: params.cc ? (Array.isArray(params.cc) ? params.cc.join(',') : params.cc) : undefined,
      bcc: params.bcc ? (Array.isArray(params.bcc) ? params.bcc.join(',') : params.bcc) : undefined,
      replyTo: params.replyTo,
      attachments: params.attachments?.map(a => ({
        filename: a.filename,
        content: a.content,
        contentType: a.type,
        cid: a.contentId
      })),
      headers: params.headers,
      messageId: this._generateMessageId(),
      priority: params.priority || 'normal'
    };

    const info = await this.transporter.sendMail(message);

    return {
      messageId: info.messageId,
      status: 'sent',
      provider: 'smtp',
      accepted: info.accepted,
      rejected: info.rejected,
      timestamp: new Date().toISOString()
    };
  }

  async sendBulkEmail(emails) {
    const results = [];
    for (const email of emails) {
      try {
        const result = await this.sendEmail(email);
        results.push({ ...result, to: email.to });
      } catch (error) {
        results.push({ to: email.to, status: 'failed', error: error.message });
      }
    }
    return results;
  }

  async getEmailStatus(messageId) {
    // SMTP doesn't provide delivery status natively
    return {
      messageId,
      status: 'unknown',
      provider: 'smtp',
      note: 'SMTP does not provide delivery tracking'
    };
  }

  async shutdown() {
    if (this.transporter) {
      this.transporter.close();
    }
    this.initialized = false;
  }
}

/**
 * Postmark Email Adapter
 */
class PostmarkEmailAdapter extends EmailAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const postmark = require('postmark');
    this.client = new postmark.ServerClient(config.serverToken);
  }

  async sendEmail(params) {
    this._validateParams(params, ['to', 'from', 'subject']);

    const response = await this.client.sendEmail({
      From: params.from,
      To: Array.isArray(params.to) ? params.to.join(',') : params.to,
      Subject: params.subject,
      TextBody: params.text,
      HtmlBody: params.html,
      Cc: params.cc ? (Array.isArray(params.cc) ? params.cc.join(',') : params.cc) : undefined,
      Bcc: params.bcc ? (Array.isArray(params.bcc) ? params.bcc.join(',') : params.bcc) : undefined,
      ReplyTo: params.replyTo,
      Tag: params.tags?.[0]?.key,
      TrackOpens: params.trackOpens !== false,
      TrackLinks: params.trackLinks || 'HtmlAndText',
      Headers: params.headers,
      Attachments: params.attachments?.map(a => ({
        Name: a.filename,
        Content: a.content,
        ContentType: a.type
      }))
    });

    return {
      messageId: response.MessageID,
      status: response.ErrorCode === 0 ? 'sent' : 'failed',
      error: response.Message,
      provider: 'postmark',
      timestamp: new Date().toISOString()
    };
  }

  async sendTemplateEmail(params) {
    this._validateParams(params, ['to', 'from', 'templateId']);

    const response = await this.client.sendEmailWithTemplate({
      From: params.from,
      To: Array.isArray(params.to) ? params.to.join(',') : params.to,
      TemplateId: params.templateId,
      TemplateModel: params.templateData || {},
      Tag: params.tags?.[0]?.key,
      TrackOpens: params.trackOpens !== false,
      TrackLinks: params.trackLinks || 'HtmlAndText'
    });

    return {
      messageId: response.MessageID,
      status: response.ErrorCode === 0 ? 'sent' : 'failed',
      error: response.Message,
      provider: 'postmark',
      timestamp: new Date().toISOString()
    };
  }

  async getEmailStatus(messageId) {
    const message = await this.client.getMessageDetails(messageId);

    return {
      messageId,
      status: message.Status,
      provider: 'postmark',
      details: message
    };
  }
}

// Export all adapters
module.exports = {
  EmailAdapter,
  SendGridEmailAdapter,
  SesEmailAdapter: SESEmailAdapter,
  MailgunEmailAdapter,
  SMTPEmailAdapter,
  PostmarkEmailAdapter
};