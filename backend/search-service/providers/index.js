/**
 * Search Providers - Main export file
 *
 * Exports all search provider implementations and the base interface
 */

const SearchProviderInterface = require('./SearchProviderInterface');
const ElasticsearchProvider = require('./ElasticsearchProvider');
const MeilisearchProvider = require('./MeilisearchProvider');
const DatabaseProvider = require('./DatabaseProvider');

module.exports = {
  SearchProviderInterface,
  ElasticsearchProvider,
  MeilisearchProvider,
  DatabaseProvider,

  // Provider factory
  createProvider: async (type, config) => {
    let provider;

    switch (type.toLowerCase()) {
      case 'elasticsearch':
        provider = new ElasticsearchProvider();
        break;
      case 'meilisearch':
        provider = new MeilisearchProvider();
        break;
      case 'database':
        provider = new DatabaseProvider();
        break;
      default:
        throw new Error(`Unknown provider type: ${type}`);
    }

    await provider.initialize(config);
    return provider;
  },

  // Get all available provider classes
  getAvailableProviders: () => ({
    elasticsearch: ElasticsearchProvider,
    meilisearch: MeilisearchProvider,
    database: DatabaseProvider
  })
};