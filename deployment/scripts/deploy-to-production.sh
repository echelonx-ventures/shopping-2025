#!/bin/bash

# EasyShop Deployment Script for Production on OCI + Hostinger
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform Production Deployment"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Check if running as proper user
if [[ $EUID -eq 0 ]]; then
   echo "This script should NOT be run as root" 
   exit 1
fi

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
FRONTEND_DIR="/var/www/html"
LOG_FILE="/var/log/easyshop-deployment.log"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "Starting production deployment for $DOMAIN..."

# 1. Check if required tools are installed
log "Checking system dependencies..."
REQUIRED_TOOLS=("node" "npm" "git" "mysql" "nginx" "certbot" "pm2")
MISSING_TOOLS=()

for tool in "${REQUIRED_TOOLS[@]}"; do
    if ! command -v "$tool" &> /dev/null; then
        MISSING_TOOLS+=("$tool")
    fi
done

if [ ${#MISSING_TOOLS[@]} -ne 0 ]; then
    log "ERROR: Missing required tools: ${MISSING_TOOLS[*]}"
    log "Please install missing tools before proceeding"
    exit 1
fi

log "✓ All required tools are installed"

# 2. Clone or update repository
log "Cloning/updating EasyShop repository..."

if [ -d "/home/opc/easyshop" ]; then
    log "Repository exists, updating..."
    cd /home/opc/easyshop
    git pull origin main
else
    log "Cloning fresh repository..."
    cd /home/opc
    git clone https://github.com/your-username/easyshop.git
    cd easyshop
fi

# 3. Set up environment files
log "Setting up environment configuration..."

cat > /home/opc/.env.production << 'EOF'
# EasyShop Production Environment Configuration
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=your-oci-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=very_long_and_unique_jwt_secret_for_easyshop_echelonxventure_org_production

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_actual_google_client_id
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret
FACEBOOK_APP_ID=your_actual_facebook_app_id
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret

# Payment Gateway (Update with your actual credentials)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_actual_paypal_client_id
PAYPAL_SECRET=your_actual_paypal_secret

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=your_openai_api_key_for_easyshop_echelonxventure_org

# Feature Flags
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# CORS Configuration
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org
SECURE_COOKIES=true
TRUST_PROXY=true
EOF

# Export environment variables
export $(grep -v '^#' /home/opc/.env.production | xargs)

# 4. Install dependencies for all services
log "Installing dependencies for all services..."

cd /home/opc/easyshop

# Function to install Node.js dependencies
install_node_deps() {
    local service_dir=$1
    if [ -d "$service_dir" ] && [ -f "$service_dir/package.json" ]; then
        log "Installing dependencies for $service_dir..."
        (
            cd "$service_dir"
            npm install --production
        )
    fi
}

# Function to install Python dependencies
install_python_deps() {
    local service_dir=$1
    if [ -d "$service_dir" ] && [ -f "$service_dir/requirements.txt" ]; then
        log "Installing dependencies for $service_dir..."
        (
            cd "$service_dir"
            pip3 install -r requirements.txt
        )
    fi
}

# Install dependencies for all services
install_node_deps "backend/user-service"
install_node_deps "backend/product-service"
install_node_deps "backend/order-service"
install_node_deps "backend/payment-service"
install_node_deps "backend/notification-service"
install_node_deps "backend/admin-config-service"
install_node_deps "backend/reviews-service"
install_node_deps "backend/currency-service"
install_node_deps "backend/language-service"
install_node_deps "backend/loyalty-service"
install_node_deps "backend/admin-seller-service"
install_node_deps "backend/api-gateway"
install_python_deps "backend/ai-service"

log "✓ All service dependencies installed"

# 5. Create PM2 ecosystem configuration
log "Creating PM2 ecosystem configuration..."

cat > /home/opc/ecosystem.production.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'api-gateway',
      script: './server.js',
      cwd: './easyshop/backend/api-gateway',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 8080,
        DB_HOST: process.env.DB_HOST,
        API_BASE_URL: process.env.API_BASE_URL,
        JWT_SECRET: process.env.JWT_SECRET
      },
      error_file: './logs/api-gateway-error.log',
      out_file: './logs/api-gateway-out.log',
      log_file: './logs/api-gateway-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '300M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'user-service',
      script: './server.js',
      cwd: './easyshop/backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
        FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID,
        FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET
      },
      error_file: './logs/user-service-error.log',
      out_file: './logs/user-service-out.log',
      log_file: './logs/user-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'product-service',
      script: './server.js',
      cwd: './easyshop/backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/product-service-error.log',
      out_file: './logs/product-service-out.log',
      log_file: './logs/product-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'order-service',
      script: './server.js',
      cwd: './easyshop/backend/order-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/order-service-error.log',
      out_file: './logs/order-service-out.log',
      log_file: './logs/order-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'payment-service',
      script: './server.js',
      cwd: './easyshop/backend/payment-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 3004,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
        PAYPAL_CLIENT_ID: process.env.PAYPAL_CLIENT_ID,
        PAYPAL_SECRET: process.env.PAYPAL_SECRET
      },
      error_file: './logs/payment-service-error.log',
      out_file: './logs/payment-service-out.log',
      log_file: './logs/payment-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'notification-service',
      script: './server.js',
      cwd: './easyshop/backend/notification-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 3005,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        EMAIL_USER: process.env.EMAIL_USER,
        EMAIL_PASS: process.env.EMAIL_PASS,
        TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
        TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
        TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER
      },
      error_file: './logs/notification-service-error.log',
      out_file: './logs/notification-service-out.log',
      log_file: './logs/notification-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'admin-config-service',
      script: './server.js',
      cwd: './easyshop/backend/admin-config-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/admin-config-service-error.log',
      out_file: './logs/admin-config-service-out.log',
      log_file: './logs/admin-config-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'reviews-service',
      script: './server.js',
      cwd: './easyshop/backend/reviews-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/reviews-service-error.log',
      out_file: './logs/reviews-service-out.log',
      log_file: './logs/reviews-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'currency-service',
      script: './server.js',
      cwd: './easyshop/backend/currency-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/currency-service-error.log',
      out_file: './logs/currency-service-out.log',
      log_file: './logs/currency-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'language-service',
      script: './server.js',
      cwd: './easyshop/backend/language-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/language-service-error.log',
      out_file: './logs/language-service-out.log',
      log_file: './logs/language-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'loyalty-service',
      script: './server.js',
      cwd: './easyshop/backend/loyalty-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/loyalty-service-error.log',
      out_file: './logs/loyalty-service-out.log',
      log_file: './logs/loyalty-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: './easyshop/backend/admin-seller-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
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
      error_file: './logs/admin-seller-service-error.log',
      out_file: './logs/admin-seller-service-out.log',
      log_file: './logs/admin-seller-service-combined.log',
      merge_logs: true,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    },
    {
      name: 'ai-service',
      script: './app.py',
      cwd: './easyshop/backend/ai-service',
      interpreter: 'python3',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env.production',
      env: {
        NODE_ENV: 'production',
        PORT: 8000,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY
      },
      error_file: './logs/ai-service-error.log',
      out_file: './logs/ai-service-out.log',
      log_file: './logs/ai-service-combined.log',
      merge_logs: true,
      max_restarts: 5,
      max_memory_restart: '400M',
      min_uptime: '10s',
      watch: false,
      time: true,
      restart_delay: 2000
    }
  ]
};
EOF

