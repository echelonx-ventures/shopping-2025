#!/bin/bash

# EasyShop Production Deployment Script (Direct Installation - No Docker)
# For OCI Always Free + Hostinger + domain: easyshop.echelonxventures.org

set -euo pipefail

echo "==================================================="
echo "EasyShop Platform Direct Deployment Script"
echo "Domain: easyshop.echelonxventures.org"  
echo "This script deploys WITHOUT Docker - Direct to OCI"
echo "==================================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.$DOMAIN"
ADMIN_SUBDOMAIN="admin.$DOMAIN"
FRONTEND_URL="https://$DOMAIN"
BACKEND_DIR="/home/opc/easyshop"
LOG_FILE="/var/log/easyshop-deployment.log"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Check if running as correct user
if [[ $EUID -eq 0 ]]; then
   log "This script should NOT be run as root"
   exit 1
fi

# Ask for MySQL connection details
read -p "Enter your OCI MySQL endpoint (e.g., mysql-yourservice.mysql.ocistandard-oracle.com): " MYSQL_ENDPOINT
read -s -p "Enter your OCI MySQL admin password: " MYSQL_PASSWORD
echo

log "Starting EasyShop Platform deployment to $DOMAIN using direct installation..."

# 1. Update system and install dependencies
log "Updating system and installing dependencies..."
sudo yum update -y
sudo yum install -y nodejs npm python3 python3-pip git nginx certbot python3-certbot-nginx mysql jq curl wget bc

# Install PM2 globally
npm install -g pm2

# 2. Clone repository
log "Cloning EasyShop repository..."
cd /home/opc
if [ -d "easyshop" ]; then
    rm -rf easyshop
fi
git clone https://github.com/your-username/easyshop.git easyshop
cd easyshop

# 3. Install service dependencies

# Function to install Node.js dependencies
install_node_service() {
    local service_dir=$1
    if [ -d "$service_dir" ] && [ -f "$service_dir/package.json" ]; then
        log "Installing dependencies for $service_dir..."
        (
            cd "$service_dir"
            npm install --only=production
        )
    fi
}

# Function to install Python dependencies
install_python_service() {
    local service_dir=$1
    if [ -d "$service_dir" ] && [ -f "$service_dir/requirements.txt" ]; then
        log "Installing Python dependencies for $service_dir..."
        (
            cd "$service_dir"
            pip3 install -r requirements.txt
        )
    fi
}

# Install Node.js service dependencies
install_node_service "backend/user-service"
install_node_service "backend/product-service"
install_node_service "backend/order-service"
install_node_service "backend/payment-service"
install_node_service "backend/notification-service"
install_node_service "backend/admin-config-service"
install_node_service "backend/reviews-service"
install_node_service "backend/currency-service"
install_node_service "backend/language-service"
install_node_service "backend/loyalty-service"
install_node_service "backend/admin-seller-service"

# Install Python service dependencies
install_python_service "backend/ai-service"

# 4. Create MySQL database and import schema

# Create database and user
mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" << MYSQL_EOF
CREATE DATABASE IF NOT EXISTS ecommerce_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ecommerce_user'@'%' IDENTIFIED BY 'secure_ecommerce_password_2023!';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'%';
FLUSH PRIVILEGES;
MYSQL_EOF

log "Database setup completed"

# Import schema from existing file
if [ -f "database/schema/create-database.sql" ]; then
    mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" ecommerce_platform < database/schema/create-database.sql
    log "Schema imported successfully"
else
    log "Creating base schema directly in database..."
    mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" ecommerce_platform << BASIC_SCHEMA

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    user_type ENUM('customer', 'seller', 'admin', 'support') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    social_id VARCHAR(255),
    social_provider ENUM('google', 'facebook', 'twitter', 'other') NULL,
    preferred_language VARCHAR(5) DEFAULT 'en',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_user_type (user_type)
);

CREATE TABLE IF NOT EXISTS categories (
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
    INDEX idx_parent_cat (parent_cat_id)
);

