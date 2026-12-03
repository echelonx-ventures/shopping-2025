/**
 * Twilio SMS Provider
 *
 * Implements SMSProviderInterface for Twilio
 */

const SMSProviderInterface = require('./SMSProviderInterface');

let twilio;
try {
  twilio = require('twilio');
} catch (e) {
  // Handle case where twilio is not installed
  twilio = null;
}

class TwilioProvider extends SMSProviderInterface {
  constructor(config) {
    super(config);
    this.client = null;
    this.defaultFrom = config.from || config.phoneNumber;
  }

  async initialize() {
    if (!twilio) {
      throw new Error('Twilio SDK not installed. Run: npm install twilio');
    }

    if (!this.config.accountSid || !this.config.authToken) {
      throw new Error('Twilio credentials (accountSid, authToken) are required');
    }

    this.client = twilio(this.config.accountSid, this.config.authToken);

    // Verify credentials by fetching account info
    try {
      await this.client.api.accounts(this.config.accountSid).fetch();
      this.initialized = true;
    } catch (error) {
      throw new Error(`Twilio initialization failed: ${error.message}`);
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
      to,
      body,
      from: from || this.defaultFrom,
      ...options
    };

    // Remove undefined values
    Object.keys(messageParams).forEach(key => messageParams[key] === undefined && delete messageParams[key]);

    try {
      const message = await this.client.messages.create(messageParams);
      return {
        success: true,
        messageId: message.sid,
        provider: this.getProviderName(),
        status: message.status,
        to: message.to,
        from: message.from,
        dateCreated: message.dateCreated,
        dateSent: message.dateSent,
        price: message.price,
        priceUnit: message.priceUnit,
        errorCode: message.errorCode,
        errorMessage: message.errorMessage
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
      const message = await this.client.messages(messageId).fetch();
      return {
        success: true,
        messageId: message.sid,
        status: message.status,
        dateSent: message.dateSent,
        dateUpdated: message.dateUpdated,
        errorCode: message.errorCode,
        errorMessage: message.errorMessage,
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
    // Basic E.164 format validation
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    return e164Regex.test(phoneNumber);
  }

  getProviderName() {
    return 'twilio';
  }

  getCapabilities() {
    return {
      batchSend: true,
      deliveryReceipts: true,
      senderId: true,
      unicode: true,
      maxLength: 1600, // Twilio supports concatenated SMS up to 1600 chars
      supportsMMS: true,
      supportedCountries: ['US', 'CA', 'GB', 'AU', 'IN', 'and 180+ more']
    };
  }

  async healthCheck() {
    try {
      if (!this.initialized) {
        await this.initialize();
      }
      await this.client.api.accounts(this.config.accountSid).fetch();
      return true;
    } catch (error) {
      return false;
    }
  }

  async cleanup() {
    // Twilio client doesn't require explicit cleanup
    this.client = null;
    this.initialized = false;
  }
}

module.exports = TwilioProvider;