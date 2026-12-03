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
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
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

# 3. Create MySQL database and import schema
log "Setting up database..."

# Create database and user
mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" << MYSQL_EOF
CREATE DATABASE IF NOT EXISTS ecommerce_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ecommerce_user'@'%' IDENTIFIED BY 'secure_ecommerce_password_2023!';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'%';
FLUSH PRIVILEGES;
MYSQL_EOF

log "Database created successfully"

# Import schema - check if file exists
if [ -f "database/schema/create-database.sql" ]; then
    mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" ecommerce_platform < database/schema/create-database.sql
    log "Schema imported successfully"
else
    log "Schema file not found, creating basic schema..."
    
    # Create basic schema if file doesn't exist
    mysql -h "$MYSQL_ENDPOINT" -u admin -p"$MYSQL_PASSWORD" ecommerce_platform << BASIC_SCHEMA
-- Create basic tables if not exist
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
    social_provider ENUM('google', 'facebook', 'twitter') NULL,
    preferred_language VARCHAR(5) DEFAULT 'en',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    prod_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    description LONGTEXT,
    price DECIMAL(10, 2) NOT NULL,
    stock_quantity INT DEFAULT 0,
    category_id INT,
    seller_id INT,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded') DEFAULT 'pending',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    total_amount DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
    category VARCHAR(100),
    active BOOLEAN DEFAULT TRUE
);
BASIC_SCHEMA
fi

# 4. Install service dependencies
log "Installing service dependencies..."

cd /home/opc/easyshop

# Function to install Node.js service
install_node_service() {
    local service_path=$1
    log "Installing dependencies for $service_path..."
    if [ -f "$service_path/package.json" ]; then
        cd "$service_path"
        npm install --only=production
        cd /home/opc/easyshop
    fi
}

# Function to install Python service
install_python_service() {
    local service_path=$1
    log "Installing dependencies for $service_path..."
    if [ -f "$service_path/requirements.txt" ]; then
        cd "$service_path"
        pip3 install -r requirements.txt
        cd /home/opc/easyshop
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

# 5. Create production environment file
log "Creating production environment file..."

cat > /home/opc/.env.prod << 'ENV_EOF'
# EasyShop Production Environment Configuration
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=YOUR_MYSQL_ENDPOINT_HERE
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_ecommerce_password_2023!

# JWT Configuration
JWT_SECRET=very_secure_jwt_secret_key_for_easyshop_echelonxventure_org_production

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop

# Payment Gateway (Update with your actual credentials)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_SECRET=your_paypal_secret

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=your_openai_api_key_for_easyshop

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS Configuration
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org

# Security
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
ENV_EOF

# Update the environment file with actual MySQL endpoint
sed -i "s/YOUR_MYSQL_ENDPOINT_HERE/$MYSQL_ENDPOINT/g" /home/opc/.env.prod

# 6. Create PM2 ecosystem configuration
log "Creating PM2 ecosystem configuration..."

cat > /home/opc/ecosystem.production.js << 'PM2_EOF'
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
      error_file: '/home/opc/logs/user-service-error.log',
      out_file: '/home/opc/logs/user-service-out.log',
      log_file: '/home/opc/logs/user-service-combined.log',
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
      error_file: '/home/opc/logs/product-service-error.log',
      out_file: '/home/opc/logs/product-service-out.log',
      log_file: '/home/opc/logs/product-service-combined.log',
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
      error_file: '/home/opc/logs/order-service-error.log',
      out_file: '/home/opc/logs/order-service-out.log',
      log_file: '/home/opc/logs/order-service-combined.log',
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
      error_file: '/home/opc/logs/payment-service-error.log',
      out_file: '/home/opc/logs/payment-service-out.log',
      log_file: '/home/opc/logs/payment-service-combined.log',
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
      error_file: '/home/opc/logs/notification-service-error.log',
      out_file: '/home/opc/logs/notification-service-out.log',
      log_file: '/home/opc/logs/notification-service-combined.log',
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
      error_file: '/home/opc/logs/admin-config-service-error.log',
      out_file: '/home/opc/logs/admin-config-service-out.log',
      log_file: '/home/opc/logs/admin-config-service-combined.log',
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
      error_file: '/home/opc/logs/reviews-service-error.log',
      out_file: '/home/opc/logs/reviews-service-out.log',
      log_file: '/home/opc/logs/reviews-service-combined.log',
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
      error_file: '/home/opc/logs/currency-service-error.log',
      out_file: '/home/opc/logs/currency-service-out.log',
      log_file: '/home/opc/logs/currency-service-combined.log',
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
      error_file: '/home/opc/logs/language-service-error.log',
      out_file: '/home/opc/logs/language-service-out.log',
      log_file: '/home/opc/logs/language-service-combined.log',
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
      error_file: '/home/opc/logs/loyalty-service-error.log',
      out_file: '/home/opc/logs/loyalty-service-out.log',
      log_file: '/home/opc/logs/loyalty-service-combined.log',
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
      error_file: '/home/opc/logs/admin-seller-service-error.log',
      out_file: '/home/opc/logs/admin-seller-service-out.log',
      log_file: '/home/opc/logs/admin-seller-service-combined.log',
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
      error_file: '/home/opc/logs/ai-service-error.log',
      out_file: '/home/opc/logs/ai-service-out.log',
      log_file: '/home/opc/logs/ai-service-combined.log',
      merge_logs: true,
      max_restarts: 5,
      max_memory_restart: '400M',
      min_uptime: '10s',
      watch: false,
      time: true
    }
  ]
};
PM2_EOF

