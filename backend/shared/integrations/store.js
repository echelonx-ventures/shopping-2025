/**
 * Integration store: providers configured in Admin > Integrations, kept in the
 * `integrations` table (migration 006). Secret fields are encrypted (secrets.js).
 *
 * Services read active providers with getActive()/getActiveOne() at runtime, so a
 * change in the admin portal takes effect within CACHE_TTL_MS without a redeploy.
 * Each service passes its own environment-variable fallback for installs that
 * still configure a provider through env vars.
 */
const { CATEGORIES, getCategory, getProviderDef, isSecretField } = require('./catalog');
const { encrypt, decrypt, describeSecret } = require('./secrets');

const CACHE_TTL_MS = 30 * 1000;
const cache = new Map(); // category -> { at, rows }

class IntegrationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const parseConfig = (row) => {
  try {
    return JSON.parse(row.config_json || '{}');
  } catch {
    return {};
  }
};

// Stored config -> plain values (secrets decrypted). For server-side use only.
function decryptConfig(def, stored) {
  const out = {};
  for (const field of def.fields) {
    const value = stored[field.key];
    if (value === undefined || value === null || value === '') continue;
    if (isSecretField(field)) {
      try {
        out[field.key] = decrypt(value);
      } catch {
        // Unreadable (encryption key changed): treat as not set
      }
    } else {
      out[field.key] = value;
    }
  }
  return out;
}

const missingRequired = (def, values) => def.fields
  .filter((f) => f.required && (values[f.key] === undefined || values[f.key] === null || values[f.key] === ''))
  .map((f) => f.label);

function coerceValue(field, raw) {
  if (raw === undefined || raw === null) return raw;
  switch (field.type) {
    case 'number': {
      if (raw === '') return null;
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new IntegrationError(`${field.label} must be a number`);
      return n;
    }
    case 'boolean':
      return raw === true || raw === 'true' || raw === 1 || raw === '1';
    case 'select': {
      const value = String(raw);
      if (value && !field.options.some((o) => o.value === value)) {
        throw new IntegrationError(`${field.label} has an invalid value`);
      }
      return value;
    }
    case 'url': {
      const value = String(raw).trim();
      if (value && !/^https?:\/\/\S+$/i.test(value)) throw new IntegrationError(`${field.label} must be an http(s) URL`);
      return value;
    }
    case 'email': {
      const value = String(raw).trim();
      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new IntegrationError(`${field.label} must be an email address`);
      return value;
    }
    default:
      return String(raw).trim();
  }
}

// ---------------------------------------------------------------------------
// Admin operations
// ---------------------------------------------------------------------------

/** All configured providers, secrets replaced by { set, hint }. Safe to send to the admin UI. */
async function listForAdmin(db) {
  const rows = await db.queryAll('SELECT * FROM integrations ORDER BY category, provider');
  return rows.map((row) => {
    const def = getProviderDef(row.category, row.provider);
    const stored = parseConfig(row);
    const values = {};
    const secrets = {};
    if (def) {
      for (const field of def.fields) {
        if (isSecretField(field)) secrets[field.key] = describeSecret(stored[field.key]);
        else if (stored[field.key] !== undefined) values[field.key] = stored[field.key];
      }
    }
    const plain = def ? decryptConfig(def, stored) : {};
    return {
      category: row.category,
      provider: row.provider,
      enabled: !!row.enabled,
      is_default: !!row.is_default,
      values,
      secrets,
      missing: def ? missingRequired(def, plain) : [],
      known: !!def,
      updated_at: row.updated_at,
    };
  });
}

/**
 * Create or update a provider's settings.
 * values: field values. For secret fields, a non-empty string replaces the stored
 * secret, an omitted/empty value keeps it, and null clears it.
 */
