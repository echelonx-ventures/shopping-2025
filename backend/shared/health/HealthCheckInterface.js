/**
 * HealthCheckInterface - Standardized health check interface
 *
 * Defines the standard health check contract that all services and providers
 * should implement for consistent health monitoring across the platform.
 */

class HealthCheckInterface {
  /**
   * Perform a health check
   * @returns {Promise<HealthCheckResult>} - Health check result
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented by subclass');
  }

  /**
   * Get the component name for health check identification
   * @returns {string}
   */
  getComponentName() {
    throw new Error('getComponentName() must be implemented by subclass');
  }

  /**
   * Get the component version
   * @returns {string}
   */
  getVersion() {
    return '1.0.0';
  }
}

/**
 * Health check status enum
 */
const HealthStatus = {
  HEALTHY: 'healthy',
  DEGRADED: 'degraded',
  UNHEALTHY: 'unhealthy',
  UNKNOWN: 'unknown',
};

/**
 * Health check result class
 */
class HealthCheckResult {
  constructor(componentName, status = HealthStatus.UNKNOWN, details = {}) {
    this.component = componentName;
    this.status = status;
    this.timestamp = new Date().toISOString();
    this.version = details.version || '1.0.0';
    this.details = details;
    this.checks = details.checks || [];
  }

  /**
   * Add a sub-check result
   * @param {string} name - Check name
   * @param {string} status - Check status (healthy, degraded, unhealthy)
   * @param {Object} [details] - Additional details
   * @returns {HealthCheckResult} - Returns this for chaining
   */
  addCheck(name, status, details = {}) {
    this.checks.push({
      name,
      status,
      timestamp: new Date().toISOString(),
      ...details,
    });
    return this;
  }

  /**
   * Set overall status based on sub-checks
   * @returns {HealthCheckResult} - Returns this for chaining
   */
  calculateOverallStatus() {
    const statuses = this.checks.map(c => c.status);
    if (statuses.includes(HealthStatus.UNHEALTHY)) {
      this.status = HealthStatus.UNHEALTHY;
    } else if (statuses.includes(HealthStatus.DEGRADED)) {
      this.status = HealthStatus.DEGRADED;
    } else if (statuses.length > 0 && statuses.every(s => s === HealthStatus.HEALTHY)) {
      this.status = HealthStatus.HEALTHY;
    }
    return this;
  }

  /**
   * Convert to plain object for JSON serialization
   * @returns {Object}
   */
  toJSON() {
    return {
      component: this.component,
      status: this.status,
      timestamp: this.timestamp,
      version: this.version,
      details: this.details,
      checks: this.checks,
    };
  }

  /**
   * Create a healthy result
   * @param {string} componentName - Component name
   * @param {Object} [details] - Additional details
   * @returns {HealthCheckResult}
   */
  static healthy(componentName, details = {}) {
    return new HealthCheckResult(componentName, HealthStatus.HEALTHY, details);
  }

  /**
   * Create a degraded result
   * @param {string} componentName - Component name
   * @param {Object} [details] - Additional details
   * @returns {HealthCheckResult}
   */
  static degraded(componentName, details = {}) {
    return new HealthCheckResult(componentName, HealthStatus.DEGRADED, details);
  }

  /**
   * Create an unhealthy result
   * @param {string} componentName - Component name
   * @param {Object} [details] - Additional details
   * @returns {HealthCheckResult}
   */
  static unhealthy(componentName, details = {}) {
    return new HealthCheckResult(componentName, HealthStatus.UNHEALTHY, details);
  }
}

/**
 * Health check manager for orchestrating multiple health checks
 */
class HealthCheckManager {
  constructor() {
    this.checks = new Map();
    this.globalChecks = [];
  }

  /**
   * Register a health check
   * @param {string} name - Check name
   * @param {Function} checkFn - Async function that returns HealthCheckResult
   * @param {Object} [options] - Check options
   * @returns {HealthCheckManager} - Returns this for chaining
   */
  register(name, checkFn, options = {}) {
    this.checks.set(name, { checkFn, options });
    return this;
  }

  /**
   * Register a global health check (runs on every health check)
   * @param {Function} checkFn - Async function that returns HealthCheckResult
   * @returns {HealthCheckManager} - Returns this for chaining
   */
  registerGlobal(checkFn) {
    this.globalChecks.push(checkFn);
    return this;
  }

  /**
   * Run all registered health checks
   * @param {Object} [context] - Context passed to check functions
   * @returns {Promise<Object>} - Aggregated health check result
   */
  async runAll(context = {}) {
    const results = {};
    let overallStatus = HealthStatus.HEALTHY;

    // Run global checks first
    for (const checkFn of this.globalChecks) {
      try {
        const result = await checkFn(context);
        const name = result.component || 'global';
        results[name] = result.toJSON ? result.toJSON() : result;
        if (results[name].status !== HealthStatus.HEALTHY) {
          overallStatus = results[name].status;
        }
      } catch (error) {
        results['global-error'] = {
          component: 'global',
          status: HealthStatus.UNHEALTHY,
          timestamp: new Date().toISOString(),
          error: error.message,
        };
        overallStatus = HealthStatus.UNHEALTHY;
      }
    }

    // Run registered checks
    for (const [name, { checkFn, options }] of this.checks) {
      try {
        // Check if check should run based on options
        if (options.condition && !options.condition(context)) {
          continue;
        }

        const result = await checkFn(context);
        results[name] = result.toJSON ? result.toJSON() : result;

        if (results[name].status === HealthStatus.UNHEALTHY) {
          overallStatus = HealthStatus.UNHEALTHY;
        } else if (results[name].status === HealthStatus.DEGRADED && overallStatus === HealthStatus.HEALTHY) {
          overallStatus = HealthStatus.DEGRADED;
        }
      } catch (error) {
        results[name] = {
          component: name,
          status: HealthStatus.UNHEALTHY,
          timestamp: new Date().toISOString(),
          error: error.message,
        };
        overallStatus = HealthStatus.UNHEALTHY;
      }
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      checks: results,
    };
  }

  /**
   * Run a specific health check
   * @param {string} name - Check name
   * @param {Object} [context] - Context passed to check function
   * @returns {Promise<Object>} - Health check result
   */
  async run(name, context = {}) {
    const check = this.checks.get(name);
    if (!check) {
      throw new Error(`Health check '${name}' not found`);
    }

    try {
      const result = await check.checkFn(context);
      return result.toJSON ? result.toJSON() : result;
    } catch (error) {
      return {
        component: name,
        status: HealthStatus.UNHEALTHY,
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  /**
   * Get all registered check names
   * @returns {string[]}
   */
  getCheckNames() {
    return Array.from(this.checks.keys());
  }

  /**
   * Remove a health check
   * @param {string} name - Check name
   * @returns {boolean}
   */
  remove(name) {
    return this.checks.delete(name);
  }

  /**
   * Clear all health checks
   */
  clear() {
    this.checks.clear();
    this.globalChecks = [];
  }
}

module.exports = {
  HealthCheckInterface,
  HealthCheckResult,
  HealthCheckManager,
  HealthStatus,
};