/**
 * Universal Configuration Registry
 *
 * Canonical source of truth for all configuration across all 45 dimensions.
 * Supports versioning, inheritance, validation, and multi-tenant isolation.
 */

const crypto = require('crypto');
const EventEmitter = require('events');
const Ajv = require('ajv');

class ConfigurationRegistry extends EventEmitter {
  constructor(options = {}) {
    super();
    this.configurations = new Map(); // key -> ConfigurationObject
    this.schemas = new Map(); // dimension -> JSON Schema
    this.compiledSchemas = new Map(); // dimension -> compiled AJV schema
    this.providers = new Map(); // providerKey -> ProviderAdapter
    this.tenants = new Map(); // tenantId -> TenantConfigurationScope
    this.versionHistory = new Map(); // key -> Version[]
    this.dependencies = new Map(); // key -> Set<dependentKeys>
    this.encryptionKey = options.encryptionKey || process.env.UCOS_ENCRYPTION_KEY;
    this.auditLog = [];
    this.maxHistorySize = options.maxHistorySize || 100;

    // Initialize AJV for schema validation
    this.ajv = new Ajv({
      allErrors: true,
      strict: false,
      useDefaults: true,
      coerceTypes: 'array',
      formats: {
        uri: (value) => {
          if (typeof value !== 'string') return false;
          try { new URL(value); return true; } catch { return false; }
        },
        email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
        'api-key': (value) => typeof value === 'string' && /^[a-zA-Z0-9_\-]{20,}$/.test(value),
        secret: (value) => {
          if (typeof value !== 'string' || value.length < 32) return false;
          if (!/[A-Z]/.test(value)) return false;
          if (!/[a-z]/.test(value)) return false;
          if (!/[0-9]/.test(value)) return false;
          if (!/[^A-Za-z0-9]/.test(value)) return false;
          return true;
        },
        countryCode: (value) => /^[A-Z]{2}$/.test(value),
        currencyCode: (value) => /^[A-Z]{3}$/.test(value),
        languageCode: (value) => /^[a-z]{2}(-[A-Z]{2})?$/.test(value),
        semver: (value) => /^\d+\.\d+\.\d+(?:-[\w\.]+)?(?:\+[\w\.]+)?$/.test(value)
      }
    });
  }

  /**
   * Register a configuration schema for a dimension
   * @param {string} dimension - Configuration dimension (e.g., 'payment', 'email', 'database')
   * @param {Object} schema - JSON Schema for validation
   * @param {Object} options - Schema options
   */
  registerSchema(dimension, schema, options = {}) {
    const schemaObj = {
      dimension,
      schema,
      version: options.version || '1.0.0',
      inherits: options.inherits || [],
      required: options.required || [],
      deprecated: options.deprecated || false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: options.createdBy || 'system'
    };

    this.schemas.set(dimension, schemaObj);

    // Compile schema with AJV for validation
    try {
      const compiled = this.ajv.compile(schema);
      this.compiledSchemas.set(dimension, compiled);
    } catch (error) {
      console.warn(`[ConfigurationRegistry] Failed to compile schema for ${dimension}:`, error.message);
    }

    this.emit('schemaRegistered', { dimension, schema: schemaObj });
    return schemaObj;
  }

  /**
   * Register a provider adapter
   * @param {string} providerKey - Unique provider identifier
   * @param {Object} adapter - Provider adapter instance
   * @param {Object} metadata - Provider metadata
   */
  registerProvider(providerKey, adapter, metadata = {}) {
    const provider = {
      key: providerKey,
      adapter,
      metadata: {
        name: metadata.name || providerKey,
        category: metadata.category,
        version: metadata.version || '1.0.0',
        capabilities: metadata.capabilities || [],
        configSchema: metadata.configSchema,
        secretSchema: metadata.secretSchema,
        healthCheck: metadata.healthCheck,
        ...metadata
      },
      status: 'registered',
      registeredAt: new Date().toISOString(),
      lastHealthCheck: null
    };

    this.providers.set(providerKey, provider);
    this.emit('providerRegistered', { providerKey, provider });
    return provider;
  }

