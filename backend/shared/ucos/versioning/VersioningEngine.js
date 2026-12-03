/**
 * Universal Versioning & Temporal Engine
 *
 * Manages configuration versions, temporal activation, rollbacks,
 * and time-travel queries across all UCOS dimensions.
 */

const crypto = require('crypto');
const EventEmitter = require('events');

class VersioningEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.versions = new Map(); // dimension -> [versions]
    this.snapshots = new Map(); // snapshotId -> snapshot
    this.branches = new Map(); // branchName -> { baseVersion, versions }
    this.activationSchedules = new Map(); // scheduleId -> schedule
    this.rollbackPoints = new Map(); // key -> [rollbackPoints]
    this.maxVersionsPerKey = options.maxVersionsPerKey || 100;
    this.maxSnapshots = options.maxSnapshots || 1000;
    this.autoSnapshotInterval = options.autoSnapshotInterval || 3600000; // 1 hour
    this.configRegistry = options.configRegistry || null; // Reference to ConfigurationRegistry for snapshotting

    // Start auto-snapshot if enabled
    if (options.autoSnapshot !== false) {
      this._startAutoSnapshot();
    }
  }

  /**
   * Create a new version of a configuration
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {Object} config - Configuration data
   * @param {Object} options - Version options
   * @returns {Object} Created version
   */
  createVersion(dimension, key, config, options = {}) {
    const versions = this._getVersions(dimension, key);
    const versionNumber = this._getNextVersionNumber(versions);

    const version = {
      dimension,
      key,
      version: versionNumber,
      config: this._deepClone(config),
      hash: this._hashConfig(config),
      previousVersion: versions.length > 0 ? versions[versions.length - 1].version : null,
      createdAt: new Date().toISOString(),
      createdBy: options.createdBy || 'system',
      message: options.message || '',
      tags: options.tags || [],
      status: options.status || 'draft', // draft, active, deprecated, archived
      effectiveFrom: options.effectiveFrom || null,
      effectiveTo: options.effectiveTo || null,
      metadata: options.metadata || {},
      parentBranch: options.branch || 'main'
    };

    versions.push(version);
    this._enforceMaxVersions(dimension, key);

    // Create rollback point
    this._createRollbackPoint(dimension, key, versionNumber);

    this.emit('version:created', { dimension, key, version: versionNumber });

    return version;
  }

  /**
   * Get a specific version
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {number|string} version - Version number or 'latest'/'active'
   * @returns {Object|null} Version or null
   */
  getVersion(dimension, key, version = 'latest') {
    const versions = this._getVersions(dimension, key);
    if (versions.length === 0) return null;

    if (version === 'latest') {
      return versions[versions.length - 1];
    }
    if (version === 'active') {
      return versions.find(v => v.status === 'active') || versions[versions.length - 1];
    }
    if (typeof version === 'number') {
      return versions.find(v => v.version === version) || null;
    }
    return versions[versions.length - 1];
  }

  /**
   * Get all versions for a key
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {Object} options - Query options
   * @returns {Object[]} Versions
   */
  getVersions(dimension, key, options = {}) {
    let versions = this._getVersions(dimension, key);

    // Filter by status
    if (options.status) {
      versions = versions.filter(v => v.status === options.status);
    }

    // Filter by branch
    if (options.branch) {
      versions = versions.filter(v => v.parentBranch === options.branch);
    }

    // Filter by date range
    if (options.from) {
      versions = versions.filter(v => new Date(v.createdAt) >= new Date(options.from));
    }
    if (options.to) {
      versions = versions.filter(v => new Date(v.createdAt) <= new Date(options.to));
    }

    // Filter by tags
    if (options.tags && options.tags.length > 0) {
      versions = versions.filter(v => options.tags.some(t => v.tags.includes(t)));
    }

    // Sort
    const sortOrder = options.sort === 'asc' ? 1 : -1;
    versions.sort((a, b) => sortOrder * (a.version - b.version));

    // Limit
    if (options.limit) {
      versions = versions.slice(0, options.limit);
    }

    return versions;
  }

  /**
   * Activate a version (make it the current active version)
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {number} version - Version to activate
   * @param {Object} options - Activation options
   * @returns {Object} Activated version
   */
  activateVersion(dimension, key, version, options = {}) {
    const versions = this._getVersions(dimension, key);
    const targetVersion = versions.find(v => v.version === version);

    if (!targetVersion) {
      throw new Error(`Version ${version} not found for ${dimension}:${key}`);
    }

    // Deactivate current active version
    for (const v of versions) {
      if (v.status === 'active' && v.version !== version) {
        v.status = 'deprecated';
        v.deactivatedAt = new Date().toISOString();
        v.deactivatedBy = options.activatedBy || 'system';
      }
    }

    // Activate target
    targetVersion.status = 'active';
    targetVersion.activatedAt = new Date().toISOString();
    targetVersion.activatedBy = options.activatedBy || 'system';
    targetVersion.effectiveFrom = options.effectiveFrom || new Date().toISOString();
    targetVersion.effectiveTo = options.effectiveTo || null;

    // Create rollback point before activation
    this._createRollbackPoint(dimension, key, version, 'pre_activation');

    this.emit('version:activated', { dimension, key, version, previousVersion: targetVersion.previousVersion });

    return targetVersion;
  }

  /**
   * Schedule version activation
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {number} version - Version to activate
   * @param {Object} schedule - Schedule definition
   * @returns {Object} Schedule
   */
  scheduleActivation(dimension, key, version, schedule) {
    const scheduleId = `${dimension}:${key}:${version}:${Date.now()}`;
    const activationSchedule = {
      scheduleId,
      dimension,
      key,
      version,
      schedule: {
        type: schedule.type || 'once', // once, cron, interval
        at: schedule.at, // ISO timestamp for 'once'
        cron: schedule.cron, // cron expression for 'cron'
        interval: schedule.interval, // ms for 'interval'
        timezone: schedule.timezone || 'UTC'
      },
      status: 'pending',
      createdAt: new Date().toISOString(),
      createdBy: schedule.createdBy || 'system',
      metadata: schedule.metadata || {}
    };

    this.activationSchedules.set(scheduleId, activationSchedule);
    this.emit('schedule:created', activationSchedule);

    return activationSchedule;
  }

  /**
   * Process due activations (call periodically)
   * @returns {Object[]} Processed activations
   */
  async processDueActivations() {
    const now = new Date();
    const processed = [];

    for (const [scheduleId, schedule] of this.activationSchedules) {
      if (schedule.status !== 'pending') continue;

      let shouldActivate = false;

      switch (schedule.schedule.type) {
        case 'once':
          shouldActivate = new Date(schedule.schedule.at) <= now;
          break;
        case 'interval':
          // Would need lastRun tracking
          break;
        case 'cron':
          // Would need cron parser
          break;
      }

      if (shouldActivate) {
        try {
          this.activateVersion(schedule.dimension, schedule.key, schedule.version, {
            activatedBy: 'scheduler',
            scheduleId
          });
          schedule.status = 'completed';
          schedule.completedAt = new Date().toISOString();
          processed.push(schedule);
        } catch (error) {
          schedule.status = 'failed';
          schedule.error = error.message;
          schedule.failedAt = new Date().toISOString();
          processed.push(schedule);
        }
      }
    }

    return processed;
  }

  /**
   * Rollback to a previous version
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {number} targetVersion - Version to rollback to
   * @param {Object} options - Rollback options
   * @returns {Object} Rollback result
   */
  rollback(dimension, key, targetVersion, options = {}) {
    const versions = this._getVersions(dimension, key);
    const target = versions.find(v => v.version === targetVersion);

    if (!target) {
      throw new Error(`Target version ${targetVersion} not found`);
    }

    const currentActive = versions.find(v => v.status === 'active');

    // Create new version based on target (preserves history)
    const rollbackVersion = this.createVersion(dimension, key, target.config, {
      createdBy: options.rolledBackBy || 'system',
      message: `Rollback to v${targetVersion}${options.reason ? ': ' + options.reason : ''}`,
      tags: ['rollback', `from_v${currentActive?.version || 'unknown'}`],
      status: 'active',
      effectiveFrom: new Date().toISOString()
    });

    // Deactivate current
    if (currentActive) {
      currentActive.status = 'deprecated';
      currentActive.deactivatedAt = new Date().toISOString();
      currentActive.deactivatedBy = options.rolledBackBy || 'system';
    }

    this.emit('version:rollback', {
      dimension,
      key,
      fromVersion: currentActive?.version,
      toVersion: targetVersion,
      newVersion: rollbackVersion.version
    });

    return {
      rolledBack: true,
      newVersion: rollbackVersion.version,
      targetVersion,
      previousVersion: currentActive?.version
    };
  }

  /**
   * Create a snapshot of all configurations
   * @param {Object} options - Snapshot options
   * @returns {Object} Snapshot
   */
  createSnapshot(options = {}) {
    const snapshotId = options.id || `snapshot_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const snapshot = {
      snapshotId,
      name: options.name || `Snapshot ${new Date().toISOString()}`,
      description: options.description || '',
      versions: {},
      createdAt: new Date().toISOString(),
      createdBy: options.createdBy || 'system',
      tags: options.tags || [],
      metadata: options.metadata || {}
    };

    // Capture current active version of all keys from internal versioning
    for (const [dimensionKey, versionsMap] of this.versions) {
      const [dimension, key] = dimensionKey.split(':');
      const activeVersion = versionsMap.find(v => v.status === 'active') || versionsMap[versionsMap.length - 1];
      if (activeVersion) {
        if (!snapshot.versions[dimension]) snapshot.versions[dimension] = {};
        snapshot.versions[dimension][key] = {
          version: activeVersion.version,
          hash: activeVersion.hash,
          config: activeVersion.config
        };
      }
    }

    // Also capture from configRegistry if available
    if (this.configRegistry) {
      const configs = this.configRegistry.configurations;
      for (const [key, config] of configs) {
        if (config.status === 'active' && this.configRegistry._isEffective(config)) {
          const dimension = config.dimension;
          const providerKey = config.providerKey || config.key || 'default';
          if (!snapshot.versions[dimension]) snapshot.versions[dimension] = {};
          // Use the config directly, creating a pseudo-version
          snapshot.versions[dimension][providerKey] = {
            version: config.version,
            hash: this.configRegistry._hashConfiguration(config),
            config: config.configData || config.config || {}
          };
        }
      }
    }

    this.snapshots.set(snapshotId, snapshot);
    this._enforceMaxSnapshots();

    this.emit('snapshot:created', snapshot);
    return snapshot;
  }

  /**
   * Restore from snapshot
   * @param {string} snapshotId - Snapshot to restore
   * @param {Object} options - Restore options
   * @returns {Object} Restore result
   */
  restoreSnapshot(snapshotId, options = {}) {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${snapshotId}`);
    }

    const restored = [];
    const errors = [];

    for (const [dimension, keys] of Object.entries(snapshot.versions)) {
      for (const [key, versionData] of Object.entries(keys)) {
        try {
          // Create new version from snapshot
          const newVersion = this.createVersion(dimension, key, versionData.config, {
            createdBy: options.restoredBy || 'system',
            message: `Restored from snapshot ${snapshotId}`,
            tags: ['restore', `snapshot_${snapshotId}`],
            status: options.activate !== false ? 'active' : 'draft',
            effectiveFrom: new Date().toISOString()
          });
          restored.push({ dimension, key, version: newVersion.version });
        } catch (error) {
          errors.push({ dimension, key, error: error.message });
        }
      }
    }

    this.emit('snapshot:restored', { snapshotId, restored, errors });
    return { restored, errors, snapshotId };
  }

  /**
   * Get configuration at a specific point in time (time travel)
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {string|Date} timestamp - Point in time
   * @returns {Object|null} Configuration at that time
   */
  getConfigAtTime(dimension, key, timestamp) {
    const versions = this._getVersions(dimension, key);
    const targetTime = new Date(timestamp).getTime();

    // Find version effective at that time
    for (let i = versions.length - 1; i >= 0; i--) {
      const v = versions[i];
      const effectiveFrom = v.effectiveFrom ? new Date(v.effectiveFrom).getTime() : 0;
      const effectiveTo = v.effectiveTo ? new Date(v.effectiveTo).getTime() : Infinity;

      if (targetTime >= effectiveFrom && targetTime < effectiveTo) {
        return { ...v, queriedAt: timestamp };
      }
    }

    return null;
  }

  /**
   * Get all configurations at a specific point in time
   * @param {string|Date} timestamp - Point in time
   * @param {Object} options - Query options
   * @returns {Object} All configurations at that time
   */
  getAllConfigsAtTime(timestamp, options = {}) {
    const result = {};
    const targetTime = new Date(timestamp).getTime();

    for (const [dimensionKey, versions] of this.versions) {
      const [dimension, key] = dimensionKey.split(':');

      for (let i = versions.length - 1; i >= 0; i--) {
        const v = versions[i];
        const effectiveFrom = v.effectiveFrom ? new Date(v.effectiveFrom).getTime() : 0;
        const effectiveTo = v.effectiveTo ? new Date(v.effectiveTo).getTime() : Infinity;

        if (targetTime >= effectiveFrom && targetTime < effectiveTo) {
          if (!result[dimension]) result[dimension] = {};
          result[dimension][key] = v.config;
          break;
        }
      }
    }

    return {
      timestamp,
      configurations: result,
      queriedAt: new Date().toISOString()
    };
  }

  /**
   * Create a branch for parallel development
   * @param {string} branchName - Branch name
   * @param {Object} options - Branch options
   * @returns {Object} Branch
   */
  createBranch(branchName, options = {}) {
    if (this.branches.has(branchName)) {
      throw new Error(`Branch already exists: ${branchName}`);
    }

    const baseVersion = options.baseVersion || 'latest';
    const branch = {
      name: branchName,
      baseVersion,
      versions: new Map(), // dimension:key -> versions
      createdAt: new Date().toISOString(),
      createdBy: options.createdBy || 'system',
      description: options.description || '',
      metadata: options.metadata || {}
    };

    this.branches.set(branchName, branch);
    this.emit('branch:created', branch);
    return branch;
  }

  /**
   * Merge branch back to main
   * @param {string} branchName - Branch to merge
   * @param {Object} options - Merge options
   * @returns {Object} Merge result
   */
  mergeBranch(branchName, options = {}) {
    const branch = this.branches.get(branchName);
    if (!branch) {
      throw new Error(`Branch not found: ${branchName}`);
    }

    const merged = [];
    const conflicts = [];

    for (const [dimensionKey, branchVersions] of branch.versions) {
      const [dimension, key] = dimensionKey.split(':');
      const mainVersions = this._getVersions(dimension, key);

      for (const bv of branchVersions) {
        // Check for conflicts (same version number different content)
        const mainVersion = mainVersions.find(v => v.version === bv.version);
        if (mainVersion && mainVersion.hash !== bv.hash) {
          conflicts.push({ dimension, key, version: bv.version });
          continue;
        }

        // Add to main
        const newVersion = this.createVersion(dimension, key, bv.config, {
          ...bv,
          message: `[merge ${branchName}] ${bv.message}`,
          tags: [...(bv.tags || []), 'merged', branchName]
        });
        merged.push({ dimension, key, version: newVersion.version });
      }
    }

    this.emit('branch:merged', { branchName, merged, conflicts });
    return { merged, conflicts, branchName };
  }

  /**
   * Delete a branch
   * @param {string} branchName - Branch to delete
   */
  deleteBranch(branchName) {
    const branch = this.branches.get(branchName);
    if (!branch) return false;

    this.branches.delete(branchName);
    this.emit('branch:deleted', { branchName });
    return true;
  }

  /**
   * Compare two versions
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {number} versionA - First version
   * @param {number} versionB - Second version
   * @returns {Object} Diff result
   */
  diffVersions(dimension, key, versionA, versionB) {
    const vA = this.getVersion(dimension, key, versionA);
    const vB = this.getVersion(dimension, key, versionB);

    if (!vA || !vB) {
      throw new Error('One or both versions not found');
    }

    return this._diffObjects(vA.config, vB.config, {
      versionA: vA.version,
      versionB: vB.version
    });
  }

  /**
   * Get version history with diffs
   * @param {string} dimension - Configuration dimension
   * @param {string} key - Configuration key
   * @param {Object} options - History options
   * @returns {Object[]} History with diffs
   */
  getHistory(dimension, key, options = {}) {
    const versions = this.getVersions(dimension, key, { sort: 'desc', ...options });
    const history = [];

    for (let i = 0; i < versions.length; i++) {
      const v = versions[i];
      const entry = {
        version: v.version,
        createdAt: v.createdAt,
        createdBy: v.createdBy,
        message: v.message,
        tags: v.tags,
        status: v.status,
        hash: v.hash
      };

      if (options.includeDiffs && i < versions.length - 1) {
        entry.diff = this._diffObjects(versions[i + 1].config, v.config);
      }

      history.push(entry);
    }

    return history;
  }

  /**
   * Export version data
   */
  export() {
    return {
      versions: Array.from(this.versions.entries()).map(([k, v]) => ({ key: k, versions: v })),
      snapshots: Array.from(this.snapshots.entries()).map(([k, v]) => ({ key: k, ...v })),
      branches: Array.from(this.branches.entries()).map(([k, v]) => ({ key: k, ...v, versions: Array.from(v.versions.entries()) })),
      activationSchedules: Array.from(this.activationSchedules.entries()).map(([k, v]) => ({ key: k, ...v })),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Import version data
   */
  import(data) {
    if (data.versions) {
      for (const item of data.versions) {
        this.versions.set(item.key, item.versions);
      }
    }
    if (data.snapshots) {
      for (const item of data.snapshots) {
        this.snapshots.set(item.key, item);
      }
    }
    if (data.branches) {
      for (const item of data.branches) {
        const branch = { ...item, versions: new Map(item.versions) };
        this.branches.set(item.key, branch);
      }
    }
    if (data.activationSchedules) {
      for (const item of data.activationSchedules) {
        this.activationSchedules.set(item.key, item);
      }
    }
  }

  // Private methods

  _getVersions(dimension, key) {
    const dimensionKey = `${dimension}:${key}`;
    if (!this.versions.has(dimensionKey)) {
      this.versions.set(dimensionKey, []);
    }
    return this.versions.get(dimensionKey);
  }

  _getNextVersionNumber(versions) {
    if (versions.length === 0) return 1;
    return Math.max(...versions.map(v => v.version)) + 1;
  }

  _enforceMaxVersions(dimension, key) {
    const versions = this._getVersions(dimension, key);
    if (versions.length > this.maxVersionsPerKey) {
      // Keep active versions and most recent
      const active = versions.filter(v => v.status === 'active');
      const archived = versions.filter(v => v.status === 'archived');
      const others = versions.filter(v => v.status !== 'active' && v.status !== 'archived');

      // Sort others by version desc
      others.sort((a, b) => b.version - a.version);

      // Keep: all active + most recent others up to limit
      const toKeep = active.concat(others.slice(0, this.maxVersionsPerKey - active.length));
      const toRemove = versions.filter(v => !toKeep.includes(v));

      // Archive instead of delete for history
      for (const v of toRemove) {
        v.status = 'archived';
        v.archivedAt = new Date().toISOString();
      }
    }
  }

  _enforceMaxSnapshots() {
    if (this.snapshots.size > this.maxSnapshots) {
      // Remove oldest non-tagged snapshots
      const snapshots = Array.from(this.snapshots.values())
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

      for (const snapshot of snapshots) {
        if (this.snapshots.size <= this.maxSnapshots) break;
        if (!snapshot.tags?.includes('protected')) {
          this.snapshots.delete(snapshot.snapshotId);
        }
      }
    }
  }

  _createRollbackPoint(dimension, key, version, type = 'manual') {
    const keyId = `${dimension}:${key}`;
    if (!this.rollbackPoints.has(keyId)) {
      this.rollbackPoints.set(keyId, []);
    }

    const points = this.rollbackPoints.get(keyId);
    points.push({
      version,
      type,
      createdAt: new Date().toISOString()
    });

    // Keep last 50 rollback points
    if (points.length > 50) {
      points.shift();
    }
  }

  _hashConfig(config) {
    return crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex').substring(0, 16);
  }

  _deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  _diffObjects(objA, objB, meta = {}) {
    const diff = {
      added: {},
      removed: {},
      changed: {},
      unchanged: {}
    };

    const allKeys = new Set([...Object.keys(objA || {}), ...Object.keys(objB || {})]);

    for (const key of allKeys) {
      const valA = objA?.[key];
      const valB = objB?.[key];

      if (valA === undefined) {
        diff.added[key] = valB;
      } else if (valB === undefined) {
        diff.removed[key] = valA;
      } else if (JSON.stringify(valA) !== JSON.stringify(valB)) {
        diff.changed[key] = { from: valA, to: valB };
      } else {
        diff.unchanged[key] = valA;
      }
    }

    return { ...meta, ...diff, hasChanges: Object.keys(diff.added).length > 0 ||
      Object.keys(diff.removed).length > 0 ||
      Object.keys(diff.changed).length > 0 };
  }

  _startAutoSnapshot() {
    this.autoSnapshotTimer = setInterval(() => {
      this.createSnapshot({ tags: ['auto'], name: 'Auto snapshot' });
    }, this.autoSnapshotInterval);

    this.autoSnapshotTimer.unref();
  }

  /**
   * Get engine statistics
   */
  getStats() {
    let totalVersions = 0;
    let activeVersions = 0;

    for (const versions of this.versions.values()) {
      totalVersions += versions.length;
      activeVersions += versions.filter(v => v.status === 'active').length;
    }

    return {
      dimensions: new Set(Array.from(this.versions.keys()).map(k => k.split(':')[0])).size,
      keys: this.versions.size,
      totalVersions,
      activeVersions,
      snapshots: this.snapshots.size,
      branches: this.branches.size,
      pendingSchedules: Array.from(this.activationSchedules.values()).filter(s => s.status === 'pending').length,
      rollbackPoints: Array.from(this.rollbackPoints.values()).reduce((sum, p) => sum + p.length, 0)
    };
  }

  /**
   * Shutdown engine
   */
  shutdown() {
    if (this.autoSnapshotTimer) {
      clearInterval(this.autoSnapshotTimer);
    }
  }
}

module.exports = VersioningEngine;