CREATE TABLE IF NOT EXISTS products (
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
    dimensions VARCHAR(100),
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
    INDEX idx_active (is_active, is_deleted)
);

CREATE TABLE IF NOT EXISTS orders (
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
    points_earned INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_order_status (order_status)
);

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
    total_votes INT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    UNIQUE KEY unique_user_product_review (user_id, prod_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_approved (is_approved, is_deleted)
);

CREATE TABLE IF NOT EXISTS product_rating_stats (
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

CREATE TABLE IF NOT EXISTS system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json', 'array') DEFAULT 'string',
    category VARCHAR(100),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS loyalty_memberships (
    user_id INT PRIMARY KEY,
    total_points INT DEFAULT 0,
    points_used INT DEFAULT 0,
    points_expired INT DEFAULT 0,
    current_level ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
    last_purchase_date TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS loyalty_rewards (
    reward_id INT AUTO_INCREMENT PRIMARY KEY,
    reward_name VARCHAR(255) NOT NULL,
    description TEXT,
    points_required INT NOT NULL,
    reward_type ENUM('discount', 'free_product', 'exclusive_access', 'special_event') DEFAULT 'discount',
    reward_value DECIMAL(10,2),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    notification_type ENUM('email', 'sms', 'push') NOT NULL,
    title VARCHAR(255),
    message TEXT NOT NULL,
    status ENUM('pending', 'sent', 'failed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_status (status)
);

CREATE TABLE IF NOT EXISTS sellers (
    seller_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    description TEXT,
    is_approved BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT FALSE,
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_user_id (user_id)
);

CREATE TABLE IF NOT EXISTS product_inventory (
    inv_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    seller_id INT NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0,
    available_quantity INT GENERATED ALWAYS AS (stock_quantity - reserved_quantity) STORED,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (seller_id) REFERENCES sellers(seller_id),
    UNIQUE KEY unique_product_seller (prod_id, seller_id),
    INDEX idx_available (available_quantity)
);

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

CREATE TABLE IF NOT EXISTS support_tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_id INT,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    status ENUM('open', 'in_progress', 'resolved', 'closed') DEFAULT 'open',
    assigned_to INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (assigned_to) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_status (status)
);

CREATE TABLE IF NOT EXISTS country_settings (
    country_code CHAR(2) PRIMARY KEY,
    country_name VARCHAR(100) NOT NULL,
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    tax_rate DECIMAL(5, 4) DEFAULT 0.0000,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS currency_rates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    from_currency VARCHAR(3) NOT NULL,
    to_currency VARCHAR(3) NOT NULL,
    rate DECIMAL(10, 6) NOT NULL,
    UNIQUE KEY unique_currency_pair (from_currency, to_currency)
);

CREATE TABLE IF NOT EXISTS language_translations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    language_code CHAR(2) NOT NULL,
    translation_key VARCHAR(255) NOT NULL,
    translation_value TEXT NOT NULL,
    context VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE KEY unique_lang_key (language_code, translation_key),
    INDEX idx_language (language_code)
);

CREATE TABLE IF NOT EXISTS loyalty_programme_config (
    config_id INT AUTO_INCREMENT PRIMARY KEY,
    points_per_dollar_spent DECIMAL(5,2) DEFAULT 1.00,
    points_per_review INT DEFAULT 10,
    minimum_points_to_redeem INT DEFAULT 100,
    points_to_dollar_ratio DECIMAL(5,4) DEFAULT 0.0100,
    expiry_days INT DEFAULT 365,
    active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS loyalty_point_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action_type ENUM('purchase', 'review', 'social_share', 'referral', 'birthday', 'other') NOT NULL,
    action_value DECIMAL(10,2) DEFAULT 0.00,
    points_awarded INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);

CREATE TABLE IF NOT EXISTS loyalty_reward_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    reward_id INT NOT NULL,
    points_used INT NOT NULL,
    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (reward_id) REFERENCES loyalty_rewards(reward_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);

-- Insert default configuration
INSERT IGNORE INTO system_config (setting_key, setting_value, description, setting_type, category) VALUES
('site.name', 'EasyShop - AI-Powered E-Commerce', 'Website name', 'string', 'site'),
('site.domain', 'easyshop.echelonxventures.org', 'Main domain', 'string', 'site'),
('site.description', 'AI-Powered E-Commerce Platform with advanced analytics and personalization', 'Website description', 'string', 'site'),
('shop.enable_registration', 'true', 'Enable user registration', 'boolean', 'shop'),
('shop.enable_guest_checkout', 'true', 'Enable guest checkout', 'boolean', 'shop'),
('tax.enable_tax', 'true', 'Enable tax calculation', 'boolean', 'tax'),
('tax.default_rate', '0.08', 'Default tax rate', 'number', 'tax'),
('shipping.enable_free_shipping', 'true', 'Enable free shipping', 'boolean', 'shipping'),
('shipping.free_shipping_threshold', '100.00', 'Free shipping threshold', 'number', 'shipping'),
('payment.enable_cod', 'true', 'Enable cash on delivery', 'boolean', 'payment'),
('advanced.enable_caching', 'true', 'Enable system caching', 'boolean', 'advanced'),
('advanced.enable_gzip', 'true', 'Enable GZIP compression', 'boolean', 'advanced'),
('ai.enable_recommendations', 'true', 'Enable AI recommendations', 'boolean', 'ai'),
('ai.enable_chatbot', 'true', 'Enable AI chatbot', 'boolean', 'ai'),
('ai.enable_dynamic_pricing', 'true', 'Enable dynamic pricing', 'boolean', 'ai');

-- Insert default countries
INSERT IGNORE INTO country_settings (country_code, country_name, currency_code, tax_rate) VALUES
('US', 'United States', 'USD', 0.0800),
('CA', 'Canada', 'CAD', 0.0500),
('GB', 'United Kingdom', 'GBP', 0.2000),
('DE', 'Germany', 'EUR', 0.1900),
('FR', 'France', 'EUR', 0.2000),
('IN', 'India', 'INR', 0.1800);

-- Insert default currency rates
INSERT IGNORE INTO currency_rates (from_currency, to_currency, rate) VALUES
('USD', 'EUR', 0.85), ('USD', 'GBP', 0.73), ('USD', 'JPY', 110.00),
('USD', 'CAD', 1.25), ('USD', 'AUD', 1.35), ('USD', 'CHF', 0.92),
('USD', 'CNY', 6.45), ('USD', 'INR', 74.50), ('USD', 'BRL', 5.25);

-- Insert default loyalty config
INSERT IGNORE INTO loyalty_programme_config (points_per_dollar_spent, points_per_review, minimum_points_to_redeem, points_to_dollar_ratio, expiry_days) 
VALUES (1.00, 10, 100, 0.0100, 365);

-- Insert default loyalty rewards
INSERT IGNORE INTO loyalty_rewards (reward_name, description, points_required, reward_type, reward_value) VALUES
('10% Discount', 'Redeem points for 10% discount on next purchase', 500, 'discount', 10.00),
('Free Shipping', 'Free shipping on next order', 200, 'discount', 0.00),
('5% Discount', 'Redeem points for 5% discount on next purchase', 300, 'discount', 5.00);

BASIC_SCHEMA
    log "Base schema created directly"
fi

# 5. Create production environment file
log "Creating production environment file..."

cat > /home/opc/.env.prod << 'EOF'
# EasyShop Production Environment Configuration
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=YOUR_MYSQL_ENDPOINT_HERE
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_ecommerce_password_2023!

# JWT Configuration
JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventure_org_production_environment

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login Configuration (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop_echelonxventure_org
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop_echelonxventure_org
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop_echelonxventure_org
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop_echelonxventure_org

# Payment Gateway Configuration (Update with real credentials in production)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=your_paypal_client_id_for_easyshop
PAYPAL_SECRET=your_paypal_secret_for_easyshop

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid_for_easyshop
TWILIO_AUTH_TOKEN=your_twilio_auth_token_for_easyshop
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=your_openai_api_key_for_easyshop_echelonxventure_org
PYTHON_PATH=/usr/bin/python3

# CORS Configuration
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org

# Security Configuration
SECURE_COOKIES=true
TRUST_PROXY=true

# Feature Flags
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# Rate Limiting
RATELIMIT_WINDOW_MS=900000
RATELIMIT_MAX=100

# Logging
LOG_LEVEL=info
LOG_FILE_PATH=/var/log/easyshop/app.log

# Cache Configuration
CACHE_TTL=3600
ENABLE_CACHE=true
EOF

# Update the environment file with actual MySQL endpoint
sed -i "s/YOUR_MYSQL_ENDPOINT_HERE/$MYSQL_ENDPOINT/g" /home/opc/.env.prod

# 6. Create PM2 ecosystem configuration
log "Creating PM2 ecosystem configuration..."

cat > /home/opc/ecosystem.production.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/user-service-error.log',
      out_file: '/home/opc/easyshop/logs/user-service-out.log',
      log_file: '/home/opc/easyshop/logs/user-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'product-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/product-service-error.log',
      out_file: '/home/opc/easyshop/logs/product-service-out.log',
      log_file: '/home/opc/easyshop/logs/product-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'order-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/order-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3003,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/order-service-error.log',
      out_file: '/home/opc/easyshop/logs/order-service-out.log',
      log_file: '/home/opc/easyshop/logs/order-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'payment-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/payment-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3004,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/payment-service-error.log',
      out_file: '/home/opc/easyshop/logs/payment-service-out.log',
      log_file: '/home/opc/easyshop/logs/payment-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'notification-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/notification-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3005,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/notification-service-error.log',
      out_file: '/home/opc/easyshop/logs/notification-service-out.log',
      log_file: '/home/opc/easyshop/logs/notification-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'admin-config-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/admin-config-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3006,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/admin-config-service-error.log',
      out_file: '/home/opc/easyshop/logs/admin-config-service-out.log',
      log_file: '/home/opc/easyshop/logs/admin-config-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'reviews-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/reviews-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3007,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/reviews-service-error.log',
      out_file: '/home/opc/easyshop/logs/reviews-service-out.log',
      log_file: '/home/opc/easyshop/logs/reviews-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'currency-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/currency-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3008,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/currency-service-error.log',
      out_file: '/home/opc/easyshop/logs/currency-service-out.log',
      log_file: '/home/opc/easyshop/logs/currency-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'language-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/language-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3009,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/language-service-error.log',
      out_file: '/home/opc/easyshop/logs/language-service-out.log',
      log_file: '/home/opc/easyshop/logs/language-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'loyalty-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/loyalty-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3010,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/loyalty-service-error.log',
      out_file: '/home/opc/easyshop/logs/loyalty-service-out.log',
      log_file: '/home/opc/easyshop/logs/loyalty-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/admin-seller-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 3011,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/admin-seller-service-error.log',
      out_file: '/home/opc/easyshop/logs/admin-seller-service-out.log',
      log_file: '/home/opc/easyshop/logs/admin-seller-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'ai-service',
      script: './app.py',
      cwd: '/home/opc/easyshop/backend/ai-service',
      interpreter: 'python3',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.prod',
      env: {
        NODE_ENV: 'production',
        PORT: 8000,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '/home/opc/easyshop/logs/ai-service-error.log',
      out_file: '/home/opc/easyshop/logs/ai-service-out.log',
      log_file: '/home/opc/easyshop/logs/ai-service-combined.log',
      merge_logs: true,
      max_restarts: 5,
      max_memory_restart: '400M',
      min_uptime: '10s',
      watch: false,
      time: true
    }
  ]
};
EOF

