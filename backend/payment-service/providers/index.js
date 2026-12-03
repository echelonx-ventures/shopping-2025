/**
 * Payment Providers - Main entry point for all payment providers
 */

const PaymentProviderInterface = require('./PaymentProviderInterface');
const StripeProvider = require('./StripeProvider');
const PayPalProvider = require('./PayPalProvider');
const RazorpayProvider = require('./RazorpayProvider');
const CODProvider = require('./CODProvider');
const providerFactory = require('./ProviderFactory');

module.exports = {
  // Base interface
  PaymentProviderInterface,

  // Provider implementations
  StripeProvider,
  PayPalProvider,
  RazorpayProvider,
  CODProvider,

  // Factory
  providerFactory,
  ProviderFactory: providerFactory.ProviderFactory,

  // Helper functions
  getProvider: (id, config) => providerFactory.getProvider(id, config),
  createProvider: (id, config) => providerFactory.createProvider(id, config),
  getProviderForMethod: (methodId, context) => providerFactory.getProviderForMethod(methodId, context),
  getAvailableProviders: (context) => providerFactory.getAvailableProviders(context),
  getRegisteredProviders: () => providerFactory.getRegisteredProviderIds(),
  getProviderMetadata: (id) => providerFactory.getProviderMetadata(id),
  validateProviders: () => providerFactory.validateAllProviders(),
};

// Default export
module.exports.default = module.exports;