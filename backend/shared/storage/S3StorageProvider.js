/**
 * S3StorageProvider - AWS S3 storage implementation
 *
 * Uses @aws-sdk/client-s3 for robust S3 operations.
 * Compatible with AWS S3 and S3-compatible services (MinIO, DigitalOcean Spaces, etc.)
 */

const StorageProviderInterface = require('./StorageProviderInterface');

class S3StorageProvider extends StorageProviderInterface {
  constructor() {
    super();
    this.client = null;
    this.config = null;
    this.isInitialized = false;
  }

  /**
   * Initialize S3 client
   * @param {Object} config - Configuration options
   * @param {string} config.region - AWS region (e.g., 'us-east-1')
   * @param {string} config.bucket - S3 bucket name
   * @param {string} [config.accessKeyId] - AWS access key ID
   * @param {string} [config.secretAccessKey] - AWS secret access key
   * @param {string} [config.endpoint] - Custom endpoint for S3-compatible services
   * @param {boolean} [config.forcePathStyle=false] - Force path style URLs (for MinIO, etc.)
   * @param {string} [config.sessionToken] - AWS session token (for temporary credentials)
   * @param {Object} [config.s3ClientOptions] - Additional options passed to S3Client constructor
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      region: config.region || process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1',
      bucket: config.bucket || process.env.S3_BUCKET || process.env.AWS_S3_BUCKET,
      accessKeyId: config.accessKeyId || process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: config.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY,
      endpoint: config.endpoint || process.env.S3_ENDPOINT,
      forcePathStyle: config.forcePathStyle !== undefined ? config.forcePathStyle : (process.env.S3_FORCE_PATH_STYLE === 'true'),
      sessionToken: config.sessionToken || process.env.AWS_SESSION_TOKEN,
      s3ClientOptions: config.s3ClientOptions || {},
    };

    if (!this.config.bucket) {
      throw new Error('S3 bucket is required. Set S3_BUCKET environment variable or pass in config.');
    }

    // Dynamic import to avoid requiring @aws-sdk/client-s3 if not used
    const { S3Client } = await import('@aws-sdk/client-s3');
    const { fromEnv } = await import('@aws-sdk/credential-provider-env');

    // Build client configuration
    const clientConfig = {
      region: this.config.region,
      credentials: this.config.accessKeyId && this.config.secretAccessKey
        ? {
            accessKeyId: this.config.accessKeyId,
            secretAccessKey: this.config.secretAccessKey,
            sessionToken: this.config.sessionToken,
          }
        : fromEnv(),
      ...this.config.s3ClientOptions,
    };

    // Add custom endpoint for S3-compatible services
    if (this.config.endpoint) {
      clientConfig.endpoint = this.config.endpoint;
      clientConfig.forcePathStyle = this.config.forcePathStyle;
    }

    this.client = new S3Client(clientConfig);
    this.isInitialized = true;

    console.log(`[S3StorageProvider] Initialized for bucket: ${this.config.bucket} in region: ${this.config.region}`);
  }

  /**
   * Ensure provider is initialized
   * @private
   */
  _ensureInitialized() {
    if (!this.isInitialized || !this.client) {
      throw new Error('S3StorageProvider not initialized. Call initialize() first.');
    }
  }

  /**
   * Get the appropriate command for an operation
   * @private
   */
  async _getCommand(commandName) {
    const { [commandName]: Command } = await import('@aws-sdk/client-s3');
    return Command;
  }

