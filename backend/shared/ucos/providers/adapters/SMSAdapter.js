/**
 * SMS Provider Adapters
 *
 * Unified interface for SMS providers: Twilio, Vonage, Plivo, etc.
 */

const crypto = require('crypto');

/**
 * Base SMS Adapter Interface
 */
class SMSAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Send a single SMS
   * @param {Object} params - SMS parameters
   * @returns {Promise<Object>} Send result
   */
  async sendSMS(params) {
    throw new Error('sendSMS not implemented');
  }

  /**
   * Send bulk SMS
   * @param {Object[]} messages - Array of SMS parameters
   * @returns {Promise<Object[]>} Send results
   */
  async sendBulkSMS(messages) {
    throw new Error('sendBulkSMS not implemented');
  }

  /**
   * Send templated SMS
   * @param {Object} params - Template SMS parameters
   * @returns {Promise<Object>} Send result
   */
  async sendTemplateSMS(params) {
    throw new Error('sendTemplateSMS not implemented');
  }

  /**
   * Get message status
   * @param {string} messageId - Message identifier
   * @returns {Promise<Object>} Message status
   */
  async getMessageStatus(messageId) {
    throw new Error('getMessageStatus not implemented');
  }

  /**
   * Get delivery receipt
   * @param {string} messageId - Message identifier
   * @returns {Promise<Object>} Delivery receipt
   */
  async getDeliveryReceipt(messageId) {
    throw new Error('getDeliveryReceipt not implemented');
  }

  /**
   * Validate phone number
   * @param {string} phoneNumber - Phone number to validate
   * @returns {Promise<Object>} Validation result
   */
  async validatePhoneNumber(phoneNumber) {
    throw new Error('validatePhoneNumber not implemented');
  }

  /**
   * Get account balance
   * @returns {Promise<Object>} Balance info
   */
  async getBalance() {
    throw new Error('getBalance not implemented');
  }

  /**
   * Handle incoming webhook
   * @param {Object} event - Webhook event
   * @returns {Promise<Object>} Processing result
   */
  async handleWebhook(event) {
    throw new Error('handleWebhook not implemented');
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

  _formatPhoneNumber(phoneNumber) {
    // Ensure E.164 format
    let formatted = phoneNumber.replace(/[\s\-\(\)]/g, '');
    if (!formatted.startsWith('+')) {
      formatted = '+' + formatted;
    }
    return formatted;
  }
}

/**
 * Twilio SMS Adapter
 */