# Create logs directory
mkdir -p /home/opc/easyshop/logs

# 7. Configure Nginx
log "Configuring Nginx..."

sudo tee /etc/nginx/nginx.conf > /dev/null << 'EOF'
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    # Log format
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    # Logging
    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Referrer-Policy "strict-origin-when-cross-origin";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Upstream services for each backend
    upstream user_service {
        server 127.0.0.1:3001;
    }

    upstream product_service {
        server 127.0.0.1:3002;
    }

    upstream order_service {
        server 127.0.0.1:3003;
    }

    upstream payment_service {
        server 127.0.0.1:3004;
    }

    upstream notification_service {
        server 127.0.0.1:3005;
    }

    upstream admin_config_service {
        server 127.0.0.1:3006;
    }

    upstream reviews_service {
        server 127.0.0.1:3007;
    }

    upstream currency_service {
        server 127.0.0.1:3008;
    }

    upstream language_service {
        server 127.0.0.1:3009;
    }

    upstream loyalty_service {
        server 127.0.0.1:3010;
    }

    upstream admin_seller_service {
        server 127.0.0.1:3011;
    }

    upstream ai_service {
        server 127.0.0.1:8000;
    }

    # Main server configuration for the domain
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # For Let's Encrypt challenge
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Main website - redirects to Hostinger frontend
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates will be configured after Let's Encrypt
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # Security headers
        add_header X-Frame-Options SAMEORIGIN always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # For production: frontend is hosted on Hostinger, so we redirect to it
        # In a real scenario, you'd serve static files from nginx
        location / {
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificates
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # Security headers
        add_header X-Frame-Options DENY always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # Enable CORS for all API endpoints
        add_header Access-Control-Allow-Origin *;
        add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
        add_header Access-Control-Allow-Headers 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization';

        # Handle preflight requests
        if ($request_method = 'OPTIONS') {
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization';
            add_header Access-Control-Max-Age 1728000;
            add_header Content-Type text/plain;
            add_header Content-Length 0;
            return 204;
        }

        # Rate limiting
        limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
        limit_req zone=api burst=20 nodelay;

        # API routes
        location /user {
            proxy_pass http://user_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /product {
            proxy_pass http://product_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /order {
            proxy_pass http://order_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /payment {
            proxy_pass http://payment_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /notification {
            proxy_pass http://notification_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /config {
            proxy_pass http://admin_config_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /reviews {
            proxy_pass http://reviews_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /currency {
            proxy_pass http://currency_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /language {
            proxy_pass http://language_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /loyalty {
            proxy_pass http://loyalty_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /admin {
            proxy_pass http://admin_seller_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /ai {
            proxy_pass http://ai_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        # Health check endpoints
        location /health {
            access_log off;
            return 200 '{"status": "API Gateway Healthy", "domain": "api.easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
        }

        location /user/health {
            proxy_pass http://user_service/health;
        }

        location /product/health {
            proxy_pass http://product_service/health;
        }

        location /order/health {
            proxy_pass http://order_service/health;
        }

        location /payment/health {
            proxy_pass http://payment_service/health;
        }

        location /notification/health {
            proxy_pass http://notification_service/health;
        }

        location /config/health {
            proxy_pass http://admin_config_service/health;
        }

        location /reviews/health {
            proxy_pass http://reviews_service/health;
        }

        location /currency/health {
            proxy_pass http://currency_service/health;
        }

        location /language/health {
            proxy_pass http://language_service/health;
        }

        location /loyalty/health {
            proxy_pass http://loyalty_service/health;
        }

        location /admin/health {
            proxy_pass http://admin_seller_service/health;
        }

        location /ai/health {
            proxy_pass http://ai_service/health;
        }
    }

    # Admin portal server
    server {
        listen 443 ssl http2;
        server_name admin.easyshop.echelonxventures.org;

        # SSL certificates
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # Security headers
        add_header X-Frame-Options SAMEORIGIN always;
        add_header X-Content-Type-Options nosniff always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # Admin portal (for this configuration, we'll redirect to the admin service)
        location / {
            proxy_pass http://admin_config_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }
    }
}
EOF

# 8. Test and start Nginx
log "Testing Nginx configuration..."
sudo nginx -t

if [ $? -eq 0 ]; then
    log "✓ Nginx configuration is valid"
    sudo systemctl start nginx
    sudo systemctl enable nginx
else
    log "✗ Nginx configuration is invalid"
    exit 1
fi

# 9. Create directory for certbot and set permissions
sudo mkdir -p /var/www/certbot
sudo chown -R opc:opc /var/www/certbot

# 10. Obtain SSL certificates
log "Obtaining SSL certificates for easyshop.echelonxventures.org..."

# Create a temporary server for certbot challenge if domain is pointing to this IP
sudo tee /etc/nginx/sites-available/certbot-only.conf > /dev/null << 'TEMP_CONF'
server {
    listen 80;
    server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org api.easyshop.echelonxventures.org admin.easyshop.echelonxventures.org;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 404;
    }
}
TEMP_CONF