  /**
   * Create or update a configuration
   * @param {Object} config - Configuration object
   * @returns {Object} Created/updated configuration
   */
  async setConfiguration(config) {
    const key = this._generateConfigKey(config);
    const existing = this.configurations.get(key);

    // Validate against schema
    await this._validateConfiguration(config);

    // Check dependencies
    await this._checkDependencies(config);

    // Encrypt secrets if present
    const configToStore = await this._encryptSecrets(config);

    const configuration = {
      ...configToStore,
      key,
      version: existing ? existing.version + 1 : 1,
      previousVersion: existing ? existing.version : null,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: config.createdBy || 'system',
      updatedBy: config.updatedBy || 'system',
      status: config.status || 'draft',
      effectiveFrom: config.effectiveFrom || new Date().toISOString(),
      effectiveTo: config.effectiveTo || null,
      tags: config.tags || [],
      metadata: config.metadata || {}
    };

    // Store configuration
    this.configurations.set(key, configuration);

    // Update version history
    this._addToHistory(key, configuration);

    // Update dependencies
    this._updateDependencies(key, configuration);

    // Audit log
    this._auditLog('configurationUpdated', { key, version: configuration.version, action: existing ? 'update' : 'create' });

    this.emit('configurationChanged', { key, configuration, previous: existing });
    return configuration;
  }

  /**
   * Get configuration by key with context resolution
   * @param {string} key - Configuration key
   * @param {Object} context - Resolution context (tenant, entity, geography, temporal, etc.)
   * @returns {Object|null} Resolved configuration
   */
  async getConfiguration(key, context = {}) {
    const baseConfig = this.configurations.get(key);
    if (!baseConfig) return null;

    // Check if configuration is effective for current time
    if (!this._isEffective(baseConfig)) return null;

    // Resolve inheritance and overrides
    const resolved = await this._resolveConfiguration(baseConfig, context);

    // Decrypt secrets for authorized access
    if (context.decryptSecrets && this._isAuthorized(context, 'decrypt')) {
      return this._decryptSecrets(resolved);
    }

    return resolved;
  }

  /**
   * Get all configurations for a dimension
   * @param {string} dimension - Configuration dimension
   * @param {Object} context - Resolution context
   * @returns {Object[]} Array of configurations
   */
  async getConfigurationsByDimension(dimension, context = {}) {
    const configs = [];
    for (const [key, config] of this.configurations) {
      if (config.dimension === dimension && this._isEffective(config)) {
        const resolved = await this._resolveConfiguration(config, context);
        configs.push(resolved);
      }
    }
    return configs;
  }

  /**
   * Get active provider for a dimension and context
   * @param {string} dimension - Provider dimension (e.g., 'payment', 'email')
   * @param {Object} context - Resolution context
   * @returns {Object|null} Active provider adapter
   */
  async getActiveProvider(dimension, context = {}) {
    const configs = await this.getConfigurationsByDimension(dimension, context);
    const activeConfigs = configs.filter(c => c.isActive && c.providerKey);

    if (activeConfigs.length === 0) return null;

    // Sort by priority
    activeConfigs.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    const providerKey = activeConfigs[0].providerKey;
    const provider = this.providers.get(providerKey);

    if (!provider) {
      throw new Error(`Provider ${providerKey} not registered`);
    }

    // Initialize provider with resolved config
    const resolvedConfig = await this._resolveConfiguration(activeConfigs[0], context);
    await provider.adapter.initialize(resolvedConfig.configData, resolvedConfig.secrets);

    return {
      key: providerKey,
      adapter: provider.adapter,
      config: resolvedConfig,
      metadata: provider.metadata
    };
  }

