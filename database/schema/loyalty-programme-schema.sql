-- Loyalty Programme Database Tables

-- Loyalty Programme Configuration Table
CREATE TABLE IF NOT EXISTS loyalty_programme_config (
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

-- Loyalty Memberships Table
CREATE TABLE IF NOT EXISTS loyalty_memberships (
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

-- Loyalty Point Logs Table
CREATE TABLE IF NOT EXISTS loyalty_point_logs (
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

-- Loyalty Rewards Table
CREATE TABLE IF NOT EXISTS loyalty_rewards (
    reward_id INT AUTO_INCREMENT PRIMARY KEY,
    reward_name VARCHAR(255) NOT NULL,
    description TEXT,
    points_required INT NOT NULL,
    reward_type ENUM('discount', 'free_product', 'exclusive_access', 'special_event') DEFAULT 'discount',
    reward_value DECIMAL(10,2), -- Discount percentage or monetary value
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

-- Loyalty Reward Logs Table
CREATE TABLE IF NOT EXISTS loyalty_reward_logs (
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

-- Insert default loyalty programme configuration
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

-- Insert default loyalty rewards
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

-- Add loyalty points column to orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS points_earned INT DEFAULT 0;

-- Add preferred language to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(5) DEFAULT 'en';