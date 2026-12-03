# Complete Database Schema for AI-Powered E-Commerce Platform

-- Create the database
CREATE DATABASE IF NOT EXISTS ecommerce_platform
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE ecommerce_platform;

-- 1. Users Table
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    user_type ENUM('customer', 'seller', 'admin', 'support') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    social_id VARCHAR(255), -- For social login
    social_provider ENUM('google', 'facebook', 'twitter', 'apple', 'github', 'oidc') NULL, -- Provider for social login
    preferred_language VARCHAR(5) DEFAULT 'en',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_user_type (user_type),
    INDEX idx_social (social_id, social_provider)
);

-- 2. Categories Table
CREATE TABLE categories (
    cat_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE,
    description TEXT,
    image_url VARCHAR(500),
    parent_cat_id INT,
    level INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_cat_id) REFERENCES categories(cat_id),
    INDEX idx_parent_cat (parent_cat_id),
    INDEX idx_slug (slug)
);

-- 3. Products Table
CREATE TABLE products (
    prod_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    description LONGTEXT,
    short_description VARCHAR(500),
    price DECIMAL(10, 2) NOT NULL,
    sale_price DECIMAL(10, 2),
    cost_price DECIMAL(10, 2),
    sku VARCHAR(100) UNIQUE,
    stock_quantity INT DEFAULT 0,
    min_stock_level INT DEFAULT 0,
    weight DECIMAL(8, 2),
    dimensions VARCHAR(100), -- e.g., "LxWxH"
    brand VARCHAR(100),
    model VARCHAR(100),
    color VARCHAR(50),
    size VARCHAR(50),
    material VARCHAR(100),
    category_id INT,
    seller_id INT,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    num_reviews INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(cat_id),
    FOREIGN KEY (seller_id) REFERENCES users(user_id),
    INDEX idx_category (category_id),
    INDEX idx_seller (seller_id),
    INDEX idx_price (price),
    INDEX idx_rating (rating),
    INDEX idx_slug (slug),
    INDEX idx_sku (sku),
    INDEX idx_status (is_active, is_deleted)
);

-- 4. User Addresses Table
CREATE TABLE user_addresses (
    addr_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    address_type ENUM('home', 'office', 'other') DEFAULT 'home',
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_default (user_id, is_default)
);

-- 5. Orders Table
CREATE TABLE orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    billing_address_id INT,
    shipping_address_id INT,
    order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded') DEFAULT 'pending',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    payment_method VARCHAR(50),
    subtotal DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) DEFAULT 0.00,
    shipping_cost DECIMAL(10, 2) DEFAULT 0.00,
    discount_amount DECIMAL(10, 2) DEFAULT 0.00,
    total_amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    tracking_number VARCHAR(100),
    notes TEXT,
    points_earned INT DEFAULT 0, -- For loyalty program
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (billing_address_id) REFERENCES user_addresses(addr_id),
    FOREIGN KEY (shipping_address_id) REFERENCES user_addresses(addr_id),
    INDEX idx_user_id (user_id),
    INDEX idx_order_status (order_status),
    INDEX idx_payment_status (payment_status),
    INDEX idx_order_number (order_number),
    INDEX idx_created_at (created_at)
);

-- 6. Order Items Table
CREATE TABLE order_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    prod_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    INDEX idx_order_id (order_id),
    INDEX idx_prod_id (prod_id)
);

-- 7. Payments Table
CREATE TABLE payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    payment_gateway VARCHAR(50),
    transaction_id VARCHAR(255),
    payment_status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
    payment_response TEXT, -- JSON response from payment gateway
    is_refund BOOLEAN DEFAULT FALSE,
    refund_transaction_id VARCHAR(255),
    refund_amount DECIMAL(10, 2),
    refunded_at TIMESTAMP NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    INDEX idx_order_id (order_id),
    INDEX idx_transaction_id (transaction_id),
    INDEX idx_payment_status (payment_status)
);

-- 8. Product Images Table
CREATE TABLE product_images (
    img_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    is_primary BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    INDEX idx_prod_id (prod_id),
    INDEX idx_primary (prod_id, is_primary)
);

-- 9. Reviews and Ratings Table
CREATE TABLE reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(255),
    review_text TEXT,
    is_verified_purchase BOOLEAN DEFAULT FALSE,
    is_approved BOOLEAN DEFAULT FALSE,
    helpful_count INT DEFAULT 0,
    total_votes INT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    UNIQUE KEY unique_user_product_review (user_id, prod_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_rating (rating),
    INDEX idx_approved (is_approved, is_deleted)
);

