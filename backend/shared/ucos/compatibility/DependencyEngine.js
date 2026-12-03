/**
 * Universal Dependency & Compatibility Engine
 *
 * Manages configuration dependencies, compatibility matrices, and conflict resolution
 * across all UCOS dimensions and provider types.
 */

const crypto = require('crypto');
const EventEmitter = require('events');

class DependencyEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.dependencies = new Map(); // key -> { dependsOn, type, constraints }
    this.compatibilityMatrix = new Map(); // providerType -> { compatibleWith, conflictsWith }
    this.providers = new Map(); // providerKey -> provider metadata
    this.conflicts = new Map(); // conflictKey -> conflict resolution
    this.resolutionStrategies = new Map();
    this.graph = new Map(); // dependency graph
    this.reverseGraph = new Map(); // reverse dependency graph

    // Register default resolution strategies
    this._registerDefaultStrategies();
  }

  /**
   * Register a provider with capabilities and requirements
   * @param {string} key - Provider unique key
   * @param {Object} provider - Provider metadata
   */
  registerProvider(key, provider) {
    const validated = this._validateProvider(provider);
    this.providers.set(key, {
      ...validated,
      key,
      hash: this._hashProvider(validated),
      registeredAt: new Date().toISOString()
    });
    this._rebuildGraph();
    this.emit('provider:registered', key, validated);
  }

  /**
   * Register a dependency between configurations
   * @param {string} key - Configuration key that has dependencies
   * @param {Object} dependency - Dependency definition
   */
  registerDependency(key, dependency) {
    const validated = this._validateDependency(dependency);
    this.dependencies.set(key, {
      ...validated,
      key,
      createdAt: new Date().toISOString()
    });
    this._rebuildGraph();
    this.emit('dependency:registered', key, validated);
  }

  /**
   * Register compatibility between provider types
   * @param {string} providerType - Provider type (e.g., 'payment', 'email')
   * @param {Object} compatibility - Compatibility definition
   */
  registerCompatibility(providerType, compatibility) {
    this.compatibilityMatrix.set(providerType, {
      ...compatibility,
      providerType,
      updatedAt: new Date().toISOString()
    });
    this.emit('compatibility:registered', providerType, compatibility);
  }

  /**
   * Register a known conflict and its resolution
   * @param {string} conflictKey - Unique conflict identifier
   * @param {Object} conflict - Conflict definition with resolution
   */
  registerConflict(conflictKey, conflict) {
    this.conflicts.set(conflictKey, {
      ...conflict,
      conflictKey,
      createdAt: new Date().toISOString()
    });
    this.emit('conflict:registered', conflictKey, conflict);
  }

  /**
   * Register a custom resolution strategy
   * @param {string} name - Strategy name
   * @param {Function} fn - Resolution function
   */
  registerResolutionStrategy(name, fn) {
    this.resolutionStrategies.set(name, fn);
  }

  /**
   * Check if a provider is compatible with a context
   * @param {string} providerKey - Provider to check
   * @param {Object} context - Compatibility context
   * @returns {Object} Compatibility result
   */
  async checkCompatibility(providerKey, context) {
    const provider = this.providers.get(providerKey);
    if (!provider) {
      return { compatible: false, reason: 'provider_not_found', providerKey };
    }

    // Check explicit compatibility rules
    const typeCompat = this.compatibilityMatrix.get(provider.type);
    if (typeCompat) {
      // Check conflicts
      if (typeCompat.conflictsWith) {
        for (const conflict of typeCompat.conflictsWith) {
          if (this._matchesContext(conflict, context)) {
            const resolution = await this._resolveConflict(conflict, providerKey, context);
            return {
              compatible: false,
              reason: 'conflict',
              conflict,
              resolution
            };
          }
        }
      }

      // Check required compatibilities
      if (typeCompat.requires) {
        for (const required of typeCompat.requires) {
          if (!this._hasRequiredProvider(required, context)) {
            return {
              compatible: false,
              reason: 'missing_requirement',
              requirement: required
            };
          }
        }
      }
    }

    // Check provider-specific constraints
    if (provider.constraints) {
      for (const constraint of provider.constraints) {
        const satisfied = await this._checkConstraint(constraint, context);
        if (!satisfied) {
          return {
            compatible: false,
            reason: 'constraint_violated',
            constraint
          };
        }
      }
    }

    // Check dependencies
    const depResult = await this.checkDependencies(providerKey, context);
    if (!depResult.satisfied) {
      return {
        compatible: false,
        reason: 'dependency_unsatisfied',
        dependencies: depResult.missing
      };
    }

    return {
      compatible: true,
      providerKey,
      provider,
      dependencies: depResult.resolved
    };
  }

  /**
   * Check all dependencies for a configuration/provider
   * @param {string} key - Configuration or provider key
   * @param {Object} context - Check context
   * @returns {Object} Dependency check result
   */
  async checkDependencies(key, context) {
    const dependency = this.dependencies.get(key);
    if (!dependency) {
      return { satisfied: true, resolved: [], missing: [] };
    }

    const resolved = [];
    const missing = [];

    for (const dep of dependency.dependsOn) {
      const satisfied = await this._checkDependency(dep, context);
      if (satisfied) {
        resolved.push(dep);
      } else {
        missing.push(dep);
        if (dep.required !== false) {
          // Required dependency missing
        }
      }
    }

    return {
      satisfied: missing.filter(m => m.required !== false).length === 0,
      resolved,
      missing: missing.filter(m => m.required !== false)
    };
  }

  /**
   * Resolve all dependencies for a set of providers
   * @param {string[]} providerKeys - Providers to resolve
   * @param {Object} context - Resolution context
   * @returns {Object} Resolution result with order
   */
  async resolveProviderSet(providerKeys, context) {
    // Build subgraph for these providers
    const subgraph = this._buildSubgraph(providerKeys);

    // Topological sort for dependency order
    const order = this._topologicalSort(subgraph);

    // Check compatibility for each in order
    const results = [];
    const selected = new Set();

    for (const key of order) {
      if (!providerKeys.includes(key)) continue;

      const compat = await this.checkCompatibility(key, {
        ...context,
        selectedProviders: Array.from(selected)
      });

      if (compat.compatible) {
        selected.add(key);
        results.push({ providerKey: key, status: 'selected', ...compat });
      } else {
        // Try resolution strategy
        const strategy = this.resolutionStrategies.get('default') || this._defaultResolution;
        const resolved = await strategy(key, compat, context, selected);
        if (resolved) {
          selected.add(key);
          results.push({ providerKey: key, status: 'resolved', ...resolved });
        } else {
          results.push({ providerKey: key, status: 'rejected', ...compat });
        }
      }
    }

    // Check for circular dependencies
    const cycles = this._detectCycles(subgraph);

    return {
      providers: results,
      selected: Array.from(selected),
      order,
      cycles: cycles.length > 0 ? cycles : undefined,
      context: this._sanitizeContext(context)
    };
  }

  /**
   * Get all providers compatible with a given provider
   * @param {string} providerKey - Reference provider
   * @param {Object} context - Compatibility context
   * @returns {Object[]} Compatible providers
   */
  async getCompatibleProviders(providerKey, context) {
    const provider = this.providers.get(providerKey);
    if (!provider) return [];

    const compatible = [];

    for (const [key, p] of this.providers) {
      if (key === providerKey) continue;

      // Check type compatibility
      const typeCompat = this.compatibilityMatrix.get(p.type);
      if (typeCompat?.compatibleWith?.includes(provider.type)) {
        const compat = await this.checkCompatibility(key, context);
        if (compat.compatible) {
          compatible.push({ ...p, key, compatibility: compat });
        }
      }
    }

    return compatible;
  }

  /**
   * Get dependency chain for a key
   * @param {string} key - Configuration key
   * @returns {Object} Dependency chain
   */
  getDependencyChain(key) {
    const chain = [];
    const visited = new Set();

    const traverse = (k, depth = 0) => {
      if (visited.has(k) || depth > 50) return;
      visited.add(k);

      const dep = this.dependencies.get(k);
      if (dep) {
        for (const d of dep.dependsOn) {
          chain.push({ key: k, dependsOn: d.key, type: d.type, depth });
          traverse(d.key, depth + 1);
        }
      }
    };

    traverse(key);
    return { key, chain, depth: Math.max(...chain.map(c => c.depth), 0) };
  }

  /**
   * Get reverse dependencies (what depends on this key)
   * @param {string} key - Configuration key
   * @returns {string[]} Keys that depend on this key
   */
  getReverseDependencies(key) {
    return Array.from(this.reverseGraph.get(key) || []);
  }

  /**
   * Validate a configuration set for conflicts
   * @param {string[]} keys - Configuration keys to validate
   * @param {Object} context - Validation context
   * @returns {Object} Validation result
   */
  async validateConfigurationSet(keys, context) {
    const conflicts = [];
    const warnings = [];
    const valid = [];

    for (const key of keys) {
      const provider = this.providers.get(key);
      if (!provider) {
        conflicts.push({ key, type: 'not_found', message: `Provider not found: ${key}` });
        continue;
      }

      const compat = await this.checkCompatibility(key, context);
      if (!compat.compatible) {
        conflicts.push({ key, type: 'incompatible', ...compat });
      } else {
        valid.push(key);
      }

      // Check for warnings
      if (provider.deprecated) {
        warnings.push({ key, type: 'deprecated', message: provider.deprecationMessage });
      }
      if (provider.experimental) {
        warnings.push({ key, type: 'experimental', message: 'Provider is experimental' });
      }
    }

    // Check cross-provider conflicts
    for (let i = 0; i < valid.length; i++) {
      for (let j = i + 1; j < valid.length; j++) {
        const crossConflict = await this._checkCrossConflict(valid[i], valid[j], context);
        if (crossConflict) {
          conflicts.push({ type: 'cross_provider', providers: [valid[i], valid[j]], ...crossConflict });
        }
      }
    }

    return {
      valid: conflicts.length === 0,
      conflicts,
      warnings,
      validKeys: valid,
      context: this._sanitizeContext(context)
    };
  }

  /**
   * Export dependency graph
   * @returns {Object} Graph export
   */
  exportGraph() {
    return {
      dependencies: Array.from(this.dependencies.entries()).map(([k, v]) => ({ key: k, ...v })),
      compatibilityMatrix: Array.from(this.compatibilityMatrix.entries()).map(([k, v]) => ({ key: k, ...v })),
      providers: Array.from(this.providers.entries()).map(([k, v]) => ({ key: k, ...v })),
      conflicts: Array.from(this.conflicts.entries()).map(([k, v]) => ({ key: k, ...v })),
      graph: Array.from(this.graph.entries()).map(([k, v]) => ({ key: k, edges: Array.from(v) })),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import dependency graph
   * @param {Object} data - Graph data
   */
  importGraph(data) {
    if (data.dependencies) {
      for (const dep of data.dependencies) {
        const { key, ...rest } = dep;
        this.registerDependency(key, rest);
      }
    }
    if (data.compatibilityMatrix) {
      for (const compat of data.compatibilityMatrix) {
        const { key, ...rest } = compat;
        this.registerCompatibility(key, rest);
      }
    }
    if (data.providers) {
      for (const provider of data.providers) {
        const { key, ...rest } = provider;
        this.registerProvider(key, rest);
      }
    }
    if (data.conflicts) {
      for (const conflict of data.conflicts) {
        const { key, ...rest } = conflict;
        this.registerConflict(key, rest);
      }
    }
    this._rebuildGraph();
  }

  // Private methods

  _validateProvider(provider) {
    return {
      type: provider.type || 'generic',
      name: provider.name || provider.key,
      version: provider.version || '1.0.0',
      capabilities: provider.capabilities || {},
      constraints: provider.constraints || [],
      deprecated: provider.deprecated || false,
      deprecationMessage: provider.deprecationMessage,
      experimental: provider.experimental || false,
      metadata: provider.metadata || {}
    };
  }

  _validateDependency(dependency) {
    return {
      dependsOn: dependency.dependsOn || [],
      type: dependency.type || 'hard',
      constraints: dependency.constraints || {}
    };
  }

  _hashProvider(provider) {
    return crypto.createHash('sha256').update(JSON.stringify(provider)).digest('hex').substring(0, 16);
  }

  _rebuildGraph() {
    this.graph.clear();
    this.reverseGraph.clear();

    for (const [key, dep] of this.dependencies) {
      if (!this.graph.has(key)) this.graph.set(key, new Set());

      for (const d of dep.dependsOn) {
        this.graph.get(key).add(d.key);

        if (!this.reverseGraph.has(d.key)) this.reverseGraph.set(d.key, new Set());
        this.reverseGraph.get(d.key).add(key);
      }
    }

    // Add providers as nodes
    for (const key of this.providers.keys()) {
      if (!this.graph.has(key)) this.graph.set(key, new Set());
    }
  }

  _buildSubgraph(keys) {
    const subgraph = new Map();
    const keySet = new Set(keys);

    for (const key of keys) {
      const edges = this.graph.get(key) || new Set();
      const filtered = new Set([...edges].filter(e => keySet.has(e)));
      subgraph.set(key, filtered);
    }

    return subgraph;
  }

  _topologicalSort(graph) {
    const visited = new Set();
    const temp = new Set();
    const order = [];

    const visit = (node) => {
      if (temp.has(node)) throw new Error(`Circular dependency detected: ${node}`);
      if (visited.has(node)) return;

      temp.add(node);
      const edges = graph.get(node) || new Set();
      for (const edge of edges) {
        visit(edge);
      }
      temp.delete(node);
      visited.add(node);
      order.push(node);
    };

    for (const node of graph.keys()) {
      if (!visited.has(node)) {
        visit(node);
      }
    }

    return order.reverse();
  }

  _detectCycles(graph) {
    const visited = new Set();
    const recStack = new Set();
    const cycles = [];

    const dfs = (node, path) => {
      if (recStack.has(node)) {
        const cycleStart = path.indexOf(node);
        cycles.push(path.slice(cycleStart).concat(node));
        return;
      }
      if (visited.has(node)) return;

      visited.add(node);
      recStack.add(node);
      path.push(node);

      const edges = graph.get(node) || new Set();
      for (const edge of edges) {
        dfs(edge, [...path]);
      }

      recStack.delete(node);
    };

    for (const node of graph.keys()) {
      if (!visited.has(node)) {
        dfs(node, []);
      }
    }

    return cycles;
  }

  async _checkDependency(dep, context) {
    // Check if dependency is a provider
    if (this.providers.has(dep.key)) {
      const compat = await this.checkCompatibility(dep.key, context);
      return compat.compatible;
    }

    // Check if dependency is a configuration
    // Would check against configuration registry
    return true;
  }

  _matchesContext(pattern, context) {
    if (!pattern) return false;
    for (const [key, value] of Object.entries(pattern)) {
      if (context[key] !== value) return false;
    }
    return true;
  }

  _hasRequiredProvider(requirement, context) {
    // Check if required provider type is available in context
    return context.selectedProviders?.some(p =>
      this.providers.get(p)?.type === requirement.type
    ) || false;
  }

  async _checkConstraint(constraint, context) {
    if (constraint.type === 'expression') {
      // Would use rule engine
      return true;
    }
    if (constraint.type === 'function') {
      // Custom constraint function
      return true;
    }
    return true;
  }

  async _resolveConflict(conflict, providerKey, context) {
    const strategy = this.resolutionStrategies.get(conflict.strategy || 'default');
    if (strategy) {
      return strategy(conflict, providerKey, context);
    }
    return this._defaultResolution(conflict, providerKey, context);
  }

  async _defaultResolution(conflict, providerKey, context) {
    // Default: prefer higher priority provider
    return { strategy: 'priority', resolved: false };
  }

  async _checkCrossConflict(keyA, keyB, context) {
    const providerA = this.providers.get(keyA);
    const providerB = this.providers.get(keyB);

    if (!providerA || !providerB) return null;

    // Check explicit conflicts
    if (providerA.conflictsWith?.includes(providerB.type)) {
      return { type: 'explicit', reason: `${providerA.type} conflicts with ${providerB.type}` };
    }
    if (providerB.conflictsWith?.includes(providerA.type)) {
      return { type: 'explicit', reason: `${providerB.type} conflicts with ${providerA.type}` };
    }

    return null;
  }

  _registerDefaultStrategies() {
    this.registerResolutionStrategy('priority', async (conflict, providerKey, context) => {
      // Would implement priority-based resolution
      return { strategy: 'priority', resolved: true };
    });

    this.registerResolutionStrategy('user_choice', async (conflict, providerKey, context) => {
      // Would prompt user or use context preference
      return { strategy: 'user_choice', resolved: true };
    });

    this.registerResolutionStrategy('fail', async (conflict, providerKey, context) => {
      return { strategy: 'fail', resolved: false };
    });
  }

  _sanitizeContext(context) {
    const sanitized = { ...context };
    delete sanitized.secrets;
    delete sanitized.passwords;
    delete sanitized.tokens;
    return sanitized;
  }

  /**
   * Get engine statistics
   */
  getStats() {
    return {
      providers: this.providers.size,
      dependencies: this.dependencies.size,
      compatibilityRules: this.compatibilityMatrix.size,
      conflicts: this.conflicts.size,
      graphNodes: this.graph.size,
      graphEdges: Array.from(this.graph.values()).reduce((sum, edges) => sum + edges.size, 0)
    };
  }
}

module.exports = DependencyEngine;