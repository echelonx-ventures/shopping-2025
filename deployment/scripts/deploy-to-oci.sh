#!/bin/bash

# EasyShop Deployment Script for OCI Always Free + Hostinger
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "============================================="
echo "EasyShop AI-Powered E-Commerce Platform"
echo "Deployment Script"
echo "Domain: easyshop.echelonxventures.org"
echo "============================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
FRONTEND_DIR="/var/www/html"
BACKEND_DIR="/home/opc/easyshop"
LOG_FILE="/var/log/easyshop-deployment.log"
SSL_DIR="/etc/letsencrypt/live/$DOMAIN"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "Starting EasyShop deployment to domain: $DOMAIN"

# 1. Install required dependencies
log "Installing required dependencies..."

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs npm

# Install Python 3.8+
sudo yum install -y python3 python3-pip

# Install Git
sudo yum install -y git

# Install MySQL client
sudo yum install -y mysql

# Install additional tools
sudo yum install -y wget curl jq bc

# Install PM2 globally
npm install -g pm2

# Install Nginx
sudo yum install -y nginx

# Install Certbot for SSL
sudo yum install -y certbot python3-certbot-nginx

log "✓ All dependencies installed"

# 2. Create application directories
log "Setting up application directories..."
sudo mkdir -p /home/opc/easyshop
sudo mkdir -p /home/opc/logs
sudo mkdir -p /home/opc/backups
sudo mkdir -p /var/log/easyshop
sudo chown -R opc:opc /home/opc/easyshop
sudo chown -R opc:opc /home/opc/logs
sudo chown -R opc:opc /home/opc/backups

log "✓ Application directories created"

# 3. Clone or update repository
if [ -d "$BACKEND_DIR/.git" ]; then
    log "Updating existing repository..."
    cd $BACKEND_DIR
    git pull origin main
else
    log "Cloning EasyShop repository..."
    rm -rf $BACKEND_DIR
    git clone https://github.com/your-username/easyshop.git $BACKEND_DIR
    cd $BACKEND_DIR
fi

log "✓ Repository cloned/updated"

# 4. Install backend service dependencies
log "Installing backend service dependencies..."

cd $BACKEND_DIR

# Array of all backend services that need Node.js dependencies
NODE_SERVICES=(
    "user-service"
    "product-service" 
    "order-service"
    "payment-service"
    "notification-service"
    "admin-config-service"
    "reviews-service"
    "currency-service"
    "language-service"
    "loyalty-service"
    "admin-seller-service"
    "api-gateway"
)

for service_dir in "${NODE_SERVICES[@]}"; do
    if [ -d "backend/$service_dir" ] && [ -f "backend/$service_dir/package.json" ]; then
        log "Installing dependencies for $service_dir..."
        (
            cd "backend/$service_dir"
            npm install --production
        )
    fi
done

# Install Python dependencies for AI service
if [ -f "backend/ai-service/requirements.txt" ]; then
    log "Installing Python dependencies for AI service..."
    (
        cd "backend/ai-service"
        pip3 install -r requirements.txt
    )
fi

log "✓ Backend service dependencies installed"

# 5. Configure environment variables
log "Setting up environment configuration..."

cat > /home/opc/.env.production << 'EOF'
# EasyShop Production Environment Configuration
# Domain: easyshop.echelonxventures.org

# Database Configuration (OCI MySQL Always Free)
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=very_long_and_unique_jwt_secret_key_for_easyshop_echelonxventures_org_production_environment

# Server Configuration
NODE_ENV=production
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login Configuration (Update with your actual credentials before production)
GOOGLE_CLIENT_ID=your_actual_google_client_id_for_easyshop_echelonxventure_org
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret_for_easyshop_echelonxventure_org
FACEBOOK_APP_ID=your_actual_facebook_app_id_for_easyshop_echelonxventure_org
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret_for_easyshop_echelonxventure_org

# Payment Gateway Configuration (Update with your actual credentials before production)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_actual_paypal_client_id_for_easyshop
PAYPAL_SECRET=your_actual_paypal_secret_for_easyshop

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio - Update with your actual credentials)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=your_actual_openai_api_key_for_easyshop_echelonxventures_org

# Service URLs
USER_SERVICE_URL=https://api.easyshop.echelonxventures.org/user
PRODUCT_SERVICE_URL=https://api.easyshop.echelonxventures.org/product
ORDER_SERVICE_URL=https://api.easyshop.echelonxventures.org/order
PAYMENT_SERVICE_URL=https://api.easyshop.echelonxventures.org/payment
NOTIFICATION_SERVICE_URL=https://api.easyshop.echelonxventures.org/notification
CONFIG_SERVICE_URL=https://api.easyshop.echelonxventures.org/config
REVIEWS_SERVICE_URL=https://api.easyshop.echelonxventures.org/reviews
CURRENCY_SERVICE_URL=https://api.easyshop.echelonxventures.org/currency
LANGUAGE_SERVICE_URL=https://api.easyshop.echelonxventures.org/language
LOYALTY_SERVICE_URL=https://api.easyshop.echelonxventures.org/loyalty
AI_SERVICE_URL=https://api.easyshop.echelonxventures.org/ai
ADMIN_SELLER_SERVICE_URL=https://api.easyshop.echelonxventures.org/admin

# Feature Flags
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# Security Configuration
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org
SECURE_COOKIES=true
TRUST_PROXY=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=1000

# Performance
CACHE_TTL=3600
ENABLE_CACHE=true