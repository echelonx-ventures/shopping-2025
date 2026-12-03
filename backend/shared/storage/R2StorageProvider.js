/**
 * R2StorageProvider - Cloudflare R2 storage implementation
 *
 * R2 is S3-compatible, so this extends S3StorageProvider with R2-specific defaults.
 * Uses @aws-sdk/client-s3 with Cloudflare R2 endpoints.
 */

const S3StorageProvider = require('./S3StorageProvider');

class R2StorageProvider extends S3StorageProvider {
  constructor() {
    super();
    this.accountId = null;
  }

  /**
   * Initialize R2 client
   * @param {Object} config - Configuration options
   * @param {string} config.accountId - Cloudflare Account ID
   * @param {string} config.bucket - R2 bucket name
   * @param {string} [config.accessKeyId] - R2 access key ID
   * @param {string} [config.secretAccessKey] - R2 secret access key
   * @param {string} [config.region='auto'] - Region (R2 uses 'auto')
   * @param {Object} [config.s3ClientOptions] - Additional options passed to S3Client constructor
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    this.accountId = config.accountId || process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;

    if (!this.accountId) {
      throw new Error('Cloudflare Account ID is required. Set CLOUDFLARE_ACCOUNT_ID or R2_ACCOUNT_ID environment variable or pass in config.');
    }

    // Build R2-specific config for parent S3StorageProvider
    const r2Config = {
      ...config,
      region: config.region || process.env.R2_REGION || 'auto',
      bucket: config.bucket || process.env.R2_BUCKET,
      accessKeyId: config.accessKeyId || process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: config.secretAccessKey || process.env.R2_SECRET_ACCESS_KEY,
      endpoint: config.endpoint || `https://${this.accountId}.r2.cloudflarestorage.com`,
      forcePathStyle: true, // R2 requires path-style
    };

    // Call parent initialize with R2 config
    await super.initialize(r2Config);

    console.log(`[R2StorageProvider] Initialized for bucket: ${this.config.bucket} with account: ${this.accountId}`);
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getProviderName() {
    return 'r2';
  }

  /**
   * Get provider configuration (sanitized)
   * @returns {Object}
   */
  getConfig() {
    const baseConfig = super.getConfig();
    return {
      ...baseConfig,
      provider: this.getProviderName(),
      accountId: this.accountId,
      endpoint: this.config.endpoint,
    };
  }

  /**
   * Get public object URL (R2 public bucket or custom domain)
   * @private
   */
  _getObjectUrl(key) {
    // If custom domain is configured, use it
    if (this.config.publicUrl) {
      const baseUrl = this.config.publicUrl.replace(/\/$/, '');
      return `${baseUrl}/${key}`;
    }

    // Default R2 public URL format (only works for public buckets)
    return `https://${this.config.bucket}.${this.accountId}.r2.cloudflarestorage.com/${key}`;
  }

  /**
   * Health check with R2-specific info
   * @returns {Promise<Object>} - Health status
   */
  async healthCheck() {
    const baseHealth = await super.healthCheck();
    return {
      ...baseHealth,
      provider: this.getProviderName(),
      accountId: this.accountId,
    };
  }
}

module.exports = R2StorageProvider;