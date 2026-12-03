/**
 * TenantResolver - Express middleware for multi-tenant resolution
 *
 * Resolves tenant context from various sources (headers, subdomain, JWT, etc.)
 * and makes it available throughout the request lifecycle.
 */

const tenantContext = require('./TenantContext');

/**
 * Default tenant resolver configuration
 */
const DEFAULT_CONFIG = {
  // Header-based resolution
  headerName: 'x-tenant-id',
  headerDomain: 'x-tenant-domain',

  // Subdomain-based resolution
  useSubdomain: true,
  baseDomain: process.env.BASE_DOMAIN || 'easyshop.echelonxventures.org',

  // JWT-based resolution
  jwtClaim: 'tenant_id',
  jwtDomainClaim: 'tenant_domain',

  // Query parameter resolution (for testing)
  queryParam: 'tenant_id',

  // Default tenant fallback
  defaultTenant: null,

  // Skip paths that don't need tenant resolution
  skipPaths: ['/health', '/favicon.ico', '/metrics', '/ready'],

  // Custom resolver function
  customResolver: null,

  // Error handling
  throwOnMissing: false,
  missingTenantStatus: 400,
  missingTenantMessage: 'Tenant context required',
};

/**
 * Create tenant resolver middleware
 * @param {Object} [config] - Resolver configuration
 * @returns {Function} - Express middleware
 */
function createTenantResolver(config = {}) {
  const options = { ...DEFAULT_CONFIG, ...config };

  // Set default tenant if provided
  if (options.defaultTenant) {
    tenantContext.setDefaultTenant(options.defaultTenant);
  }

  return async function tenantResolver(req, res, next) {
    // Skip paths that don't need tenant resolution
    if (options.skipPaths.some(path => req.path.startsWith(path))) {
      return next();
    }

    let tenant = null;
    let resolutionMethod = 'none';

    try {
      // 1. Try custom resolver first
      if (options.customResolver && typeof options.customResolver === 'function') {
        tenant = await options.customResolver(req);
        if (tenant) {
          resolutionMethod = 'custom';
        }
      }

      // 2. Try header-based resolution
      if (!tenant && options.headerName) {
        const tenantId = req.headers[options.headerName.toLowerCase()];
        const tenantDomain = options.headerDomain ? req.headers[options.headerDomain.toLowerCase()] : null;
        if (tenantId) {
          tenant = { id: tenantId, domain: tenantDomain };
          resolutionMethod = 'header';
        }
      }

      // 3. Try JWT-based resolution (from authenticated user)
      if (!tenant && req.user && options.jwtClaim) {
        const tenantId = req.user[options.jwtClaim];
        const tenantDomain = options.jwtDomainClaim ? req.user[options.jwtDomainClaim] : null;
        if (tenantId) {
          tenant = { id: tenantId, domain: tenantDomain };
          resolutionMethod = 'jwt';
        }
      }

      // 4. Try subdomain-based resolution
      if (!tenant && options.useSubdomain && req.hostname) {
        tenant = resolveFromSubdomain(req.hostname, options.baseDomain);
        if (tenant) {
          resolutionMethod = 'subdomain';
        }
      }

      // 5. Try query parameter (mainly for testing)
      if (!tenant && options.queryParam && req.query[options.queryParam]) {
        tenant = { id: req.query[options.queryParam] };
        resolutionMethod = 'query';
      }

      // 6. Use default tenant if configured
      if (!tenant && options.defaultTenant) {
        tenant = options.defaultTenant;
        resolutionMethod = 'default';
      }

      // If still no tenant and throwOnMissing is true, return error
      if (!tenant && options.throwOnMissing) {
        return res.status(options.missingTenantStatus).json({
          error: options.missingTenantMessage,
          code: 'TENANT_REQUIRED',
        });
      }

      // Normalize tenant object
      if (tenant) {
        tenant = tenantContext.constructor.createTenant(tenant);
        tenant._resolutionMethod = resolutionMethod;
        tenant._resolvedAt = new Date().toISOString();
      }

      // Attach tenant to request for easy access
      req.tenant = tenant;

      // Run the rest of the middleware chain with tenant context
      if (tenant) {
        return tenantContext.runWithTenant(tenant, () => next());
      }

      next();
    } catch (error) {
      console.error('[TenantResolver] Error resolving tenant:', error);
      next(error);
    }
  };
}

/**
 * Resolve tenant from subdomain
 * @param {string} hostname - Request hostname
 * @param {string} baseDomain - Base domain
 * @returns {Object|null} - Tenant object or null
 */
function resolveFromSubdomain(hostname, baseDomain) {
  // Remove port if present
  const host = hostname.split(':')[0];

  // Check if it's a subdomain of the base domain
  if (host === baseDomain || host === `www.${baseDomain}`) {
    return null; // Main domain, no tenant subdomain
  }

  // Check for subdomain pattern: tenant.baseDomain
  const suffix = `.${baseDomain}`;
  if (host.endsWith(suffix)) {
    const subdomain = host.slice(0, -suffix.length);
    if (subdomain && subdomain !== 'www' && subdomain !== 'api') {
      return {
        id: subdomain,
        subdomain: subdomain,
        domain: host,
      };
    }
  }

  // Check for custom domain (tenant has their own domain)
  // This would require a domain-to-tenant mapping lookup
  // For now, return null to indicate custom domain handling needed
  return null;
}

/**
 * Middleware to require tenant context
 * @param {Object} [options] - Options
 * @returns {Function} - Express middleware
 */
function requireTenant(options = {}) {
  const { statusCode = 400, message = 'Tenant context required' } = options;

  return (req, res, next) => {
    if (!req.tenant && !tenantContext.hasTenant()) {
      return res.status(statusCode).json({
        error: message,
        code: 'TENANT_REQUIRED',
      });
    }
    next();
  };
}

/**
 * Middleware to validate tenant access
 * @param {Function} validator - Function(tenant, req) => boolean|Promise<boolean>
 * @returns {Function} - Express middleware
 */
function validateTenantAccess(validator) {
  return async (req, res, next) => {
    const tenant = req.tenant || tenantContext.getCurrentTenant();

    if (!tenant) {
      return res.status(400).json({
        error: 'Tenant context required',
        code: 'TENANT_REQUIRED',
      });
    }

    try {
      const hasAccess = await validator(tenant, req);
      if (!hasAccess) {
        return res.status(403).json({
          error: 'Access denied for this tenant',
          code: 'TENANT_ACCESS_DENIED',
        });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Get tenant ID from request (convenience function)
 * @param {Object} req - Express request
 * @returns {string|null}
 */
function getTenantId(req) {
  return req.tenant?.id || tenantContext.getCurrentTenantId();
}

/**
 * Get tenant from request (convenience function)
 * @param {Object} req - Express request
 * @returns {Object|null}
 */
function getTenant(req) {
  return req.tenant || tenantContext.getCurrentTenant();
}

module.exports = {
  createTenantResolver,
  requireTenant,
  validateTenantAccess,
  getTenantId,
  getTenant,
  resolveFromSubdomain,
  DEFAULT_CONFIG,
  tenantContext,
};