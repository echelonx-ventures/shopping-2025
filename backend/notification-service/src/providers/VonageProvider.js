/**
 * Vonage (formerly Nexmo) SMS Provider
 *
 * Implements SMSProviderInterface for Vonage
 */

const SMSProviderInterface = require('./SMSProviderInterface');

let Vonage;
try {
  Vonage = require('@vonage/server-sdk');
} catch (e) {
  Vonage = null;
}

class VonageProvider extends SMSProviderInterface {
  constructor(config) {
    super(config);
    this.client = null;
    this.defaultFrom = config.from || config.brandName || config.phoneNumber;
  }

  async initialize() {
    if (!Vonage) {
      throw new Error('Vonage SDK not installed. Run: npm install @vonage/server-sdk');
    }

    if (!this.config.apiKey || !this.config.apiSecret) {
      throw new Error('Vonage credentials (apiKey, apiSecret) are required');
    }

    this.client = new Vonage({
      apiKey: this.config.apiKey,
      apiSecret: this.config.apiSecret,
      applicationId: this.config.applicationId,
      privateKey: this.config.privateKey,
      signatureSecret: this.config.signatureSecret,
      signatureMethod: this.config.signatureMethod
    });

    // Verify credentials by checking account balance
    try {
      await new Promise((resolve, reject) => {
        this.client.account.getBalance((err, result) => {
          if (err) reject(err);
          else resolve(result);
        });
      });
      this.initialized = true;
    } catch (error) {
      throw new Error(`Vonage initialization failed: ${error.message}`);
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
      text: body,
      from: from || this.defaultFrom,
      ...options
    };

    // Remove undefined values
    Object.keys(messageParams).forEach(key => messageParams[key] === undefined && delete messageParams[key]);

    try {
      const result = await new Promise((resolve, reject) => {
        this.client.message.sendSms(messageParams.from, messageParams.to, messageParams.text, options, (err, response) => {
          if (err) reject(err);
          else resolve(response);
        });
      });

      // Vonage returns an array of messages
      const message = Array.isArray(result) ? result[0] : result;

      return {
        success: message.status === '0',
        messageId: message.messageId,
        provider: this.getProviderName(),
        status: this._mapVonageStatus(message.status),
        to: message.to,
        from: message.from,
        remainingBalance: message.remainingBalance,
        messagePrice: message.messagePrice,
        network: message.network,
        errorText: message.errorText
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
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
      const result = await new Promise((resolve, reject) => {
        this.client.message.search({ messageId }, (err, response) => {
          if (err) reject(err);
          else resolve(response);
        });
      });

      const message = Array.isArray(result.messages) ? result.messages[0] : result;

      return {
        success: true,
        messageId: message.messageId,
        status: this._mapVonageStatus(message.status),
        dateSent: message.messageTimestamp,
        errorCode: message.status,
        errorMessage: message.errorText,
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
    // Vonage accepts numbers in international format without + or with +
    const cleanNumber = phoneNumber.replace(/^\+/, '');
    const intlRegex = /^[1-9]\d{6,14}$/;
    return intlRegex.test(cleanNumber);
  }

  getProviderName() {
    return 'vonage';
  }

  getCapabilities() {
    return {
      batchSend: true,
      deliveryReceipts: true,
      senderId: true,
      unicode: true,
      maxLength: 1600,
      supportsMMS: false,
      supportedCountries: ['US', 'GB', 'DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'CH', 'and 200+ more']
    };
  }

  async healthCheck() {
    try {
      if (!this.initialized) {
        await this.initialize();
      }
      await new Promise((resolve, reject) => {
        this.client.account.getBalance((err, result) => {
          if (err) reject(err);
          else resolve(result);
        });
      });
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
   * Map Vonage status codes to standard statuses
   * @private
   */
  _mapVonageStatus(status) {
    const statusMap = {
      '0': 'delivered',
      '1': 'queued',
      '2': 'sent',
      '3': 'delivered',
      '4': 'failed',
      '5': 'failed',
      '6': 'failed',
      '7': 'failed',
      '8': 'failed',
      '9': 'failed',
      '10': 'failed',
      '11': 'failed'
    };
    return statusMap[String(status)] || 'unknown';
  }
}

module.exports = VonageProvider;