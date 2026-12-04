-- NOT APPLIED. Moved out of database/migrations/ (was 004_provider_tables.sql).
-- This is an alternative provider-table design that conflicts with
-- migrations/003_provider_configs.sql: both create `provider_configs` with
-- different columns, and 003's design is the one admin-config-service queries.
-- Nothing in the code uses provider_types / provider_secrets / provider_usage_logs.
-- To adopt it, write a new migration that renames or migrates 003's table first.

-- Migration 003: Provider tables for external integrations
-- Tables for provider types, configurations, and encrypted secrets

START TRANSACTION;

-- =====================================================
-- 1. Provider Types Table
-- Defines the categories/types of external providers
-- =====================================================
CREATE TABLE provider_types (
    type_id INT AUTO_INCREMENT PRIMARY KEY,
    type_code VARCHAR(50) NOT NULL UNIQUE,           -- e.g., 'payment', 'shipping', 'email', 'sms', 'storage', 'analytics', 'auth'
    type_name VARCHAR(100) NOT NULL,                 -- Human-readable name
    description TEXT,
    config_schema JSON,                               -- JSON schema for provider configuration
    secret_schema JSON,                               -- JSON schema for required secrets
    is_active BOOLEAN DEFAULT TRUE,
    is_system BOOLEAN DEFAULT FALSE,                  -- System providers cannot be deleted
    sort_order INT DEFAULT 0,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    INDEX idx_type_code (type_code),
    INDEX idx_is_active (is_active)
);

