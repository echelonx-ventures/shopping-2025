-- Migration 003: Provider Configurations with Encryption
-- Stores encrypted API keys and secrets for external service providers

START TRANSACTION;

-- 1. Provider Configurations Table
CREATE TABLE IF NOT EXISTS provider_configs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    provider_name VARCHAR(100) NOT NULL,
    provider_display_name VARCHAR(255),
    provider_category ENUM('payment', 'shipping', 'email', 'sms', 'storage', 'analytics', 'ai', 'social', 'search', 'other') DEFAULT 'other',
    config_key VARCHAR(100) NOT NULL,
    config_value TEXT,
    is_encrypted BOOLEAN DEFAULT FALSE,
    encryption_version VARCHAR(20) DEFAULT 'v1',
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_required BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE KEY unique_provider_config (provider_name, config_key),
    INDEX idx_provider_name (provider_name),
    INDEX idx_provider_category (provider_category),
    INDEX idx_active (is_active)
);

-- 2. Encryption Keys Table (for key rotation support)
CREATE TABLE IF NOT EXISTS encryption_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    key_version VARCHAR(20) NOT NULL UNIQUE,
    key_value VARBINARY(256) NOT NULL,
    algorithm VARCHAR(50) DEFAULT 'aes-256-gcm',
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMP NULL,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    INDEX idx_key_version (key_version),
    INDEX idx_active (is_active)
);

-- 3. Insert default encryption key (in production, this should be generated securely)
-- Note: This is a placeholder. In production, generate with: openssl rand -base64 32
INSERT IGNORE INTO encryption_keys (key_version, key_value, algorithm, is_active, is_default, created_by) VALUES
('v1', UNHEX(SHA2('ecommerce-platform-encryption-key-2024', 256)), 'aes-256-gcm', TRUE, TRUE, 1);

-- 4. Default Provider Configurations
INSERT IGNORE INTO provider_configs (provider_name, provider_display_name, provider_category, config_key, config_value, is_encrypted, is_required, description, sort_order, created_by) VALUES
-- Stripe Payment Provider
('stripe', 'Stripe Payments', 'payment', 'publishable_key', '', FALSE, TRUE, 'Stripe publishable API key (public)', 1, 1),
('stripe', 'Stripe Payments', 'payment', 'secret_key', '', TRUE, TRUE, 'Stripe secret API key (encrypted)', 2, 1),
('stripe', 'Stripe Payments', 'payment', 'webhook_secret', '', TRUE, FALSE, 'Stripe webhook signing secret (encrypted)', 3, 1),
('stripe', 'Stripe Payments', 'payment', 'api_version', '2023-10-16', FALSE, FALSE, 'Stripe API version', 4, 1),

-- PayPal Payment Provider
('paypal', 'PayPal Payments', 'payment', 'client_id', '', FALSE, TRUE, 'PayPal client ID (public)', 10, 1),
('paypal', 'PayPal Payments', 'payment', 'client_secret', '', TRUE, TRUE, 'PayPal client secret (encrypted)', 11, 1),
('paypal', 'PayPal Payments', 'payment', 'mode', 'sandbox', FALSE, FALSE, 'PayPal mode: sandbox or live', 12, 1),
('paypal', 'PayPal Payments', 'payment', 'webhook_id', '', FALSE, FALSE, 'PayPal webhook ID', 13, 1),

-- Razorpay Payment Provider
('razorpay', 'Razorpay Payments', 'payment', 'key_id', '', FALSE, TRUE, 'Razorpay key ID (public)', 20, 1),
('razorpay', 'Razorpay Payments', 'payment', 'key_secret', '', TRUE, TRUE, 'Razorpay key secret (encrypted)', 21, 1),
('razorpay', 'Razorpay Payments', 'payment', 'webhook_secret', '', TRUE, FALSE, 'Razorpay webhook secret (encrypted)', 22, 1),

