/**
 * SMS Providers - Main Export
 *
 * Exports all SMS provider implementations and factory
 */

const SMSProviderInterface = require('./SMSProviderInterface');
const TwilioProvider = require('./TwilioProvider');
const VonageProvider = require('./VonageProvider');
const PlivoProvider = require('./PlivoProvider');
const { SMSProviderFactory, smsProviderFactory } = require('./SMSProviderFactory');

module.exports = {
  // Interface
  SMSProviderInterface,

  // Providers
  TwilioProvider,
  VonageProvider,
  PlivoProvider,

  // Factory
  SMSProviderFactory,
  smsProviderFactory,

  // Helper to get provider by name
  getProvider: (name) => {
    const providers = {
      twilio: TwilioProvider,
      vonage: VonageProvider,
      plivo: PlivoProvider
    };
    const ProviderClass = providers[name.toLowerCase()];
    if (!ProviderClass) {
      throw new Error(`Unknown provider: ${name}`);
    }
    return ProviderClass;
  }
};