-- System Configuration Table

CREATE TABLE IF NOT EXISTS system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json', 'array') DEFAULT 'string',
    is_public BOOLEAN DEFAULT FALSE, -- Whether this setting can be accessed by non-admins
    is_encrypted BOOLEAN DEFAULT FALSE, -- Whether sensitive data is encrypted
    category VARCHAR(100), -- Group settings by category (e.g., 'shop', 'payment', 'seo')
    sort_order INT DEFAULT 0,
    active BOOLEAN DEFAULT TRUE,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    INDEX idx_setting_key (setting_key),
    INDEX idx_category (category),
    INDEX idx_active (active)
);

-- Insert default configuration values
INSERT IGNORE INTO system_config (setting_key, setting_value, description, setting_type, category, created_by) VALUES
-- Site settings
('site.name', 'AI E-Commerce Platform', 'Website name', 'string', 'site', 1),
('site.description', 'AI-Powered E-Commerce Platform with advanced analytics and personalization', 'Website description', 'string', 'site', 1),
('site.timezone', 'UTC', 'Timezone for the site', 'string', 'site', 1),
('site.currency', 'USD', 'Default currency', 'string', 'site', 1),
('site.locale', 'en-US', 'Default locale', 'string', 'site', 1),
('site.contact_email', 'support@ecommerce-platform.com', 'Contact email', 'string', 'site', 1),

-- Shop settings
('shop.enable_registration', 'true', 'Enable user registration', 'boolean', 'shop', 1),
('shop.enable_guest_checkout', 'true', 'Enable guest checkout', 'boolean', 'shop', 1),
('shop.force_login_for_checkout', 'false', 'Force login for checkout', 'boolean', 'shop', 1),
('shop.enable_wishlist', 'true', 'Enable wishlist functionality', 'boolean', 'shop', 1),
('shop.enable_reviews', 'true', 'Enable product reviews', 'boolean', 'shop', 1),
('shop.enable_ratings', 'true', 'Enable product ratings', 'boolean', 'shop', 1),
('shop.max_upload_size', '5242880', 'Maximum file upload size in bytes (5MB)', 'number', 'shop', 1),

-- Tax settings
('tax.enable_tax', 'true', 'Enable tax calculation', 'boolean', 'tax', 1),
('tax.tax_rate', '0.08', 'Default tax rate (8%)', 'number', 'tax', 1),
('tax.calculate_tax_based_on', 'shipping_address', 'Calculate tax based on billing or shipping address', 'string', 'tax', 1),

-- Shipping settings
('shipping.enable_free_shipping', 'true', 'Enable free shipping threshold', 'boolean', 'shipping', 1),
('shipping.free_shipping_min_amount', '100.00', 'Minimum order amount for free shipping', 'number', 'shipping', 1),
('shipping.enable_flat_rate', 'true', 'Enable flat rate shipping', 'boolean', 'shipping', 1),
('shipping.flat_rate_cost', '10.00', 'Flat rate shipping cost', 'number', 'shipping', 1),

-- Payment settings
('payment.enable_paypal', 'false', 'Enable PayPal payments', 'boolean', 'payment', 1),
('payment.enable_stripe', 'false', 'Enable Stripe payments', 'boolean', 'payment', 1),
('payment.enable_cod', 'true', 'Enable Cash on Delivery', 'boolean', 'payment', 1),

-- SEO settings
('seo.meta_title_format', '{product_name} - {site_name}', 'Format for meta titles', 'string', 'seo', 1),
('seo.enable_xml_sitemap', 'true', 'Enable XML sitemap', 'boolean', 'seo', 1),
('seo.enable_json_ld', 'true', 'Enable JSON-LD structured data', 'boolean', 'seo', 1),

-- Social media settings
('social_media.enable_facebook_login', 'false', 'Enable Facebook login', 'boolean', 'social', 1),
('social_media.enable_google_login', 'false', 'Enable Google login', 'boolean', 'social', 1),

-- Notification settings
('notifications.enable_email_notifications', 'true', 'Enable email notifications', 'boolean', 'notifications', 1),
('notifications.enable_sms_notifications', 'false', 'Enable SMS notifications', 'boolean', 'notifications', 1),

-- Advanced settings
('advanced.enable_caching', 'true', 'Enable system caching', 'boolean', 'advanced', 1),
('advanced.enable_gzip_compression', 'true', 'Enable GZIP compression', 'boolean', 'advanced', 1),
('advanced.enable_maintenance_mode', 'false', 'Enable maintenance mode', 'boolean', 'advanced', 1);