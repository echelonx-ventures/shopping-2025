# Production Deployment Guide: EasyShop Platform on OCI Always Free + Hostinger

## Overview

This guide details how to deploy the AI-Powered EasyShop E-Commerce Platform on Oracle Cloud Infrastructure (Always Free Tier) and Hostinger hosting with the domain `easyshop.echelonxventures.org`. The platform includes all AI features, multi-country support, multi-language capabilities, and loyalty program.

## Prerequisites

### Oracle Cloud Infrastructure (Always Free Eligible)
- OCI account with Always Free eligibility
- VM.Standard.E4.Flex (1 OCPU, 1 GB memory) - Always Free eligible
- 200 GB Block Volume - Always Free eligible
- MySQL Database Service (Always Free: 2 OCPU, 1 GB memory, 50 GB storage)
- API keys and proper permissions configured

### Hostinger
- Domain `easyshop.echelonxventures.org` registered with Hostinger
- Shared hosting plan with Node.js support
- cPanel access for file management
- SSL certificate configuration

### Local Development Environment
- Git
- SSH client
- Code editor

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          HOSTINGER (Frontend)                           │
│                    (easyshop.echelonxventures.org)                    │
├─────────────────────────────────────────────────────────────────────────┤
│  Static web files (React build)                                       │
│  SSL Certificate (free with Hostinger)                                │
│  CDN Distribution                                                     │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      OCI Always Free (Backend)                        │
│                 (api.easyshop.echelonxventures.org)                   │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐       │
│  │   Nginx         │  │  Backend        │  │  MySQL         │       │
│  │  (Reverse Proxy)│  │  Services       │  │  Database      │       │
│  │  (Port 80/443) │  │  (3001-3011,   │  │  (Port 3306)   │       │
│  │                 │  │   8000)        │  │                │       │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘       │
│  ┌─────────────────┐  ┌─────────────────┐                             │
│  │   PM2 Process   │  │  SSL Certificates│                             │
│  │  Manager        │  │  (Let's Encrypt)│                             │
│  │  (Service Orchestration)││(Auto-renewal) │                             │
│  └─────────────────┘  └─────────────────┘                             │
└─────────────────────────────────────────────────────────────────────────┘
```

## Step 1: Domain Setup

### 1.1 Register Domain with Hostinger
1. Purchase `easyshop.echelonxventures.org` through Hostinger
2. Ensure you have DNS management access

### 1.2 Configure DNS Records
In Hostinger cPanel > DNS Zone Editor, add these records:

```
Record Type: A
Name: @
Value: [OCI_INSTANCE_PUBLIC_IP]

Record Type: A
Name: www
Value: [OCI_INSTANCE_PUBLIC_IP]

Record Type: A
Name: api
Value: [OCI_INSTANCE_PUBLIC_IP]

Record Type: A
Name: admin
Value: [OCI_INSTANCE_PUBLIC_IP]

Record Type: A
Name: dashboard
Value: [OCI_INSTANCE_PUBLIC_IP]
```

Wait for DNS propagation (may take up to 48 hours, usually 4-6 hours).

## Step 2: OCI Setup (Always Free Tier Compliant)

### 2.1 Create Compute Instance

1. Log into Oracle Cloud Console
2. Go to Compute > Instances
3. Click "Create Instance"
4. Configure:
   - Name: "easyshop-backend-instance"
   - Image: Oracle Linux 8 (Always Free Eligible)
   - Shape: VM.Standard.E4.Flex (1 OCPU, 1GB memory) - Always Free eligible
   - Add SSH public key
   - Configure networking (use existing VCN or create new)
   - Boot volume: 50 GB (Always Free eligible)

### 2.2 Configure Security Lists

Allow these ports in your security list:
- Port 22 (SSH) - from your IP only
- Port 80 (HTTP) - from 0.0.0.0/0
- Port 443 (HTTPS) - from 0.0.0.0/0
- Ports 3001-3010 (Backend services) - from 0.0.0.0/0
- Port 8000 (AI service) - from 0.0.0.0/0

## Step 3: Connect to OCI Instance

```bash
# SSH into your OCI instance
ssh -i /path/to/your/private/key opc@[OCI_INSTANCE_PUBLIC_IP]

# Update system packages
sudo yum update -y

# Install required dependencies
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs npm python3 python3-pip git nginx certbot python3-certbot-nginx mysql jq

# Install PM2 globally
npm install -g pm2

# Install Docker (optional but recommended)
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker opc
```

## Step 4: Database Setup (OCI MySQL Always Free)

### 4.1 Create MySQL Database on OCI

1. Go to "MySQL Database Service" in OCI Console
2. Create new MySQL DB System
3. Select Always Free Eligible shape (2 OCPU, 1 GB memory, 50 GB storage)
4. Configure with:
   - Database name: ecommerce_platform
   - Username: ecommerce_user
   - Password: [your_secure_password]
   - Endpoint: note this for later

### 4.2 Create Database Schema and Import Data

```bash
# On your OCI instance
cd /home/opc

# Download database schema
wget https://raw.githubusercontent.com/echelonx-ventures/shopping-2025/main/database/schema/create-database-with-domain.sql

# Import database schema and sample data
mysql -h [MYSQL_ENDPOINT] -u admin -p -e "CREATE DATABASE ecommerce_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -h [MYSQL_ENDPOINT] -u admin -p ecommerce_platform < create-database-with-domain.sql

# Create application user
mysql -h [MYSQL_ENDPOINT] -u admin -p -e "
CREATE USER 'ecommerce_user'@'%' IDENTIFIED BY '[your_secure_password]';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'%';
FLUSH PRIVILEGES;
"
```

## Step 5: Application Deployment

### 5.1 Clone Repository

```bash
cd /home/opc
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd easyshop
```

### 5.2 Create Production Environment File

```bash
# Create production environment file
cat > /home/opc/.env.production << 'EOF'
# EasyShop Production Environment File
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=[YOUR_MYSQL_ENDPOINT.oraclecloudapps.com]
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=[your_secure_password]

# JWT Configuration
JWT_SECRET=very_strong_and_unique_jwt_secret_key_for_easyshop_echelonxventures_org_production

# Server Configuration
NODE_ENV=production

# Service URLs for Production
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_actual_google_client_id_for_easyshop_echelonxventures_org
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret_for_easyshop_echelonxventures_org
FACEBOOK_APP_ID=your_actual_facebook_app_id_for_easyshop_echelonxventures_org
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret_for_easyshop_echelonxventures_org

# Payment Gateway (Update with your actual credentials)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_actual_paypal_client_id
PAYPAL_SECRET=your_actual_paypal_secret

# Email Configuration for Hostinger
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=[your_hostinger_email_password]
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=[your_openai_api_key_for_easyshop_echelonxventures_org]

# Redis Configuration (if using, optional for Always Free)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# External Service URLs (should match domain)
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

# Features Configuration
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# Performance and Security
TRUST_PROXY=true
SECURE_COOKIES=true
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org
EOF
```

### 5.3 Install Service Dependencies

```bash
cd /home/opc/easyshop

# Install dependencies for all Node.js services
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    npm install --only=production
    cd /home/opc/easyshop
  elif [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd /home/opc/easyshop
  fi
done
```

## Step 6: PM2 Process Management Setup

### 6.1 Create PM2 Ecosystem Configuration

```bash
cat > /home/opc/ecosystem.production.config.js << 'EOF'
module.exports = {
  apps: [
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
        FRONTEND_URL: process.env.FRONTEND_URL,
        REDIS_HOST: process.env.REDIS_HOST,
        REDIS_PORT: process.env.REDIS_PORT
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