  /**
   * Upload a file
   * @param {Object} params - Upload parameters
   * @param {string} params.key - Object key/path
   * @param {Buffer|ReadableStream|string} params.body - File content
   * @param {string} [params.contentType] - MIME type
   * @param {Object} [params.metadata] - Custom metadata
   * @param {Object} [params.options] - Additional S3 PutObjectCommand options
   * @returns {Promise<Object>} - Upload result
   */
  async upload({ key, body, contentType, metadata, options = {} }) {
    this._ensureInitialized();

    const PutObjectCommand = await this._getCommand('PutObjectCommand');

    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      Metadata: metadata,
      ...options,
    });

    try {
      const response = await this.client.send(command);
      const url = this._getObjectUrl(key);

      return {
        success: true,
        key,
        url,
        etag: response.ETag,
        versionId: response.VersionId,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] Upload error:', error.message);
      throw error;
    }
  }

  /**
   * Download a file
   * @param {Object} params - Download parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<Object>} - File content and metadata
   */
  async download({ key }) {
    this._ensureInitialized();

    const GetObjectCommand = await this._getCommand('GetObjectCommand');

    const command = new GetObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
    });

    try {
      const response = await this.client.send(command);
      const chunks = [];

      for await (const chunk of response.Body) {
        chunks.push(chunk);
      }

      const body = Buffer.concat(chunks);

      return {
        success: true,
        key,
        body,
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        lastModified: response.LastModified,
        etag: response.ETag,
        metadata: response.Metadata,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.name === 'NoSuchKey') {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[S3StorageProvider] Download error:', error.message);
      throw error;
    }
  }

  /**
   * Delete a file
   * @param {Object} params - Delete parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<boolean>} - True if deleted
   */
  async delete({ key }) {
    this._ensureInitialized();

    const DeleteObjectCommand = await this._getCommand('DeleteObjectCommand');

    const command = new DeleteObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
    });

    try {
      await this.client.send(command);
      return true;
    } catch (error) {
      console.error('[S3StorageProvider] Delete error:', error.message);
      throw error;
    }
  }

  /**
   * Delete multiple files
   * @param {Object} params - Delete parameters
   * @param {string[]} params.keys - Array of object keys
   * @returns {Promise<Object>} - Result with deleted and failed keys
   */
  async deleteMultiple({ keys }) {
    this._ensureInitialized();

    if (!keys || keys.length === 0) {
      return { deleted: [], failed: [], provider: this.getProviderName() };
    }

    const DeleteObjectsCommand = await this._getCommand('DeleteObjectsCommand');

    const command = new DeleteObjectsCommand({
      Bucket: this.config.bucket,
      Delete: {
        Objects: keys.map(key => ({ Key: key })),
        Quiet: false,
      },
    });

    try {
      const response = await this.client.send(command);
      const deleted = response.Deleted?.map(d => d.Key) || [];
      const failed = response.Errors?.map(e => ({ key: e.Key, code: e.Code, message: e.Message })) || [];

      return { deleted, failed, provider: this.getProviderName() };
    } catch (error) {
      console.error('[S3StorageProvider] DeleteMultiple error:', error.message);
      throw error;
    }
  }

  /**
   * Get a signed URL for temporary access
   * @param {Object} params - Signed URL parameters
   * @param {string} params.key - Object key/path
   * @param {number} [params.expiresIn=3600] - Expiration time in seconds
   * @param {string} [params.operation='getObject'] - Operation type ('getObject' | 'putObject')
   * @param {Object} [params.options] - Additional options
   * @returns {Promise<string>} - Signed URL
   */
  async getSignedUrl({ key, expiresIn = 3600, operation = 'getObject', options = {} }) {
    this._ensureInitialized();

    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const GetObjectCommand = await this._getCommand('GetObjectCommand');
    const PutObjectCommand = await this._getCommand('PutObjectCommand');

    const command = operation === 'putObject'
      ? new PutObjectCommand({ Bucket: this.config.bucket, Key: key, ...options })
      : new GetObjectCommand({ Bucket: this.config.bucket, Key: key, ...options });

    try {
      const url = await getSignedUrl(this.client, command, { expiresIn });
      return url;
    } catch (error) {
      console.error('[S3StorageProvider] GetSignedUrl error:', error.message);
      throw error;
    }
  }

  /**
   * Check if a file exists
   * @param {Object} params - Check parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<boolean>} - True if exists
   */
  async exists({ key }) {
    this._ensureInitialized();

    const HeadObjectCommand = await this._getCommand('HeadObjectCommand');

    const command = new HeadObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
    });

    try {
      await this.client.send(command);
      return true;
    } catch (error) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return false;
      }
      console.error('[S3StorageProvider] Exists error:', error.message);
      throw error;
    }
  }

  /**
   * Get file metadata
   * @param {Object} params - Metadata parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<Object>} - File metadata
   */
  async getMetadata({ key }) {
    this._ensureInitialized();

    const HeadObjectCommand = await this._getCommand('HeadObjectCommand');

    const command = new HeadObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
    });

    try {
      const response = await this.client.send(command);
      return {
        success: true,
        key,
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        lastModified: response.LastModified,
        etag: response.ETag,
        metadata: response.Metadata,
        versionId: response.VersionId,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[S3StorageProvider] GetMetadata error:', error.message);
      throw error;
    }
  }

  /**
   * Copy a file within the same provider
   * @param {Object} params - Copy parameters
   * @param {string} params.sourceKey - Source object key
   * @param {string} params.destinationKey - Destination object key
   * @param {Object} [params.options] - Additional options
   * @returns {Promise<Object>} - Copy result
   */
  async copy({ sourceKey, destinationKey, options = {} }) {
    this._ensureInitialized();

    const CopyObjectCommand = await this._getCommand('CopyObjectCommand');

    const command = new CopyObjectCommand({
      Bucket: this.config.bucket,
      CopySource: `${this.config.bucket}/${sourceKey}`,
      Key: destinationKey,
      ...options,
    });

    try {
      const response = await this.client.send(command);
      const url = this._getObjectUrl(destinationKey);

      return {
        success: true,
        sourceKey,
        destinationKey,
        url,
        copyObjectResult: response.CopyObjectResult,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] Copy error:', error.message);
      throw error;
    }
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
  async list({ prefix, delimiter, maxKeys = 1000, continuationToken } = {}) {
    this._ensureInitialized();

    const ListObjectsV2Command = await this._getCommand('ListObjectsV2Command');

    const command = new ListObjectsV2Command({
      Bucket: this.config.bucket,
      Prefix: prefix,
      Delimiter: delimiter,
      MaxKeys: maxKeys,
      ContinuationToken: continuationToken,
    });

    try {
      const response = await this.client.send(command);

      return {
        success: true,
        files: response.Contents?.map(obj => ({
          key: obj.Key,
          size: obj.Size,
          lastModified: obj.LastModified,
          etag: obj.ETag,
          storageClass: obj.StorageClass,
        })) || [],
        prefixes: response.CommonPrefixes?.map(p => p.Prefix) || [],
        isTruncated: response.IsTruncated,
        nextContinuationToken: response.NextContinuationToken,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] List error:', error.message);
      throw error;
    }
  }

  /**
   * Create a multipart upload session
   * @param {Object} params - Multipart upload parameters
   * @param {string} params.key - Object key/path
   * @param {string} [params.contentType] - MIME type
   * @param {Object} [params.metadata] - Custom metadata
   * @returns {Promise<Object>} - Upload session with uploadId
   */
  async createMultipartUpload({ key, contentType, metadata }) {
    this._ensureInitialized();

    const CreateMultipartUploadCommand = await this._getCommand('CreateMultipartUploadCommand');

    const command = new CreateMultipartUploadCommand({
      Bucket: this.config.bucket,
      Key: key,
      ContentType: contentType,
      Metadata: metadata,
    });

    try {
      const response = await this.client.send(command);
      return {
        success: true,
        key,
        uploadId: response.UploadId,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] CreateMultipartUpload error:', error.message);
      throw error;
    }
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
  async uploadPart({ key, uploadId, partNumber, body }) {
    this._ensureInitialized();

    const UploadPartCommand = await this._getCommand('UploadPartCommand');

    const command = new UploadPartCommand({
      Bucket: this.config.bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
      Body: body,
    });

    try {
      const response = await this.client.send(command);
      return {
        success: true,
        key,
        uploadId,
        partNumber,
        etag: response.ETag,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] UploadPart error:', error.message);
      throw error;
    }
  }

  /**
   * Complete multipart upload
   * @param {Object} params - Complete parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID
   * @param {Array} params.parts - Array of { partNumber, eTag }
   * @returns {Promise<Object>} - Complete result
   */
  async completeMultipartUpload({ key, uploadId, parts }) {
    this._ensureInitialized();

    const CompleteMultipartUploadCommand = await this._getCommand('CompleteMultipartUploadCommand');

    const command = new CompleteMultipartUploadCommand({
      Bucket: this.config.bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts.map(p => ({ PartNumber: p.partNumber, ETag: p.eTag })),
      },
    });

    try {
      const response = await this.client.send(command);
      const url = this._getObjectUrl(key);

      return {
        success: true,
        key,
        url,
        etag: response.ETag,
        versionId: response.VersionId,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[S3StorageProvider] CompleteMultipartUpload error:', error.message);
      throw error;
    }
  }

  /**
   * Abort multipart upload
   * @param {Object} params - Abort parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID
   * @returns {Promise<void>}
   */
  async abortMultipartUpload({ key, uploadId }) {
    this._ensureInitialized();

    const AbortMultipartUploadCommand = await this._getCommand('AbortMultipartUploadCommand');

    const command = new AbortMultipartUploadCommand({
      Bucket: this.config.bucket,
      Key: key,
      UploadId: uploadId,
    });

    try {
      await this.client.send(command);
      return { success: true, key, uploadId, provider: this.getProviderName() };
    } catch (error) {
      console.error('[S3StorageProvider] AbortMultipartUpload error:', error.message);
      throw error;
    }
  }

  /**
   * Health check
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    try {
      if (!this.isInitialized || !this.client) {
        return {
          status: 'unhealthy',
          provider: this.getProviderName(),
          connected: false,
          error: 'Not initialized',
        };
      }

      // Try to list objects with maxKeys=1 to verify connectivity
      const ListObjectsV2Command = await this._getCommand('ListObjectsV2Command');
      const command = new ListObjectsV2Command({
        Bucket: this.config.bucket,
        MaxKeys: 1,
      });

      const start = Date.now();
      await this.client.send(command);
      const latency = Date.now() - start;

      return {
        status: 'healthy',
        provider: this.getProviderName(),
        connected: true,
        latencyMs: latency,
        bucket: this.config.bucket,
        region: this.config.region,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: this.getProviderName(),
        connected: false,
        error: error.message,
        bucket: this.config.bucket,
      };
    }
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    // S3Client doesn't require explicit shutdown
    this.client = null;
    this.isInitialized = false;
    console.log('[S3StorageProvider] Shutdown complete');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 's3';
  }

  /**
   * Get provider configuration (sanitized)
   * @returns {Object}
   */
  getConfig() {
    return {
      provider: this.getProviderName(),
      bucket: this.config.bucket,
      region: this.config.region,
      endpoint: this.config.endpoint,
      forcePathStyle: this.config.forcePathStyle,
      hasCredentials: !!(this.config.accessKeyId && this.config.secretAccessKey),
    };
  }

  /**
   * Get public object URL
   * @private
   */
  _getObjectUrl(key) {
    if (this.config.endpoint) {
      // For custom endpoints (MinIO, etc.)
      const baseUrl = this.config.endpoint.replace(/\/$/, '');
      const pathStyle = this.config.forcePathStyle ? `${this.config.bucket}/` : '';
      return `${baseUrl}/${pathStyle}${key}`;
    }
    // Standard AWS S3 URL
    return `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${key}`;
  }
}

module.exports = S3StorageProvider;