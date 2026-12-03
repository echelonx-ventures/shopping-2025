/**
 * TenantContext - Manages tenant context for multi-tenant applications
 *
 * Provides a way to store and retrieve tenant information throughout
 * the request lifecycle using AsyncLocalStorage for Node.js.
 */

const { AsyncLocalStorage } = require('async_hooks');

class TenantContext {
  constructor() {
    this.storage = new AsyncLocalStorage();
    this.defaultTenant = null;
  }

  /**
   * Set the default tenant
   * @param {Object} tenant - Default tenant object
   */
  setDefaultTenant(tenant) {
    this.defaultTenant = tenant;
  }

  /**
   * Get the default tenant
   * @returns {Object|null}
   */
  getDefaultTenant() {
    return this.defaultTenant;
  }

  /**
   * Run a function with a tenant context
   * @param {Object} tenant - Tenant object
   * @param {Function} fn - Function to run
   * @returns {Promise<any>} - Result of the function
   */
  runWithTenant(tenant, fn) {
    return this.storage.run(tenant, fn);
  }

  /**
   * Get the current tenant from context
   * @returns {Object|null} - Current tenant or null
   */
  getCurrentTenant() {
    return this.storage.getStore() || this.defaultTenant;
  }

  /**
   * Get the current tenant ID
   * @returns {string|null}
   */
  getCurrentTenantId() {
    const tenant = this.getCurrentTenant();
    return tenant ? tenant.id : null;
  }

  /**
   * Get the current tenant domain
   * @returns {string|null}
   */
  getCurrentTenantDomain() {
    const tenant = this.getCurrentTenant();
    return tenant ? tenant.domain : null;
  }

  /**
   * Check if a tenant is currently set
   * @returns {boolean}
   */
  hasTenant() {
    return !!this.getCurrentTenant();
  }

  /**
   * Get a specific tenant property
   * @param {string} key - Property key
   * @param {any} [defaultValue] - Default value if not found
   * @returns {any}
   */
  get(key, defaultValue = null) {
    const tenant = this.getCurrentTenant();
    return tenant ? tenant[key] : defaultValue;
  }

  /**
   * Set a property on the current tenant context
   * @param {string} key - Property key
   * @param {any} value - Property value
   * @returns {boolean} - True if set successfully
   */
  set(key, value) {
    const tenant = this.getCurrentTenant();
    if (tenant) {
      tenant[key] = value;
      return true;
    }
    return false;
  }

  /**
   * Clear the current tenant context
   */
  clear() {
    // AsyncLocalStorage doesn't have a clear method
    // The context is automatically cleared when the run callback completes
  }

  /**
   * Create a new tenant context object
   * @param {Object} tenantData - Tenant data
   * @returns {Object} - Normalized tenant object
   */
  static createTenant(tenantData) {
    return {
      id: tenantData.id || tenantData.tenant_id,
      name: tenantData.name,
      domain: tenantData.domain,
      subdomain: tenantData.subdomain,
      settings: tenantData.settings || {},
      features: tenantData.features || [],
      metadata: tenantData.metadata || {},
      createdAt: tenantData.createdAt || new Date().toISOString(),
      updatedAt: tenantData.updatedAt || new Date().toISOString(),
    };
  }

  /**
   * Validate a tenant object
   * @param {Object} tenant - Tenant object
   * @returns {boolean}
   */
  static validate(tenant) {
    return !!(tenant && tenant.id);
  }
}

// Export singleton instance
const tenantContextInstance = new TenantContext();
module.exports = tenantContextInstance;
module.exports.TenantContext = TenantContext;