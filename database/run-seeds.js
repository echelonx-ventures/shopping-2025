#!/usr/bin/env node

/**
 * Seed Data Runner for E-Commerce Platform
 *
 * Runs database/seeds/sample-data.sql and inserts additional sample data
 * with generated UUIDs for users, categories, and products.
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
const crypto = require('crypto');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const SEEDS_FILE = path.resolve(__dirname, 'seeds', 'sample-data.sql');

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

/** Generate a UUID v4 string. */
function uuid() {
  return crypto.randomUUID();
}

/** Format a date as YYYY-MM-DD. */
function today() {
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Additional seed data
// ---------------------------------------------------------------------------

const additionalSeeds = [
  // -- 5 sample users (admin@example.com, seller1@example.com, customer1-3@example.com)
  `INSERT IGNORE INTO users (email, password_hash, first_name, last_name, phone, user_type, email_verified) VALUES
    ('admin@example.com', '$2a$10$xVqYLWGhL9FpPmTzQjKvYO5EgFJmkDd5Q5b5c5d5e5f5g5h5i5j5k', 'Admin', 'User', '+1000000001', 'admin', TRUE),
    ('seller1@example.com', '$2a$10$xVqYLWGhL9FpPmTzQjKvYO5EgFJmkDd5Q5b5c5d5e5f5g5h5i5j5k', 'Tech', 'Seller', '+1000000002', 'seller', TRUE),
    ('customer1@example.com', '$2a$10$xVqYLWGhL9FpPmTzQjKvYO5EgFJmkDd5Q5b5c5d5e5f5g5h5i5j5k', 'Alice', 'Johnson', '+1000000003', 'customer', TRUE),
    ('customer2@example.com', '$2a$10$xVqYLWGhL9FpPmTzQjKvYO5EgFJmkDd5Q5b5c5d5e5f5g5h5i5j5k', 'Bob', 'Williams', '+1000000004', 'customer', TRUE),
    ('customer3@example.com', '$2a$10$xVqYLWGhL9FpPmTzQjKvYO5EgFJmkDd5Q5b5c5d5e5f5g5h5i5j5k', 'Carol', 'Brown', '+1000000005', 'customer', TRUE)`,

  // -- 3 sample categories
  `INSERT IGNORE INTO categories (name, slug, description, level) VALUES
    ('Electronics', 'electronics', 'Electronic devices and accessories', 0),
    ('Home & Garden', 'home-garden', 'Home improvement and decor', 0),
    ('Clothing', 'clothing', 'Apparel for all ages', 0)`,

  // -- 10 sample products (electronics, home, clothing categories)
  // Get category IDs from the inserted categories
  `INSERT IGNORE INTO products (name, slug, description, price, stock_quantity, category_id, is_active, is_featured) VALUES
    ('Wireless Bluetooth Headphones', 'wireless-bluetooth-headphones', 'Noise-cancelling over-ear headphones with 30hr battery', 149.99, 100, (SELECT cat_id FROM categories WHERE slug = 'electronics'), TRUE, TRUE),
    ('Smart LED TV 55"', 'smart-led-tv-55', 'Ultra HD 4K Smart TV with HDR support', 599.99, 30, (SELECT cat_id FROM categories WHERE slug = 'electronics'), TRUE, TRUE),
    ('Portable Power Bank 20000mAh', 'portable-power-bank', 'High-capacity fast-charging power bank', 39.99, 200, (SELECT cat_id FROM categories WHERE slug = 'electronics'), TRUE, FALSE),
    ('Mechanical Gaming Keyboard', 'mechanical-gaming-keyboard', 'RGB backlit mechanical keyboard with Cherry MX switches', 89.99, 75, (SELECT cat_id FROM categories WHERE slug = 'electronics'), TRUE, FALSE),
    ('Ergonomic Office Chair', 'ergonomic-office-chair', 'Adjustable lumbar support mesh office chair', 249.99, 40, (SELECT cat_id FROM categories WHERE slug = 'home-garden'), TRUE, TRUE),
    ('Stainless Steel Water Bottle', 'stainless-water-bottle', 'Insulated 32oz reusable water bottle', 24.99, 500, (SELECT cat_id FROM categories WHERE slug = 'home-garden'), TRUE, FALSE),
    ('Memory Foam Pillow Set', 'memory-foam-pillow-set', 'Set of 2 premium cooling memory foam pillows', 59.99, 80, (SELECT cat_id FROM categories WHERE slug = 'home-garden'), TRUE, FALSE),
    ('Men''s Casual Jacket', 'mens-casual-jacket', 'Water-resistant lightweight bomber jacket', 79.99, 60, (SELECT cat_id FROM categories WHERE slug = 'clothing'), TRUE, TRUE),
    ('Women''s Running Shoes', 'womens-running-shoes', 'Breathable cushioned running shoes', 109.99, 45, (SELECT cat_id FROM categories WHERE slug = 'clothing'), TRUE, TRUE),
    ('Organic Cotton T-Shirt', 'organic-cotton-tshirt', 'Soft organic cotton crew neck t-shirt', 29.99, 150, (SELECT cat_id FROM categories WHERE slug = 'clothing'), TRUE, FALSE)`,

  // -- Associate a seller with the products (assuming seller_id from the seeds file)
  `UPDATE products SET seller_id = (SELECT user_id FROM users WHERE email = 'seller1@example.com') WHERE seller_id IS NULL`
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const dbConfig = getDbConfig();

  let conn;
  try {
    conn = await mysql.createConnection(dbConfig);
    console.log(`Connected to MySQL at ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);

    // ---------------------------------------------------------------
    // Step 1: Run the sample-data.sql file
    // ---------------------------------------------------------------
    if (!fs.existsSync(SEEDS_FILE)) {
      console.warn(`Warning: Seeds file not found: ${SEEDS_FILE}`);
    } else {
      const seedSql = fs.readFileSync(SEEDS_FILE, 'utf-8');
      // Remove the USE statement so we don't re-select database
      const cleanedSql = seedSql.replace(/^USE\s+.+?;\s*/i, '');
      const statements = cleanedSql
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith('--'));

      console.log('Running sample-data.sql...');
      for (const stmt of statements) {
        try {
          await conn.execute(stmt);
        } catch (err) {
          // Ignore duplicate / already-existing errors for seed data
          if (err.errno === 1062 || err.errno === 1451) {
            console.log(`  Skipped (already exists): ${stmt.slice(0, 80)}...`);
          } else {
            throw err;
          }
        }
      }
      console.log('  ✓ sample-data.sql completed.');
    }

    // ---------------------------------------------------------------
    // Step 2: Run additional seed data
    // ---------------------------------------------------------------
    console.log('\nInserting additional seed data...');
    for (const stmt of additionalSeeds) {
      try {
        await conn.execute(stmt);
      } catch (err) {
        if (err.errno === 1062 || err.errno === 1451) {
          console.log(`  Skipped (already exists): ${stmt.slice(0, 80)}...`);
        } else {
          throw err;
        }
      }
    }
    console.log('  ✓ Additional seed data completed.');

    console.log('\nAll seed data applied successfully.');
  } catch (err) {
    console.error(`\nSeed run failed: ${err.message}`);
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