async function saveProvider(db, { category, provider, values = {}, enabled, userId }) {
  const def = getProviderDef(category, provider);
  if (!def) throw new IntegrationError('Unknown provider', 404);
  const categoryDef = getCategory(category);

  const existing = await db.queryOne('SELECT * FROM integrations WHERE category = ? AND provider = ?', [category, provider]);
  const stored = existing ? parseConfig(existing) : {};
  const next = {};

  for (const field of def.fields) {
    const incoming = values[field.key];
    if (isSecretField(field)) {
      if (incoming === null) continue; // clear
      if (incoming === undefined || incoming === '') {
        if (stored[field.key]) next[field.key] = stored[field.key]; // keep
      } else {
        next[field.key] = encrypt(String(incoming).trim());
      }
    } else {
      const value = incoming === undefined ? stored[field.key] ?? field.default : coerceValue(field, incoming);
      if (value !== undefined && value !== null && value !== '') next[field.key] = value;
    }
  }

  const willEnable = enabled === undefined ? !!(existing && existing.enabled) : !!enabled;
  if (willEnable) {
    const missing = missingRequired(def, decryptConfig(def, next));
    if (missing.length) {
      throw new IntegrationError(`Fill in ${missing.join(', ')} before turning ${def.name} on`);
    }
  }

  await db.query(
    `INSERT INTO integrations (category, provider, enabled, config_json, updated_by)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), config_json = VALUES(config_json), updated_by = VALUES(updated_by)`,
    [category, provider, willEnable, JSON.stringify(next), userId || null]
  );

  if (willEnable && categoryDef.mode === 'single') {
    // Only one active provider in a single-provider category
    await db.query('UPDATE integrations SET enabled = FALSE, is_default = FALSE WHERE category = ? AND provider <> ?', [category, provider]);
    await db.query('UPDATE integrations SET is_default = TRUE WHERE category = ? AND provider = ?', [category, provider]);
  }
  if (willEnable && categoryDef.mode === 'multiple') {
    // The first active provider in a category becomes its default
    const current = await db.queryOne('SELECT provider FROM integrations WHERE category = ? AND enabled = TRUE AND is_default = TRUE', [category]);
    if (!current) {
      await db.query('UPDATE integrations SET is_default = TRUE WHERE category = ? AND provider = ?', [category, provider]);
    }
  }
  if (!willEnable) {
    await db.query('UPDATE integrations SET is_default = FALSE WHERE category = ? AND provider = ?', [category, provider]);
  }
  cache.delete(category);
}

async function setDefault(db, category, provider) {
  const row = await db.queryOne('SELECT enabled FROM integrations WHERE category = ? AND provider = ?', [category, provider]);
  if (!row) throw new IntegrationError('Provider is not configured', 404);
  if (!row.enabled) throw new IntegrationError('Turn the provider on before making it the default');
  await db.query('UPDATE integrations SET is_default = (provider = ?) WHERE category = ?', [provider, category]);
  cache.delete(category);
}

async function removeProvider(db, category, provider) {
  await db.query('DELETE FROM integrations WHERE category = ? AND provider = ?', [category, provider]);
  cache.delete(category);
}

// ---------------------------------------------------------------------------
// Runtime (services)
// ---------------------------------------------------------------------------

/**
 * Active providers in a category with decrypted settings:
 *   [{ provider, isDefault, config }]
 * envFallback: optional function returning the same shape from environment
 * variables; used only when nothing is active in the admin portal.
 */
async function getActive(db, category, { envFallback } = {}) {
  const hit = cache.get(category);
  let rows;
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    rows = hit.rows;
  } else {
    try {
      rows = await db.queryAll(
        'SELECT provider, is_default, config_json FROM integrations WHERE category = ? AND enabled = TRUE ORDER BY is_default DESC, provider',
        [category]
      );
    } catch (error) {
      // Table missing (not migrated yet) or DB hiccup: fall back to env config
      console.error(`[integrations] Could not read ${category} providers:`, error.message);
      rows = [];
    }
    cache.set(category, { at: Date.now(), rows });
  }

  const active = rows
    .map((row) => {
      const def = getProviderDef(category, row.provider);
      if (!def) return null;
      const config = decryptConfig(def, parseConfig(row));
      if (missingRequired(def, config).length) return null;
      return { provider: row.provider, isDefault: !!row.is_default, config };
    })
    .filter(Boolean);

  if (active.length === 0 && typeof envFallback === 'function') {
    return (envFallback() || []).filter((p) => p && p.config);
  }
  return active;
}

/** The single active provider of a 'single' category (or the default of a 'multiple' one). */
async function getActiveOne(db, category, options) {
  const active = await getActive(db, category, options);
  return active.find((p) => p.isDefault) || active[0] || null;
}

/** Storefront-safe view: active providers per category, public fields only. */
async function getPublicView(db) {
  const view = {};
  for (const category of CATEGORIES) {
    const active = await getActive(db, category.id);
    view[category.id] = active.map(({ provider, isDefault, config }) => {
      const def = getProviderDef(category.id, provider);
      const publicConfig = {};
      def.fields.filter((f) => f.public && !isSecretField(f)).forEach((f) => {
        if (config[f.key] !== undefined) publicConfig[f.key] = config[f.key];
      });
      return { provider, name: def.name, isDefault, config: publicConfig };
    });
  }
  return view;
}

function clearCache() {
  cache.clear();
}

module.exports = {
  IntegrationError,
  listForAdmin,
  saveProvider,
  setDefault,
  removeProvider,
  getActive,
  getActiveOne,
  getPublicView,
  clearCache,
  CACHE_TTL_MS,
};
