/**
 * Universal Validation & Certification Engine
 *
 * Validates configurations against schemas, certifies providers,
 * and enforces compliance policies across all UCOS dimensions.
 */

const crypto = require('crypto');
const EventEmitter = require('events');
const Ajv = require('ajv');

class ValidationEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.schemas = new Map(); // schemaKey -> compiled schema
    this.rawSchemas = new Map(); // schemaKey -> raw schema
    this.certifications = new Map(); // providerKey -> certification
    this.complianceRules = new Map(); // ruleKey -> rule
    this.validators = new Map(); // custom validator name -> function
    this.ajv = new Ajv({
      allErrors: true,
      strict: false,
      useDefaults: true,
      coerceTypes: 'array'
    });
    this.validationCache = new Map();
    this.cacheTTL = options.cacheTTL || 300000; // 5 minutes

    // Register built-in validators
    this._registerBuiltinValidators();
  }

  /**
   * Register a JSON schema
   * @param {string} key - Schema identifier
   * @param {Object} schema - JSON Schema
   * @returns {Object} Compiled schema info
   */
  registerSchema(key, schema) {
    const validated = this._validateSchema(schema);
    const compiled = this.ajv.compile(validated);

    this.rawSchemas.set(key, validated);
    this.schemas.set(key, compiled);

    this.emit('schema:registered', { key, schema: validated });
    return { key, compiled: true };
  }

  /**
   * Register a provider certification
   * @param {string} providerKey - Provider identifier
   * @param {Object} certification - Certification data
   */
  registerCertification(providerKey, certification) {
    const validated = this._validateCertification(certification);
    this.certifications.set(providerKey, {
      ...validated,
      providerKey,
      issuedAt: new Date().toISOString(),
      hash: this._hashCertification(validated)
    });
    this.emit('certification:registered', { providerKey, ...validated });
  }

  /**
   * Register a compliance rule
   * @param {string} key - Rule identifier
   * @param {Object} rule - Compliance rule
   */
  registerComplianceRule(key, rule) {
    this.complianceRules.set(key, {
      ...rule,
      key,
      createdAt: new Date().toISOString()
    });
    this.emit('compliance:registered', { key, rule });
  }

  /**
   * Register a custom validator
   * @param {string} name - Validator name
   * @param {Function} fn - Validator function
   */
  registerValidator(name, fn) {
    this.validators.set(name, fn);
    // Also add to AJV as custom keyword
    this.ajv.addKeyword(name, {
      validate: fn,
      errors: false
    });
  }

  /**
   * Validate configuration against schema
   * @param {string} schemaKey - Schema to validate against
   * @param {Object} config - Configuration to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result
   */
  async validate(schemaKey, config, options = {}) {
    const startTime = Date.now();
    const cacheKey = `${schemaKey}:${this._hashConfig(config)}:${JSON.stringify(options)}`;

    // Check cache
    if (!options.skipCache && this.validationCache.has(cacheKey)) {
      const cached = this.validationCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTTL) {
        return { ...cached.result, fromCache: true, durationMs: Date.now() - startTime };
      }
    }

    const schema = this.schemas.get(schemaKey);
    if (!schema) {
      return {
        valid: false,
        error: `Schema not found: ${schemaKey}`,
        schemaKey,
        durationMs: Date.now() - startTime
      };
    }

    // Validate with AJV (includes format validators)
    const valid = schema(config);
    const errors = schema.errors ? this._formatErrors(schema.errors) : [];

    // Run custom validators (non-format ones only)
    const customErrors = await this._runCustomValidators(config, options);
    const allErrors = [...errors, ...customErrors];

    // Check compliance rules
    const complianceResults = await this._checkCompliance(config, options);

    const result = {
      valid: valid && allErrors.length === 0 && complianceResults.every(c => c.passed),
      schemaKey,
      errors: allErrors.length > 0 ? allErrors : undefined,
      compliance: complianceResults.length > 0 ? complianceResults : undefined,
      durationMs: Date.now() - startTime,
      validatedAt: new Date().toISOString()
    };

    // Cache result
    if (!options.skipCache) {
      this.validationCache.set(cacheKey, { result, timestamp: Date.now() });
    }

    this.emit('validation:completed', { schemaKey, valid: result.valid, errorCount: allErrors.length });
    return result;
  }

  /**
   * Validate provider configuration
   * @param {string} providerKey - Provider to validate
   * @param {Object} config - Provider configuration
   * @param {Object} options - Validation options
   * @returns {Object} Validation result with certification info
   */
  async validateProvider(providerKey, config, options = {}) {
    const certification = this.certifications.get(providerKey);
    const providerSchemaKey = `provider:${providerKey}`;

    // Validate against provider-specific schema if exists
    let schemaResult = { valid: true };
    if (this.schemas.has(providerSchemaKey)) {
      schemaResult = await this.validate(providerSchemaKey, config, options);
    }

    // Validate against generic provider schema
    const genericResult = await this.validate('provider:generic', config, options);

    // Check certification requirements
    const certResult = certification ? this._checkCertification(certification, config, options) : { passed: true };

    return {
      valid: schemaResult.valid && genericResult.valid && certResult.passed,
      providerKey,
      schemaValidation: schemaResult,
      genericValidation: genericResult,
      certification: certResult,
      certified: certification?.status === 'certified' && certResult.passed
    };
  }

  /**
   * Certify a provider configuration
   * @param {string} providerKey - Provider to certify
   * @param {Object} config - Provider configuration
   * @param {Object} options - Certification options
   * @returns {Object} Certification result
   */
  async certifyProvider(providerKey, config, options = {}) {
    const validation = await this.validateProvider(providerKey, config, { ...options, skipCache: true });

    if (!validation.valid) {
      return {
        certified: false,
        reason: 'validation_failed',
        validation
      };
    }

    // Check all compliance rules for provider type
    const complianceResults = await this._checkCompliance(config, {
      ...options,
      providerKey,
      providerType: config.type
    });

    const allPassed = complianceResults.every(c => c.passed);

    if (!allPassed) {
      return {
        certified: false,
        reason: 'compliance_failed',
        compliance: complianceResults
      };
    }

    // Issue certification
    const certification = {
      providerKey,
      status: 'certified',
      certifiedAt: new Date().toISOString(),
      certifiedBy: options.certifiedBy || 'system',
      validUntil: options.validUntil || null,
      configHash: this._hashConfig(config),
      complianceResults,
      metadata: options.metadata || {}
    };

    this.registerCertification(providerKey, certification);

    this.emit('provider:certified', { providerKey, certification });
    return { certified: true, certification };
  }

  /**
   * Revoke provider certification
   * @param {string} providerKey - Provider to revoke
   * @param {string} reason - Revocation reason
   */
  revokeCertification(providerKey, reason) {
    const certification = this.certifications.get(providerKey);
    if (!certification) return false;

    certification.status = 'revoked';
    certification.revokedAt = new Date().toISOString();
    certification.revocationReason = reason;

    this.emit('certification:revoked', { providerKey, reason });
    return true;
  }

  /**
   * Get certification status
   * @param {string} providerKey - Provider key
   * @returns {Object|null} Certification status
   */
  getCertification(providerKey) {
    return this.certifications.get(providerKey) || null;
  }

  /**
   * Validate configuration migration (v1 -> v2)
   * @param {string} fromSchemaKey - Source schema
   * @param {string} toSchemaKey - Target schema
   * @param {Object} config - Configuration to validate
   * @returns {Object} Migration validation result
   */
  async validateMigration(fromSchemaKey, toSchemaKey, config) {
    const fromResult = await this.validate(fromSchemaKey, config);
    const toResult = await this.validate(toSchemaKey, config);

    return {
      fromValid: fromResult.valid,
      toValid: toResult.valid,
      fromErrors: fromResult.errors,
      toErrors: toResult.errors,
      canMigrate: fromResult.valid && toResult.valid,
      breakingChanges: this._detectBreakingChanges(fromSchemaKey, toSchemaKey, config)
    };
  }

  /**
   * Bulk validate multiple configurations
   * @param {Array} validations - Array of { schemaKey, config, key }
   * @returns {Object} Bulk validation results
   */
  async bulkValidate(validations) {
    const results = await Promise.all(
      validations.map(async ({ schemaKey, config, key }) => {
        const result = await this.validate(schemaKey, config);
        return { key, schemaKey, ...result };
      })
    );

    return {
      total: results.length,
      valid: results.filter(r => r.valid).length,
      invalid: results.filter(r => !r.valid).length,
      results,
      validatedAt: new Date().toISOString()
    };
  }

  /**
   * Export schemas and certifications
   */
  export() {
    return {
      schemas: Array.from(this.rawSchemas.entries()).map(([k, v]) => ({ key: k, schema: v })),
      certifications: Array.from(this.certifications.entries()).map(([k, v]) => ({ key: k, ...v })),
      complianceRules: Array.from(this.complianceRules.entries()).map(([k, v]) => ({ key: k, ...v })),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import schemas and certifications
   */
  import(data) {
    if (data.schemas) {
      for (const item of data.schemas) {
        this.registerSchema(item.key, item.schema);
      }
    }
    if (data.certifications) {
      for (const item of data.certifications) {
        const { key, ...rest } = item;
        this.registerCertification(key, rest);
      }
    }
    if (data.complianceRules) {
      for (const item of data.complianceRules) {
        const { key, ...rest } = item;
        this.registerComplianceRule(key, rest);
      }
    }
    this.validationCache.clear();
  }

  // Private methods

  _validateSchema(schema) {
    if (!schema || typeof schema !== 'object') {
      throw new Error('Schema must be an object');
    }
    if (!schema.type) {
      schema.type = 'object';
    }
    return schema;
  }

  _validateCertification(certification) {
    return {
      status: certification.status || 'pending',
      level: certification.level || 'basic', // basic, standard, premium, enterprise
      scope: certification.scope || [],
      requirements: certification.requirements || [],
      validUntil: certification.validUntil || null,
      metadata: certification.metadata || {}
    };
  }

  _hashConfig(config) {
    return crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex').substring(0, 16);
  }

  _hashCertification(cert) {
    return crypto.createHash('sha256').update(JSON.stringify(cert)).digest('hex').substring(0, 16);
  }

  _formatErrors(errors) {
    return errors.map(e => ({
      keyword: e.keyword,
      instancePath: e.instancePath,
      schemaPath: e.schemaPath,
      message: e.message,
      params: e.params
    }));
  }

  async _runCustomValidators(config, options) {
    const errors = [];

    // Skip format validators (they're handled by AJV via addFormat)
    const formatValidators = new Set(['email', 'url', 'uri', 'apiKey', 'secretStrength', 'countryCode', 'currencyCode', 'languageCode', 'semver']);

    for (const [name, validator] of this.validators) {
      if (formatValidators.has(name)) continue;

      try {
        const result = await validator(config, options);
        if (result !== true) {
          errors.push({
            keyword: 'custom',
            validator: name,
            message: result?.message || `Custom validation failed: ${name}`,
            params: result?.params
          });
        }
      } catch (error) {
        errors.push({
          keyword: 'custom',
          validator: name,
          message: error.message,
          params: { error: error.stack }
        });
      }
    }

    return errors;
  }

  async _checkCompliance(config, options) {
    const results = [];

    for (const [key, rule] of this.complianceRules) {
      // Check if rule applies
      if (rule.appliesTo) {
        const applies = this._checkApplicability(rule.appliesTo, config, options);
        if (!applies) continue;
      }

      try {
        const passed = await this._evaluateRule(rule, config, options);
        results.push({
          ruleKey: key,
          name: rule.name,
          passed,
          severity: rule.severity || 'error',
          message: passed ? undefined : (rule.message || `Compliance rule failed: ${key}`)
        });
      } catch (error) {
        results.push({
          ruleKey: key,
          passed: false,
          severity: 'error',
          message: `Rule evaluation error: ${error.message}`
        });
      }
    }

    return results;
  }

  _checkApplicability(appliesTo, config, options) {
    if (appliesTo.providerType && options.providerType !== appliesTo.providerType) return false;
    if (appliesTo.environment && options.environment !== appliesTo.environment) return false;
    if (appliesTo.tenantId && options.tenantId !== appliesTo.tenantId) return false;
    return true;
  }

  async _evaluateRule(rule, config, options) {
    if (rule.validator) {
      const validator = this.validators.get(rule.validator);
      if (validator) {
        return validator(config, { ...options, rule });
      }
    }
    if (rule.expression) {
      // Simple expression evaluation
      return this._evaluateExpression(rule.expression, config);
    }
    return true;
  }

  _evaluateExpression(expression, config) {
    // Simple expression evaluator for compliance rules
    try {
      // This is a simplified evaluator - in production would use a proper expression parser
      return Function('config', `return ${expression}`)(config);
    } catch {
      return false;
    }
  }

  _checkCertification(certification, config, options) {
    const results = { passed: true, checks: [] };

    // Check config hash matches certified config
    if (certification.configHash && certification.configHash !== this._hashConfig(config)) {
      results.passed = false;
      results.checks.push({ name: 'config_integrity', passed: false, message: 'Configuration has been modified since certification' });
    } else {
      results.checks.push({ name: 'config_integrity', passed: true });
    }

    // Check validity period
    if (certification.validUntil && new Date(certification.validUntil) < new Date()) {
      results.passed = false;
      results.checks.push({ name: 'validity_period', passed: false, message: 'Certification has expired' });
    } else {
      results.checks.push({ name: 'validity_period', passed: true });
    }

    // Check status
    if (certification.status !== 'certified') {
      results.passed = false;
      results.checks.push({ name: 'status', passed: false, message: `Certification status: ${certification.status}` });
    } else {
      results.checks.push({ name: 'status', passed: true });
    }

    return results;
  }

  _detectBreakingChanges(fromSchemaKey, toSchemaKey, config) {
    const fromSchema = this.rawSchemas.get(fromSchemaKey);
    const toSchema = this.rawSchemas.get(toSchemaKey);

    if (!fromSchema || !toSchema) return [];

    const changes = [];

    // Check required fields added
    const fromRequired = new Set(fromSchema.required || []);
    const toRequired = new Set(toSchema.required || []);
    for (const req of toRequired) {
      if (!fromRequired.has(req)) {
        changes.push({ type: 'required_added', field: req, breaking: true });
      }
    }

    // Check properties removed
    const fromProps = Object.keys(fromSchema.properties || {});
    const toProps = Object.keys(toSchema.properties || {});
    for (const prop of fromProps) {
      if (!toProps.includes(prop)) {
        changes.push({ type: 'property_removed', field: prop, breaking: true });
      }
    }

    // Check type changes
    for (const prop of toProps) {
      if (fromSchema.properties?.[prop] && toSchema.properties?.[prop]) {
        if (fromSchema.properties[prop].type !== toSchema.properties[prop].type) {
          changes.push({
            type: 'type_changed',
            field: prop,
            from: fromSchema.properties[prop].type,
            to: toSchema.properties[prop].type,
            breaking: true
          });
        }
      }
    }

    return changes;
  }

  _registerBuiltinValidators() {
    // Email validator (AJV format)
    const emailFormat = (value) => {
      if (typeof value !== 'string') return false;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value);
    };
    const emailValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value) || 'Invalid email format';
    };
    this.registerValidator('email', emailValidator);
    this.ajv.addFormat('email', emailFormat);

    // URL/URI validator (AJV format)
    const urlFormat = (value) => {
      if (typeof value !== 'string') return false;
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    };
    const urlValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      try {
        new URL(value);
        return true;
      } catch {
        return 'Invalid URL format';
      }
    };
    this.registerValidator('url', urlValidator);
    this.ajv.addFormat('url', urlFormat);
    this.ajv.addFormat('uri', urlFormat);

    // API Key format validator (AJV format)
    const apiKeyFormat = (value) => {
      if (typeof value !== 'string') return false;
      return /^[a-zA-Z0-9_\-]{20,}$/.test(value);
    };
    const apiKeyValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      return /^[a-zA-Z0-9_\-]{20,}$/.test(value) || 'Invalid API key format';
    };
    this.registerValidator('apiKey', apiKeyValidator);
    this.ajv.addFormat('api-key', apiKeyFormat);

    // Secret strength validator (AJV format)
    const secretFormat = (value) => {
      if (typeof value !== 'string') return false;
      if (value.length < 32) return false;
      if (!/[A-Z]/.test(value)) return false;
      if (!/[a-z]/.test(value)) return false;
      if (!/[0-9]/.test(value)) return false;
      if (!/[^A-Za-z0-9]/.test(value)) return false;
      return true;
    };
    const secretStrengthValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      if (value.length < 32) return 'Secret must be at least 32 characters';
      if (!/[A-Z]/.test(value)) return 'Secret must contain uppercase letters';
      if (!/[a-z]/.test(value)) return 'Secret must contain lowercase letters';
      if (!/[0-9]/.test(value)) return 'Secret must contain numbers';
      if (!/[^A-Za-z0-9]/.test(value)) return 'Secret must contain special characters';
      return true;
    };
    this.registerValidator('secretStrength', secretStrengthValidator);
    this.ajv.addFormat('secret', secretFormat);

    // Country code validator (AJV format)
    const countryCodeFormat = (value) => {
      if (typeof value !== 'string') return false;
      return /^[A-Z]{2}$/.test(value);
    };
    const countryCodeValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      return /^[A-Z]{2}$/.test(value) || 'Must be a valid ISO 3166-1 alpha-2 country code';
    };
    this.registerValidator('countryCode', countryCodeValidator);
    this.ajv.addFormat('countryCode', countryCodeFormat);

    // Currency code validator (AJV format)
    const currencyCodeFormat = (value) => {
      if (typeof value !== 'string') return false;
      return /^[A-Z]{3}$/.test(value);
    };
    const currencyCodeValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      return /^[A-Z]{3}$/.test(value) || 'Must be a valid ISO 4217 currency code';
    };
    this.registerValidator('currencyCode', currencyCodeValidator);
    this.ajv.addFormat('currencyCode', currencyCodeFormat);

    // Language code validator (AJV format)
    const languageCodeFormat = (value) => {
      if (typeof value !== 'string') return false;
      return /^[a-z]{2}(-[A-Z]{2})?$/.test(value);
    };
    const languageCodeValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      return /^[a-z]{2}(-[A-Z]{2})?$/.test(value) || 'Must be a valid BCP 47 language code';
    };
    this.registerValidator('languageCode', languageCodeValidator);
    this.ajv.addFormat('languageCode', languageCodeFormat);

    // Version validator (AJV format)
    const semverFormat = (value) => {
      if (typeof value !== 'string') return false;
      return /^\d+\.\d+\.\d+(?:-[\w\.]+)?(?:\+[\w\.]+)?$/.test(value);
    };
    const semverValidator = (value) => {
      if (typeof value !== 'string') return 'Must be a string';
      return /^\d+\.\d+\.\d+(?:-[\w\.]+)?(?:\+[\w\.]+)?$/.test(value) || 'Must be a valid semantic version';
    };
    this.registerValidator('semver', semverValidator);
    this.ajv.addFormat('semver', semverFormat);
  }

  /**
   * Get engine statistics
   */
  getStats() {
    return {
      schemas: this.schemas.size,
      certifications: this.certifications.size,
      complianceRules: this.complianceRules.size,
      customValidators: this.validators.size,
      cacheSize: this.validationCache.size
    };
  }

  /**
   * Clear validation cache
   */
  clearCache() {
    this.validationCache.clear();
  }
}

module.exports = ValidationEngine;