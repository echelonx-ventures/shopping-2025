#!/usr/bin/env node

/**
 * Migration Runner for E-Commerce Platform
 *
 * Reads all .sql files from database/migrations/ sorted by filename,
 * tracks which migrations have been applied, and runs only new ones.
 * Handles DELIMITER statements for triggers, functions, and procedures.
 *
 * Environment variables:
 *   DB_HOST     (default: localhost)
 *   DB_PORT     (default: 3306)
 *   DB_USER     (default: root)
 *   DB_PASSWORD (default: '')
 *   DB_NAME     (required)
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const MIGRATIONS_DIR = path.resolve(__dirname, 'migrations');
const MIGRATION_TABLE = 'migrations';

function getDbConfig() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME;

  if (!database) {
    console.error('ERROR: DB_NAME environment variable is required.');
    process.exit(1);
  }

  return { host, port, user, password, database };
}

// ---------------------------------------------------------------------------
// SQL Parsing (handles DELIMITER changes for triggers/functions)
// ---------------------------------------------------------------------------

/**
 * Split a SQL string into individual statements, respecting DELIMITER directives
 * used in trigger/function/procedure definitions.
 */
function splitStatements(sql) {
  const lines = sql.split('\n');
  const statements = [];
  let currentStmt = [];
  let delimiter = ';';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Track DELIMITER changes
    const delimMatch = line.match(/^DELIMITER\s+(\S+)\s*/i);
    if (delimMatch) {
      // Flush current statement before changing delimiter
      const stmt = currentStmt.join('\n').trim();
      if (stmt.length > 0) {
        statements.push(stmt);
        currentStmt = [];
      }
      delimiter = delimMatch[1];
      continue;
    }

    // Check if line ends with the current delimiter
    if (delimiter === ';') {
      // For ';' delimiter, add the line and check if it ends with ';'
      currentStmt.push(rawLine);
      if (line.endsWith(';')) {
        const stmt = currentStmt.join('\n').trim();
        if (stmt.length > 0) {
          statements.push(stmt);
        }
        currentStmt = [];
      }
    } else {
      // Custom delimiter ($$ typically)
      if (line.endsWith(delimiter)) {
        // Replace the delimiter with nothing, add line and flush
        // Remove trailing delimiter
        const cleanedLine = line.slice(0, -delimiter.length);
        currentStmt.push(cleanedLine);
        const stmt = currentStmt.join('\n').trim();
        if (stmt.length > 0) {
          statements.push(stmt);
        }
        currentStmt = [];
        delimiter = ';'; // Reset to default
      } else {
        currentStmt.push(rawLine);
      }
    }
  }

  // Flush any remaining
  const remaining = currentStmt.join('\n').trim();
  if (remaining.length > 0) {
    statements.push(remaining);
  }

  // Drop full-line "--" comments from each statement, then drop statements that
  // were only comments. (Filtering on "starts with --" used to discard every
  // statement preceded by a comment line, e.g. "-- 1. Users\nCREATE TABLE ...",
  // so 001_initial.sql created nothing yet was recorded as applied.)
  return statements
    .map((s) => s
      .split('\n')
      .filter((l) => !/^\s*--/.test(l))
      .join('\n')
      .trim())
    .filter((s) => s.length > 0);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    console.error(`ERROR: Migrations directory not found: ${MIGRATIONS_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.log('No migration files found.');
    process.exit(0);
  }

  return files;
}

function readMigrationFile(filename) {
  const filePath = path.join(MIGRATIONS_DIR, filename);
  return fs.readFileSync(filePath, 'utf-8');
}

// ---------------------------------------------------------------------------
// Database operations
// ---------------------------------------------------------------------------

async function ensureMigrationTable(conn) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS \`${MIGRATION_TABLE}\` (
      id INT AUTO_INCREMENT PRIMARY KEY,
      migration_name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getAppliedMigrations(conn) {
  const [rows] = await conn.execute(
    `SELECT migration_name FROM \`${MIGRATION_TABLE}\``
  );
  return new Set(rows.map((r) => r.migration_name));
}

/**
 * Apply a single migration file inside a transaction.
 * Parses the SQL with DELIMITER awareness and runs each statement.
 */
async function applyMigration(conn, filename) {
  const rawSql = readMigrationFile(filename);
  const statements = splitStatements(rawSql);

  console.log(`Applying migration: ${filename} (${statements.length} statements)`);

  try {
    await conn.beginTransaction();

    for (const stmt of statements) {
      // Skip transaction control statements (START TRANSACTION, COMMIT)
      const clean = stmt.trim();
      if (/^START\s+TRANSACTION/i.test(clean) || /^COMMIT\b/i.test(clean)) {
        continue;
      }
      try {
        await conn.query(stmt);
      } catch (err) {
        // If a trigger/function already exists error, that's okay
        if (err.errno === 1359 || err.errno === 1304) {
          console.log(`  Info: ${err.message}`);
          continue;
        }
        throw err;
      }
    }

    // Record the migration
    await conn.execute(
      `INSERT INTO \`${MIGRATION_TABLE}\` (migration_name) VALUES (?)`,
      [filename]
    );

    await conn.commit();
    console.log(`  ✓ ${filename} applied successfully.`);
  } catch (err) {
    await conn.rollback();
    console.error(`  ✗ ${filename} FAILED:`);
    console.error(`    ${err.message}`);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const dbConfig = getDbConfig();
  const migrationFiles = getMigrationFiles();

  let conn;
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log(`Connected to MySQL at ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);

    await ensureMigrationTable(conn);
    const applied = await getAppliedMigrations(conn);

    const pending = migrationFiles.filter((f) => !applied.has(f));

    if (pending.length === 0) {
      console.log('All migrations are already applied. Nothing to do.');
      return;
    }

    console.log(`Found ${pending.length} pending migration(s):`);
    pending.forEach((f) => console.log(`  - ${f}`));
    console.log('');

    for (const file of pending) {
      await applyMigration(conn, file);
    }

    console.log('\nAll migrations applied successfully.');
  } catch (err) {
    console.error(`\nMigration run failed: ${err.message}`);
    process.exit(1);
  } finally {
    if (conn) {
      try {
        await conn.end();
      } catch (_) {
        // ignore close errors
      }
    }
  }
}

main();