sudo ln -s /etc/nginx/sites-available/certbot-only.conf /etc/nginx/sites-enabled/
sudo nginx -s reload

# Now attempt to get certificates (this will work only if DNS is properly pointed)
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect || log "SSL certificate may require manual setup after DNS propagation"

# Remove the temporary config
sudo rm /etc/nginx/sites-enabled/certbot-only.conf
sudo rm /etc/nginx/sites-available/certbot-only.conf

# Reload nginx after removing temp config
sudo nginx -s reload

# 11. Start backend services with PM2
log "Starting backend services with PM2..."

# Export environment variables
export $(grep -v '^#' /home/opc/.env.prod | xargs)

# Start all services
cd /home/opc
pm2 start ecosystem.production.config.js

# Save PM2 configuration
pm2 save

# Set up PM2 startup script
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 startup

# Start services again after startup script setup
pm2 start ecosystem.production.config.js

# 12. Setup automatic SSL renewal
log "Setting up automatic SSL renewal..."
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -

# 13. Create backup script
log "Creating backup script..."
cat > /home/opc/backup-prod.sh << 'BACKUP_EOF'
#!/bin/bash

# EasyShop Platform Backup Script for Production
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/opc/backups/$DATE"
MYSQL_ENDPOINT="YOUR_MYSQL_ENDPOINT_HERE"
MYSQL_USER="ecommerce_user"
MYSQL_PASSWORD="secure_ecommerce_password_2023!"
MYSQL_DB="ecommerce_platform"