# Create logs directory
mkdir -p /home/opc/logs

# 6. Start services using PM2
log "Starting backend services with PM2..."

# Start API Gateway first
pm2 start /home/opc/ecosystem.production.config.js --only=api-gateway

# Wait for API Gateway to be ready
sleep 10

# Start all other services
pm2 start /home/opc/ecosystem.production.config.js

# Save PM2 configuration
pm2 save

# Set up PM2 startup script
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 startup

log "✓ All backend services started"

# 7. Configure Nginx
log "Configuring Nginx for domain $DOMAIN..."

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

    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Upstreams for backend services
    upstream api_gateway {
        server 127.0.0.1:8080;
    }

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

        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificate (will be set by certbot)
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

        # This server redirects to the frontend hosted on Hostinger
        location / {
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificate (same as main domain)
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

        # Enable CORS for API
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

        # Rate limiting (API focused)
        limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
        limit_req zone=api burst=20 nodelay;

        # Main API Gateway routes
        location / {
            proxy_pass http://api_gateway;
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

    # Additional direct routes if needed (fallbacks)
    server {
        listen 443 ssl http2;
        server_name localhost; # This is just for API service direct access during development
        
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        location /health {
            access_log off;
            return 200 '{"status": "Healthy", "domain": "api.easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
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

# 9. Set up SSL certificates
log "Setting up SSL certificates for $DOMAIN..."

# Create directory for certbot challenges if it doesn't exist
sudo mkdir -p /var/www/certbot

# Get SSL certificate
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

if [ $? -eq 0 ]; then
    log "✓ SSL certificates obtained successfully"
else
    log "✗ SSL certificate setup failed"
    log "Note: Manual SSL setup required after DNS propagation"
    log "Run: sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect"
fi

# 10. Set up SSL auto-renewal
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -

# 11. Create monitoring script
cat > /home/opc/monitor.sh << 'MONITOR_EOF'
#!/bin/bash

# EasyShop Platform Health Monitoring Script
LOG_FILE="/home/opc/monitor.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$TIMESTAMP] Starting EasyShop platform health check" >> "$LOG_FILE"

HEALTHY=true

# Check if PM2 processes are running
ACTIVE_SERVICES=$(pm2 jlist | jq -r '.[].name' 2>/dev/null || echo "")

if [ -z "$ACTIVE_SERVICES" ]; then
    echo "[$TIMESTAMP] ERROR: PM2 is not running" >> "$LOG_FILE"
    HEALTHY=false
else
    SERVICES=("api-gateway" "user-service" "product-service" "order-service" "payment-service" "notification-service" "admin-config-service" "reviews-service" "currency-service" "language-service" "loyalty-service" "admin-seller-service" "ai-service")
    
    for service in "${SERVICES[@]}"; do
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
fi

# Check nginx status
if sudo systemctl is-active --quiet nginx; then
    echo "[$TIMESTAMP] Nginx is running" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] Nginx is not running" >> "$LOG_FILE"
    HEALTHY=false
fi

# Check if services are responding
check_service() {
    local service_name=$1
    local service_endpoint=$2
    if curl -f -s --connect-timeout 5 --max-time 10 "$service_endpoint" > /dev/null 2>&1; then
        echo "[$TIMESTAMP] $service_name is responding" >> "$LOG_FILE"
    else
        echo "[$TIMESTAMP] $service_name is not responding" >> "$LOG_FILE"
        HEALTHY=false
    fi
}

check_service "API Gateway" "https://api.easyshop.echelonxventures.org/health"
check_service "User Service" "https://api.easyshop.echelonxventures.org/user/health"
check_service "Product Service" "https://api.easyshop.echelonxventures.org/product/health"

# Check disk usage
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//g')
if [ $DISK_USAGE -gt 85 ]; then
    echo "[$TIMESTAMP] CRITICAL: Disk usage is high ($DISK_USAGE%)" >> "$LOG_FILE"
    HEALTHY=false
else
    echo "[$TIMESTAMP] Disk usage is acceptable ($DISK_USAGE%)" >> "$LOG_FILE"
fi

# Check memory usage
MEMORY_USAGE=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100.0}')
if [ $MEMORY_USAGE -gt 90 ]; then
    echo "[$TIMESTAMP] CRITICAL: Memory usage is high ($MEMORY_USAGE%)" >> "$LOG_FILE"
    HEALTHY=false
else
    echo "[$TIMESTAMP] Memory usage is acceptable ($MEMORY_USAGE%)" >> "$LOG_FILE"
fi

if [ "$HEALTHY" = true ]; then
    echo "[$TIMESTAMP] ALL SYSTEMS OPERATIONAL" >> "$LOG_FILE"
else
    echo "[$TIMESTAMP] SYSTEM ALERT - ISSUES DETECTED" >> "$LOG_FILE"
    # In a real implementation, you could send an email/SMS notification
fi

echo "[$TIMESTAMP] Health check completed for easyshop.echelonxventures.org" >> "$LOG_FILE"
MONITOR_EOF

chmod +x /home/opc/monitor.sh

# Add monitoring to cron
echo "*/15 * * * * /home/opc/monitor.sh" | crontab -l | { cat; echo "*/15 * * * * /home/opc/monitor.sh"; } | crontab -

# 12. Final verification
log "Performing final verification..."

echo ""
echo "==========================================="
echo "EASYSHOP DEPLOYMENT TO easyshop.echelonxventures.org COMPLETE!"
echo "==========================================="
echo "Domain: https://easyshop.echelonxventures.org"
echo "API: https://api.easyshop.echelonxventures.org"
echo "Services are running under PM2"
echo ""
echo "Check service status: pm2 status"
echo "View logs: pm2 logs"
echo "Monitor: pm2 monit"
echo ""
echo "For frontend, upload React build to Hostinger public_html directory"
echo "Frontend should be built with REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org"
echo ""
echo "Deployment logs saved to: $LOG_FILE"
echo "==========================================="

log "Production deployment completed for easyshop.echelonxventures.org"