-- =====================================================
-- 2. Provider Configs Table
-- Stores configuration for each provider instance
-- =====================================================
CREATE TABLE provider_configs (
    config_id INT AUTO_INCREMENT PRIMARY KEY,
    type_id INT NOT NULL,                             -- Links to provider_types
    provider_code VARCHAR(100) NOT NULL,              -- Unique code for this provider instance, e.g., 'stripe', 'sendgrid', 'aws_s3'
    provider_name VARCHAR(255) NOT NULL,              -- Human-readable name
    description TEXT,
    config_data JSON,                                 -- Provider-specific configuration (non-sensitive)
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,                 -- Default provider for this type
    priority INT DEFAULT 0,                           -- For fallback ordering
    environment ENUM('development', 'staging', 'production', 'all') DEFAULT 'all',
    supported_countries JSON,                         -- Array of ISO country codes this provider supports
    supported_currencies JSON,                        -- Array of ISO currency codes this provider supports
    webhook_url VARCHAR(500),                         -- Webhook endpoint for this provider
    webhook_secret_hash VARCHAR(255),                 -- Hashed webhook secret for verification
    rate_limit_requests INT DEFAULT 1000,             -- Requests per minute
    rate_limit_window_seconds INT DEFAULT 60,
    timeout_ms INT DEFAULT 30000,                     -- Request timeout in milliseconds
    retry_attempts INT DEFAULT 3,
    retry_delay_ms INT DEFAULT 1000,
    health_check_url VARCHAR(500),                    -- URL to check provider health
    health_check_interval_seconds INT DEFAULT 300,
    last_health_check TIMESTAMP NULL,
    health_status ENUM('healthy', 'degraded', 'unhealthy', 'unknown') DEFAULT 'unknown',
    error_count INT DEFAULT 0,                        -- Consecutive error count
    last_error TEXT,
    last_error_at TIMESTAMP NULL,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (type_id) REFERENCES provider_types(type_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE KEY unique_type_provider (type_id, provider_code),
    INDEX idx_type_id (type_id),
    INDEX idx_provider_code (provider_code),
    INDEX idx_is_active (is_active),
    INDEX idx_is_default (is_default),
    INDEX idx_environment (environment),
    INDEX idx_health_status (health_status)
);

-- =====================================================
-- 3. Provider Secrets Table
-- Stores encrypted sensitive credentials for each provider
-- =====================================================
CREATE TABLE provider_secrets (
    secret_id INT AUTO_INCREMENT PRIMARY KEY,
    config_id INT NOT NULL,                           -- Links to provider_configs
    secret_key VARCHAR(100) NOT NULL,                 -- Key name, e.g., 'api_key', 'secret_key', 'webhook_secret', 'client_id', 'client_secret'
    secret_value TEXT NOT NULL,                       -- Encrypted value (encrypted at application layer)
    encryption_method ENUM('aes-256-gcm', 'aes-256-cbc', 'none') DEFAULT 'aes-256-gcm',
    iv VARCHAR(64),                                   -- Initialization vector for encryption
    auth_tag VARCHAR(64),                             -- Authentication tag for GCM mode
    description TEXT,
    is_required BOOLEAN DEFAULT TRUE,                 -- Whether this secret is required for the provider to function
    is_active BOOLEAN DEFAULT TRUE,
    rotation_enabled BOOLEAN DEFAULT FALSE,           -- Whether automatic rotation is enabled
    rotation_interval_days INT DEFAULT 90,            -- Days between rotations
    last_rotated_at TIMESTAMP NULL,
    next_rotation_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL,                        -- Secret expiration date
    last_accessed_at TIMESTAMP NULL,
    access_count INT DEFAULT 0,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (config_id) REFERENCES provider_configs(config_id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE KEY unique_config_secret (config_id, secret_key),
    INDEX idx_config_id (config_id),
    INDEX idx_secret_key (secret_key),
    INDEX idx_is_active (is_active),
    INDEX idx_expires_at (expires_at),
    INDEX idx_next_rotation_at (next_rotation_at)
);

-- =====================================================
-- 4. Provider Usage Logs Table (Optional - for monitoring)
-- Tracks API calls and usage for each provider
-- =====================================================
CREATE TABLE provider_usage_logs (
    log_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    config_id INT NOT NULL,
    endpoint VARCHAR(255),                            -- API endpoint called
    method VARCHAR(10),                               -- HTTP method
    request_id VARCHAR(100),                          -- Correlation ID
    status_code INT,                                  -- HTTP response status
    response_time_ms INT,                             -- Response time in milliseconds
    request_size_bytes INT,                           -- Request payload size
    response_size_bytes INT,                          -- Response payload size
    error_message TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (config_id) REFERENCES provider_configs(config_id) ON DELETE CASCADE,
    INDEX idx_config_id (config_id),
    INDEX idx_created_at (created_at),
    INDEX idx_status_code (status_code),
    INDEX idx_request_id (request_id)
);

-- =====================================================
-- Insert Default Provider Types
-- =====================================================
INSERT IGNORE INTO provider_types (type_code, type_name, description, config_schema, secret_schema, is_system, sort_order, created_by) VALUES
-- Payment Providers
('payment', 'Payment Gateway', 'Payment processing providers (Stripe, PayPal, etc.)',
 '{"type": "object", "properties": {"mode": {"type": "string", "enum": ["live", "test"]}, "capture_method": {"type": "string", "enum": ["automatic", "manual"]}, "supported_payment_methods": {"type": "array", "items": {"type": "string"}}}}',
 '{"type": "object", "required": ["api_key", "secret_key"], "properties": {"api_key": {"type": "string", "description": "Publishable/public API key"}, "secret_key": {"type": "string", "description": "Secret API key"}, "webhook_secret": {"type": "string", "description": "Webhook signing secret"}, "client_id": {"type": "string", "description": "OAuth client ID (for PayPal)"}, "client_secret": {"type": "string", "description": "OAuth client secret (for PayPal)"}}}',
 TRUE, 10, 1),

-- Shipping Providers
('shipping', 'Shipping Carrier', 'Shipping and logistics providers (FedEx, UPS, DHL, etc.)',
 '{"type": "object", "properties": {"account_number": {"type": "string"}, "meter_number": {"type": "string"}, "origin_address": {"type": "object"}, "default_package_type": {"type": "string"}, "label_format": {"type": "string", "enum": ["PDF", "PNG", "ZPL"]}, "test_mode": {"type": "boolean"}}}',
 '{"type": "object", "required": ["api_key", "secret_key"], "properties": {"api_key": {"type": "string", "description": "API key/access key"}, "secret_key": {"type": "string", "description": "Secret key/password"}, "account_number": {"type": "string", "description": "Carrier account number"}}}',
 TRUE, 20, 1),

-- Email Providers
('email', 'Email Service', 'Transactional email providers (SendGrid, Mailgun, SES, etc.)',
 '{"type": "object", "properties": {"from_email": {"type": "string", "format": "email"}, "from_name": {"type": "string"}, "track_opens": {"type": "boolean"}, "track_clicks": {"type": "boolean"}, "enable_templating": {"type": "boolean"}}}',
 '{"type": "object", "required": ["api_key"], "properties": {"api_key": {"type": "string", "description": "API key for authentication"}, "secret_key": {"type": "string", "description": "Secret key (if required)"}, "domain": {"type": "string", "description": "Verified sending domain"}, "webhook_secret": {"type": "string", "description": "Webhook verification secret"}}}',
 TRUE, 30, 1),

-- SMS Providers
('sms', 'SMS Service', 'SMS/messaging providers (Twilio, Plivo, Vonage, etc.)',
 '{"type": "object", "properties": {"from_number": {"type": "string"}, "messaging_service_sid": {"type": "string"}, "enable_delivery_receipts": {"type": "boolean"}, "default_country_code": {"type": "string"}}}',
 '{"type": "object", "required": ["account_sid", "auth_token"], "properties": {"account_sid": {"type": "string", "description": "Account SID/identifier"}, "auth_token": {"type": "string", "description": "Auth token/secret"}, "api_key": {"type": "string", "description": "API key (if used)"}, "api_secret": {"type": "string", "description": "API secret (if used)"}, "webhook_secret": {"type": "string", "description": "Webhook verification secret"}}}',
 TRUE, 40, 1),

-- Storage Providers
('storage', 'Cloud Storage', 'File/object storage providers (AWS S3, Google Cloud Storage, Azure Blob, etc.)',
 '{"type": "object", "properties": {"bucket_name": {"type": "string"}, "region": {"type": "string"}, "endpoint_url": {"type": "string"}, "acl": {"type": "string", "enum": ["private", "public-read", "public-read-write"]}, "cdn_url": {"type": "string"}, "force_path_style": {"type": "boolean"}}}',
 '{"type": "object", "required": ["access_key", "secret_key"], "properties": {"access_key": {"type": "string", "description": "Access key ID"}, "secret_key": {"type": "string", "description": "Secret access key"}, "session_token": {"type": "string", "description": "Session token (for temporary credentials)"}}}',
 TRUE, 50, 1),

-- Analytics Providers
('analytics', 'Analytics', 'Analytics and tracking providers (Google Analytics, Mixpanel, Amplitude, etc.)',
 '{"type": "object", "properties": {"measurement_id": {"type": "string"}, "api_host": {"type": "string"}, "batch_size": {"type": "integer"}, "flush_interval_ms": {"type": "integer"}, "anonymize_ip": {"type": "boolean"}}}',
 '{"type": "object", "required": ["api_key"], "properties": {"api_key": {"type": "string", "description": "API key/measurement ID"}, "secret_key": {"type": "string", "description": "Secret key (if required)"}, "project_token": {"type": "string", "description": "Project token (for Mixpanel/Amplitude)"}}}',
 TRUE, 60, 1),

-- Authentication Providers
('auth', 'Authentication', 'Identity providers (Auth0, Firebase Auth, AWS Cognito, Keycloak, etc.)',
 '{"type": "object", "properties": {"domain": {"type": "string"}, "client_id": {"type": "string"}, "audience": {"type": "string"}, "scope": {"type": "string"}, "callback_url": {"type": "string"}, "logout_url": {"type": "string"}}}',
 '{"type": "object", "required": ["client_secret"], "properties": {"client_secret": {"type": "string", "description": "Client secret"}, "client_id": {"type": "string", "description": "Client ID (public)"}, "signing_key": {"type": "string", "description": "JWT signing key"}, "management_api_token": {"type": "string", "description": "Management API token"}}}',
 TRUE, 70, 1),

-- Push Notification Providers
('push', 'Push Notifications', 'Push notification providers (Firebase FCM, OneSignal, Pusher, etc.)',
 '{"type": "object", "properties": {"project_id": {"type": "string"}, "app_id": {"type": "string"}, "default_topic": {"type": "string"}}}',
 '{"type": "object", "required": ["server_key"], "properties": {"server_key": {"type": "string", "description": "Server key/legacy key"}, "api_key": {"type": "string", "description": "API key (for OneSignal/Pusher)"}, "auth_key": {"type": "string", "description": "Authentication key (for APNs)"}, "key_id": {"type": "string", "description": "Key ID (for APNs)"}, "team_id": {"type": "string", "description": "Team ID (for APNs)"}, "bundle_id": {"type": "string", "description": "Bundle ID (for APNs)"}}}',
 TRUE, 80, 1),

-- Search Providers
('search', 'Search Engine', 'Search providers (Algolia, Elasticsearch, Meilisearch, Typesense, etc.)',
 '{"type": "object", "properties": {"index_name": {"type": "string"}, "host": {"type": "string"}, "api_version": {"type": "string"}}}',
 '{"type": "object", "required": ["api_key"], "properties": {"api_key": {"type": "string", "description": "Search API key"}, "admin_api_key": {"type": "string", "description": "Admin API key"}, "secret_key": {"type": "string", "description": "Secret key (if required)"}}}',
 TRUE, 90, 1),

-- Cache Providers
('cache', 'Cache', 'Cache providers (Redis, Memcached, etc.)',
 '{"type": "object", "properties": {"host": {"type": "string"}, "port": {"type": "integer"}, "db": {"type": "integer"}, "key_prefix": {"type": "string"}, "tls": {"type": "boolean"}, "cluster_mode": {"type": "boolean"}}}',
 '{"type": "object", "properties": {"password": {"type": "string", "description": "Cache password"}, "username": {"type": "string", "description": "Username (for Redis ACL)"}, "sentinel_master": {"type": "string", "description": "Sentinel master name"}}}',
 TRUE, 100, 1),

-- Queue/Message Broker Providers
('queue', 'Message Queue', 'Message queue providers (RabbitMQ, Kafka, SQS, Redis Streams, etc.)',
 '{"type": "object", "properties": {"host": {"type": "string"}, "port": {"type": "integer"}, "vhost": {"type": "string"}, "exchange": {"type": "string"}, "queue_prefix": {"type": "string"}}}',
 '{"type": "object", "required": ["username", "password"], "properties": {"username": {"type": "string", "description": "Username"}, "password": {"type": "string", "description": "Password"}, "access_key": {"type": "string", "description": "Access key (for SQS)"}, "secret_key": {"type": "string", "description": "Secret key (for SQS)"}, "region": {"type": "string", "description": "Region (for SQS/Kafka)"}}}',
 TRUE, 110, 1),

-- CDN Providers
('cdn', 'Content Delivery Network', 'CDN providers (Cloudflare, CloudFront, Fastly, etc.)',
 '{"type": "object", "properties": {"zone_id": {"type": "string"}, "domain": {"type": "string"}, "cache_ttl": {"type": "integer"}}}',
 '{"type": "object", "required": ["api_token"], "properties": {"api_token": {"type": "string", "description": "API token"}, "api_key": {"type": "string", "description": "API key (legacy)"}, "email": {"type": "string", "description": "Account email (for Cloudflare)"}, "account_id": {"type": "string", "description": "Account ID"}}}',
 TRUE, 120, 1);

-- =====================================================
-- Insert Default Provider Configurations (Examples)
-- =====================================================

-- Stripe Payment Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'stripe', 'Stripe', 'Stripe payment processing',
       '{"mode": "test", "capture_method": "automatic", "supported_payment_methods": ["card", "ach", "sepa_debit"]}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'payment';

-- SendGrid Email Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'sendgrid', 'SendGrid', 'SendGrid transactional email',
       '{"from_email": "noreply@example.com", "from_name": "E-Commerce Platform", "track_opens": true, "track_clicks": true, "enable_templating": true}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'email';

-- Twilio SMS Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'twilio', 'Twilio', 'Twilio SMS messaging',
       '{"from_number": "+15551234567", "enable_delivery_receipts": true, "default_country_code": "US"}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'sms';

-- AWS S3 Storage Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'aws_s3', 'AWS S3', 'Amazon S3 object storage',
       '{"bucket_name": "ecommerce-assets", "region": "us-east-1", "acl": "private", "force_path_style": false}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'storage';

-- Google Analytics Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'ga4', 'Google Analytics 4', 'Google Analytics 4 tracking',
       '{"measurement_id": "G-XXXXXXXXXX", "anonymize_ip": true}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'analytics';

-- Redis Cache Provider (example - disabled by default)
INSERT IGNORE INTO provider_configs (type_id, provider_code, provider_name, description, config_data, is_active, is_default, environment, created_by)
SELECT type_id, 'redis', 'Redis', 'Redis cache server',
       '{"host": "localhost", "port": 6379, "db": 0, "key_prefix": "ecom:", "tls": false}',
       FALSE, TRUE, 'all', 1
FROM provider_types WHERE type_code = 'cache';

-- Add secret placeholders for the example providers (all disabled by default)
-- Note: Actual secrets must be added via the admin interface with proper encryption

COMMIT;