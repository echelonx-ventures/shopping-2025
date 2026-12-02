# EasyShop Deploy without Docker - OCI Always Free + Hostinger Guide

## Overview

This guide explains how to deploy the EasyShop AI-powered E-Commerce Platform on Oracle Cloud Infrastructure (Always Free Tier) and Hostinger without using Docker. The platform will be accessible at `https://easyshop.echelonxventures.org`.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    HOSTINGER (Frontend)                                 │
│                     (easyshop.echelonxventures.org)                     │
├─────────────────────────────────────────────────────────────────────────┤
│  Static web files (React build)                                       │
│  SSL Certificate                                                      │
│  CDN Distribution                                                     │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    OCI Always Free (Backend)                           │
│                (Multiple services on different ports)                   │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐ │
│  │   Nginx     │  │  Backend    │  │  AI/ML      │  │    MySQL     │ │
│  │  (Proxy)    │  │  Services   │  │   Engine    │  │  Database    │ │
│  │  (Port 80/443)││(3001-3010, ││(Port 8000)││(Port 3306)│ │
│  └─────────────┘  │   8000)     │  └─────────────┘  └────────────────┘ │
│                   └─────────────┘                                     │
└─────────────────────────────────────────────────────────────────────────┘
```

## Prerequisites

### Oracle Cloud Infrastructure
- OCI account with Always Free eligibility
- Virtual Cloud Network (VCN) with security lists configured
- MySQL Database on OCI (Always Free eligible)

### Hostinger
- Domain `easyshop.echelonxventures.org` registered with Hostinger
- Shared hosting plan with Node.js support
- SSL certificate for the domain

## Step 1: Domain Configuration

### 1.1 DNS Setup
Configure your domain DNS records at Hostinger:

1. Log into Hostinger control panel
2. Navigate to Domains > DNS Management
3. Add the following records:

```
A Record: easyshop.echelonxventures.org -> [OCI_INSTANCE_PUBLIC_IP]
A Record: api.easyshop.echelonxventures.org -> [OCI_INSTANCE_PUBLIC_IP]
A Record: admin.easyshop.echelonxventures.org -> [OCI_INSTANCE_PUBLIC_IP]
A Record: www.easyshop.echelonxventures.org -> [OCI_INSTANCE_PUBLIC_IP]
```

## Step 2: OCI Instance Setup

### 2.1 Launch OCI Compute Instance (Always Free Eligible)
1. Log into Oracle Cloud Console
2. Navigate to Compute > Instances
3. Create instance with:
   - Image: Oracle Linux 8
   - Shape: VM.Standard.E4.Flex (1 OCPU, 1 GB memory) - Always Free eligible
   - Storage: Keep defaults (50GB boot volume - Always Free eligible)
   - Network: Use existing VCN or create new
   - SSH Key: Add your public key

### 2.2 Configure Security Lists
Add ingress rules to your VCN security list for ports:
```
- Port 22 (SSH) - from your IP only
- Port 80 (HTTP) - from 0.0.0.0/0 (everyone)
- Port 443 (HTTPS) - from 0.0.0.0/0 (everyone)
- Port 3001-3010 (Backend services) - from 0.0.0.0/0 (for internal routing)
- Port 8000 (AI service) - from 0.0.0.0/0 (for internal routing)
```

### 2.3 Connect to OCI Instance
```bash
ssh -i /path/to/your/private/key opc@[OCI_INSTANCE_PUBLIC_IP]
```

## Step 3: System Environment Setup

### 3.1 Update System and Install Dependencies
```bash
# Update system packages
sudo yum update -y

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Python 3.8+
sudo yum install -y python3 python3-pip

# Install Git
sudo yum install -y git

# Install PM2 for process management
npm install -g pm2

# Install Nginx
sudo yum install -y nginx

# Install MySQL client
sudo yum install -y mysql

# Install Certbot for SSL
sudo yum install -y certbot python3-certbot-nginx

# Install build tools
sudo yum groupinstall -y "Development Tools"