-- 10. Cart Table
CREATE TABLE cart (
    cart_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id VARCHAR(255), -- for guest users
    prod_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_session_product (user_id, session_id, prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_session_id (session_id)
);

-- 11. Coupons Table
CREATE TABLE coupons (
    coupon_id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    discount_type ENUM('percentage', 'fixed_amount') NOT NULL,
    discount_value DECIMAL(10, 2) NOT NULL,
    minimum_order_amount DECIMAL(10, 2) DEFAULT 0.00,
    maximum_discount_amount DECIMAL(10, 2),
    usage_limit INT,
    used_count INT DEFAULT 0,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_code (code),
    INDEX idx_dates (start_date, end_date),
    INDEX idx_active (is_active)
);

-- 12. Coupon Usage Table
CREATE TABLE coupon_usage (
    usage_id INT AUTO_INCREMENT PRIMARY KEY,
    coupon_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coupon_id) REFERENCES coupons(coupon_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    UNIQUE KEY unique_coupon_user_order (coupon_id, user_id, order_id)
);

-- 13. Wishlist Table
CREATE TABLE wishlist (
    wishlist_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    prod_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_product (user_id, prod_id),
    INDEX idx_user_id (user_id)
);

-- 14. Tags Table
CREATE TABLE tags (
    tag_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 15. Product Tags Table
CREATE TABLE product_tags (
    prod_tag_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    tag_id INT NOT NULL,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE,
    UNIQUE KEY unique_product_tag (prod_id, tag_id),
    INDEX idx_product (prod_id),
    INDEX idx_tag (tag_id)
);

-- 16. Sellers Table
CREATE TABLE sellers (
    seller_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    description TEXT,
    business_license VARCHAR(255),
    tax_id VARCHAR(100),
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(255),
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    rating DECIMAL(3, 2) DEFAULT 0.00,
    num_reviews INT DEFAULT 0,
    is_approved BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT FALSE,
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_company_name (company_name),
    INDEX idx_user_id (user_id),
    INDEX idx_status (is_approved, is_active)
);

-- 17. Product Inventory Table
CREATE TABLE product_inventory (
    inv_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    seller_id INT NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0, -- for pending orders
    available_quantity INT GENERATED ALWAYS AS (stock_quantity - reserved_quantity) STORED,
    min_stock_level INT DEFAULT 0,
    max_stock_level INT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (seller_id) REFERENCES sellers(seller_id),
    UNIQUE KEY unique_product_seller (prod_id, seller_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_available (available_quantity)
);

-- 18. Support Tickets Table
CREATE TABLE support_tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_id INT,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    status ENUM('open', 'in_progress', 'resolved', 'closed') DEFAULT 'open',
    assigned_to INT, -- support agent user_id
    resolution_details TEXT,
    resolved_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (assigned_to) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_assigned_to (assigned_to)
);

-- 19. Product Analytics Table
CREATE TABLE product_analytics (
    analytics_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    date_recorded DATE NOT NULL,
    views_count INT DEFAULT 0,
    add_to_cart_count INT DEFAULT 0,
    purchase_count INT DEFAULT 0,
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    UNIQUE KEY unique_prod_date (prod_id, date_recorded),
    INDEX idx_prod_id (prod_id),
    INDEX idx_date (date_recorded)
);

-- 20. User Sessions Table
CREATE TABLE user_sessions (
    session_id VARCHAR(255) PRIMARY KEY,
    user_id INT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_started_at (started_at),
    INDEX idx_last_activity (last_activity)
);

-- 21. AI Recommendations Table
CREATE TABLE ai_recommendations (
    recommendation_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    session_id VARCHAR(255),
    prod_id INT NOT NULL,
    recommendation_type ENUM('collaborative', 'content_based', 'trending', 'seasonal') NOT NULL,
    reason TEXT, -- Why this product was recommended
    score DECIMAL(5, 4), -- Confidence score (0.0000 to 1.0000)
    clicked BOOLEAN DEFAULT FALSE,
    purchased BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_type (recommendation_type),
    INDEX idx_created_at (created_at)
);

-- 22. Notifications Table
CREATE TABLE notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    notification_type ENUM('email', 'sms', 'push') NOT NULL,
    title VARCHAR(255),
    message TEXT NOT NULL,
    status ENUM('pending', 'sent', 'failed') DEFAULT 'pending',
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
);

-- 23. Notification Templates Table
CREATE TABLE notification_templates (
    template_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    subject VARCHAR(255),
    body TEXT NOT NULL,
    notification_type ENUM('email', 'sms', 'push') NOT NULL,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    UNIQUE KEY unique_name (name)
);

-- 24. Product Variants Table
CREATE TABLE product_variants (
    variant_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(100) UNIQUE,
    price DECIMAL(10, 2),
    stock_quantity INT DEFAULT 0,
    attributes JSON, -- Store variant attributes as JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    INDEX idx_prod_id (prod_id),
    INDEX idx_sku (sku)
);

-- 25. Product Attributes Table
CREATE TABLE product_attributes (
    attr_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    attribute_name VARCHAR(100) NOT NULL,
    attribute_value TEXT NOT NULL,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    INDEX idx_prod_id (prod_id),
    INDEX idx_attr_name (attribute_name)
);

-- 26. Review Images Table
CREATE TABLE review_images (
    review_image_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    INDEX idx_review_id (review_id)
);

-- 27. Review Reports Table
CREATE TABLE review_reports (
    report_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    user_id INT NOT NULL,
    reason ENUM('spam', 'inappropriate', 'misleading', 'other') NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_user_review_report (user_id, review_id),
    INDEX idx_review_id (review_id)
);

-- 28. Product Rating Stats Table
CREATE TABLE product_rating_stats (
    prod_id INT PRIMARY KEY,
    rating_5 INT DEFAULT 0,
    rating_4 INT DEFAULT 0,
    rating_3 INT DEFAULT 0,
    rating_2 INT DEFAULT 0,
    rating_1 INT DEFAULT 0,
    total_reviews INT DEFAULT 0,
    average_rating DECIMAL(3, 2) DEFAULT 0.00,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE
);

-- 29. Search Logs Table
CREATE TABLE search_logs (
    search_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    search_term VARCHAR(255) NOT NULL,
    results_count INT DEFAULT 0,
    selected_prod_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (selected_prod_id) REFERENCES products(prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_search_term (search_term),
    INDEX idx_created_at (created_at)
);

-- 30. Audit Logs Table
CREATE TABLE audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    table_name VARCHAR(100) NOT NULL,
    record_id VARCHAR(100) NOT NULL,
    action ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
    old_values JSON,
    new_values JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_table_record (table_name, record_id),
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at)
);

