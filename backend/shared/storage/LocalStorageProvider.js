/**
 * LocalStorageProvider - Local filesystem storage implementation
 *
 * Stores files on the local filesystem. Suitable for development,
 * single-server deployments, or as a fallback provider.
 */

const StorageProviderInterface = require('./StorageProviderInterface');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

class LocalStorageProvider extends StorageProviderInterface {
  constructor() {
    super();
    this.config = null;
    this.isInitialized = false;
    this.basePath = null;
  }

  /**
   * Initialize local storage
   * @param {Object} config - Configuration options
   * @param {string} [config.basePath='./uploads'] - Base directory for file storage
   * @param {string} [config.publicUrl] - Public URL prefix for accessing files (e.g., 'http://localhost:3000/uploads')
   * @param {boolean} [config.createDirectories=true] - Auto-create directories
   * @param {number} [config.maxFileSize=100*1024*1024] - Maximum file size in bytes (default 100MB)
   * @param {string[]} [config.allowedMimeTypes] - Allowed MIME types (empty = all allowed)
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.config = {
      basePath: config.basePath || process.env.LOCAL_STORAGE_PATH || './uploads',
      publicUrl: config.publicUrl || process.env.LOCAL_STORAGE_PUBLIC_URL || '',
      createDirectories: config.createDirectories !== false,
      maxFileSize: config.maxFileSize || parseInt(process.env.LOCAL_STORAGE_MAX_SIZE) || 100 * 1024 * 1024,
      allowedMimeTypes: config.allowedMimeTypes || (process.env.LOCAL_STORAGE_ALLOWED_TYPES
        ? process.env.LOCAL_STORAGE_ALLOWED_TYPES.split(',')
        : []),
    };

    // Resolve base path to absolute path
    this.basePath = path.resolve(this.config.basePath);

    // Create base directory if it doesn't exist
    if (this.config.createDirectories) {
      await this._ensureDirectory(this.basePath);
    }

    // Verify base path exists and is writable
    try {
      await fs.promises.access(this.basePath, fs.constants.W_OK);
    } catch (error) {
      throw new Error(`Local storage base path is not writable: ${this.basePath}`);
    }

    this.isInitialized = true;
    console.log(`[LocalStorageProvider] Initialized at: ${this.basePath}`);
  }

  /**
   * Ensure provider is initialized
   * @private
   */
  _ensureInitialized() {
    if (!this.isInitialized) {
      throw new Error('LocalStorageProvider not initialized. Call initialize() first.');
    }
  }

