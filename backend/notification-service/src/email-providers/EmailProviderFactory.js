/**
 * Email Provider Factory
 * Creates email provider instances based on configuration
 */

const EmailProviderInterface = require('./EmailProviderInterface');
const SendGridProvider = require('./SendGridProvider');
const SESProvider = require('./SESProvider');
const MailgunProvider = require('./MailgunProvider');
const SMTPProvider = require('./SMTPProvider');

class EmailProviderFactory {
  /**
   * Provider types
   */
  static PROVIDERS = {
    sendgrid: 'sendgrid',
    ses: 'ses',
    mailgun: 'mailgun',
    smtp: 'smtp'
  };

  /**
   * Create an email provider instance
   * @param {string} providerType - Type of provider (sendgrid, ses, mailgun, smtp)
   * @param {Object} config - Provider configuration
   * @returns {EmailProviderInterface} Provider instance
   */
  static createProvider(providerType, config = {}) {
    const type = providerType.toLowerCase();

    switch (type) {
      case this.PROVIDERS.sendgrid:
        return new SendGridProvider(config);

      case this.PROVIDERS.ses:
        return new SESProvider(config);

      case this.PROVIDERS.mailgun:
        return new MailgunProvider(config);

      case this.PROVIDERS.smtp:
        return new SMTPProvider(config);

      default:
        throw new Error(`Unknown email provider type: ${providerType}. Supported types: ${Object.values(this.PROVIDERS).join(', ')}`);
    }
  }

  /**
   * Create provider from environment variables
   * @returns {EmailProviderInterface|null} Provider instance or null if not configured
   */
  static createFromEnv() {
    const providerType = process.env.EMAIL_PROVIDER?.toLowerCase();

    if (!providerType) {
      console.warn('EMAIL_PROVIDER not set, using default SMTP provider');
      return this.createProvider(this.PROVIDERS.smtp);
    }

    return this.createProvider(providerType);
  }

  /**
   * Get list of supported provider types
   * @returns {string[]} Array of supported provider types
   */
  static getSupportedProviders() {
    return Object.values(this.PROVIDERS);
  }

  /**
   * Validate provider type
   * @param {string} providerType - Provider type to validate
   * @returns {boolean} True if valid
   */
  static isValidProvider(providerType) {
    return Object.values(this.PROVIDERS).includes(providerType.toLowerCase());
  }
}

module.exports = EmailProviderFactory;