class TwilioSMSAdapter extends SMSAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const twilio = require('twilio');
    this.client = twilio(config.accountSid, config.authToken, {
      region: config.region,
      edge: config.edge
    });
  }

  async sendSMS(params) {
    this._validateParams(params, ['to', 'body']);

    const message = await this.client.messages.create({
      to: this._formatPhoneNumber(params.to),
      from: this._formatPhoneNumber(params.from || this.config.fromNumber),
      body: params.body,
      mediaUrl: params.mediaUrl,
      statusCallback: params.statusCallback,
      applicationSid: params.applicationSid,
      maxPrice: params.maxPrice,
      provideFeedback: params.provideFeedback,
      validityPeriod: params.validityPeriod,
      smartEncoded: params.smartEncoded !== false
    });

    return {
      messageId: message.sid,
      status: message.status,
      to: message.to,
      from: message.from,
      body: message.body,
      direction: message.direction,
      price: message.price,
      priceUnit: message.price_unit,
      dateCreated: message.dateCreated,
      dateSent: message.dateSent,
      provider: 'twilio'
    };
  }

  async sendBulkSMS(messages) {
    const results = [];
    // Twilio doesn't have native bulk send, send sequentially
    for (const message of messages) {
      try {
        const result = await this.sendSMS(message);
        results.push({ ...result, to: message.to });
      } catch (error) {
        results.push({ to: message.to, status: 'failed', error: error.message });
      }
    }
    return results;
  }

  async sendTemplateSMS(params) {
    this._validateParams(params, ['to', 'contentSid']);

    const message = await this.client.messages.create({
      to: this._formatPhoneNumber(params.to),
      from: this._formatPhoneNumber(params.from || this.config.fromNumber),
      contentSid: params.contentSid,
      contentVariables: JSON.stringify(params.contentVariables || {}),
      statusCallback: params.statusCallback
    });

    return {
      messageId: message.sid,
      status: message.status,
      to: message.to,
      from: message.from,
      provider: 'twilio'
    };
  }

  async getMessageStatus(messageId) {
    const message = await this.client.messages(messageId).fetch();

    return {
      messageId: message.sid,
      status: message.status,
      to: message.to,
      from: message.from,
      body: message.body,
      dateCreated: message.dateCreated,
      dateSent: message.dateSent,
      dateUpdated: message.dateUpdated,
      errorCode: message.errorCode,
      errorMessage: message.errorMessage,
      provider: 'twilio'
    };
  }

  async getDeliveryReceipt(messageId) {
    const message = await this.client.messages(messageId).fetch();

    return {
      messageId: message.sid,
      status: message.status,
      to: message.to,
      from: message.from,
      dateSent: message.dateSent,
      dateDelivered: message.dateUpdated,
      provider: 'twilio'
    };
  }

  async validatePhoneNumber(phoneNumber) {
    const formatted = this._formatPhoneNumber(phoneNumber);
    const lookup = await this.client.lookups.v2.phoneNumbers(formatted).fetch({
      fields: 'line_type_intelligence,caller_name,sim_swap'
    });

    return {
      phoneNumber: formatted,
      valid: lookup.valid === true,
      carrier: lookup.line_type_intelligence?.carrier?.name,
      lineType: lookup.line_type_intelligence?.type,
      countryCode: lookup.country_code,
      nationalFormat: lookup.national_format,
      provider: 'twilio'
    };
  }

  async getBalance() {
    const account = await this.client.api.accounts(config.accountSid).fetch();
    return {
      balance: account.balance,
      currency: account.currency,
      provider: 'twilio'
    };
  }

  async handleWebhook(event) {
    // Twilio webhook validation
    const signature = event.headers['x-twilio-signature'];
    const url = event.url;
    const params = event.body;

    const twilio = require('twilio');
    const expectedSignature = twilio.validateRequest(
      this.config.authToken,
      signature,
      url,
      params
    );

    if (!expectedSignature) {
      throw new Error('Invalid Twilio signature');
    }

    return {
      messageId: params.MessageSid,
      status: params.MessageStatus,
      to: params.To,
      from: params.From,
      body: params.Body,
      provider: 'twilio',
      processed: true
    };
  }
}

/**
 * Vonage (Nexmo) SMS Adapter
 */