-- 31. System Configuration Table
CREATE TABLE system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json', 'array') DEFAULT 'string',
    is_public BOOLEAN DEFAULT FALSE,
    is_encrypted BOOLEAN DEFAULT FALSE,
    category VARCHAR(100),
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

-- 32. Loyalty Programme Configuration Table
CREATE TABLE loyalty_programme_config (
    config_id INT AUTO_INCREMENT PRIMARY KEY,
    points_per_dollar_spent DECIMAL(5,2) DEFAULT 1.00,
    points_per_review INT DEFAULT 10,
    points_per_social_share INT DEFAULT 5,
    points_per_referral INT DEFAULT 100,
    points_per_birthday INT DEFAULT 50,
    minimum_points_to_redeem INT DEFAULT 100,
    points_to_dollar_ratio DECIMAL(5,4) DEFAULT 0.0100,
    expiry_days INT DEFAULT 365,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 33. Loyalty Memberships Table
CREATE TABLE loyalty_memberships (
    user_id INT PRIMARY KEY,
    total_points INT DEFAULT 0,
    points_used INT DEFAULT 0,
    points_expired INT DEFAULT 0,
    current_level ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
    points_to_next_level INT DEFAULT 0,
    last_purchase_date TIMESTAMP NULL,
    last_reward_claimed_at TIMESTAMP NULL,
    last_activity_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 34. Loyalty Point Logs Table
CREATE TABLE loyalty_point_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action_type ENUM('purchase', 'review', 'social_share', 'referral', 'birthday', 'anniversary', 'other') NOT NULL,
    action_value DECIMAL(10,2) DEFAULT 0.00,
    points_awarded INT NOT NULL,
    order_id INT NULL,
    description TEXT,
    awarded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE SET NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_awarded_at (awarded_at)
);

-- 35. Loyalty Rewards Table
CREATE TABLE loyalty_rewards (
    reward_id INT AUTO_INCREMENT PRIMARY KEY,
    reward_name VARCHAR(255) NOT NULL,
    description TEXT,
    points_required INT NOT NULL,
    reward_type ENUM('discount', 'free_product', 'exclusive_access', 'special_event') DEFAULT 'discount',
    reward_value DECIMAL(10,2),
    expiry_date DATE NULL,
    max_redemptions INT DEFAULT 1000,
    times_redeemed INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    INDEX idx_active (is_active),
    INDEX idx_points_required (points_required)
);

-- 36. Loyalty Reward Logs Table
CREATE TABLE loyalty_reward_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    reward_id INT NOT NULL,
    points_used INT NOT NULL,
    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('completed', 'pending', 'cancelled') DEFAULT 'completed',
    order_associated INT,
    coupon_code VARCHAR(255),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (reward_id) REFERENCES loyalty_rewards(reward_id) ON DELETE CASCADE,
    FOREIGN KEY (order_associated) REFERENCES orders(order_id) ON DELETE SET NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_reward_id (reward_id),
    INDEX idx_redeemed_at (redeemed_at)
);

