/**
 * Storage Provider Adapters
 *
 * Unified interface for storage providers: S3, R2, Cloudinary, Local, etc.
 */

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const { createReadStream, createWriteStream } = require('fs');
const { pipeline } = require('stream/promises');

/**
 * Base Storage Adapter Interface
 */
class StorageAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Upload a file
   * @param {Object} params - Upload parameters
   * @returns {Promise<Object>} Upload result
   */
  async upload(params) {
    throw new Error('upload not implemented');
  }

  /**
   * Download a file
   * @param {Object} params - Download parameters
   * @returns {Promise<ReadableStream|Buffer>} File stream
   */
  async download(params) {
    throw new Error('download not implemented');
  }

  /**
   * Delete a file
   * @param {Object} params - Delete parameters
   * @returns {Promise<Object>} Delete result
   */
  async delete(params) {
    throw new Error('delete not implemented');
  }

  /**
   * List files
   * @param {Object} params - List parameters
   * @returns {Promise<Object[]>} File list
   */
  async list(params) {
    throw new Error('list not implemented');
  }

  /**
   * Get file metadata
   * @param {Object} params - Metadata parameters
   * @returns {Promise<Object>} File metadata
   */
  async getMetadata(params) {
    throw new Error('getMetadata not implemented');
  }

  /**
   * Generate signed URL
   * @param {Object} params - Signed URL parameters
   * @returns {Promise<Object>} Signed URL
   */
  async getSignedUrl(params) {
    throw new Error('getSignedUrl not implemented');
  }

  /**
   * Copy file
   * @param {Object} params - Copy parameters
   * @returns {Promise<Object>} Copy result
   */
  async copy(params) {
    throw new Error('copy not implemented');
  }

  /**
   * Move/rename file
   * @param {Object} params - Move parameters
   * @returns {Promise<Object>} Move result
   */
  async move(params) {
    throw new Error('move not implemented');
  }

  /**
   * Create multipart upload
   * @param {Object} params - Multipart parameters
   * @returns {Promise<Object>} Upload ID
   */
  async createMultipartUpload(params) {
    throw new Error('createMultipartUpload not implemented');
  }

  /**
   * Upload part
   * @param {Object} params - Part upload parameters
   * @returns {Promise<Object>} Part result
   */
  async uploadPart(params) {
    throw new Error('uploadPart not implemented');
  }

  /**
   * Complete multipart upload
   * @param {Object} params - Complete parameters
   * @returns {Promise<Object>} Complete result
   */
  async completeMultipartUpload(params) {
    throw new Error('completeMultipartUpload not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }

  _generateKey(prefix = '') {
    return `${prefix}${crypto.randomBytes(16).toString('hex')}`;
  }
}

/**
 * AWS S3 Storage Adapter
 */
class S3StorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { S3Client } = require('@aws-sdk/client-s3');
    this.client = new S3Client({
      region: config.region || 'us-east-1',
      credentials: config.credentials,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle || false
    });
  }

  async upload(params) {
    this._validateParams(params, ['key', 'body']);

    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

    const command = new PutObjectCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
      ContentEncoding: params.contentEncoding,
      CacheControl: params.cacheControl,
      Metadata: params.metadata,
      Tagging: params.tags ? Object.entries(params.tags).map(([k, v]) => `${k}=${v}`).join('&') : undefined,
      ACL: params.acl,
      StorageClass: params.storageClass,
      ServerSideEncryption: params.encryption,
      SSEKMSKeyId: params.kmsKeyId
    });

    const response = await this.client.send(command);

    return {
      key: params.key,
      bucket: params.bucket || this.config.bucket,
      etag: response.ETag,
      versionId: response.VersionId,
      provider: 's3'
    };
  }

  async download(params) {
    this._validateParams(params, ['key']);

    const { GetObjectCommand } = require('@aws-sdk/client-s3');

    const command = new GetObjectCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      Range: params.range
    });

    const response = await this.client.send(command);

    return response.Body;
  }

  async delete(params) {
    this._validateParams(params, ['key']);

    const { DeleteObjectCommand } = require('@aws-sdk/client-s3');

    const command = new DeleteObjectCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      VersionId: params.versionId
    });

    await this.client.send(command);

    return { key: params.key, deleted: true, provider: 's3' };
  }

  async list(params = {}) {
    const { ListObjectsV2Command } = require('@aws-sdk/client-s3');

    const command = new ListObjectsV2Command({
      Bucket: params.bucket || this.config.bucket,
      Prefix: params.prefix,
      Delimiter: params.delimiter,
      MaxKeys: params.maxKeys || 1000,
      ContinuationToken: params.continuationToken,
      StartAfter: params.startAfter
    });

    const response = await this.client.send(command);

    return {
      files: (response.Contents || []).map(obj => ({
        key: obj.Key,
        size: obj.Size,
        lastModified: obj.LastModified,
        etag: obj.ETag,
        storageClass: obj.StorageClass
      })),
      prefixes: (response.CommonPrefixes || []).map(p => p.Prefix),
      isTruncated: response.IsTruncated,
      nextContinuationToken: response.NextContinuationToken,
      provider: 's3'
    };
  }

  async getMetadata(params) {
    this._validateParams(params, ['key']);

    const { HeadObjectCommand } = require('@aws-sdk/client-s3');

    const command = new HeadObjectCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      VersionId: params.versionId
    });

    const response = await this.client.send(command);

    return {
      key: params.key,
      size: response.ContentLength,
      lastModified: response.LastModified,
      etag: response.ETag,
      contentType: response.ContentType,
      metadata: response.Metadata,
      versionId: response.VersionId,
      provider: 's3'
    };
  }

  async getSignedUrl(params) {
    this._validateParams(params, ['key', 'operation']);

    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
    const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

    let command;
    switch (params.operation) {
      case 'put':
        command = new PutObjectCommand({
          Bucket: params.bucket || this.config.bucket,
          Key: params.key,
          ContentType: params.contentType
        });
        break;
      case 'get':
        command = new GetObjectCommand({
          Bucket: params.bucket || this.config.bucket,
          Key: params.key
        });
        break;
      case 'delete':
        command = new DeleteObjectCommand({
          Bucket: params.bucket || this.config.bucket,
          Key: params.key
        });
        break;
      default:
        throw new Error(`Unsupported operation: ${params.operation}`);
    }

    const url = await getSignedUrl(this.client, command, {
      expiresIn: params.expiresIn || 3600
    });

    return {
      url,
      operation: params.operation,
      expiresIn: params.expiresIn || 3600,
      provider: 's3'
    };
  }

  async copy(params) {
    this._validateParams(params, ['sourceKey', 'destinationKey']);

    const { CopyObjectCommand } = require('@aws-sdk/client-s3');

    const command = new CopyObjectCommand({
      Bucket: params.destinationBucket || this.config.bucket,
      Key: params.destinationKey,
      CopySource: `${params.sourceBucket || this.config.bucket}/${params.sourceKey}`,
      MetadataDirective: params.metadataDirective || 'COPY',
      TaggingDirective: params.taggingDirective || 'COPY'
    });

    const response = await this.client.send(command);

    return {
      sourceKey: params.sourceKey,
      destinationKey: params.destinationKey,
      etag: response.CopyObjectResult.ETag,
      provider: 's3'
    };
  }

  async createMultipartUpload(params) {
    this._validateParams(params, ['key']);

    const { CreateMultipartUploadCommand } = require('@aws-sdk/client-s3');

    const command = new CreateMultipartUploadCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      ContentType: params.contentType,
      Metadata: params.metadata,
      ACL: params.acl,
      StorageClass: params.storageClass
    });

    const response = await this.client.send(command);

    return {
      uploadId: response.UploadId,
      key: params.key,
      provider: 's3'
    };
  }

  async uploadPart(params) {
    this._validateParams(params, ['key', 'uploadId', 'partNumber', 'body']);

    const { UploadPartCommand } = require('@aws-sdk/client-s3');

    const command = new UploadPartCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      UploadId: params.uploadId,
      PartNumber: params.partNumber,
      Body: params.body
    });

    const response = await this.client.send(command);

    return {
      partNumber: params.partNumber,
      etag: response.ETag,
      provider: 's3'
    };
  }

  async completeMultipartUpload(params) {
    this._validateParams(params, ['key', 'uploadId', 'parts']);

    const { CompleteMultipartUploadCommand } = require('@aws-sdk/client-s3');

    const command = new CompleteMultipartUploadCommand({
      Bucket: params.bucket || this.config.bucket,
      Key: params.key,
      UploadId: params.uploadId,
      MultipartUpload: {
        Parts: params.parts.map(p => ({
          PartNumber: p.partNumber,
          ETag: p.etag
        }))
      }
    });

    const response = await this.client.send(command);

    return {
      key: params.key,
      location: response.Location,
      bucket: response.Bucket,
      etag: response.ETag,
      provider: 's3'
    };
  }
}