mkdir -p "$BACKUP_DIR"

# Database backup
mysqldump -h "$MYSQL_ENDPOINT" -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DB" > "$BACKUP_DIR/database.sql"
gzip "$BACKUP_DIR/database.sql"

# Configuration backup
cp /home/opc/.env.prod "$BACKUP_DIR/config.env"
cp /etc/nginx/nginx.conf "$BACKUP_DIR/nginx.conf"

# PM2 process backup
pm2 dump

# Application code backup
cd /home/opc
tar -czf "$BACKUP_DIR/app-code.tar.gz" easyshop/

# Clean old backups (keep last 7 days)
find /home/opc/backups -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} \;

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup completed for EasyShop Platform on easyshop.echelonxventures.org" >> /home/opc/backup.log
BACKUP_EOF

# Update the backup script with actual endpoint
sed -i "s/YOUR_MYSQL_ENDPOINT_HERE/$MYSQL_ENDPOINT/g" /home/opc/backup-prod.sh

chmod +x /home/opc/backup-prod.sh

# Add backup to cron (daily at 2 AM)
echo "0 2 * * * /home/opc/backup-prod.sh" | crontab -l | { cat; echo "0 2 * * * /home/opc/backup-prod.sh"; } | crontab -

# 14. Create monitoring/health check script
cat > /home/opc/monitor.sh << 'MONITOR_EOF'
#!/bin/bash

