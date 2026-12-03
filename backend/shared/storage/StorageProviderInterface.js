/**
 * StorageProviderInterface - Abstract base class for storage providers
 *
 * All storage providers must implement this interface to ensure
 * consistent behavior across S3, R2, Cloudinary, and Local implementations.
 */

class StorageProviderInterface {
  /**
   * Initialize the storage provider
   * @param {Object} config - Configuration options
   * @returns {Promise<void>}
   */
  async initialize(config) {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Upload a file
   * @param {Object} params - Upload parameters
   * @param {string} params.key - Object key/path
   * @param {Buffer|ReadableStream|string} params.body - File content
   * @param {string} [params.contentType] - MIME type
   * @param {Object} [params.metadata] - Custom metadata
   * @param {Object} [params.options] - Provider-specific options
   * @returns {Promise<Object>} - Upload result with url, key, and metadata
   */
  async upload(params) {
    throw new Error('upload() must be implemented by subclass');
  }

  /**
   * Download a file
   * @param {Object} params - Download parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<Object>} - File content and metadata
   */
  async download(params) {
    throw new Error('download() must be implemented by subclass');
  }

  /**
   * Delete a file
   * @param {Object} params - Delete parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<boolean>} - True if deleted
   */
  async delete(params) {
    throw new Error('delete() must be implemented by subclass');
  }

  /**
   * Delete multiple files
   * @param {Object} params - Delete parameters
   * @param {string[]} params.keys - Array of object keys
   * @returns {Promise<Object>} - Result with deleted and failed keys
   */
  async deleteMultiple(params) {
    throw new Error('deleteMultiple() must be implemented by subclass');
  }

  /**
   * Get a signed URL for temporary access
   * @param {Object} params - Signed URL parameters
   * @param {string} params.key - Object key/path
   * @param {number} [params.expiresIn=3600] - Expiration time in seconds
   * @param {string} [params.operation='getObject'] - Operation type ('getObject' | 'putObject')
   * @param {Object} [params.options] - Provider-specific options
   * @returns {Promise<string>} - Signed URL
   */
  async getSignedUrl(params) {
    throw new Error('getSignedUrl() must be implemented by subclass');
  }

  /**
   * Check if a file exists
   * @param {Object} params - Check parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<boolean>} - True if exists
   */
  async exists(params) {
    throw new Error('exists() must be implemented by subclass');
  }

  /**
   * Get file metadata
   * @param {Object} params - Metadata parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<Object>} - File metadata
   */
  async getMetadata(params) {
    throw new Error('getMetadata() must be implemented by subclass');
  }

  /**
   * Copy a file within the same provider
   * @param {Object} params - Copy parameters
   * @param {string} params.sourceKey - Source object key
   * @param {string} params.destinationKey - Destination object key
   * @param {Object} [params.options] - Provider-specific options
   * @returns {Promise<Object>} - Copy result
   */
  async copy(params) {
    throw new Error('copy() must be implemented by subclass');
  }

  /**
   * List files with prefix
   * @param {Object} params - List parameters
   * @param {string} [params.prefix] - Key prefix to filter by
   * @param {string} [params.delimiter] - Delimiter for grouping
   * @param {number} [params.maxKeys=1000] - Maximum number of keys to return
   * @param {string} [params.continuationToken] - Continuation token for pagination
   * @returns {Promise<Object>} - List result with files and pagination token
   */
  async list(params) {
    throw new Error('list() must be implemented by subclass');
  }

  /**
   * Create a multipart upload session
   * @param {Object} params - Multipart upload parameters
   * @param {string} params.key - Object key/path
   * @param {string} [params.contentType] - MIME type
   * @param {Object} [params.metadata] - Custom metadata
   * @returns {Promise<Object>} - Upload session with uploadId
   */
  async createMultipartUpload(params) {
    throw new Error('createMultipartUpload() must be implemented by subclass');
  }

  /**
   * Upload a part in multipart upload
   * @param {Object} params - Part upload parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID from createMultipartUpload
   * @param {number} params.partNumber - Part number (1-10000)
   * @param {Buffer|ReadableStream} params.body - Part content
   * @returns {Promise<Object>} - Part result with ETag
   */
  async uploadPart(params) {
    throw new Error('uploadPart() must be implemented by subclass');
  }

  /**
   * Complete multipart upload
   * @param {Object} params - Complete parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID
   * @param {Array} params.parts - Array of { partNumber, eTag }
   * @returns {Promise<Object>} - Complete result
   */
  async completeMultipartUpload(params) {
    throw new Error('completeMultipartUpload() must be implemented by subclass');
  }

  /**
   * Abort multipart upload
   * @param {Object} params - Abort parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID
   * @returns {Promise<void>}
   */
  async abortMultipartUpload(params) {
    throw new Error('abortMultipartUpload() must be implemented by subclass');
  }

  /**
   * Health check
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    throw new Error('shutdown() must be implemented by subclass');
  }

  /**
   * Get provider name/type
   * @returns {string}
   */
  getProviderName() {
    throw new Error('getProviderName() must be implemented by subclass');
  }

  /**
   * Get provider configuration (sanitized, without secrets)
   * @returns {Object}
   */
  getConfig() {
    throw new Error('getConfig() must be implemented by subclass');
  }
}

module.exports = StorageProviderInterface;