/**
 * Cloudflare R2 Storage Adapter (S3-compatible)
 */
class R2StorageAdapter extends S3StorageAdapter {
  async initialize(config) {
    await super.initialize({
      ...config,
      endpoint: config.endpoint || `https://${config.accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: true
    });
  }
}

/**
 * Cloudinary Storage Adapter
 */
class CloudinaryStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.cloudinary = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: config.secure !== false
    });
    this.cloudinary = cloudinary;
  }

  async upload(params) {
    this._validateParams(params, ['file']);

    const options = {
      public_id: params.key || this._generateKey(),
      folder: params.folder,
      resource_type: params.resourceType || 'auto',
      format: params.format,
      transformation: params.transformation,
      tags: params.tags,
      metadata: params.metadata,
      overwrite: params.overwrite !== false,
      invalidate: params.invalidate !== false,
      use_filename: params.useFilename,
      unique_filename: params.uniqueFilename !== false
    };

    let result;
    if (params.file instanceof Buffer || typeof params.file === 'string') {
      result = await this.cloudinary.uploader.upload(params.file, options);
    } else if (params.file.path) {
      result = await this.cloudinary.uploader.upload(params.file.path, options);
    } else {
      throw new Error('Invalid file parameter');
    }

    return {
      key: result.public_id,
      url: result.secure_url,
      format: result.format,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
      etag: result.etag,
      version: result.version,
      provider: 'cloudinary'
    };
  }

  async download(params) {
    this._validateParams(params, ['key']);

    const url = this.cloudinary.url(params.key, {
      sign_url: true,
      type: 'fetch'
    });

    const fetch = require('node-fetch');
    const response = await fetch(url);
    return response.body;
  }

  async delete(params) {
    this._validateParams(params, ['key']);

    const result = await this.cloudinary.uploader.destroy(params.key, {
      resource_type: params.resourceType,
      invalidate: true
    });

    return {
      key: params.key,
      deleted: result.result === 'ok',
      provider: 'cloudinary'
    };
  }

  async list(params = {}) {
    const result = await this.cloudinary.search
      .expression(params.expression || 'folder:*')
      .max_results(params.maxResults || 100)
      .next_cursor(params.nextCursor)
      .execute();

    return {
      files: result.resources.map(r => ({
        key: r.public_id,
        url: r.secure_url,
        format: r.format,
        width: r.width,
        height: r.height,
        bytes: r.bytes,
        createdAt: r.created_at,
        tags: r.tags
      })),
      nextCursor: result.next_cursor,
      provider: 'cloudinary'
    };
  }

  async getMetadata(params) {
    this._validateParams(params, ['key']);

    const result = await this.cloudinary.api.resource(params.key, {
      resource_type: params.resourceType
    });

    return {
      key: result.public_id,
      url: result.secure_url,
      format: result.format,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
      createdAt: result.created_at,
      tags: result.tags,
      metadata: result.metadata,
      provider: 'cloudinary'
    };
  }

  async getSignedUrl(params) {
    this._validateParams(params, ['key']);

    const url = this.cloudinary.url(params.key, {
      sign_url: true,
      expire_at: Math.floor(Date.now() / 1000) + (params.expiresIn || 3600),
      transformation: params.transformation
    });

    return {
      url,
      expiresIn: params.expiresIn || 3600,
      provider: 'cloudinary'
    };
  }
}

/**
 * Local Filesystem Storage Adapter
 */
class LocalStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.basePath = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.basePath = config.basePath || './storage';

    // Ensure base directory exists
    await fs.mkdir(this.basePath, { recursive: true });
  }

  _getFullPath(key) {
    return path.join(this.basePath, key);
  }

  async upload(params) {
    this._validateParams(params, ['key', 'body']);

    const fullPath = this._getFullPath(params.key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    if (params.body instanceof Buffer) {
      await fs.writeFile(fullPath, params.body);
    } else if (typeof params.body === 'string') {
      await fs.writeFile(fullPath, params.body);
    } else if (params.body.path) {
      await pipeline(createReadStream(params.body.path), createWriteStream(fullPath));
    } else if (typeof params.body.pipe === 'function') {
      await pipeline(params.body, createWriteStream(fullPath));
    } else {
      throw new Error('Invalid body type');
    }

    const stats = await fs.stat(fullPath);

    return {
      key: params.key,
      path: fullPath,
      size: stats.size,
      lastModified: stats.mtime,
      provider: 'local'
    };
  }

  async download(params) {
    this._validateParams(params, ['key']);

    const fullPath = this._getFullPath(params.key);

    try {
      await fs.access(fullPath);
    } catch {
      throw new Error('File not found');
    }

    return createReadStream(fullPath, {
      start: params.range?.start,
      end: params.range?.end
    });
  }

  async delete(params) {
    this._validateParams(params, ['key']);

    const fullPath = this._getFullPath(params.key);

    try {
      await fs.unlink(fullPath);
      return { key: params.key, deleted: true, provider: 'local' };
    } catch {
      return { key: params.key, deleted: false, provider: 'local' };
    }
  }

  async list(params = {}) {
    const prefixPath = params.prefix ? this._getFullPath(params.prefix) : this.basePath;

    const files = await this._walkDir(prefixPath, params.maxDepth || 10);

    return {
      files: files.map(f => ({
        key: path.relative(this.basePath, f.path),
        path: f.path,
        size: f.stats.size,
        lastModified: f.stats.mtime,
        isDirectory: f.stats.isDirectory()
      })),
      provider: 'local'
    };
  }

  async _walkDir(dir, maxDepth, currentDepth = 0) {
    if (currentDepth >= maxDepth) return [];

    const entries = await fs.readdir(dir, { withFileTypes: true });
    const results = [];

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const stats = await fs.stat(fullPath);

      results.push({ path: fullPath, stats });

      if (entry.isDirectory()) {
        results.push(...await this._walkDir(fullPath, maxDepth, currentDepth + 1));
      }
    }

    return results;
  }

  async getMetadata(params) {
    this._validateParams(params, ['key']);

    const fullPath = this._getFullPath(params.key);
    const stats = await fs.stat(fullPath);

    return {
      key: params.key,
      path: fullPath,
      size: stats.size,
      lastModified: stats.mtime,
      createdAt: stats.birthtime,
      isDirectory: stats.isDirectory(),
      provider: 'local'
    };
  }

  async getSignedUrl(params) {
    // Local files don't need signed URLs, but can generate temporary access tokens
    return {
      url: `file://${this._getFullPath(params.key)}`,
      provider: 'local',
      note: 'Local files accessed directly'
    };
  }

  async copy(params) {
    this._validateParams(params, ['sourceKey', 'destinationKey']);

    const sourcePath = this._getFullPath(params.sourceKey);
    const destPath = this._getFullPath(params.destinationKey);

    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.copyFile(sourcePath, destPath);

    return {
      sourceKey: params.sourceKey,
      destinationKey: params.destinationKey,
      provider: 'local'
    };
  }

  async move(params) {
    this._validateParams(params, ['sourceKey', 'destinationKey']);

    const sourcePath = this._getFullPath(params.sourceKey);
    const destPath = this._getFullPath(params.destinationKey);

    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.rename(sourcePath, destPath);

    return {
      sourceKey: params.sourceKey,
      destinationKey: params.destinationKey,
      provider: 'local'
    };
  }
}

/**
 * Azure Blob Storage Adapter
 */
class AzureBlobStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { BlobServiceClient } = require('@azure/storage-blob');
    this.client = BlobServiceClient.fromConnectionString(config.connectionString);
    this.containerClient = this.client.getContainerClient(config.containerName);
  }

  async upload(params) {
    this._validateParams(params, ['key', 'body']);

    const blockBlobClient = this.containerClient.getBlockBlobClient(params.key);

    const options = {
      blobHTTPHeaders: {
        blobContentType: params.contentType,
        blobContentEncoding: params.contentEncoding,
        blobCacheControl: params.cacheControl
      },
      metadata: params.metadata,
      tags: params.tags,
      tier: params.tier
    };

    if (params.body instanceof Buffer) {
      await blockBlobClient.uploadData(params.body, options);
    } else if (typeof params.body === 'string') {
      await blockBlobClient.uploadData(Buffer.from(params.body), options);
    } else {
      await blockBlobClient.uploadStream(params.body, undefined, undefined, options);
    }

    const properties = await blockBlobClient.getProperties();

    return {
      key: params.key,
      etag: properties.etag,
      lastModified: properties.lastModified,
      provider: 'azure'
    };
  }

  async download(params) {
    this._validateParams(params, ['key']);

    const blobClient = this.containerClient.getBlobClient(params.key);
    const response = await blobClient.download(params.range ? {
      rangeStart: params.range.start,
      rangeEnd: params.range.end
    } : undefined);

    return response.readableStreamBody;
  }

  async delete(params) {
    this._validateParams(params, ['key']);

    const blobClient = this.containerClient.getBlobClient(params.key);
    await blobClient.deleteIfExists();

    return { key: params.key, deleted: true, provider: 'azure' };
  }

  async list(params = {}) {
    const blobs = [];

    for await (const blob of this.containerClient.listBlobsFlat({
      prefix: params.prefix,
      maxPageSize: params.maxKeys
    })) {
      blobs.push({
        key: blob.name,
        size: blob.properties.contentLength,
        lastModified: blob.properties.lastModified,
        etag: blob.properties.etag
      });
    }

    return { files: blobs, provider: 'azure' };
  }

  async getMetadata(params) {
    this._validateParams(params, ['key']);

    const blobClient = this.containerClient.getBlobClient(params.key);
    const properties = await blobClient.getProperties();

    return {
      key: params.key,
      size: properties.contentLength,
      lastModified: properties.lastModified,
      etag: properties.etag,
      contentType: properties.contentType,
      metadata: properties.metadata,
      provider: 'azure'
    };
  }

  async getSignedUrl(params) {
    this._validateParams(params, ['key', 'operation']);

    const { BlobSASPermissions, generateBlobSASQueryParameters, SASProtocol } = require('@azure/storage-blob');
    const blobClient = this.containerClient.getBlobClient(params.key);

    let permissions;
    switch (params.operation) {
      case 'read':
        permissions = BlobSASPermissions.from({ read: true });
        break;
      case 'write':
        permissions = BlobSASPermissions.from({ write: true, create: true });
        break;
      case 'delete':
        permissions = BlobSASPermissions.from({ delete: true });
        break;
      default:
        throw new Error(`Unsupported operation: ${params.operation}`);
    }

    const sasToken = generateBlobSASQueryParameters({
      containerName: this.containerClient.containerName,
      blobName: params.key,
      permissions,
      expiresOn: new Date(Date.now() + (params.expiresIn || 3600) * 1000),
      protocol: SASProtocol.Https
    }, this.client.credential).toString();

    const url = `${blobClient.url}?${sasToken}`;

    return { url, operation: params.operation, expiresIn: params.expiresIn || 3600, provider: 'azure' };
  }
}

