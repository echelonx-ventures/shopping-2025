-- Migration 002: Extended features (loyalty, reviews, system config)
-- Additional indexes, triggers, functions, and default data

START TRANSACTION;

-- =====================================================
-- PART 1: Additional Indexes
-- =====================================================

ALTER TABLE products ADD INDEX IF NOT EXISTS idx_created_at (created_at);
ALTER TABLE products ADD INDEX IF NOT EXISTS idx_is_featured (is_featured);
ALTER TABLE products ADD INDEX IF NOT EXISTS idx_brand (brand);
ALTER TABLE products ADD INDEX IF NOT EXISTS idx_category_seller (category_id, seller_id);

ALTER TABLE orders ADD INDEX IF NOT EXISTS idx_created_at (created_at);
ALTER TABLE orders ADD INDEX IF NOT EXISTS idx_user_status (user_id, order_status);
ALTER TABLE orders ADD INDEX IF NOT EXISTS idx_payment_method (payment_method);

ALTER TABLE users ADD INDEX IF NOT EXISTS idx_created_at (created_at);
ALTER TABLE users ADD INDEX IF NOT EXISTS idx_name (first_name, last_name);

-- =====================================================
-- PART 2: Triggers for Product Rating Updates
-- =====================================================

DROP TRIGGER IF EXISTS update_product_rating_after_insert;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_insert 
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    INSERT INTO product_rating_stats (prod_id, rating_1, rating_2, rating_3, rating_4, rating_5, total_reviews, average_rating)
    VALUES (NEW.prod_id, 
            IF(NEW.rating = 1, 1, 0),
            IF(NEW.rating = 2, 1, 0),
            IF(NEW.rating = 3, 1, 0),
            IF(NEW.rating = 4, 1, 0),
            IF(NEW.rating = 5, 1, 0),
            1,
            NEW.rating)
    ON DUPLICATE KEY UPDATE
        rating_1 = rating_1 + IF(NEW.rating = 1, 1, 0),
        rating_2 = rating_2 + IF(NEW.rating = 2, 1, 0),
        rating_3 = rating_3 + IF(NEW.rating = 3, 1, 0),
        rating_4 = rating_4 + IF(NEW.rating = 4, 1, 0),
        rating_5 = rating_5 + IF(NEW.rating = 5, 1, 0),
        total_reviews = total_reviews + 1,
        average_rating = (
            (rating_1 + IF(NEW.rating = 1, 1, 0)) * 1 +
            (rating_2 + IF(NEW.rating = 2, 1, 0)) * 2 +
            (rating_3 + IF(NEW.rating = 3, 1, 0)) * 3 +
            (rating_4 + IF(NEW.rating = 4, 1, 0)) * 4 +
            (rating_5 + IF(NEW.rating = 5, 1, 0)) * 5
        ) / (total_reviews + 1);
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS update_product_rating_after_update;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_update
AFTER UPDATE ON reviews
FOR EACH ROW
BEGIN
    IF OLD.rating != NEW.rating THEN
        UPDATE product_rating_stats 
        SET 
            rating_1 = rating_1 - IF(OLD.rating = 1, 1, 0) + IF(NEW.rating = 1, 1, 0),
            rating_2 = rating_2 - IF(OLD.rating = 2, 1, 0) + IF(NEW.rating = 2, 1, 0),
            rating_3 = rating_3 - IF(OLD.rating = 3, 1, 0) + IF(NEW.rating = 3, 1, 0),
            rating_4 = rating_4 - IF(OLD.rating = 4, 1, 0) + IF(NEW.rating = 4, 1, 0),
            rating_5 = rating_5 - IF(OLD.rating = 5, 1, 0) + IF(NEW.rating = 5, 1, 0),
            average_rating = (
                rating_1 * 1 + rating_2 * 2 + rating_3 * 3 + rating_4 * 4 + rating_5 * 5
            ) / total_reviews
        WHERE prod_id = NEW.prod_id;
    END IF;
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS update_product_rating_after_delete;
DELIMITER $$
CREATE TRIGGER update_product_rating_after_delete
AFTER DELETE ON reviews
FOR EACH ROW
BEGIN
    UPDATE product_rating_stats 
    SET 
        rating_1 = rating_1 - IF(OLD.rating = 1, 1, 0),
        rating_2 = rating_2 - IF(OLD.rating = 2, 1, 0),
        rating_3 = rating_3 - IF(OLD.rating = 3, 1, 0),
        rating_4 = rating_4 - IF(OLD.rating = 4, 1, 0),
        rating_5 = rating_5 - IF(OLD.rating = 5, 1, 0),
        total_reviews = total_reviews - 1,
        average_rating = IF(total_reviews - 1 > 0,
            (
                (rating_1 - IF(OLD.rating = 1, 1, 0)) * 1 +
                (rating_2 - IF(OLD.rating = 2, 1, 0)) * 2 +
                (rating_3 - IF(OLD.rating = 3, 1, 0)) * 3 +
                (rating_4 - IF(OLD.rating = 4, 1, 0)) * 4 +
                (rating_5 - IF(OLD.rating = 5, 1, 0)) * 5
            ) / (total_reviews - 1),
            0
        )
    WHERE prod_id = OLD.prod_id;
    
    UPDATE product_rating_stats SET 
        rating_1 = 0, rating_2 = 0, rating_3 = 0, rating_4 = 0, rating_5 = 0,
        total_reviews = 0, average_rating = 0.00
    WHERE prod_id = OLD.prod_id AND total_reviews <= 0;