-- 37. Currency Exchange Rates Table
CREATE TABLE currency_rates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    from_currency VARCHAR(3) NOT NULL,
    to_currency VARCHAR(3) NOT NULL,
    rate DECIMAL(10, 6) NOT NULL,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    source VARCHAR(50) DEFAULT 'internal',
    UNIQUE KEY unique_currency_pair (from_currency, to_currency)
);

-- 38. Country Settings Table
CREATE TABLE country_settings (
    country_code CHAR(2) PRIMARY KEY,
    country_name VARCHAR(100) NOT NULL,
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    tax_rate DECIMAL(5, 4) DEFAULT 0.0000,
    shipping_zone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 39. Language Translations Table
CREATE TABLE language_translations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    language_code CHAR(2) NOT NULL,
    translation_key VARCHAR(255) NOT NULL,
    translation_value TEXT NOT NULL,
    context VARCHAR(100), -- Where this is used (admin, shop, checkout)
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE KEY unique_lang_key (language_code, translation_key),
    INDEX idx_language (language_code),
    INDEX idx_context (context),
    INDEX idx_active (is_active)
);

-- 40. User Preferences Table
CREATE TABLE user_preferences (
    user_id INT PRIMARY KEY,
    preferred_currency CHAR(3) DEFAULT 'USD',
    preferred_locale CHAR(5) DEFAULT 'en_US',
    timezone VARCHAR(50) DEFAULT 'UTC',
    notify_new_messages BOOLEAN DEFAULT TRUE,
    notify_order_updates BOOLEAN DEFAULT TRUE,
    notify_promotions BOOLEAN DEFAULT TRUE,
    marketing_emails BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- 41. Product Reviews Stats Table
CREATE TABLE product_reviews_stats (
    prod_id INT PRIMARY KEY,
    total_reviews INT DEFAULT 0,
    total_helpful_votes INT DEFAULT 0,
    total_unhelpful_votes INT DEFAULT 0,
    average_helpfulness_score DECIMAL(5, 4) DEFAULT 0.0000,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE
);

-- 42. Product Views Tracking Table
CREATE TABLE product_views (
    view_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    user_id INT,
    session_id VARCHAR(255),
    ip_address VARCHAR(45),
    viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_viewed_at (viewed_at),
    INDEX idx_session_id (session_id)
);

-- 43. Product Comparisons Table
CREATE TABLE product_comparisons (
    comparison_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    session_id VARCHAR(255),
    prod_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_session_id (session_id),
    INDEX idx_prod_id (prod_id)
);

-- 44. Wishlists Shares Table
CREATE TABLE wishlist_shares (
    share_id INT AUTO_INCREMENT PRIMARY KEY,
    wishlist_id INT NOT NULL,
    shared_by_user_id INT NOT NULL,
    shared_with_email VARCHAR(255),
    share_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (wishlist_id) REFERENCES wishlist(wishlist_id),
    FOREIGN KEY (shared_by_user_id) REFERENCES users(user_id),
    INDEX idx_share_token (share_token),
    INDEX idx_expires_at (expires_at)
);

-- 45. Product Search History Table
CREATE TABLE product_search_history (
    search_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    session_id VARCHAR(255),
    search_query VARCHAR(255) NOT NULL,
    results_count INT DEFAULT 0,
    selected_prod_id INT,
    search_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (selected_prod_id) REFERENCES products(prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_session_id (session_id),
    INDEX idx_search_query (search_query),
    INDEX idx_search_timestamp (search_timestamp)
);

-- Triggers

-- Trigger to update product rating stats after review insert
DELIMITER $$
CREATE TRIGGER update_product_rating_stats_after_review_insert
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    INSERT INTO product_rating_stats (
        prod_id, rating_1, rating_2, rating_3, rating_4, rating_5, total_reviews, average_rating
    )
    VALUES (
        NEW.prod_id,
        IF(NEW.rating = 1, 1, 0),
        IF(NEW.rating = 2, 1, 0),
        IF(NEW.rating = 3, 1, 0),
        IF(NEW.rating = 4, 1, 0),
        IF(NEW.rating = 5, 1, 0),
        1,
        NEW.rating
    )
    ON DUPLICATE KEY UPDATE
        rating_1 = rating_1 + IF(NEW.rating = 1, 1, 0),
        rating_2 = rating_2 + IF(NEW.rating = 2, 1, 0),
        rating_3 = rating_3 + IF(NEW.rating = 3, 1, 0),
        rating_4 = rating_4 + IF(NEW.rating = 4, 1, 0),
        rating_5 = rating_5 + IF(NEW.rating = 5, 1, 0),
        total_reviews = total_reviews + 1,
        average_rating = (
            (rating_1 * 1) + (rating_2 * 2) + (rating_3 * 3) + (rating_4 * 4) + (rating_5 * 5)
        ) / (rating_1 + rating_2 + rating_3 + rating_4 + rating_5)
    WHERE prod_id = NEW.prod_id;
END$$

-- Trigger to update product rating stats after review update
CREATE TRIGGER update_product_rating_stats_after_review_update
AFTER UPDATE ON reviews
FOR EACH ROW
BEGIN
    -- If rating changed, update stats accordingly
    IF OLD.rating != NEW.rating THEN
        UPDATE product_rating_stats
        SET
            rating_1 = rating_1 - IF(OLD.rating = 1, 1, 0) + IF(NEW.rating = 1, 1, 0),
            rating_2 = rating_2 - IF(OLD.rating = 2, 1, 0) + IF(NEW.rating = 2, 1, 0),
            rating_3 = rating_3 - IF(OLD.rating = 3, 1, 0) + IF(NEW.rating = 3, 1, 0),
            rating_4 = rating_4 - IF(OLD.rating = 4, 1, 0) + IF(NEW.rating = 4, 1, 0),
            rating_5 = rating_5 - IF(OLD.rating = 5, 1, 0) + IF(NEW.rating = 5, 1, 0),
            average_rating = (
                (rating_1 * 1) + (rating_2 * 2) + (rating_3 * 3) + (rating_4 * 4) + (rating_5 * 5)
            ) / (rating_1 + rating_2 + rating_3 + rating_4 + rating_5)
        WHERE prod_id = NEW.prod_id;
    END IF;
END$$

-- Trigger to update product rating stats after review delete
CREATE TRIGGER update_product_rating_stats_after_review_delete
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
        average_rating = IF(
            (rating_1 - IF(OLD.rating = 1, 1, 0)) + 
            (rating_2 - IF(OLD.rating = 2, 1, 0)) + 
            (rating_3 - IF(OLD.rating = 3, 1, 0)) + 
            (rating_4 - IF(OLD.rating = 4, 1, 0)) + 
            (rating_5 - IF(OLD.rating = 5, 1, 0)) > 0,
            (
                (rating_1 - IF(OLD.rating = 1, 1, 0)) * 1 +
                (rating_2 - IF(OLD.rating = 2, 1, 0)) * 2 +
                (rating_3 - IF(OLD.rating = 3, 1, 0)) * 3 +
                (rating_4 - IF(OLD.rating = 4, 1, 0)) * 4 +
                (rating_5 - IF(OLD.rating = 5, 1, 0)) * 5
            ) / (
                (rating_1 - IF(OLD.rating = 1, 1, 0)) + 
                (rating_2 - IF(OLD.rating = 2, 1, 0)) + 
                (rating_3 - IF(OLD.rating = 3, 1, 0)) + 
                (rating_4 - IF(OLD.rating = 4, 1, 0)) + 
                (rating_5 - IF(OLD.rating = 5, 1, 0))
            ),
            0
        )
    WHERE prod_id = OLD.prod_id;
END$$

-- Trigger to update user's points after order completion
CREATE TRIGGER update_user_loyalty_points_after_order_completion
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    -- Check if order status changed to delivered/completed
    IF NEW.order_status = 'delivered' AND OLD.order_status != 'delivered' THEN
        -- Calculate points to award based on total amount
        DECLARE points_to_award INT DEFAULT 0;
        DECLARE config_points_per_dollar DECIMAL(5,2) DEFAULT 1.00;
        DECLARE points_from_config INT DEFAULT 0;
        
        -- Get points per dollar configuration
        SELECT points_per_dollar_spent INTO config_points_per_dollar 
        FROM loyalty_programme_config 
        WHERE active = TRUE 
        ORDER BY created_at DESC LIMIT 1;
        
        -- Calculate points
        SET points_from_config = FLOOR(NEW.total_amount * config_points_per_dollar);
        
        -- Award points to user
        INSERT INTO loyalty_memberships (user_id, total_points) 
        VALUES (NEW.user_id, points_from_config)
        ON DUPLICATE KEY UPDATE
            total_points = total_points + points_from_config,
            last_purchase_date = CURRENT_TIMESTAMP;
        
        -- Log the point award
        INSERT INTO loyalty_point_logs (user_id, action_type, action_value, points_awarded, order_id, description)
        VALUES (NEW.user_id, 'purchase', NEW.total_amount, points_from_config, NEW.order_id, 'Points awarded for order completion');
    END IF;
END$$

DELIMITER ;

-- Initial Data

-- Insert default configuration values
INSERT INTO system_config (setting_key, setting_value, description, setting_type, category, created_by) VALUES
('site.name', 'EasyShop - AI-Powered E-Commerce', 'Website name', 'string', 'site', 1),
('site.description', 'AI-Powered E-Commerce Platform with advanced analytics and personalization', 'Website description', 'string', 'site', 1),
('site.timezone', 'UTC', 'Default timezone for the platform', 'string', 'site', 1),
('site.currency', 'USD', 'Default currency code', 'string', 'site', 1),
('site.locale', 'en_US', 'Default locale', 'string', 'site', 1),
('site.domain', 'easyshop.echelonxventures.org', 'Main domain name', 'string', 'site', 1),
('shop.enable_registration', 'true', 'Enable user registration', 'boolean', 'shop', 1),
('shop.enable_guest_checkout', 'true', 'Enable guest checkout', 'boolean', 'shop', 1),
('shop.force_login_for_checkout', 'false', 'Require login for checkout', 'boolean', 'shop', 1),
('shop.enable_wishlist', 'true', 'Enable wishlist functionality', 'boolean', 'shop', 1),
('shop.enable_compare', 'true', 'Enable product comparison', 'boolean', 'shop', 1),
('shop.enable_reviews', 'true', 'Enable user reviews', 'boolean', 'shop', 1),
('shop.enable_ratings', 'true', 'Enable product ratings', 'boolean', 'shop', 1),
('tax.enable_tax', 'true', 'Enable tax calculation', 'boolean', 'tax', 1),
('tax.default_rate', '0.08', 'Default tax rate (decimal)', 'number', 'tax', 1),
('tax.calculate_based_on', 'shipping_address', 'Calculate tax based on billing or shipping address', 'string', 'tax', 1),
('shipping.enable_free_shipping', 'true', 'Enable free shipping threshold', 'boolean', 'shipping', 1),
('shipping.free_shipping_threshold', '100.00', 'Minimum order amount for free shipping', 'number', 'shipping', 1),
('shipping.enable_flat_rate', 'true', 'Enable flat rate shipping', 'boolean', 'shipping', 1),
('shipping.flat_rate_amount', '10.00', 'Flat rate shipping cost', 'number', 'shipping', 1),
('payment.enable_stripe', 'false', 'Enable Stripe payments', 'boolean', 'payment', 1),
('payment.enable_paypal', 'false', 'Enable PayPal payments', 'boolean', 'payment', 1),
('payment.enable_cod', 'true', 'Enable Cash on Delivery', 'boolean', 'payment', 1),
('seo.enable_xml_sitemap', 'true', 'Enable XML sitemap generation', 'boolean', 'seo', 1),
('seo.enable_json_ld', 'true', 'Enable JSON-LD structured data', 'boolean', 'seo', 1),
('social.enable_google_login', 'true', 'Enable Google OAuth login', 'boolean', 'social', 1),
('social.enable_facebook_login', 'true', 'Enable Facebook OAuth login', 'boolean', 'social', 1),
('notifications.enable_email', 'true', 'Enable email notifications', 'boolean', 'notifications', 1),
('notifications.enable_sms', 'false', 'Enable SMS notifications (requires configuration)', 'boolean', 'notifications', 1),
('advanced.enable_caching', 'true', 'Enable system caching', 'boolean', 'advanced', 1),
('advanced.cache_ttl_minutes', '60', 'Cache time-to-live in minutes', 'number', 'advanced', 1),
('advanced.enable_maintenance_mode', 'false', 'Enable maintenance mode (admin only)', 'boolean', 'advanced', 1);

-- Insert default loyalty programme configuration
INSERT INTO loyalty_programme_config (points_per_dollar_spent, points_per_review, points_per_social_share, points_per_referral, points_per_birthday, minimum_points_to_redeem, points_to_dollar_ratio, expiry_days) 
VALUES (1.00, 10, 5, 100, 50, 100, 0.0100, 365);

-- Insert default loyalty rewards
INSERT INTO loyalty_rewards (reward_name, description, points_required, reward_type, reward_value) VALUES
('10% Discount', 'Redeem points for 10% discount on next purchase', 500, 'discount', 10.00),
('Free Shipping', 'Free shipping on next order', 200, 'discount', 0.00),
('Birthday Bonus', 'Special birthday reward', 150, 'exclusive_access', 0.00),
('Early Access', 'Early access to sales and new products', 300, 'exclusive_access', 0.00),
('5% Discount', 'Redeem points for 5% discount on next purchase', 300, 'discount', 5.00);

-- Insert default country settings
INSERT INTO country_settings (country_code, country_name, currency_code, tax_rate, shipping_zone) VALUES
('US', 'United States', 'USD', 0.0800, 'Domestic'),
('CA', 'Canada', 'CAD', 0.0500, 'North America'),
('GB', 'United Kingdom', 'GBP', 0.2000, 'Europe'),
('DE', 'Germany', 'EUR', 0.1900, 'Europe'),
('FR', 'France', 'EUR', 0.2000, 'Europe'),
('IN', 'India', 'INR', 0.1800, 'Asia'),
('JP', 'Japan', 'JPY', 0.1000, 'Asia'),
('AU', 'Australia', 'AUD', 0.1000, 'Oceania'),
('SG', 'Singapore', 'SGD', 0.0700, 'Asia'),
('NL', 'Netherlands', 'EUR', 0.2100, 'Europe');

-- Insert default currency rates (sample rates)
INSERT INTO currency_rates (from_currency, to_currency, rate) VALUES
('USD', 'EUR', 0.85),
('USD', 'GBP', 0.73),
('USD', 'JPY', 110.00),
('USD', 'CAD', 1.25),
('USD', 'AUD', 1.35),
('USD', 'CHF', 0.92),
('USD', 'CNY', 6.45),
('USD', 'INR', 74.50),
('USD', 'BRL', 5.25),
('USD', 'SGD', 1.35),
('USD', 'ZAR', 15.50),
('EUR', 'USD', 1.18),
('GBP', 'USD', 1.37),
('JPY', 'USD', 0.0091);

-- Insert default language translations (English)
INSERT INTO language_translations (language_code, translation_key, translation_value, context) VALUES
('en', 'welcome', 'Welcome to EasyShop', 'common'),
('en', 'login', 'Login', 'common'),
('en', 'register', 'Register', 'common'),
('en', 'cart', 'Cart', 'common'),
('en', 'checkout', 'Checkout', 'common'),
('en', 'products', 'Products', 'common'),
('en', 'categories', 'Categories', 'common'),
('en', 'orders', 'My Orders', 'common'),
('en', 'profile', 'My Profile', 'common'),
('en', 'settings', 'Settings', 'common'),
('en', 'logout', 'Logout', 'common'),
('en', 'search_placeholder', 'Search products...', 'ui'),
('en', 'add_to_cart', 'Add to Cart', 'ui'),
('en', 'buy_now', 'Buy Now', 'ui'),
('en', 'view_details', 'View Details', 'ui'),
('en', 'total_price', 'Total Price', 'ui'),
('en', 'quantity', 'Quantity', 'ui'),
('en', 'price', 'Price', 'ui'),
('en', 'description', 'Description', 'ui'),
('en', 'reviews', 'Reviews', 'ui'),
('en', 'rating', 'Rating', 'ui'),
('en', 'in_stock', 'In Stock', 'ui'),
('en', 'out_of_stock', 'Out of Stock', 'ui'),
('en', 'free_shipping', 'Free Shipping', 'ui'),
('en', 'on_sale', 'On Sale', 'ui'),
('en', 'new_arrivals', 'New Arrivals', 'ui'),
('en', 'best_sellers', 'Best Sellers', 'ui'),
('en', 'discount', 'Discount', 'ui'),
('en', 'original_price', 'Original Price', 'ui'),
('en', 'sale_price', 'Sale Price', 'ui'),
('en', 'save_amount', 'You save {amount}', 'ui'),
('en', 'shipping_info', 'Shipping Information', 'checkout'),
('en', 'billing_address', 'Billing Address', 'checkout'),
('en', 'shipping_address', 'Shipping Address', 'checkout'),
('en', 'payment_method', 'Payment Method', 'checkout'),
('en', 'order_summary', 'Order Summary', 'checkout'),
('en', 'continue_shopping', 'Continue Shopping', 'checkout'),
('en', 'proceed_to_checkout', 'Proceed to Checkout', 'checkout'),
('en', 'place_order', 'Place Order', 'checkout'),
('en', 'order_placed_successfully', 'Order placed successfully!', 'checkout'),
('en', 'order_number', 'Order Number', 'checkout'),
('en', 'thank_you_for_your_order', 'Thank you for your order!', 'checkout'),
('en', 'track_order', 'Track Order', 'checkout'),
('en', 'order_status_processing', 'Processing', 'order'),
('en', 'order_status_shipped', 'Shipped', 'order'),
('en', 'order_status_delivered', 'Delivered', 'order'),
('en', 'order_status_cancelled', 'Cancelled', 'order'),
('en', 'order_status_refunded', 'Refunded', 'order'),
('en', 'payment_status_pending', 'Pending', 'payment'),
('en', 'payment_status_paid', 'Paid', 'payment'),
('en', 'payment_status_failed', 'Failed', 'payment'),
('en', 'payment_status_refunded', 'Refunded', 'payment'),
('en', 'loyalty_points', 'Loyalty Points', 'loyalty'),
('en', 'my_points', 'My Points', 'loyalty'),
('en', 'points_balance', 'Points Balance', 'loyalty'),
('en', 'redeem_points', 'Redeem Points', 'loyalty'),
('en', 'loyalty_program', 'Loyalty Program', 'loyalty'),
('en', 'earn_points', 'Earn Points', 'loyalty'),
('en', 'spend_points', 'Spend Points', 'loyalty'),
('en', 'points_history', 'Points History', 'loyalty'),
('en', 'no_reviews_yet', 'No reviews yet', 'reviews'),
('en', 'write_review', 'Write a Review', 'reviews'),
('en', 'be_the_first_to_review', 'Be the first to review this product', 'reviews'),
('en', 'overall_rating', 'Overall Rating', 'reviews'),
('en', 'your_rating', 'Your Rating', 'reviews'),
('en', 'your_review', 'Your Review', 'reviews'),
('en', 'review_title', 'Review Title', 'reviews'),
('en', 'submit_review', 'Submit Review', 'reviews'),
('en', 'verified_purchase', 'Verified Purchase', 'reviews'),
('en', 'helpful', 'Helpful', 'reviews'),
('en', 'not_helpful', 'Not Helpful', 'reviews'),
('en', 'report_review', 'Report Review', 'reviews'),
('en', 'currency_usd', 'US Dollar', 'currency'),
('en', 'currency_eur', 'Euro', 'currency'),
('en', 'currency_gbp', 'British Pound', 'currency'),
('en', 'currency_jpy', 'Japanese Yen', 'currency'),
('en', 'currency_cad', 'Canadian Dollar', 'currency'),
('en', 'currency_aud', 'Australian Dollar', 'currency'),
('en', 'currency_inr', 'Indian Rupee', 'currency');