  /**
   * Ensure directory exists
   * @private
   */
  async _ensureDirectory(dirPath) {
    try {
      await fs.promises.mkdir(dirPath, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Get full file path from key
   * @private
   */
  _getFilePath(key) {
    // Normalize key to prevent directory traversal
    const normalizedKey = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    return path.join(this.basePath, normalizedKey);
  }

  /**
   * Get public URL for a key
   * @private
   */
  _getPublicUrl(key) {
    if (this.config.publicUrl) {
      const baseUrl = this.config.publicUrl.replace(/\/$/, '');
      return `${baseUrl}/${key.replace(/^\/+/, '')}`;
    }
    // Return file:// URL as fallback
    return `file://${this._getFilePath(key)}`;
  }

  /**
   * Validate file size and type
   * @private
   */
  _validateFile(body, contentType) {
    // Check file size
    let size = 0;
    if (Buffer.isBuffer(body)) {
      size = body.length;
    } else if (typeof body === 'string') {
      size = Buffer.byteLength(body);
    }
    // For streams, we can't easily check size beforehand

    if (size > this.config.maxFileSize) {
      throw new Error(`File size ${size} exceeds maximum allowed size ${this.config.maxFileSize}`);
    }

    // Check MIME type
    if (this.config.allowedMimeTypes.length > 0 && contentType) {
      if (!this.config.allowedMimeTypes.includes(contentType)) {
        throw new Error(`MIME type ${contentType} is not allowed`);
      }
    }
  }

  /**
   * Upload a file
   * @param {Object} params - Upload parameters
   * @param {string} params.key - Object key/path
   * @param {Buffer|ReadableStream|string} params.body - File content
   * @param {string} [params.contentType] - MIME type
   * @param {Object} [params.metadata] - Custom metadata (stored in .meta file)
   * @param {Object} [params.options] - Additional options
   * @returns {Promise<Object>} - Upload result
   */
  async upload({ key, body, contentType, metadata, options = {} }) {
    this._ensureInitialized();

    this._validateFile(body, contentType);

    const filePath = this._getFilePath(key);
    const dirPath = path.dirname(filePath);

    // Ensure directory exists
    await this._ensureDirectory(dirPath);

    try {
      let fileSize = 0;
      let hash = null;

      if (Buffer.isBuffer(body)) {
        // Write buffer directly
        await fs.promises.writeFile(filePath, body);
        fileSize = body.length;
        hash = crypto.createHash('md5').update(body).digest('hex');
      } else if (typeof body === 'string') {
        // Write string
        await fs.promises.writeFile(filePath, body);
        fileSize = Buffer.byteLength(body);
        hash = crypto.createHash('md5').update(body).digest('hex');
      } else if (body && typeof body.pipe === 'function') {
        // Stream - pipe to file
        const writeStream = fs.createWriteStream(filePath);
        const hashStream = crypto.createHash('md5');

        await pipeline(
          body,
          hashStream,
          writeStream
        );

        hash = hashStream.digest('hex');
        const stats = await fs.promises.stat(filePath);
        fileSize = stats.size;
      } else {
        throw new Error('Unsupported body type. Must be Buffer, string, or ReadableStream.');
      }

      // Store metadata if provided
      if (metadata && Object.keys(metadata).length > 0) {
        const metaPath = filePath + '.meta';
        await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2));
      }

      const stats = await fs.promises.stat(filePath);

      return {
        success: true,
        key,
        url: this._getPublicUrl(key),
        etag: hash,
        versionId: stats.mtimeMs.toString(),
        contentType,
        contentLength: fileSize,
        lastModified: stats.mtime,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[LocalStorageProvider] Upload error:', error.message);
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

    const filePath = this._getFilePath(key);

    try {
      // Check if file exists
      await fs.promises.access(filePath, fs.constants.R_OK);

      // Read file content
      const body = await fs.promises.readFile(filePath);
      const stats = await fs.promises.stat(filePath);

      // Read metadata if exists
      let metadata = null;
      const metaPath = filePath + '.meta';
      try {
        const metaContent = await fs.promises.readFile(metaPath, 'utf8');
        metadata = JSON.parse(metaContent);
      } catch {
        // No metadata file
      }

      // Determine content type from extension if not in metadata
      let detectedContentType = metadata?.contentType;
      if (!detectedContentType) {
        detectedContentType = this._getMimeTypeFromExtension(path.extname(key));
      }

      return {
        success: true,
        key,
        body,
        contentType: detectedContentType,
        contentLength: stats.size,
        lastModified: stats.mtime,
        etag: crypto.createHash('md5').update(body).digest('hex'),
        metadata,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[LocalStorageProvider] Download error:', error.message);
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

    const filePath = this._getFilePath(key);
    const metaPath = filePath + '.meta';

    try {
      // Delete main file
      await fs.promises.unlink(filePath);

      // Delete metadata file if exists
      try {
        await fs.promises.unlink(metaPath);
      } catch {
        // Ignore if metadata file doesn't exist
      }

      // Try to clean up empty directories
      await this._cleanupEmptyDirectories(path.dirname(filePath));

      return true;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return false;
      }
      console.error('[LocalStorageProvider] Delete error:', error.message);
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

    const deleted = [];
    const failed = [];

    for (const key of keys) {
      try {
        const result = await this.delete({ key });
        if (result) {
          deleted.push(key);
        } else {
          failed.push({ key, code: 'ENOENT', message: 'File not found' });
        }
      } catch (error) {
        failed.push({ key, code: error.code, message: error.message });
      }
    }

    return { deleted, failed, provider: this.getProviderName() };
  }

  /**
   * Get a signed URL for temporary access (not applicable for local, returns public URL)
   * @param {Object} params - Signed URL parameters
   * @param {string} params.key - Object key/path
   * @param {number} [params.expiresIn=3600] - Expiration time in seconds (ignored for local)
   * @param {string} [params.operation='getObject'] - Operation type
   * @returns {Promise<string>} - Public URL
   */
  async getSignedUrl({ key, expiresIn, operation = 'getObject' }) {
    this._ensureInitialized();

    // For local storage, we just return the public URL
    // In production, you'd want to implement actual signed URLs with a token service
    const url = this._getPublicUrl(key);

    if (operation === 'putObject') {
      // For uploads, return a special upload endpoint URL
      // This would typically be handled by your API server
      return `${url}?upload=true&expires=${Math.floor(Date.now() / 1000) + expiresIn}`;
    }

    return url;
  }

  /**
   * Check if a file exists
   * @param {Object} params - Check parameters
   * @param {string} params.key - Object key/path
   * @returns {Promise<boolean>} - True if exists
   */
  async exists({ key }) {
    this._ensureInitialized();

    const filePath = this._getFilePath(key);

    try {
      await fs.promises.access(filePath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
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

    const filePath = this._getFilePath(key);

    try {
      const stats = await fs.promises.stat(filePath);

      // Read metadata if exists
      let metadata = null;
      const metaPath = filePath + '.meta';
      try {
        const metaContent = await fs.promises.readFile(metaPath, 'utf8');
        metadata = JSON.parse(metaContent);
      } catch {
        // No metadata file
      }

      // Calculate hash for ETag
      const body = await fs.promises.readFile(filePath);
      const etag = crypto.createHash('md5').update(body).digest('hex');

      return {
        success: true,
        key,
        url: this._getPublicUrl(key),
        contentType: metadata?.contentType || this._getMimeTypeFromExtension(path.extname(key)),
        contentLength: stats.size,
        lastModified: stats.mtime,
        etag,
        metadata,
        provider: this.getProviderName(),
      };
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { success: false, key, error: 'File not found', provider: this.getProviderName() };
      }
      console.error('[LocalStorageProvider] GetMetadata error:', error.message);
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

    const sourcePath = this._getFilePath(sourceKey);
    const destPath = this._getFilePath(destinationKey);
    const destDir = path.dirname(destPath);
    const sourceMetaPath = sourcePath + '.meta';
    const destMetaPath = destPath + '.meta';

    try {
      // Ensure destination directory exists
      await this._ensureDirectory(destDir);

      // Copy file
      await fs.promises.copyFile(sourcePath, destPath);

      // Copy metadata if exists
      try {
        await fs.promises.copyFile(sourceMetaPath, destMetaPath);
      } catch {
        // No metadata to copy
      }

      const stats = await fs.promises.stat(destPath);

      return {
        success: true,
        sourceKey,
        destinationKey,
        url: this._getPublicUrl(destinationKey),
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[LocalStorageProvider] Copy error:', error.message);
      throw error;
    }
  }

  /**
   * List files with prefix
   * @param {Object} params - List parameters
   * @param {string} [params.prefix] - Key prefix to filter by
   * @param {string} [params.delimiter] - Delimiter for grouping (not fully supported)
   * @param {number} [params.maxKeys=1000] - Maximum number of keys to return
   * @param {string} [params.continuationToken] - Not used for local
   * @returns {Promise<Object>} - List result with files
   */
  async list({ prefix, delimiter, maxKeys = 1000 } = {}) {
    this._ensureInitialized();

    const searchPath = prefix ? this._getFilePath(prefix) : this.basePath;

    try {
      const files = [];
      const prefixes = new Set();

      await this._walkDirectory(searchPath, prefix || '', files, prefixes, maxKeys);

      return {
        success: true,
        files: files.slice(0, maxKeys),
        prefixes: Array.from(prefixes),
        isTruncated: files.length > maxKeys,
        nextContinuationToken: null,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[LocalStorageProvider] List error:', error.message);
      throw error;
    }
  }

  /**
   * Recursively walk directory
   * @private
   */
  async _walkDirectory(dirPath, relativePrefix, files, prefixes, maxKeys) {
    if (files.length >= maxKeys) return;

    try {
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        if (files.length >= maxKeys) break;

        const fullPath = path.join(dirPath, entry.name);
        const relativePath = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name;

        // Skip metadata files
        if (entry.name.endsWith('.meta')) continue;

        if (entry.isFile()) {
          const stats = await fs.promises.stat(fullPath);
          files.push({
            key: relativePath,
            size: stats.size,
            lastModified: stats.mtime,
            etag: null, // Would need to read file to compute
            url: this._getPublicUrl(relativePath),
          });
        } else if (entry.isDirectory()) {
          prefixes.add(relativePath + '/');
          await this._walkDirectory(fullPath, relativePath, files, prefixes, maxKeys);
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  /**
   * Create a multipart upload session (simulated for local)
   * @param {Object} params - Multipart upload parameters
   * @returns {Promise<Object>} - Upload session info
   */
  async createMultipartUpload({ key, contentType, metadata }) {
    this._ensureInitialized();

    const uploadId = crypto.randomBytes(16).toString('hex');
    const tempDir = path.join(this.basePath, '.multipart', uploadId);

    await this._ensureDirectory(tempDir);

    // Store upload metadata
    const metaPath = path.join(tempDir, 'meta.json');
    await fs.promises.writeFile(metaPath, JSON.stringify({
      key,
      contentType,
      metadata,
      parts: [],
      createdAt: new Date().toISOString(),
    }, null, 2));

    return {
      success: true,
      key,
      uploadId,
      provider: this.getProviderName(),
    };
  }

  /**
   * Upload a part in multipart upload
   * @param {Object} params - Part upload parameters
   * @param {string} params.key - Object key/path
   * @param {string} params.uploadId - Upload ID
   * @param {number} params.partNumber - Part number
   * @param {Buffer|ReadableStream} params.body - Part content
   * @returns {Promise<Object>} - Part result with ETag
   */
  async uploadPart({ key, uploadId, partNumber, body }) {
    this._ensureInitialized();

    const tempDir = path.join(this.basePath, '.multipart', uploadId);
    const partPath = path.join(tempDir, `part_${partNumber.toString().padStart(5, '0')}`);
    const metaPath = path.join(tempDir, 'meta.json');

    try {
      // Write part
      let hash;
      if (Buffer.isBuffer(body)) {
        await fs.promises.writeFile(partPath, body);
        hash = crypto.createHash('md5').update(body).digest('hex');
      } else if (body && typeof body.pipe === 'function') {
        const writeStream = fs.createWriteStream(partPath);
        const hashStream = crypto.createHash('md5');
        await pipeline(body, hashStream, writeStream);
        hash = hashStream.digest('hex');
      } else {
        throw new Error('Unsupported body type for part upload');
      }

      // Update metadata
      let meta = { parts: [] };
      try {
        const metaContent = await fs.promises.readFile(metaPath, 'utf8');
        meta = JSON.parse(metaContent);
      } catch {
        // Use default
      }

      meta.parts[partNumber - 1] = { partNumber, etag: hash };
      await fs.promises.writeFile(metaPath, JSON.stringify(meta, null, 2));

      return {
        success: true,
        key,
        uploadId,
        partNumber,
        etag: hash,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[LocalStorageProvider] UploadPart error:', error.message);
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

    const tempDir = path.join(this.basePath, '.multipart', uploadId);
    const metaPath = path.join(tempDir, 'meta.json');
    const filePath = this._getFilePath(key);
    const dirPath = path.dirname(filePath);

    try {
      // Read metadata
      const metaContent = await fs.promises.readFile(metaPath, 'utf8');
      const meta = JSON.parse(metaContent);

      // Ensure destination directory exists
      await this._ensureDirectory(dirPath);

      // Concatenate parts in order
      const writeStream = fs.createWriteStream(filePath);
      const hashStream = crypto.createHash('md5');

      // Sort parts by part number
      const sortedParts = parts.sort((a, b) => a.partNumber - b.partNumber);

      for (const part of sortedParts) {
        const partPath = path.join(tempDir, `part_${part.partNumber.toString().padStart(5, '0')}`);
        const partData = await fs.promises.readFile(partPath);
        hashStream.update(partData);
        writeStream.write(partData);
      }

      writeStream.end();
      await new Promise((resolve, reject) => {
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });

      const etag = hashStream.digest('hex');

      // Store metadata if provided
      if (meta.metadata && Object.keys(meta.metadata).length > 0) {
        const fileMetaPath = filePath + '.meta';
        await fs.promises.writeFile(fileMetaPath, JSON.stringify(meta.metadata, null, 2));
      }

      // Cleanup temp directory
      await fs.promises.rm(tempDir, { recursive: true, force: true });

      const stats = await fs.promises.stat(filePath);

      return {
        success: true,
        key,
        url: this._getPublicUrl(key),
        etag,
        versionId: stats.mtimeMs.toString(),
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('[LocalStorageProvider] CompleteMultipartUpload error:', error.message);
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

    const tempDir = path.join(this.basePath, '.multipart', uploadId);

    try {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
      return { success: true, key, uploadId, provider: this.getProviderName() };
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error('[LocalStorageProvider] AbortMultipartUpload error:', error.message);
        throw error;
      }
      return { success: true, key, uploadId, provider: this.getProviderName() };
    }
  }

  /**
   * Clean up empty directories
   * @private
   */
  async _cleanupEmptyDirectories(dirPath) {
    // Don't clean up base path
    if (dirPath === this.basePath || !dirPath.startsWith(this.basePath)) {
      return;
    }

    try {
      const entries = await fs.promises.readdir(dirPath);

      // Filter out .meta files and .multipart directory
      const realEntries = entries.filter(e => !e.endsWith('.meta') && e !== '.multipart');

      if (realEntries.length === 0) {
        await fs.promises.rmdir(dirPath);
        // Recursively clean parent
        await this._cleanupEmptyDirectories(path.dirname(dirPath));
      }
    } catch {
      // Ignore errors
    }
  }

  /**
   * Health check
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    try {
      if (!this.isInitialized) {
        return {
          status: 'unhealthy',
          provider: this.getProviderName(),
          connected: false,
          error: 'Not initialized',
        };
      }

      // Check if base path is accessible
      await fs.promises.access(this.basePath, fs.constants.R_OK | fs.constants.W_OK);

      // Get disk space info
      const { execSync } = require('child_process');
      let diskInfo = {};
      try {
        const output = execSync(`df -h "${this.basePath}"`, { encoding: 'utf8' });
        const lines = output.trim().split('\n');
        if (lines.length > 1) {
          const parts = lines[1].split(/\s+/);
          diskInfo = {
            filesystem: parts[0],
            size: parts[1],
            used: parts[2],
            available: parts[3],
            usePercent: parts[4],
          };
        }
      } catch {
        // df command not available
      }

      return {
        status: 'healthy',
        provider: this.getProviderName(),
        connected: true,
        basePath: this.basePath,
        disk: diskInfo,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        provider: this.getProviderName(),
        connected: false,
        error: error.message,
        basePath: this.basePath,
      };
    }
  }

  /**
   * Gracefully shutdown the provider
   * @returns {Promise<void>}
   */
  async shutdown() {
    this.isInitialized = false;
    console.log('[LocalStorageProvider] Shutdown complete');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'local';
  }

  /**
   * Get provider configuration (sanitized)
   * @returns {Object}
   */
  getConfig() {
    return {
      provider: this.getProviderName(),
      basePath: this.basePath,
      publicUrl: this.config.publicUrl,
      maxFileSize: this.config.maxFileSize,
      allowedMimeTypes: this.config.allowedMimeTypes,
    };
  }

  /**
   * Get MIME type from file extension
   * @private
   */
  _getMimeTypeFromExtension(ext) {
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
      '.bmp': 'image/bmp',
      '.tiff': 'image/tiff',
      '.ico': 'image/x-icon',
      '.svg': 'image/svg+xml',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
      '.avi': 'video/x-msvideo',
      '.mkv': 'video/x-matroska',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.json': 'application/json',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.zip': 'application/zip',
    };

    return mimeTypes[ext.toLowerCase()] || 'application/octet-stream';
  }
}

module.exports = LocalStorageProvider;