class VonageSMSAdapter extends SMSAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const Vonage = require('@vonage/server-sdk');
    this.client = new Vonage({
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      applicationId: config.applicationId,
      privateKey: config.privateKey,
      signatureSecret: config.signatureSecret,
      signatureMethod: config.signatureMethod
    });
  }

  async sendSMS(params) {
    this._validateParams(params, ['to', 'text']);

    const response = await this.client.sms.send({
      to: this._formatPhoneNumber(params.to).replace('+', ''),
      from: params.from || this.config.fromNumber,
      text: params.text,
      type: params.type || 'unicode',
      statusReportUrl: params.statusCallback,
      clientRef: params.clientRef,
      vcard: params.vcard,
      vcal: params.vcal,
      ttl: params.validityPeriod
    });

    const message = response.messages[0];

    return {
      messageId: message.messageId,
      status: message.status === '0' ? 'sent' : 'failed',
      to: message.to,
      from: message.from,
      text: message.text,
      remainingBalance: message.remainingBalance,
      messagePrice: message.messagePrice,
      network: message.network,
      errorText: message.errorText,
      provider: 'vonage'
    };
  }

  async sendBulkSMS(messages) {
    // Vonage supports bulk via multiple messages in one request
    const messagesData = messages.map(msg => ({
      to: this._formatPhoneNumber(msg.to).replace('+', ''),
      from: msg.from || this.config.fromNumber,
      text: msg.text,
      type: msg.type || 'unicode',
      clientRef: msg.clientRef
    }));

    const response = await this.client.sms.send(messagesData);

    return response.messages.map((message, index) => ({
      messageId: message.messageId,
      status: message.status === '0' ? 'sent' : 'failed',
      to: messages[index].to,
      errorText: message.errorText,
      provider: 'vonage'
    }));
  }

  async sendTemplateSMS(params) {
    // Vonage uses templates via Verify API or custom implementation
    return this.sendSMS(params);
  }

  async getMessageStatus(messageId) {
    // Vonage doesn't have direct message status API
    // Would need to use delivery receipt webhook
    return {
      messageId,
      status: 'unknown',
      provider: 'vonage',
      note: 'Use delivery receipt webhook for status'
    };
  }

  async getDeliveryReceipt(messageId) {
    // Handled via webhook
    return {
      messageId,
      provider: 'vonage',
      note: 'Delivery receipts received via webhook'
    };
  }

  async validatePhoneNumber(phoneNumber) {
    const formatted = this._formatPhoneNumber(phoneNumber).replace('+', '');
    const insight = await this.client.numberInsight.get({
      level: 'advanced',
      number: formatted
    });

    return {
      phoneNumber: formatted,
      valid: insight.status === '0',
      carrier: insight.carrier?.name,
      lineType: insight.current_carrier?.network_type,
      countryCode: insight.country_code,
      countryName: insight.country_name,
      provider: 'vonage'
    };
  }

  async getBalance() {
    const account = await this.client.account.getBalance();
    return {
      balance: account.value,
      currency: 'EUR',
      autoReload: account.autoReload,
      provider: 'vonage'
    };
  }

  async handleWebhook(event) {
    // Vonage delivery receipt webhook
    const params = event.body;

    return {
      messageId: params.messageId,
      status: params.status === 'delivered' ? 'delivered' : params.status,
      to: params.to,
      from: params['msisdn'] || params.from,
      networkCode: params.networkCode,
      price: params.price,
      timestamp: new Date().toISOString(),
      provider: 'vonage',
      processed: true
    };
  }
}

/**
 * Plivo SMS Adapter
 */
class PlivoSMSAdapter extends SMSAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const plivo = require('plivo');
    this.client = new plivo.Client(config.authId, authToken);
  }

  async sendSMS(params) {
    this._validateParams(params, ['to', 'text']);

    const response = await this.client.messages.create(
      params.from || this.config.fromNumber,
      this._formatPhoneNumber(params.to),
      params.text,
      {
        url: params.statusCallback,
        method: params.callbackMethod || 'POST',
        log: params.log !== false,
        type: params.type || 'sms'
      }
    );

    return {
      messageId: response.messageUuid[0],
      status: 'sent',
      to: params.to,
      from: params.from || this.config.fromNumber,
      text: params.text,
      apiId: response.apiId,
      provider: 'plivo'
    };
  }

  async sendBulkSMS(messages) {
    // Plivo supports bulk via multiple destinations
    const destNumbers = messages.map(m => this._formatPhoneNumber(m.to)).join('<');
    const srcNumber = messages[0].from || this.config.fromNumber;
    const text = messages[0].text; // Same text for all

    const response = await this.client.messages.create(srcNumber, destNumbers, text);

    return response.messageUuid.map((uuid, index) => ({
      messageId: uuid,
      status: 'sent',
      to: messages[index].to,
      provider: 'plivo'
    }));
  }

  async getMessageStatus(messageId) {
    const message = await this.client.messages.get(messageId);

    return {
      messageId: message.messageUuid,
      status: message.messageState,
      to: message.toNumber,
      from: message.fromNumber,
      text: message.text,
      totalAmount: message.totalAmount,
      totalRate: message.totalRate,
      units: message.units,
      provider: 'plivo'
    };
  }

  async getDeliveryReceipt(messageId) {
    return this.getMessageStatus(messageId);
  }

  async validatePhoneNumber(phoneNumber) {
    const formatted = this._formatPhoneNumber(phoneNumber).replace('+', '');
    const lookup = await this.client.lookup.get(formatted);

    return {
      phoneNumber: formatted,
      valid: lookup.valid === true,
      carrier: lookup.carrier?.name,
      lineType: lookup.type,
      countryCode: lookup.countryCode,
      provider: 'plivo'
    };
  }

  async getBalance() {
    const account = await this.client.account.get();
    return {
      balance: account.cashCredits,
      currency: 'USD',
      provider: 'plivo'
    };
  }

  async handleWebhook(event) {
    const params = event.body;

    return {
      messageId: params.MessageUUID,
      status: params.MessageState,
      to: params.To,
      from: params.From,
      text: params.Text,
      totalRate: params.TotalRate,
      totalAmount: params.TotalAmount,
      provider: 'plivo',
      processed: true
    };
  }
}

