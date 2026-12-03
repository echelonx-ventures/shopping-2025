/**
 * Email Providers Module
 * Main entry point for email provider functionality
 */

const EmailProviderInterface = require('./EmailProviderInterface');
const SendGridProvider = require('./SendGridProvider');
const SESProvider = require('./SESProvider');
const MailgunProvider = require('./MailgunProvider');
const SMTPProvider = require('./SMTPProvider');
const EmailProviderFactory = require('./EmailProviderFactory');
const { EmailProviderManager, emailProviderManager } = require('./EmailProviderManager');

module.exports = {
  // Interface
  EmailProviderInterface,

  // Providers
  SendGridProvider,
  SESProvider,
  MailgunProvider,
  SMTPProvider,

  // Factory & Manager
  EmailProviderFactory,
  EmailProviderManager,
  emailProviderManager
};