/**
 * Google Cloud Storage Adapter
 */
class GCSStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this.client = null;
    this.bucket = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { Storage } = require('@google-cloud/storage');
    this.client = new Storage({
      projectId: config.projectId,
      keyFilename: config.keyFilename,
      credentials: config.credentials
    });
    this.bucket = this.client.bucket(config.bucketName);
  }

  async upload(params) {
    this._validateParams(params, ['key', 'body']);

    const file = this.bucket.file(params.key);

    const options = {
      metadata: {
        contentType: params.contentType,
        contentEncoding: params.contentEncoding,
        cacheControl: params.cacheControl,
        metadata: params.metadata
      },
      predefinedAcl: params.acl,
      storageClass: params.storageClass
    };

    if (params.body instanceof Buffer) {
      await file.save(params.body, options);
    } else if (typeof params.body === 'string') {
      await file.save(Buffer.from(params.body), options);
    } else {
      await new Promise((resolve, reject) => {
        params.body
          .pipe(file.createWriteStream(options))
          .on('finish', resolve)
          .on('error', reject);
      });
    }

    const [metadata] = await file.getMetadata();

    return {
      key: params.key,
      etag: metadata.etag,
      generation: metadata.generation,
      provider: 'gcs'
    };
  }

  async download(params) {
    this._validateParams(params, ['key']);

    const file = this.bucket.file(params.key);

    return file.createReadStream({
      start: params.range?.start,
      end: params.range?.end
    });
  }

  async delete(params) {
    this._validateParams(params, ['key']);

    const file = this.bucket.file(params.key);
    await file.delete();

    return { key: params.key, deleted: true, provider: 'gcs' };
  }

  async list(params = {}) {
    const [files] = await this.bucket.getFiles({
      prefix: params.prefix,
      delimiter: params.delimiter,
      maxResults: params.maxKeys
    });

    return {
      files: files.map(f => ({
        key: f.name,
        size: Number(f.metadata.size),
        lastModified: new Date(f.metadata.updated),
        etag: f.metadata.etag
      })),
      provider: 'gcs'
    };
  }

  async getMetadata(params) {
    this._validateParams(params, ['key']);

    const file = this.bucket.file(params.key);
    const [metadata] = await file.getMetadata();

    return {
      key: params.key,
      size: Number(metadata.size),
      lastModified: new Date(metadata.updated),
      etag: metadata.etag,
      contentType: metadata.contentType,
      metadata: metadata.metadata,
      generation: metadata.generation,
      provider: 'gcs'
    };
  }

  async getSignedUrl(params) {
    this._validateParams(params, ['key', 'operation']);

    const file = this.bucket.file(params.key);
    const action = params.operation === 'put' ? 'write' : 'read';

    const [url] = await file.getSignedUrl({
      action,
      expires: Date.now() + (params.expiresIn || 3600) * 1000,
      contentType: params.contentType
    });

    return { url, operation: params.operation, expiresIn: params.expiresIn || 3600, provider: 'gcs' };
  }
}

// Export all adapters
module.exports = {
  StorageAdapter,
  S3StorageAdapter,
  R2StorageAdapter,
  CloudinaryStorageAdapter,
  LocalStorageAdapter,
  AzureBlobStorageAdapter,
  GCSStorageAdapter
};