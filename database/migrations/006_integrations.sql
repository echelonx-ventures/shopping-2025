-- Migration 006: integrations
-- External providers configured in Admin > Integrations (payments, login,
-- email, SMS, shipping, AI models, storage, search). One row per configured
-- provider; secret fields inside config_json are encrypted by the services
-- (AES-256-GCM, see backend/shared/integrations/secrets.js).

CREATE TABLE IF NOT EXISTS integrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(50) NOT NULL,
    provider VARCHAR(100) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    config_json TEXT NOT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_category_provider (category, provider),
    INDEX idx_category_enabled (category, enabled)
);

-- Cash on delivery was a store setting before this migration; keep it on, with
-- the same $500 limit, as the store's first payment provider.
INSERT IGNORE INTO integrations (category, provider, enabled, is_default, config_json)
VALUES ('payment', 'cod', TRUE, TRUE, '{"max_order_amount":500}');
