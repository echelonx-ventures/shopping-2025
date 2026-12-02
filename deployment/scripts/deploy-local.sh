#!/bin/bash

# EasyShop Local Development Deployment Script
# Domain: easyshop.echelonxventures.org

echo "=========================================="
echo "EasyShop Platform - Local Development Setup"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Check prerequisites
echo "Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+"
    exit 1
else
    echo "✓ Node.js version: $(node -v)"
fi

if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed"
    exit 1
else
    echo "✓ npm version: $(npm -v)"
fi

if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed"
    exit 1
else
    echo "✓ Python version: $(python3 -V)"
fi

if ! command -v mysql &> /dev/null; then
    echo "❌ MySQL is not installed"
    exit 1
else
    echo "✓ MySQL client available"
fi

if ! command -v pm2 &> /dev/null; then
    echo "❌ PM2 is not installed. Installing..."
    npm install -g pm2
else
    echo "✓ PM2 version: $(pm2 -v)"
fi

echo ""

# Set up local environment
echo "Setting up local environment..."

# Create directory structure if needed
mkdir -p logs

# Create local .env file if not exists
if [ ! -f .env ]; then
    cat > .env << 'EOF'
# EasyShop Local Development Environment
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform_dev
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password_2023

# JWT Configuration
JWT_SECRET=local_dev_secret_for_easyshop_echelonxventures_org_testing_and_development

# Server Configuration
NODE_ENV=development
PORT=3001

# Service URLs
API_BASE_URL=http://localhost:8080
FRONTEND_URL=http://localhost:3000

# Social Login (for development)
GOOGLE_CLIENT_ID=your_dev_google_client_id_for_easyshop
GOOGLE_CLIENT_SECRET=your_dev_google_client_secret_for_easyshop
FACEBOOK_APP_ID=your_dev_facebook_app_id_for_easyshop
FACEBOOK_APP_SECRET=your_dev_facebook_app_secret_for_easyshop

# Payment Gateway (for development - test keys)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=your_dev_paypal_client_id
PAYPAL_SECRET=your_dev_paypal_secret

# Email Configuration (for development)
EMAIL_HOST=localhost
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=test@easyshop.echelonxventures.org
EMAIL_PASS=test_password
EMAIL_FROM="EasyShop Dev <test@easyshop.echelonxventures.org>"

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
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004,http://localhost:3005,http://localhost:3006,http://localhost:3007,http://localhost:3008,http://localhost:3009,http://localhost:3010,http://localhost:8000
SECURE_COOKIES=false
TRUST_PROXY=true

# Performance Configuration
CACHE_TTL=3600
ENABLE_CACHE=true