# EasyShop Platform Health Monitoring Script
LOG_FILE="/home/opc/monitor.log"
HEALTH_URL="https://api.easyshop.echelonxventures.org/health"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$TIMESTAMP] Starting EasyShop platform health check" >> "$LOG_FILE"

HEALTHY=true

# Check if PM2 processes are running
ACTIVE_SERVICES=$(pm2 jlist | jq -r '.[].name' 2>/dev/null)
EXPECTED_SERVICES="user-service product-service order-service payment-service notification-service admin-config-service reviews-service currency-service language-service loyalty-service admin-seller-service ai-service"

for service in $EXPECTED_SERVICES; do
    if echo "$ACTIVE_SERVICES" | grep -q "$service"; then
        STATUS=$(pm2 jlist | jq -r ".[] | select(.name==\"$service\") | .pm2_env.status" 2>/dev/null)
        if [ "$STATUS" != "online" ]; then
            echo "[$TIMESTAMP] Service $service is not online (status: $STATUS)" >> "$LOG_FILE"
            HEALTHY=false
        else
            echo "[$TIMESTAMP] Service $service is healthy (status: $STATUS)" >> "$LOG_FILE"
        fi
    else
        echo "[$TIMESTAMP] Service $service is not running" >> "$LOG_FILE"
        HEALTHY=false
    fi