  /**
   * Create a new version of configuration
   * @param {string} key - Configuration key
   * @param {Object} changes - Changes to apply
   * @param {Object} options - Version options
   * @returns {Object} New configuration version
   */
  async createVersion(key, changes, options = {}) {
    const existing = this.configurations.get(key);
    if (!existing) throw new Error(`Configuration ${key} not found`);

    const newConfig = {
      ...existing,
      ...changes,
      version: existing.version + 1,
      previousVersion: existing.version,
      updatedAt: new Date().toISOString(),
      updatedBy: options.updatedBy || 'system',
      status: options.status || 'draft',
      changeReason: options.changeReason || 'Configuration updated',
      changeType: options.changeType || 'minor'
    };

    return this.setConfiguration(newConfig);
  }

  /**
   * Activate a configuration version
   * @param {string} key - Configuration key
   * @param {number} version - Version to activate
   * @returns {Object} Activated configuration
   */
  async activateVersion(key, version) {
    const history = this.versionHistory.get(key) || [];
    const targetVersion = history.find(v => v.version === version);

    if (!targetVersion) throw new Error(`Version ${version} not found for ${key}`);

    const activated = await this.createVersion(key, {
      ...targetVersion,
      status: 'active',
      effectiveFrom: new Date().toISOString()
    }, { changeReason: `Activated version ${version}`, changeType: 'activation' });

    // Deactivate other versions of same key
    for (const v of history) {
      if (v.version !== version && v.status === 'active') {
        await this.createVersion(key, { ...v, status: 'inactive' }, { changeReason: `Deactivated by activation of v${version}` });
      }
    }

    return activated;
  }

  /**
   * Rollback to previous version
   * @param {string} key - Configuration key
   * @param {number} targetVersion - Version to rollback to
   * @returns {Object} Rolled back configuration
   */
  async rollback(key, targetVersion) {
    return this.activateVersion(key, targetVersion);
  }

