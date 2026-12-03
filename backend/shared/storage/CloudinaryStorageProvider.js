/**
 * CloudinaryStorageProvider - Cloudinary storage implementation
 *
 * Uses Cloudinary SDK for image/video upload, transformation, and delivery.
 * Optimized for media assets with automatic optimization and CDN delivery.
 */

const StorageProviderInterface = require('./StorageProviderInterface');

class CloudinaryStorageProvider extends StorageProviderInterface {
  constructor() {
    super();
    this.cloudinary = null;
    this.config = null;
    this.isInitialized = false;
  }

  /**
   * Initialize Cloudinary client
   * @param {Object} config - Configuration options
   * @param {string} config.cloudName - Cloudinary cloud name
   * @param {string} config.apiKey - Cloudinary API key
   * @param {string} config.apiSecret - Cloudinary API secret
   * @param {boolean} [config.secure=true] - Use HTTPS
   * @param {string} [config.cname] - Custom domain (CNAME)
   * @param {string} [config.folder] - Default upload folder
   * @param {Object} [config.uploadOptions] - Default upload options
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      cloudName: config.cloudName || process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: config.apiKey || process.env.CLOUDINARY_API_KEY,
      apiSecret: config.apiSecret || process.env.CLOUDINARY_API_SECRET,
      secure: config.secure !== false,
      cname: config.cname || process.env.CLOUDINARY_CNAME,
      folder: config.folder || process.env.CLOUDINARY_FOLDER || 'easyshop',
      uploadOptions: config.uploadOptions || {},
    };

    if (!this.config.cloudName || !this.config.apiKey || !this.config.apiSecret) {
      throw new Error('Cloudinary credentials are required. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables or pass in config.');
    }

    // Dynamic import to avoid requiring cloudinary if not used
    const cloudinary = (await import('cloudinary')).v2;

    cloudinary.config({
      cloud_name: this.config.cloudName,
      api_key: this.config.apiKey,
      api_secret: this.config.apiSecret,
      secure: this.config.secure,
      cname: this.config.cname,
    });

    this.cloudinary = cloudinary;
    this.isInitialized = true;

    console.log(`[CloudinaryStorageProvider] Initialized for cloud: ${this.config.cloudName}`);
  }

  /**
   * Ensure provider is initialized
   * @private
   */
  _ensureInitialized() {
    if (!this.isInitialized || !this.cloudinary) {
      throw new Error('CloudinaryStorageProvider not initialized. Call initialize() first.');
    }
  }