/**
 * Sinch SMS Adapter
 */
class SinchSMSAdapter extends SMSAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    // Sinch uses REST API directly
    this.apiUrl = config.apiUrl || 'https://sms.api.sinch.com/xms/v1';
    this.servicePlanId = config.servicePlanId;
    this.apiToken = config.apiToken;
  }

  async sendSMS(params) {
    this._validateParams(params, ['to', 'body']);

    const fetch = require('node-fetch');
    const response = await fetch(`${this.apiUrl}/${this.servicePlanId}/batches`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: params.from || this.config.fromNumber,
        to: [this._formatPhoneNumber(params.to)],
        body: params.body,
        deliveryReport: params.deliveryReport || 'full',
        callbackUrl: params.statusCallback,
        clientReference: params.clientRef
      })
    });

    const result = await response.json();

    return {
      messageId: result.id,
      status: 'sent',
      to: params.to,
      from: params.from || this.config.fromNumber,
      body: params.body,
      batchId: result.id,
      provider: 'sinch'
    };
  }

  async sendBulkSMS(messages) {
    const numbers = messages.map(m => this._formatPhoneNumber(m.to));
    const text = messages[0].body;

    const fetch = require('node-fetch');
    const response = await fetch(`${this.apiUrl}/${this.servicePlanId}/batches`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: messages[0].from || this.config.fromNumber,
        to: numbers,
        body: text,
        deliveryReport: 'full'
      })
    });

    const result = await response.json();

    return numbers.map((to, index) => ({
      messageId: result.id,
      status: 'sent',
      to,
      provider: 'sinch'
    }));
  }

  async getMessageStatus(messageId) {
    const fetch = require('node-fetch');
    const response = await fetch(`${this.apiUrl}/${this.servicePlanId}/batches/${messageId}`, {
      headers: { 'Authorization': `Bearer ${this.apiToken}` }
    });

    const result = await response.json();

    return {
      messageId: result.id,
      status: result.status,
      to: result.to,
      from: result.from,
      provider: 'sinch'
    };
  }

  async getDeliveryReceipt(messageId) {
    const fetch = require('node-fetch');
    const response = await fetch(`${this.apiUrl}/${this.servicePlanId}/batches/${messageId}/delivery_reports`, {
      headers: { 'Authorization': `Bearer ${this.apiToken}` }
    });

    return await response.json();
  }
}

/**
 * Generic HTTP SMS Adapter (for custom providers)
 */
class GenericHTTPSMSAdapter extends SMSAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.baseUrl = config.baseUrl;
    this.headers = config.headers || {};
    this.fieldMapping = config.fieldMapping || {
      to: 'to',
      from: 'from',
      text: 'text',
      messageId: 'id'
    };
  }

  async sendSMS(params) {
    this._validateParams(params, ['to', 'text']);

    const fetch = require('node-fetch');
    const payload = {};
    payload[this.fieldMapping.to] = this._formatPhoneNumber(params.to);
    payload[this.fieldMapping.from] = params.from || this.config.fromNumber;
    payload[this.fieldMapping.text] = params.text;

    // Add custom fields
    if (config.customFields) {
      Object.assign(payload, config.customFields);
    }

    const response = await fetch(this.baseUrl, {
      method: config.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.headers
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    return {
      messageId: result[this.fieldMapping.messageId],
      status: 'sent',
      to: params.to,
      provider: 'generic'
    };
  }

  async getMessageStatus(messageId) {
    // Would need provider-specific implementation
    return { messageId, status: 'unknown', provider: 'generic' };
  }
}

// Export all adapters
module.exports = {
  SMSAdapter,
  TwilioSMSAdapter,
  VonageSMSAdapter,
  PlivoSMSAdapter,
  SinchSMSAdapter,
  GenericHTTPSMSAdapter
};