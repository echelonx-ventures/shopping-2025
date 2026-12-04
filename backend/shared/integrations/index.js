/**
 * Integrations: external providers (payments, login, email, SMS, shipping, AI,
 * storage, search) configured in Admin > Integrations. See catalog.js and store.js.
 */
const catalog = require('./catalog');
const store = require('./store');
const secrets = require('./secrets');

module.exports = { ...catalog, ...store, secrets };