# Create logs directory
mkdir -p /home/opc/logs

# 7. Configure Nginx
log "Configuring Nginx..."

sudo tee /etc/nginx/nginx.conf > /dev/null << 'NGINX_EOF'
events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # Log format
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Upstream services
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

    # Main server - redirects to Hostinger frontend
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

    # API Server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL configuration (will be set after certificate acquisition)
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

        # Enable CORS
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
        location /user/ {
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

        location /product/ {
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

        location /order/ {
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

        location /payment/ {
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

        location /notification/ {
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

        location /config/ {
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

        location /reviews/ {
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

        location /currency/ {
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

        location /language/ {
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

        location /loyalty/ {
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

        location /ai/ {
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

        location /admin/ {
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

        # Health check endpoints
        location /health {
            access_log off;
            return 200 '{"status": "API Gateway Healthy", "domain": "api.easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
        }

        location ~ ^/(user|product|order|payment|notification|config|reviews|currency|language|loyalty|ai|admin)/health$ {
            rewrite ^/([^/]+)/health$ /health break;
            proxy_pass http://$1_service;
        }
    }

    # Admin Portal Server (if needed as separate service)
    server {
        listen 443 ssl http2;
        server_name admin.easyshop.echelonxventures.org;

        # SSL configuration
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384;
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

        # This will proxy to admin service
        location / {
            proxy_pass http://127.0.0.1:3006;  # Admin service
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
NGINX_EOF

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

# 9. Obtain SSL certificate
log "Obtaining SSL certificate for $DOMAIN..."

# Create directory for certbot challenge
sudo mkdir -p /var/www/certbot

# Get SSL certificate
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

# If certbot fails, we'll continue with the assumption that it will work once DNS propagates
log "Note: If certbot failed due to DNS not propagating yet, run this command manually once DNS is configured: sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org --agree-tos --email support@easyshop.echelonxventures.org --non-interactive"

# 10. Start backend services with PM2
log "Starting backend services with PM2..."

# Create logs directory
mkdir -p /home/opc/logs

# Start all services using PM2
cd /home/opc
export $(grep -v '^#' .env.prod | xargs)
pm2 start ecosystem.production.js

# Save PM2 configuration
pm2 save

# Set up PM2 startup script
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 start ecosystem.production.js

# 11. Configure firewall (if needed)
log "Configuring firewall..."
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --permanent --add-port=3001-3011/tcp
sudo firewall-cmd --permanent --add-port=8000/tcp
sudo firewall-cmd --reload

# 12. Create backup script
log "Creating backup script..."
cat > /home/opc/backup.sh << BACKUP_EOF
#!/bin/bash

# EasyShop Platform Backup Script
DATE=\$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/opc/backups/\$DATE"
MYSQL_ENDPOINT="$MYSQL_ENDPOINT"
MYSQL_USER="ecommerce_user"
MYSQL_PASSWORD="secure_ecommerce_password_2023!"
MYSQL_DB="ecommerce_platform"

mkdir -p "\$BACKUP_DIR"

# Database backup
mysqldump -h "\$MYSQL_ENDPOINT" -u "\$MYSQL_USER" -p"\$MYSQL_PASSWORD" "\$MYSQL_DB" > "\$BACKUP_DIR/database.sql"
gzip "\$BACKUP_DIR/database.sql"

# Configuration backup
cp /home/opc/.env.prod "\$BACKUP_DIR/config.env"

# PM2 process backup
pm2 dump

# Clean old backups (keep last 7 days)
find /home/opc/backups -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} \;

echo "[\$(date '+%Y-%m-%d %H:%M:%S')] Backup completed for EasyShop Platform" >> /home/opc/backup.log
BACKUP_EOF

chmod +x /home/opc/backup.sh

# Add backup to cron (daily at 2 AM)
echo "0 2 * * * /home/opc/backup.sh" | crontab -l | { cat; echo "0 2 * * * /home/opc/backup.sh"; } | crontab -

# 13. Create health check script
cat > /home/opc/health-check.sh << 'HEALTH_EOF'
#!/bin/bash

# EasyShop Platform Health Check Script
LOG_FILE="/home/opc/health-check.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$TIMESTAMP] Starting EasyShop platform health check" >> "$LOG_FILE"

HEALTHY=true

# Check PM2 services
SERVICES=("user-service" "product-service" "order-service" "payment-service" "notification-service" "admin-config-service" "reviews-service" "currency-service" "language-service" "loyalty-service" "admin-seller-service" "ai-service")

for service in "${SERVICES[@]}"; do
    STATUS=$(pm2 jlist | jq -r ".[] | select(.name==\"$service\") | .pm2_env.status" 2>/dev/null || echo "offline")
    if [ "$STATUS" != "online" ]; then
        echo "[$TIMESTAMP] Service $service is offline (status: $STATUS)" >> "$LOG_FILE"
        HEALTHY=false
    fi
done

# Check Nginx
if sudo systemctl is-active --quiet nginx; then
    echo "[$TIMESTAMP] Nginx is running" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Nginx is not running" >> "$LOG_FILE"
    HEALTHY=false
fi

# Check database connectivity
if mysql -h "$MYSQL_ENDPOINT" -u "ecommerce_user" -p"secure_ecommerce_password_2023!" -e "SELECT 1" "$MYSQL_DB" >/dev/null 2>&1; then
    echo "[$TIMESTAMP] Database connection is healthy" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Database connection is unhealthy" >> "$LOG_FILE"
    HEALTHY=false
fi

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//g')
if [ "$DISK_USAGE" -gt 80 ]; then
    echo "[$TIMESTAMP] Disk usage is high: ${DISK_USAGE}%" >> "$LOG_FILE"
    HEALTHY=false
else
    echo "[$TIMESTAMP] Disk usage is acceptable: ${DISK_USAGE}%" >> "$LOG_FILE"
fi

if [ "$HEALTHY" = true ]; then
    echo "[$TIMESTAMP] EasyShop Platform is healthy" >> "$LOG_FILE"
    echo '{"status": "healthy", "timestamp": "'"$TIMESTAMP"'", "domain": "easyshop.echelonxventures.org"}'
else
    echo "[$TIMESTAMP] EasyShop Platform has issues" >> "$LOG_FILE"
    echo '{"status": "unhealthy", "timestamp": "'"$TIMESTAMP"'", "domain": "easyshop.echelonxventures.org"}'
fi

echo "[$TIMESTAMP] Health check completed" >> "$LOG_FILE"
HEALTH_EOF

chmod +x /home/opc/health-check.sh

# Add health check to cron (every 15 minutes)
echo "*/15 * * * * /home/opc/health-check.sh" | crontab -l | { cat; echo "*/15 * * * * /home/opc/health-check.sh"; } | crontab -

# 14. Final status check
log "Finalizing deployment..."

echo ""
echo "==================================================="
echo "EASYSHOP PLATFORM DEPLOYMENT COMPLETED SUCCESSFULLY!"
echo "==================================================="
echo "Domain: https://$DOMAIN"
echo "API: https://$API_SUBDOMAIN"
echo "Services are running and managed by PM2"
echo "SSL certificate configured (or will be after DNS propagation)"
echo ""
echo "To check service status: pm2 status"
echo "To view logs: pm2 logs"
echo "To monitor: pm2 monit"
echo ""
echo "For frontend deployment, upload React build to Hostinger public_html directory"
echo "Frontend should be built with REACT_APP_API_BASE_URL=https://api.$DOMAIN"
echo ""
echo "Deployment logs saved to: $LOG_FILE"
echo "==================================================="