  /**
   * Upload a file
   * @param {Object} params - Upload parameters
   * @param {string} params.key - Object key/path (used as public_id)
   * @param {Buffer|ReadableStream|string} params.body - File content (buffer, stream, or base64 data URI)
   * @param {string} [params.contentType] - MIME type (used to determine resource_type)
   * @param {Object} [params.metadata] - Custom metadata (stored as context)
   * @param {Object} [params.options] - Additional Cloudinary upload options
   * @returns {Promise<Object>} - Upload result
   */
  async upload({ key, body, contentType, metadata, options = {} }) {
    this._ensureInitialized();

    // Determine resource type from content type
    const resourceType = this._getResourceType(contentType);

    // Prepare upload options
    const uploadOptions = {
      public_id: key,
      folder: this.config.folder,
      resource_type: resourceType,
      context: metadata ? `metadata=${JSON.stringify(metadata)}` : undefined,
      ...this.config.uploadOptions,
      ...options,
    };

    try {
      // Handle different body types
      let uploadPromise;

      if (Buffer.isBuffer(body)) {
        // Convert buffer to base64 data URI
        const base64 = body.toString('base64');
        const mimeType = contentType || 'application/octet-stream';
        const dataUri = `data:${mimeType};base64,${base64}`;
        uploadPromise = this.cloudinary.uploader.upload(dataUri, uploadOptions);
      } else if (typeof body === 'string') {
        // Assume it's a base64 data URI or remote URL
        uploadPromise = this.cloudinary.uploader.upload(body, uploadOptions);
      } else if (body && typeof body.pipe === 'function') {
        // Stream - use upload_stream
        uploadPromise = new Promise((resolve, reject) => {
          const uploadStream = this.cloudinary.uploader.upload_stream(uploadOptions, (error, result) => {
            if (error) reject(error);
            else resolve(result);
          });
          body.pipe(uploadStream);
        });
      } else {
        throw new Error('Unsupported body type. Must be Buffer, string, or ReadableStream.');
      }

      const result = await uploadPromise;

      return {
        success: true,
        key: result.public_id,
        url: result.secure_url,
        etag: result.etag,
        versionId: result.version?.toString(),
        format: result.format,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
        resourceType: result.resource_type,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[CloudinaryStorageProvider] Upload error:', error.message);
      throw error;
    }
  }

  /**
   * Download a file (Cloudinary doesn't support direct download, returns URL)
   * @param {Object} params - Download parameters
   * @param {string} params.key - Object key/path (public_id)
   * @returns {Promise<Object>} - File info with URL
   */
  async download({ key }) {
    this._ensureInitialized();

    try {
      // Get resource info
      const result = await this.cloudinary.api.resource(key);

      return {
        success: true,
        key: result.public_id,
        url: result.secure_url,
        body: null, // Cloudinary doesn't support direct download via SDK
        contentType: this._getMimeType(result.format, result.resource_type),
        contentLength: result.bytes,
        lastModified: result.created_at ? new Date(result.created_at) : null,
        etag: result.etag,
        metadata: result.context?.custom,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.http_code === 404) {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[CloudinaryStorageProvider] Download error:', error.message);
      throw error;
    }
  }

  /**
   * Delete a file
   * @param {Object} params - Delete parameters
   * @param {string} params.key - Object key/path (public_id)
   * @returns {Promise<boolean>} - True if deleted
   */
  async delete({ key }) {
    this._ensureInitialized();

    try {
      const result = await this.cloudinary.uploader.destroy(key, { invalidate: true });
      return result.result === 'ok';
    } catch (error) {
      console.error('[CloudinaryStorageProvider] Delete error:', error.message);
      throw error;
    }
  }

  /**
   * Delete multiple files
   * @param {Object} params - Delete parameters
   * @param {string[]} params.keys - Array of object keys (public_ids)
   * @returns {Promise<Object>} - Result with deleted and failed keys
   */
  async deleteMultiple({ keys }) {
    this._ensureInitialized();

    if (!keys || keys.length === 0) {
      return { deleted: [], failed: [], provider: this.getProviderName() };
    }

    try {
      const result = await this.cloudinary.api.delete_resources(keys, { invalidate: true });
      const deleted = [];
      const failed = [];

      for (const key of keys) {
        const status = result.deleted[key];
        if (status === 'deleted') {
          deleted.push(key);
        } else {
          failed.push({ key, code: status, message: status });
        }
      }

      return { deleted, failed, provider: this.getProviderName() };
    } catch (error) {
      console.error('[CloudinaryStorageProvider] DeleteMultiple error:', error.message);
      throw error;
    }
  }

  /**
   * Get a signed URL for temporary access
   * @param {Object} params - Signed URL parameters
   * @param {string} params.key - Object key/path (public_id)
   * @param {number} [params.expiresIn=3600] - Expiration time in seconds
   * @param {string} [params.operation='getObject'] - Operation type ('getObject' | 'putObject')
   * @param {Object} [params.options] - Additional options (transformation, etc.)
   * @returns {Promise<string>} - Signed URL
   */
  async getSignedUrl({ key, expiresIn = 3600, operation = 'getObject', options = {} }) {
    this._ensureInitialized();

    try {
      if (operation === 'putObject') {
        // Generate signed upload URL
        const timestamp = Math.round(Date.now() / 1000);
        const uploadOptions = {
          timestamp,
          folder: this.config.folder,
          public_id: key,
          ...options,
        };

        const signature = this.cloudinary.utils.api_sign_request(uploadOptions, this.config.apiSecret);

        return this.cloudinary.utils.url(key, {
          type: 'upload',
          resource_type: options.resource_type || 'image',
          sign_url: true,
          api_key: this.config.apiKey,
          timestamp,
          signature,
          ...options,
        });
      } else {
        // Generate signed delivery URL
        const signedUrl = this.cloudinary.utils.private_download_url(key, 'attachment', {
          expires_at: Math.round(Date.now() / 1000) + expiresIn,
          ...options,
        });

        return signedUrl;
      }
    } catch (error) {
      console.error('[CloudinaryStorageProvider] GetSignedUrl error:', error.message);
      throw error;
    }
  }

  /**
   * Check if a file exists
   * @param {Object} params - Check parameters
   * @param {string} params.key - Object key/path (public_id)
   * @returns {Promise<boolean>} - True if exists
   */
  async exists({ key }) {
    this._ensureInitialized();

    try {
      await this.cloudinary.api.resource(key);
      return true;
    } catch (error) {
      if (error.http_code === 404) {
        return false;
      }
      console.error('[CloudinaryStorageProvider] Exists error:', error.message);
      throw error;
    }
  }

  /**
   * Get file metadata
   * @param {Object} params - Metadata parameters
   * @param {string} params.key - Object key/path (public_id)
   * @returns {Promise<Object>} - File metadata
   */
  async getMetadata({ key }) {
    this._ensureInitialized();

    try {
      const result = await this.cloudinary.api.resource(key);

      return {
        success: true,
        key: result.public_id,
        url: result.secure_url,
        contentType: this._getMimeType(result.format, result.resource_type),
        contentLength: result.bytes,
        lastModified: result.created_at ? new Date(result.created_at) : null,
        etag: result.etag,
        metadata: result.context?.custom,
        format: result.format,
        width: result.width,
        height: result.height,
        resourceType: result.resource_type,
        tags: result.tags,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.http_code === 404) {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[CloudinaryStorageProvider] GetMetadata error:', error.message);
      throw error;
    }
  }

  /**
   * Copy a file (Cloudinary uses explicit upload with same public_id in different folder)
   * @param {Object} params - Copy parameters
   * @param {string} params.sourceKey - Source object key (public_id)
   * @param {string} params.destinationKey - Destination object key (public_id)
   * @param {Object} [params.options] - Additional options
   * @returns {Promise<Object>} - Copy result
   */
  async copy({ sourceKey, destinationKey, options = {} }) {
    this._ensureInitialized();

    try {
      // Get source resource info
      const source = await this.cloudinary.api.resource(sourceKey);

      // Upload copy with new public_id
      const uploadOptions = {
        public_id: destinationKey,
        folder: this.config.folder,
        resource_type: source.resource_type,
        ...options,
      };

      // Use the source URL to upload a copy
      const result = await this.cloudinary.uploader.upload(source.secure_url, uploadOptions);

      return {
        success: true,
        sourceKey,
        destinationKey: result.public_id,
        url: result.secure_url,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[CloudinaryStorageProvider] Copy error:', error.message);
      throw error;
    }
  }

  /**
   * List files with prefix
   * @param {Object} params - List parameters
   * @param {string} [params.prefix] - Key prefix to filter by (folder path)
   * @param {string} [params.delimiter] - Not used in Cloudinary
   * @param {number} [params.maxKeys=1000] - Maximum number of keys to return
   * @param {string} [params.continuationToken] - Next cursor for pagination
   * @returns {Promise<Object>} - List result with files and pagination token
   */
  async list({ prefix, delimiter, maxKeys = 1000, continuationToken } = {}) {
    this._ensureInitialized();

    try {
      const searchOptions = {
        max_results: maxKeys,
        next_cursor: continuationToken,
      };

      if (prefix) {
        // Cloudinary uses folder structure
        searchOptions.prefix = prefix;
      }

      const result = await this.cloudinary.api.resources(searchOptions);

      return {
        success: true,
        files: result.resources.map(resource => ({
          key: resource.public_id,
          size: resource.bytes,
          lastModified: resource.created_at ? new Date(resource.created_at) : null,
          etag: resource.etag,
          format: resource.format,
          width: resource.width,
          height: resource.height,
          resourceType: resource.resource_type,
          url: resource.secure_url,
        })),
        prefixes: [], // Cloudinary doesn't have common prefixes concept
        isTruncated: !!result.next_cursor,
        nextContinuationToken: result.next_cursor,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[CloudinaryStorageProvider] List error:', error.message);
      throw error;
    }
  }

  /**
   * Create a multipart upload session (not natively supported, returns upload preset)
   * @param {Object} params - Multipart upload parameters
   * @returns {Promise<Object>} - Upload session info
   */
  async createMultipartUpload({ key, contentType, metadata }) {
    this._ensureInitialized();

    // Cloudinary doesn't have native multipart upload, but supports large file uploads
    // We return info for direct upload using upload widget or signed URL
    const resourceType = this._getResourceType(contentType);

    return {
      success: true,
      key,
      uploadId: null, // Not applicable
      uploadUrl: `https://api.cloudinary.com/v1_1/${this.config.cloudName}/${resourceType}/upload`,
      uploadPreset: this.config.uploadPreset || null,
      provider: this.getProviderName(),
    };
  }

  /**
   * Upload a part (not applicable for Cloudinary)
   * @returns {Promise<Object>}
   */
  async uploadPart() {
    throw new Error('Multipart upload not supported by Cloudinary. Use direct upload instead.');
  }

  /**
   * Complete multipart upload (not applicable for Cloudinary)
   * @returns {Promise<Object>}
   */
  async completeMultipartUpload() {
    throw new Error('Multipart upload not supported by Cloudinary. Use direct upload instead.');
  }

  /**
   * Abort multipart upload (not applicable for Cloudinary)
   * @returns {Promise<void>}
   */
  async abortMultipartUpload() {
    // No-op for Cloudinary
    return { success: true, provider: this.getProviderName() };
  }

  /**
   * Health check
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    try {
      if (!this.isInitialized || !this.cloudinary) {
        return {
          status: 'unhealthy',
          provider: this.getProviderName(),
          connected: false,
          error: 'Not initialized',
        };
      }

      // Ping Cloudinary API
      const start = Date.now();
      await this.cloudinary.api.ping();
      const latency = Date.now() - start;

      return {
        status: 'healthy',
        provider: this.getProviderName(),
        connected: true,
        latencyMs: latency,
        cloudName: this.config.cloudName,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: this.getProviderName(),
        connected: false,
        error: error.message,
        cloudName: this.config.cloudName,
      };
    }
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    this.cloudinary = null;
    this.isInitialized = false;
    console.log('[CloudinaryStorageProvider] Shutdown complete');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'cloudinary';
  }

  /**
   * Get provider configuration (sanitized)
   * @returns {Object}
   */
  getConfig() {
    return {
      provider: this.getProviderName(),
      cloudName: this.config.cloudName,
      hasApiKey: !!this.config.apiKey,
      hasApiSecret: !!this.config.apiSecret,
      folder: this.config.folder,
      secure: this.config.secure,
    };
  }

  /**
   * Determine resource type from content type
   * @private
   */
  _getResourceType(contentType) {
    if (!contentType) return 'auto';

    if (contentType.startsWith('image/')) return 'image';
    if (contentType.startsWith('video/')) return 'video';
    if (contentType.startsWith('audio/')) return 'video'; // Cloudinary treats audio as video
    if (contentType === 'application/pdf') return 'raw';

    return 'auto';
  }

  /**
   * Get MIME type from format and resource type
   * @private
   */
  _getMimeType(format, resourceType) {
    const mimeTypes = {
      // Images
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      avif: 'image/avif',
      bmp: 'image/bmp',
      tiff: 'image/tiff',
      ico: 'image/x-icon',
      svg: 'image/svg+xml',
      // Videos
      mp4: 'video/mp4',
      webm: 'video/webm',
      mov: 'video/quicktime',
      avi: 'video/x-msvideo',
      mkv: 'video/x-matroska',
      // Audio
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      // Documents
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };

    return mimeTypes[format?.toLowerCase()] ||
           (resourceType === 'image' ? 'image/jpeg' :
            resourceType === 'video' ? 'video/mp4' :
            'application/octet-stream');
  }
}

module.exports = CloudinaryStorageProvider;