  /**
   * Register tenant configuration scope
   * @param {string} tenantId - Tenant identifier
   * @param {Object} scope - Tenant scope configuration
   */
  registerTenant(tenantId, scope = {}) {
    const tenant = {
      id: tenantId,
      parentId: scope.parentId || null,
      configurations: new Map(), // dimension -> config overrides
      inheritance: scope.inheritance || 'parent', // 'parent', 'none', 'custom'
      customInheritance: scope.customInheritance || [],
      settings: scope.settings || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.tenants.set(tenantId, tenant);
    this.emit('tenantRegistered', { tenantId, tenant });
    return tenant;
  }

  /**
   * Get tenant configuration scope
   * @param {string} tenantId - Tenant identifier
   * @returns {Object|null} Tenant scope
   */
  getTenant(tenantId) {
    return this.tenants.get(tenantId) || null;
  }

  /**
   * Set tenant-specific configuration override
   * @param {string} tenantId - Tenant identifier
   * @param {string} dimension - Configuration dimension
   * @param {Object} override - Configuration override
   */
  async setTenantOverride(tenantId, dimension, override) {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) throw new Error(`Tenant ${tenantId} not registered`);

    const key = this._generateConfigKey({ ...override, dimension, tenantId });
    const resolvedOverride = await this._validateConfiguration(override);

    tenant.configurations.set(dimension, {
      ...resolvedOverride,
      key,
      tenantId,
      isOverride: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    tenant.updatedAt = new Date().toISOString();
    this.emit('tenantOverrideSet', { tenantId, dimension, override: tenant.configurations.get(dimension) });
  }

  /**
   * Validate configuration against schema
   * @private
   */
  async _validateConfiguration(config) {
    const schemaObj = this.schemas.get(config.dimension);
    if (!schemaObj) {
      // No schema registered - allow but warn
      console.warn(`[ConfigurationRegistry] No schema for dimension: ${config.dimension}`);
      return config;
    }

    // Use AJV for schema validation
    const compiled = this.compiledSchemas.get(config.dimension);
    if (compiled) {
      const valid = compiled(config.configData || {});
      if (!valid) {
        const errors = compiled.errors ? compiled.errors.map(e => `${e.instancePath} ${e.message}`).join(', ') : 'Validation failed';
        throw new Error(`Configuration validation failed: ${errors}`);
      }
    } else {
      // Fallback to simple validation
      const errors = this._validateAgainstSchema(config.configData || {}, schemaObj.schema);
      if (errors.length > 0) {
        throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
      }
    }

    return config;
  }

  /**
   * Simple schema validation (fallback)
   * @private
   */
  _validateAgainstSchema(data, schema) {
    const errors = [];

    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in data)) {
          errors.push(`Required field missing: ${field}`);
        }
      }
    }

    if (schema.properties) {
      for (const [field, fieldSchema] of Object.entries(schema.properties)) {
        if (field in data) {
          const value = data[field];
          if (fieldSchema.type === 'string' && typeof value !== 'string') {
            errors.push(`Field ${field} must be string`);
          }
          if (fieldSchema.type === 'number' && typeof value !== 'number') {
            errors.push(`Field ${field} must be number`);
          }
          if (fieldSchema.type === 'boolean' && typeof value !== 'boolean') {
            errors.push(`Field ${field} must be boolean`);
          }
          if (fieldSchema.enum && !fieldSchema.enum.includes(value)) {
            errors.push(`Field ${field} must be one of: ${fieldSchema.enum.join(', ')}`);
          }
        }
      }
    }

    return errors;
  }

  /**
   * Check configuration dependencies
   * @private
   */
  async _checkDependencies(config) {
    // Check if this configuration depends on others
    if (config.dependsOn) {
      for (const depKey of config.dependsOn) {
        const dep = this.configurations.get(depKey);
        if (!dep || dep.status !== 'active') {
          throw new Error(`Dependency ${depKey} not active`);
        }
      }
    }

    // Check for conflicts
    if (config.conflictsWith) {
      for (const conflictKey of config.conflictsWith) {
        const conflict = this.configurations.get(conflictKey);
        if (conflict && conflict.status === 'active') {
          throw new Error(`Conflicts with active configuration: ${conflictKey}`);
        }
      }
    }
  }

  /**
   * Encrypt secrets in configuration
   * @private
   */
  async _encryptSecrets(config) {
    if (!config.secrets || !this.encryptionKey) return config;

    const encryptedSecrets = {};
    for (const [key, value] of Object.entries(config.secrets)) {
      encryptedSecrets[key] = this._encrypt(value);
    }

    return { ...config, secrets: encryptedSecrets };
  }

  /**
   * Decrypt secrets in configuration
   * @private
   */
  _decryptSecrets(config) {
    if (!config.secrets || !this.encryptionKey) return config;

    const decryptedSecrets = {};
    for (const [key, value] of Object.entries(config.secrets)) {
      decryptedSecrets[key] = this._decrypt(value);
    }

    return { ...config, secrets: decryptedSecrets };
  }

  /**
   * Encrypt value using AES-256-GCM
   * @private
   */
  _encrypt(value) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      encrypted: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      algorithm: 'aes-256-gcm'
    };
  }

  /**
   * Decrypt value using AES-256-GCM
   * @private
   */
  _decrypt(encryptedObj) {
    if (!encryptedObj.encrypted) return encryptedObj;

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(encryptedObj.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(encryptedObj.authTag, 'base64'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedObj.encrypted, 'base64')),
      decipher.final()
    ]);

    return decrypted.toString('utf8');
  }

  /**
   * Resolve configuration with inheritance and context
   * @private
   */
  async _resolveConfiguration(config, context) {
    let resolved = { ...config };

    // Apply tenant overrides
    if (context.tenantId) {
      const tenant = this.tenants.get(context.tenantId);
      if (tenant) {
        const override = tenant.configurations.get(config.dimension);
        if (override) {
          resolved = this._mergeConfigurations(resolved, override);
        }

        // Apply parent inheritance
        if (tenant.inheritance === 'parent' && tenant.parentId) {
          const parentTenant = this.tenants.get(tenant.parentId);
          if (parentTenant) {
            const parentOverride = parentTenant.configurations.get(config.dimension);
            if (parentOverride) {
              resolved = this._mergeConfigurations(resolved, parentOverride);
            }
          }
        }
      }
    }

    // Apply environment-specific overrides
    if (context.environment) {
      const envOverride = config.environmentOverrides?.[context.environment];
      if (envOverride) {
        resolved = this._mergeConfigurations(resolved, envOverride);
      }
    }

    // Apply geography-specific overrides
    if (context.geography) {
      const geoOverride = config.geographyOverrides?.[context.geography];
      if (geoOverride) {
        resolved = this._mergeConfigurations(resolved, geoOverride);
      }
    }

    // Apply temporal overrides (effective dates)
    if (context.timestamp) {
      const temporalOverride = this._findTemporalOverride(config, context.timestamp);
      if (temporalOverride) {
        resolved = this._mergeConfigurations(resolved, temporalOverride);
      }
    }

    return resolved;
  }

  /**
   * Merge configurations with precedence
   * @private
   */
  _mergeConfigurations(base, override) {
    const merged = { ...base };

    for (const [key, value] of Object.entries(override)) {
      if (value === null || value === undefined) {
        // Explicit null/undefined removes the key
        delete merged[key];
      } else if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
        // Deep merge objects
        merged[key] = this._mergeConfigurations(merged[key] || {}, value);
      } else {
        // Override primitives and arrays
        merged[key] = value;
      }
    }

    return merged;
  }

  /**
   * Find temporal override for timestamp
   * @private
   */
  _findTemporalOverride(config, timestamp) {
    if (!config.temporalOverrides) return null;

    const targetTime = new Date(timestamp).getTime();
    let bestMatch = null;
    let bestTime = 0;

    for (const [effectiveFrom, override] of Object.entries(config.temporalOverrides)) {
      const effectiveTime = new Date(effectiveFrom).getTime();
      if (effectiveTime <= targetTime && effectiveTime > bestTime) {
        bestMatch = override;
        bestTime = effectiveTime;
      }
    }

    return bestMatch;
  }

  /**
   * Check if configuration is effective for current time
   * @private
   */
  _isEffective(config) {
    const now = new Date().getTime();
    const effectiveFrom = new Date(config.effectiveFrom).getTime();
    const effectiveTo = config.effectiveTo ? new Date(config.effectiveTo).getTime() : Infinity;

    return config.status === 'active' && now >= effectiveFrom && now < effectiveTo;
  }

  /**
   * Generate unique configuration key
   * @private
   */
  _generateConfigKey(config) {
    const parts = [
      config.dimension || 'unknown',
      config.category || 'default',
      config.providerKey || config.key || 'config',
      config.tenantId ? `tenant:${config.tenantId}` : 'global',
      config.environment ? `env:${config.environment}` : ''
    ].filter(Boolean);

    return parts.join(':');
  }

  /**
   * Add configuration to version history
   * @private
   */
  _addToHistory(key, configuration) {
    if (!this.versionHistory.has(key)) {
      this.versionHistory.set(key, []);
    }

    const history = this.versionHistory.get(key);
    history.push({
      version: configuration.version,
      status: configuration.status,
      effectiveFrom: configuration.effectiveFrom,
      effectiveTo: configuration.effectiveTo,
      changeReason: configuration.changeReason,
      changeType: configuration.changeType,
      updatedBy: configuration.updatedBy,
      updatedAt: configuration.updatedAt,
      hash: this._hashConfiguration(configuration)
    });

    // Trim history
    if (history.length > this.maxHistorySize) {
      history.shift();
    }
  }

  /**
   * Update dependency tracking
   * @private
   */
  _updateDependencies(key, configuration) {
    if (configuration.dependsOn) {
      for (const depKey of configuration.dependsOn) {
        if (!this.dependencies.has(depKey)) {
          this.dependencies.set(depKey, new Set());
        }
        this.dependencies.get(depKey).add(key);
      }
    }
  }

  /**
   * Hash configuration for integrity checking
   * @private
   */
  _hashConfiguration(config) {
    const str = JSON.stringify({
      dimension: config.dimension,
      configData: config.configData,
      secrets: config.secrets ? Object.keys(config.secrets) : [],
      version: config.version
    });
    return crypto.createHash('sha256').update(str).digest('hex').substring(0, 16);
  }

  /**
   * Check authorization for sensitive operations
   * @private
   */
  _isAuthorized(context, action) {
    if (!context.permissions) return false;
    return context.permissions.includes(action) || context.permissions.includes('*');
  }

  /**
   * Audit log entry
   * @private
   */
  _auditLog(action, details) {
    this.auditLog.push({
      timestamp: new Date().toISOString(),
      action,
      details,
      hash: crypto.createHash('sha256').update(JSON.stringify(details)).digest('hex').substring(0, 16)
    });

    // Keep last 10000 entries
    if (this.auditLog.length > 10000) {
      this.auditLog.shift();
    }
  }

  /**
   * Get audit log
   * @param {Object} filters - Filter options
   * @returns {Object[]} Audit log entries
   */
  getAuditLog(filters = {}) {
    let logs = [...this.auditLog].reverse();

    if (filters.action) {
      logs = logs.filter(l => l.action === filters.action);
    }
    if (filters.since) {
      logs = logs.filter(l => new Date(l.timestamp) >= new Date(filters.since));
    }
    if (filters.limit) {
      logs = logs.slice(0, filters.limit);
    }

    return logs;
  }

  /**
   * Register a configuration (alias for setConfiguration with simpler API)
   * @param {string} dimension - Configuration dimension
   * @param {string} providerKey - Provider key
   * @param {Object} config - Configuration data
   * @param {Object} options - Options (tenantId, environment, etc.)
   * @returns {Object} Created configuration
   */
  async registerConfig(dimension, providerKey, config, options = {}) {
    // Also register a schema key for dimension:providerKey for validation
    const schemaKey = `${dimension}:${providerKey}`;
    if (!this.schemas.has(schemaKey) && this.schemas.has(dimension)) {
      // Inherit schema from dimension
      this.schemas.set(schemaKey, { ...this.schemas.get(dimension), dimension: schemaKey });
    }

    return this.setConfiguration({
      dimension,
      providerKey,
      configData: config,
      secrets: options.secrets || {},
      tenantId: options.tenantId,
      environment: options.environment,
      category: options.category || 'default',
      isActive: options.isActive !== false,
      priority: options.priority || 0,
      status: options.status || 'active',
      effectiveFrom: options.effectiveFrom || new Date().toISOString(),
      effectiveTo: options.effectiveTo || null,
      tags: options.tags || [],
      metadata: options.metadata || {}
    });
  }

  /**
   * Get configuration by dimension and provider key (alias for getConfiguration)
   * @param {string} dimension - Configuration dimension
   * @param {string} providerKey - Provider key
   * @param {Object} context - Resolution context
   * @returns {Object|null} Resolved configuration with .config property
   */
  async getConfig(dimension, providerKey, context = {}) {
    // Find the configuration by dimension and providerKey
    for (const [key, config] of this.configurations) {
      if (config.dimension === dimension && config.providerKey === providerKey) {
        // Check tenant match
        if (context.tenantId && config.tenantId !== context.tenantId) continue;
        if (context.environment && config.environment !== context.environment && config.environment !== 'all') continue;

        const resolved = await this.getConfiguration(key, context);
        return resolved ? { config: resolved.configData || {} } : null;
      }
    }
    return null;
  }

  /**
   * Validate configuration against schema
   * @param {string} dimension - Configuration dimension
   * @param {string} providerKey - Provider key
   * @param {Object} config - Configuration to validate
   * @returns {Object} Validation result
   */
  async validateConfig(dimension, providerKey, config) {
    // Try schema key with dimension:providerKey format first
    const schemaKey = `${dimension}:${providerKey}`;
    let schemaObj = this.schemas.get(schemaKey) || this.schemas.get(dimension);

    if (!schemaObj) {
      return { valid: true, errors: [], warnings: ['No schema registered for dimension'] };
    }

    // Use AJV for validation if compiled schema exists
    const compiled = this.compiledSchemas.get(schemaKey) || this.compiledSchemas.get(dimension);
    if (compiled) {
      const valid = compiled(config);
      const errors = valid ? [] : (compiled.errors ? compiled.errors.map(e => `${e.instancePath} ${e.message}`) : ['Validation failed']);
      return {
        valid,
        errors,
        warnings: valid ? [] : []
      };
    }

    // Fallback to simple validation
    const errors = this._validateAgainstSchema(config, schemaObj.schema);
    return {
      valid: errors.length === 0,
      errors,
      warnings: errors.length === 0 ? [] : []
    };
  }

  /**
   * Export all configuration data (alias for exportConfiguration)
   * @returns {Object} Exported configuration
   */
  export() {
    return this.exportConfiguration({ includeInactive: true });
  }

  /**
   * Get registry statistics
   * @returns {Object} Statistics
   */
  getStats() {
    return {
      totalConfigurations: this.configurations.size,
      activeConfigurations: Array.from(this.configurations.values()).filter(c => this._isEffective(c)).length,
      registeredSchemas: this.schemas.size,
      registeredProviders: this.providers.size,
      tenants: this.tenants.size,
      versionHistoryEntries: Array.from(this.versionHistory.values()).reduce((sum, h) => sum + h.length, 0),
      auditLogEntries: this.auditLog.length
    };
  }

  /**
   * Get configuration health status
   * @returns {Object} Health status
   */
  async getHealthStatus() {
    const providers = [];
    for (const [key, provider] of this.providers) {
      try {
        const health = await provider.adapter.healthCheck?.();
        providers.push({ key, status: health?.status || 'unknown', lastCheck: new Date().toISOString() });
        provider.lastHealthCheck = new Date().toISOString();
      } catch (error) {
        providers.push({ key, status: 'unhealthy', error: error.message, lastCheck: new Date().toISOString() });
      }
    }

    const activeConfigs = Array.from(this.configurations.values()).filter(c => this._isEffective(c)).length;
    const totalConfigs = this.configurations.size;
    const tenantCount = this.tenants.size;

    return {
      status: 'healthy',
      registry: {
        totalConfigurations: totalConfigs,
        activeConfigurations: activeConfigs,
        registeredSchemas: this.schemas.size,
        registeredProviders: this.providers.size,
        tenants: tenantCount,
        versionHistoryEntries: Array.from(this.versionHistory.values()).reduce((sum, h) => sum + h.length, 0)
      },
      providers,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Export configuration for backup/migration
   * @param {Object} options - Export options
   * @returns {Object} Exported configuration
   */
  exportConfiguration(options = {}) {
    const configs = {};
    for (const [key, config] of this.configurations) {
      if (!options.includeInactive && config.status !== 'active') continue;
      if (options.tenantId && config.tenantId !== options.tenantId) continue;
      if (options.dimension && config.dimension !== options.dimension) continue;
      configs[key] = config;
    }

    return {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      schemas: Object.fromEntries(this.schemas),
      providers: Object.fromEntries(
        Array.from(this.providers.entries()).map(([k, v]) => [k, { key: v.key, metadata: v.metadata }])
      ),
      tenants: Object.fromEntries(
        Array.from(this.tenants.entries()).map(([k, v]) => [k, { id: v.id, parentId: v.parentId, settings: v.settings }])
      ),
      configurations: configs
    };
  }

  /**
   * Import configuration from backup/migration
   * @param {Object} data - Imported configuration data
   * @param {Object} options - Import options
   */
  import(data, options = {}) {
    return this.importConfiguration(data, options);
  }

  /**
   * Import configuration from backup/migration (async version)
   * @param {Object} data - Imported configuration data
   * @param {Object} options - Import options
   */
  async importConfiguration(data, options = {}) {
    if (data.schemas) {
      for (const [dimension, schema] of Object.entries(data.schemas)) {
        if (!this.schemas.has(dimension) || options.overwriteSchemas) {
          this.schemas.set(dimension, schema);
        }
      }
    }

    if (data.configurations) {
      for (const [key, config] of Object.entries(data.configurations)) {
        if (!this.configurations.has(key) || options.overwriteConfigs) {
          await this.setConfiguration(config);
        }
      }
    }

    this.emit('configurationImported', { count: Object.keys(data.configurations || {}).length });
  }
}

module.exports = ConfigurationRegistry;