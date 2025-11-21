-- Additional tables for the AI-Powered E-Commerce Platform

-- Notifications Table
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

-- Notification Templates Table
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

-- Product Reviews and Ratings Table (if not in original schema)
CREATE TABLE IF NOT EXISTS reviews (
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

-- Wishlist Table (if not in original schema)
CREATE TABLE IF NOT EXISTS wishlist (
    wishlist_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    prod_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_product (user_id, prod_id),
    INDEX idx_user_id (user_id)
);

-- Product Attributes Table
CREATE TABLE product_attributes (
    attr_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    attribute_name VARCHAR(100) NOT NULL,
    attribute_value TEXT NOT NULL,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    INDEX idx_prod_id (prod_id),
    INDEX idx_attr_name (attribute_name)
);

-- Product Variants Table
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

-- Coupons Table (if not in original schema)
CREATE TABLE IF NOT EXISTS coupons (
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

-- Coupon Usage Table (if not in original schema)
CREATE TABLE IF NOT EXISTS coupon_usage (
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

-- Product Tags Table (if not in original schema)
CREATE TABLE IF NOT EXISTS tags (
    tag_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_tags (
    prod_tag_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    tag_id INT NOT NULL,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE,
    UNIQUE KEY unique_product_tag (prod_id, tag_id),
    INDEX idx_product (prod_id),
    INDEX idx_tag (tag_id)
);

-- Sessions Table for Analytics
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

-- AI Recommendations Table (if not in original schema)
CREATE TABLE IF NOT EXISTS ai_recommendations (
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

-- Audit Log Table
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

-- Product Search Log Table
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

-- Add missing indexes to existing tables
-- Add indexes for better performance if they don't exist already
ALTER TABLE products 
ADD INDEX idx_name (name),
ADD INDEX idx_category (category_id),
ADD INDEX idx_price (price),
ADD INDEX idx_rating (rating),
ADD INDEX idx_active (is_active);

ALTER TABLE orders 
ADD INDEX idx_user_id (user_id),
ADD INDEX idx_order_status (order_status),
ADD INDEX idx_payment_status (payment_status),
ADD INDEX idx_order_number (order_number),
ADD INDEX idx_created_at (created_at);

ALTER TABLE users 
ADD INDEX idx_email (email),
ADD INDEX idx_user_type (user_type),
ADD INDEX idx_active (is_active);

-- Add trigger to update product rating after new reviews
DELIMITER $$
CREATE OR REPLACE TRIGGER update_product_rating 
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    UPDATE products 
    SET rating = (
        SELECT AVG(rating) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    ),
    num_reviews = (
        SELECT COUNT(*) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    )
    WHERE prod_id = NEW.prod_id;
END$$
DELIMITER ;

-- Add trigger to update product rating after review updates
DELIMITER $$
CREATE OR REPLACE TRIGGER update_product_rating_after_update
AFTER UPDATE ON reviews
FOR EACH ROW
BEGIN
    UPDATE products 
    SET rating = (
        SELECT AVG(rating) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    ),
    num_reviews = (
        SELECT COUNT(*) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    )
    WHERE prod_id = NEW.prod_id;
END$$
DELIMITER ;

-- Add trigger to update coupon usage count
DELIMITER $$
CREATE OR REPLACE TRIGGER update_coupon_usage 
AFTER INSERT ON coupon_usage
FOR EACH ROW
BEGIN
    UPDATE coupons 
    SET used_count = used_count + 1 
    WHERE coupon_id = NEW.coupon_id;
END$$
DELIMITER ;

-- Add function to generate order number if it doesn't exist yet
DELIMITER $$
CREATE OR REPLACE FUNCTION generate_order_number() 
RETURNS VARCHAR(50)
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE order_num VARCHAR(50);
    DECLARE current_date VARCHAR(8);
    
    SET current_date = DATE_FORMAT(NOW(), '%Y%m%d');
    SET order_num = CONCAT('ORD', current_date, LPAD(FLOOR(RAND() * 1000000), 6, '0'));
    
    WHILE EXISTS(SELECT 1 FROM orders WHERE order_number = order_num) DO
        SET order_num = CONCAT('ORD', current_date, LPAD(FLOOR(RAND() * 1000000), 6, '0'));
    END WHILE;
    
    RETURN order_num;
END$$
DELIMITER ;

-- Insert sample notification template
INSERT INTO notification_templates (name, subject, body, notification_type, created_by) VALUES
('welcome_email', 'Welcome to Our Store!', 'Thank you for registering with us. We hope you enjoy your shopping experience.', 'email', 1),
('order_confirmation', 'Order Confirmation', 'Your order #{{order_number}} has been confirmed. Thank you for your purchase!', 'email', 1),
('order_shipped', 'Order Shipped', 'Your order #{{order_number}} has been shipped. Tracking number: {{tracking_number}}', 'email', 1);

-- Insert sample tags
INSERT INTO tags (name, slug) VALUES
('New Arrivals', 'new-arrivals'),
('Best Sellers', 'best-sellers'),
('On Sale', 'on-sale'),
('Featured', 'featured'),
('Limited Edition', 'limited-edition'),
('Eco-Friendly', 'eco-friendly');

-- Insert sample coupons
INSERT INTO coupons (code, name, description, discount_type, discount_value, minimum_order_amount, usage_limit, start_date, end_date, is_active) VALUES
('WELCOME10', 'Welcome Discount', '10% off for new customers', 'percentage', 10.00, 50.00, 1000, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), TRUE),
('FREESHIP30', 'Free Shipping', 'Free shipping on orders over $30', 'fixed_amount', 0.00, 30.00, 5000, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), TRUE),
('SAVE20NOW', 'Big Sale', '20% off sitewide', 'percentage', 20.00, 0.00, 500, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 7 DAY), TRUE);

-- Insert sample product variants for one of the products
INSERT INTO product_variants (prod_id, name, sku, price, stock_quantity, attributes) VALUES
(1, 'iPhone 15 Pro - 128GB - Natural Titanium', 'IP15P-128-NAT', 999.99, 20, '{"color": "Natural Titanium", "storage": "128GB", "connectivity": "5G"}'),
(1, 'iPhone 15 Pro - 256GB - Natural Titanium', 'IP15P-256-NAT', 1099.99, 15, '{"color": "Natural Titanium", "storage": "256GB", "connectivity": "5G"}'),
(1, 'iPhone 15 Pro - 128GB - Blue Titanium', 'IP15P-128-BLU', 999.99, 10, '{"color": "Blue Titanium", "storage": "128GB", "connectivity": "5G"}');

-- Associate some products with tags
INSERT INTO product_tags (prod_id, tag_id) VALUES
(1, 4), (1, 2), (2, 4), (3, 4), (6, 4), (7, 5);

-- Insert sample reviews
INSERT INTO reviews (prod_id, user_id, order_id, rating, title, review_text, is_verified_purchase, is_approved) VALUES
(1, 3, 1, 5, 'Excellent phone!', 'The iPhone 15 Pro is amazing with great camera quality.', TRUE, TRUE),
(1, 4, 2, 4, 'Good but expensive', 'Great features but a bit overpriced for my budget.', TRUE, TRUE),
(2, 3, 3, 5, 'Perfect for work', 'The MacBook Air M2 handles all my work tasks perfectly.', TRUE, TRUE),
(6, 4, 4, 4, 'Nice watch', 'Good quality watch, comfortable to wear.', TRUE, TRUE),
(7, 3, 5, 5, 'Beautiful dress', 'The dress is even more beautiful in person. Great quality.', TRUE, TRUE);

-- Insert sample wishlist items
INSERT INTO wishlist (user_id, prod_id) VALUES
(3, 3), (3, 5), (4, 6), (4, 7);

-- Insert sample notifications
INSERT INTO notifications (user_id, notification_type, title, message, status) VALUES
(3, 'email', 'Welcome!', 'Welcome to our platform. Enjoy your shopping experience.', 'sent'),
(4, 'email', 'Welcome!', 'Welcome to our platform. Enjoy your shopping experience.', 'sent'),
(3, 'email', 'Order Shipped', 'Your order #ORD20250101001 has been shipped.', 'sent');