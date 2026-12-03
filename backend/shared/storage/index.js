/**
 * Storage Module - Unified storage interface for EasyShop Platform
 *
 * Provides a consistent API for file storage across multiple providers:
 * - AWS S3 / S3-compatible (MinIO, DigitalOcean Spaces, etc.)
 * - Cloudflare R2
 * - Cloudinary (optimized for images/videos)
 * - Local filesystem (development/single-server)
 *
 * @module shared/storage
 */

const StorageProviderInterface = require('./StorageProviderInterface');
const S3StorageProvider = require('./S3StorageProvider');
const R2StorageProvider = require('./R2StorageProvider');
const CloudinaryStorageProvider = require('./CloudinaryStorageProvider');
const LocalStorageProvider = require('./LocalStorageProvider');
const StorageProviderFactory = require('./StorageProviderFactory');

// Export factory as default
module.exports = StorageProviderFactory.default;

// Named exports
module.exports.StorageProviderInterface = StorageProviderInterface;
module.exports.S3StorageProvider = S3StorageProvider;
module.exports.R2StorageProvider = R2StorageProvider;
module.exports.CloudinaryStorageProvider = CloudinaryStorageProvider;
module.exports.LocalStorageProvider = LocalStorageProvider;
module.exports.StorageProviderFactory = StorageProviderFactory;

/**
 * Quick start helper - create provider from environment
 * @param {Object} [overrides] - Configuration overrides
 * @returns {Promise<StorageProviderInterface>}
 */
module.exports.createFromEnv = (overrides) => StorageProviderFactory.default.createFromEnv(overrides);

/**
 * Create provider by type
 * @param {string} type - Provider type ('s3', 'r2', 'cloudinary', 'local')
 * @param {Object} config - Provider configuration
 * @returns {Promise<StorageProviderInterface>}
 */
module.exports.createProvider = (type, config) => StorageProviderFactory.default.createProvider(type, config);

/**
 * Get default provider (creates from env if not set)
 * @returns {Promise<StorageProviderInterface>}
 */
module.exports.getDefaultProvider = async () => {
  const factory = StorageProviderFactory.default;
  if (!factory.getDefaultProvider()) {
    const provider = await factory.createFromEnv();
    factory.setDefaultProvider(provider);
  }
  return factory.getDefaultProvider();
};

/**
 * Upload helper - convenience function for simple uploads
 * @param {Object} params - Upload parameters
 * @param {string} params.key - Object key/path
 * @param {Buffer|string|ReadableStream} params.body - File content
 * @param {string} [params.contentType] - MIME type
 * @param {Object} [params.metadata] - Custom metadata
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<Object>} - Upload result
 */
module.exports.upload = async ({ key, body, contentType, metadata, provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.upload({ key, body, contentType, metadata });
};

/**
 * Download helper - convenience function for simple downloads
 * @param {Object} params - Download parameters
 * @param {string} params.key - Object key/path
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<Object>} - Download result
 */
module.exports.download = async ({ key, provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.download({ key });
};

/**
 * Delete helper - convenience function for simple deletes
 * @param {Object} params - Delete parameters
 * @param {string} params.key - Object key/path
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<boolean>} - True if deleted
 */
module.exports.delete = async ({ key, provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.delete({ key });
};

/**
 * Get signed URL helper
 * @param {Object} params - Signed URL parameters
 * @param {string} params.key - Object key/path
 * @param {number} [params.expiresIn=3600] - Expiration in seconds
 * @param {string} [params.operation='getObject'] - Operation type
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<string>} - Signed URL
 */
module.exports.getSignedUrl = async ({ key, expiresIn = 3600, operation = 'getObject', provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.getSignedUrl({ key, expiresIn, operation });
};

/**
 * Check if file exists
 * @param {Object} params - Check parameters
 * @param {string} params.key - Object key/path
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<boolean>} - True if exists
 */
module.exports.exists = async ({ key, provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.exists({ key });
};

/**
 * Get file metadata
 * @param {Object} params - Metadata parameters
 * @param {string} params.key - Object key/path
 * @param {StorageProviderInterface} [params.provider] - Provider instance (uses default if not provided)
 * @returns {Promise<Object>} - File metadata
 */
module.exports.getMetadata = async ({ key, provider }) => {
  const storageProvider = provider || await module.exports.getDefaultProvider();
  return storageProvider.getMetadata({ key });
};