/**
 * Plivo SMS Provider
 *
 * Implements SMSProviderInterface for Plivo
 */

const SMSProviderInterface = require('./SMSProviderInterface');

let plivo;
try {
  plivo = require('plivo');
} catch (e) {
  plivo = null;
}

class PlivoProvider extends SMSProviderInterface {
  constructor(config) {
    super(config);
    this.client = null;
    this.defaultFrom = config.from || config.src || config.phoneNumber;
  }

  async initialize() {
    if (!plivo) {
      throw new Error('Plivo SDK not installed. Run: npm install plivo');
    }

    if (!this.config.authId || !this.config.authToken) {
      throw new Error('Plivo credentials (authId, authToken) are required');
    }

    this.client = new plivo.Client(this.config.authId, this.config.authToken);

    // Verify credentials by getting account details
    try {
      await this.client.accounts.get(this.config.authId);
      this.initialized = true;
    } catch (error) {
      throw new Error(`Plivo initialization failed: ${error.message}`);
    }
  }

  async sendSMS({ to, body, from, options = {} }) {
    if (!this.initialized) {
      await this.initialize();
    }

    // Validate phone number
    if (!this.validatePhoneNumber(to)) {
      throw new Error(`Invalid phone number format: ${to}`);
    }

    const messageParams = {
      src: from || this.defaultFrom,
      dst: to,
      text: body,
      ...options
    };

    // Remove undefined values
    Object.keys(messageParams).forEach(key => messageParams[key] === undefined && delete messageParams[key]);

    try {
      const response = await this.client.messages.create(
        messageParams.src,
        messageParams.dst,
        messageParams.text,
        options
      );

      return {
        success: true,
        messageId: response.messageUuid[0], // Plivo returns array of UUIDs
        provider: this.getProviderName(),
        status: 'queued', // Plivo returns queued initially
        to: response.to,
        from: response.from,
        apiId: response.apiId,
        message: response.message
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        errorCode: error.code,
        provider: this.getProviderName(),
        to,
        from: from || this.defaultFrom
      };
    }
  }

  async sendBatchSMS(messages) {
    if (!this.initialized) {
      await this.initialize();
    }

    // Plivo supports batch sending via the same API
    const results = [];
    for (const msg of messages) {
      const result = await this.sendSMS(msg);
      results.push(result);
    }
    return results;
  }

  async getDeliveryStatus(messageId) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const message = await this.client.messages.get(messageId);

      return {
        success: true,
        messageId: message.messageUuid,
        status: this._mapPlivoStatus(message.messageState),
        dateSent: message.messageTime,
        to: message.to,
        from: message.from,
        units: message.units,
        totalRate: message.totalRate,
        totalAmount: message.totalAmount,
        errorCode: message.errorCode,
        provider: this.getProviderName()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        provider: this.getProviderName()
      };
    }
  }

  validatePhoneNumber(phoneNumber) {
    // Plivo accepts E.164 format
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    return e164Regex.test(phoneNumber);
  }

  getProviderName() {
    return 'plivo';
  }

  getCapabilities() {
    return {
      batchSend: true,
      deliveryReceipts: true,
      senderId: true,
      unicode: true,
      maxLength: 1600,
      supportsMMS: true,
      supportedCountries: ['US', 'CA', 'GB', 'AU', 'IN', 'and 190+ more']
    };
  }

  async healthCheck() {
    try {
      if (!this.initialized) {
        await this.initialize();
      }
      await this.client.accounts.get(this.config.authId);
      return true;
    } catch (error) {
      return false;
    }
  }

  async cleanup() {
    this.client = null;
    this.initialized = false;
  }

  /**
   * Map Plivo message states to standard statuses
   * @private
   */
  _mapPlivoStatus(state) {
    const statusMap = {
      'queued': 'queued',
      'sent': 'sent',
      'delivered': 'delivered',
      'failed': 'failed',
      'rejected': 'failed',
      'expired': 'failed',
      'undelivered': 'failed'
    };
    return statusMap[String(state).toLowerCase()] || 'unknown';
  }
}

module.exports = PlivoProvider;