END$$
DELIMITER ;

-- =====================================================
-- PART 3: Trigger to update product rating (legacy)
-- =====================================================

DROP TRIGGER IF EXISTS update_product_rating;
DELIMITER $$
CREATE TRIGGER update_product_rating 
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    UPDATE products 
    SET rating = (
        SELECT COALESCE(AVG(rating), 0) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id AND is_approved = TRUE AND is_deleted = FALSE
    ),
    num_reviews = (
        SELECT COUNT(*) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id AND is_approved = TRUE AND is_deleted = FALSE
    )
    WHERE prod_id = NEW.prod_id;
END$$
DELIMITER ;

-- =====================================================
-- PART 4: Trigger for Coupon Usage
-- =====================================================

DROP TRIGGER IF EXISTS update_coupon_usage;
DELIMITER $$
CREATE TRIGGER update_coupon_usage 
AFTER INSERT ON coupon_usage
FOR EACH ROW
BEGIN
    UPDATE coupons 
    SET used_count = used_count + 1 
    WHERE coupon_id = NEW.coupon_id;
END$$
DELIMITER ;

-- =====================================================
-- PART 5: Function to Generate Order Number
-- =====================================================

DROP FUNCTION IF EXISTS generate_order_number;
DELIMITER $$
CREATE FUNCTION generate_order_number() 
RETURNS VARCHAR(50)
DETERMINISTIC
BEGIN
    DECLARE new_order_number VARCHAR(50);
    DECLARE date_part VARCHAR(8);
    
    SET date_part = DATE_FORMAT(NOW(), '%Y%m%d');
    SET new_order_number = CONCAT('ORD-', date_part, '-', LPAD(FLOOR(RAND() * 999999), 6, '0'));
    
    RETURN new_order_number;
END$$
DELIMITER ;

-- =====================================================
-- PART 6: Default System Configuration Data
-- =====================================================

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

-- =====================================================
-- PART 7: Default Loyalty Programme Configuration
-- =====================================================

INSERT IGNORE INTO loyalty_programme_config (
    points_per_dollar_spent, 
    points_per_review, 
    points_per_social_share, 
    points_per_referral, 
    points_per_birthday, 
    minimum_points_to_redeem, 
    points_to_dollar_ratio, 
    expiry_days
) VALUES (1.00, 10, 5, 100, 50, 100, 0.0100, 365);

-- =====================================================
-- PART 8: Default Loyalty Rewards
-- =====================================================

INSERT IGNORE INTO loyalty_rewards (
    reward_name, 
    description, 
    points_required, 
    reward_type, 
    reward_value
) VALUES
('10% Discount', 'Redeem points for 10% discount on next purchase', 500, 'discount', 10.00),
('Free Shipping', 'Free shipping on next order', 200, 'discount', 0.00),
('Birthday Bonus', 'Special birthday reward', 150, 'exclusive_access', 0.00),
('Early Access', 'Early access to sales and new products', 300, 'exclusive_access', 0.00),
('5% Discount', 'Redeem points for 5% discount on next purchase', 300, 'discount', 5.00);

COMMIT;