-- SendGrid Email Provider
('sendgrid', 'SendGrid Email', 'email', 'api_key', '', TRUE, TRUE, 'SendGrid API key (encrypted)', 30, 1),
('sendgrid', 'SendGrid Email', 'email', 'from_email', '', FALSE, TRUE, 'Verified sender email address', 31, 1),
('sendgrid', 'SendGrid Email', 'email', 'from_name', 'E-Commerce Platform', FALSE, FALSE, 'Sender name', 32, 1),

-- Twilio SMS Provider
('twilio', 'Twilio SMS', 'sms', 'account_sid', '', FALSE, TRUE, 'Twilio Account SID (public)', 40, 1),
('twilio', 'Twilio SMS', 'sms', 'auth_token', '', TRUE, TRUE, 'Twilio Auth Token (encrypted)', 41, 1),
('twilio', 'Twilio SMS', 'sms', 'from_number', '', FALSE, TRUE, 'Twilio verified phone number', 42, 1),
('twilio', 'Twilio SMS', 'sms', 'messaging_service_sid', '', FALSE, FALSE, 'Messaging Service SID', 43, 1),

-- AWS S3 Storage Provider
('aws_s3', 'AWS S3 Storage', 'storage', 'access_key_id', '', FALSE, TRUE, 'AWS Access Key ID (public)', 50, 1),
('aws_s3', 'AWS S3 Storage', 'storage', 'secret_access_key', '', TRUE, TRUE, 'AWS Secret Access Key (encrypted)', 51, 1),
('aws_s3', 'AWS S3 Storage', 'storage', 'region', 'us-east-1', FALSE, TRUE, 'AWS Region', 52, 1),
('aws_s3', 'AWS S3 Storage', 'storage', 'bucket_name', '', FALSE, TRUE, 'S3 Bucket Name', 53, 1),
('aws_s3', 'AWS S3 Storage', 'storage', 'cdn_url', '', FALSE, FALSE, 'CloudFront CDN URL', 54, 1),

-- Google Analytics Provider
('google_analytics', 'Google Analytics', 'analytics', 'measurement_id', '', FALSE, TRUE, 'Google Analytics Measurement ID (G-XXXXXXXX)', 60, 1),
('google_analytics', 'Google Analytics', 'analytics', 'api_secret', '', TRUE, FALSE, 'Google Analytics API Secret (encrypted)', 61, 1),

-- Facebook/Meta Provider
('facebook', 'Facebook/Meta', 'social', 'app_id', '', FALSE, TRUE, 'Facebook App ID (public)', 70, 1),
('facebook', 'Facebook/Meta', 'social', 'app_secret', '', TRUE, TRUE, 'Facebook App Secret (encrypted)', 71, 1),
('facebook', 'Facebook/Meta', 'social', 'pixel_id', '', FALSE, FALSE, 'Facebook Pixel ID', 72, 1),

-- Google OAuth Provider
('google', 'Google OAuth', 'social', 'client_id', '', FALSE, TRUE, 'Google OAuth Client ID (public)', 80, 1),
('google', 'Google OAuth', 'social', 'client_secret', '', TRUE, TRUE, 'Google OAuth Client Secret (encrypted)', 81, 1),

-- Algolia Search Provider
('algolia', 'Algolia Search', 'search', 'application_id', '', FALSE, TRUE, 'Algolia Application ID (public)', 90, 1),
('algolia', 'Algolia Search', 'search', 'search_api_key', '', FALSE, TRUE, 'Algolia Search-Only API Key (public)', 91, 1),
('algolia', 'Algolia Search', 'search', 'admin_api_key', '', TRUE, TRUE, 'Algolia Admin API Key (encrypted)', 92, 1),
('algolia', 'Algolia Search', 'search', 'index_prefix', 'ecommerce_', FALSE, FALSE, 'Index name prefix', 93, 1),

-- OpenAI AI Provider
('openai', 'OpenAI', 'ai', 'api_key', '', TRUE, TRUE, 'OpenAI API Key (encrypted)', 100, 1),
('openai', 'OpenAI', 'ai', 'organization_id', '', FALSE, FALSE, 'OpenAI Organization ID', 101, 1),
('openai', 'OpenAI', 'ai', 'model', 'gpt-4', FALSE, FALSE, 'Default model to use', 102, 1);

COMMIT;