# Install additional dependencies
sudo yum install -y gcc-c++ make
```

## Step 4: Database Setup (OCI MySQL Always Free)

### 4.1 Create MySQL Database Instance (Always Free Eligible)
1. Go to Oracle Cloud Console
2. Navigate to "MySQL Database" 
3. Create new MySQL DB System (Always Free eligible: 2 CPUs, 1 GB memory, 50 GB storage)
4. Note down the connection endpoint, username, and password

### 4.2 Create and Import Database Schema
```bash
# Create database and user
mysql -h [MYSQL_ENDPOINT] -u admin -p

# In MySQL prompt:
CREATE DATABASE ecommerce_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ecommerce_user'@'%' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'%';
FLUSH PRIVILEGES;

# Import schema from project
wget https://raw.githubusercontent.com/echelonx-ventures/shopping-2025/master/database/schema/create-database.sql
mysql -h [MYSQL_ENDPOINT] -u ecommerce_user -p ecommerce_platform < create-database.sql
```

## Step 5: Backend Services Installation

### 5.1 Clone the Repository
```bash
cd /home/opc
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd easyshop
```

### 5.2 Install Dependencies for All Services
```bash
# User Service
cd /home/opc/easyshop/backend/user-service
npm install
npm install pm2 -g  # if not already installed globally

# Product Service  
cd /home/opc/easyshop/backend/product-service
npm install

# Order Service
cd /home/opc/easyshop/backend/order-service
npm install

# Payment Service
cd /home/opc/easyshop/backend/payment-service
npm install

# Notification Service
cd /home/opc/easyshop/backend/notification-service
npm install

# Admin Configuration Service
cd /home/opc/easyshop/backend/admin-config-service
npm install

# Reviews Service
cd /home/opc/easyshop/backend/reviews-service
npm install

# Currency Service
cd /home/opc/easyshop/backend/currency-service
npm install

# Language Service
cd /home/opc/easyshop/backend/language-service
npm install

# Loyalty Service
cd /home/opc/easyshop/backend/loyalty-service
npm install

# AI Service (Python)
cd /home/opc/easyshop/backend/ai-service
pip3 install -r requirements.txt

# Admin/Seller Service
cd /home/opc/easyshop/backend/admin-seller-service
npm install
```

### 5.3 Create Environment Variables File
```bash
cat > /home/opc/.env << 'EOF'
# EasyShop Platform Environment Variables
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventures_org_production

# Server Configuration
NODE_ENV=production

# Service URLs
USER_SERVICE_URL=https://api.easyshop.echelonxventures.org
PRODUCT_SERVICE_URL=https://api.easyshop.echelonxventures.org
ORDER_SERVICE_URL=https://api.easyshop.echelonxventures.org
PAYMENT_SERVICE_URL=https://api.easyshop.echelonxventures.org
NOTIFICATION_SERVICE_URL=https://api.easyshop.echelonxventures.org
AI_SERVICE_URL=https://api.easyshop.echelonxventures.org
ADMIN_SELLER_SERVICE_URL=https://api.easyshop.echelonxventures.org
REVIEWS_SERVICE_URL=https://api.easyshop.echelonxventures.org
CURRENCY_SERVICE_URL=https://api.easyshop.echelonxventures.org
LANGUAGE_SERVICE_URL=https://api.easyshop.echelonxventures.org
LOYALTY_SERVICE_URL=https://api.easyshop.echelonxventures.org

# Frontend URLs
FRONTEND_URL=https://easyshop.echelonxventures.org
API_BASE_URL=https://api.easyshop.echelonxventures.org

# Social Login Configuration
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop_echelonxventures_org
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop_echelonxventures_org
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop_echelonxventures_org
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop_echelonxventures_org

# Payment Gateway Configuration
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=your_paypal_client_id_for_easyshop
PAYPAL_SECRET=your_paypal_secret_for_easyshop

# Email Configuration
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
OPENAI_API_KEY=your_openai_api_key_for_easyshop_echelonxventures_org

# Logging
LOG_LEVEL=info
LOG_FILE_PATH=/home/opc/logs/app.log
EOF