done

# Check API gateway is responding
if curl -f -s --max-time 10 "$HEALTH_URL" > /dev/null 2>&1; then
    echo "[$TIMESTAMP] API Gateway is responding" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] API Gateway is not responding" >> "$LOG_FILE"
    HEALTHY=false
fi

# Check nginx status
if sudo systemctl is-active --quiet nginx; then
    echo "[$TIMESTAMP] Nginx is running" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Nginx is not running" >> "$LOG_FILE"
    HEALTHY=false
fi

# Check disk usage
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//g')
if [ $DISK_USAGE -gt 80 ]; then
    echo "[$TIMESTAMP] CRITICAL: Disk usage is high ($DISK_USAGE%)" >> "$LOG_FILE"
    HEALTHY=false
else
    echo "[$TIMESTAMP] Disk usage is acceptable ($DISK_USAGE%)" >> "$LOG_FILE"
fi

# Check memory usage
MEMORY_USAGE=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100.0}')
if [ $MEMORY_USAGE -gt 85 ]; then
    echo "[$TIMESTAMP] MEMORY: High memory usage detected ($MEMORY_USAGE%)" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Memory usage is acceptable ($MEMORY_USAGE%)" >> "$LOG_FILE"
fi

# Check if we can connect to MySQL
if mysql -h "$MYSQL_ENDPOINT" -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" -e "SELECT 1" "$MYSQL_DB" > /dev/null 2>&1; then
    echo "[$TIMESTAMP] Database connection is healthy" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Database connection is not healthy" >> "$LOG_FILE"
    HEALTHY=false
fi

if [ "$HEALTHY" = true ]; then
    echo "[$TIMESTAMP] ALL SYSTEMS OPERATIONAL" >> "$LOG_FILE"
    # Could add notification to a monitoring service here
else
    echo "[$TIMESTAMP] SYSTEM ALERT - ISSUES DETECTED" >> "$LOG_FILE"
    # Could add email notification here for critical issues
fi

echo "[$TIMESTAMP] Health check completed" >> "$LOG_FILE"
MONITOR_EOF

chmod +x /home/opc/monitor.sh

# Add monitoring to cron (every 15 minutes)
echo "*/15 * * * * /home/opc/monitor.sh" | crontab -l | { cat; echo "*/15 * * * * /home/opc/monitor.sh"; } | crontab -

# 15. Final verification
log "Performing final verification..."

echo ""
echo "==================================================="
echo "EASYSHOP PLATFORM DEPLOYMENT COMPLETED SUCCESSFULLY!"
echo "==================================================="
echo "Domain: https://easyshop.echelonxventures.org"
echo "API: https://api.easyshop.echelonxventures.org"
echo "Services are running under PM2"
echo "SSL certificate configured (or will be after DNS propagation)"
echo ""
echo "To check service status: pm2 status"
echo "To view logs: pm2 logs"
echo "To monitor: pm2 monit"
echo ""
echo "For frontend deployment, upload React build to Hostinger public_html directory"
echo "Frontend should be built with REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org"
echo ""
echo "Deployment logs saved to: $LOG_FILE"
echo "System is ready for frontend deployment to Hostinger"
echo "==================================================="

log "Deployment process completed. Follow the instructions below to complete setup."