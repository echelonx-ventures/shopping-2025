# Manual Deployment Guide for EasyShop Platform on OCI Always Free + Hostinger

## Overview

This guide explains how to deploy the EasyShop AI-powered E-Commerce Platform manually on Oracle Cloud Infrastructure (Always Free Tier) with frontend on Hostinger using the domain easyshop.echelonxventures.org.

## Architecture Overview

### Backend Services (Running on OCI Always Free)
- User Service: Port 3001 (Node.js)
- Product Service: Port 3002 (Node.js)
- Order Service: Port 3003 (Node.js)
- Payment Service: Port 3004 (Node.js)
- Notification Service: Port 3005 (Node.js)
- Admin Config Service: Port 3006 (Node.js)
- Reviews Service: Port 3007 (Node.js)
- Currency Service: Port 3008 (Node.js)
- Language Service: Port 3009 (Node.js)
- Loyalty Service: Port 3010 (Node.js)
- AI Service: Port 8000 (Python)
- Admin/Seller Service: Port 3006 (Node.js)

### Frontend (Hostinger)
- Web PWA: easyshop.echelonxventures.org
- API Subdomain: api.easyshop.echelonxventures.org

## Prerequisites

### Oracle Cloud Infrastructure
- OCI account with Always Free eligibility
- Virtual Cloud Network (VCN) with security lists configured
- MySQL Database on OCI (Always Free tier)

### Hostinger
- Domain: easyshop.echelonxventures.org
- Hosting plan with Node.js support
- SSL certificate (free or paid)

## Step 1: Domain Configuration

### 1.1 DNS Setup
Configure your domain DNS records:
```
A Record: easyshop.echelonxventures.org -> [OCI INSTANCE PUBLIC IP]
A Record: api.easyshop.echelonxventures.org -> [OCI INSTANCE PUBLIC IP]
A Record: www.easyshop.echelonxventures.org -> [OCI INSTANCE PUBLIC IP]
```

### 1.2 SSL Certificate
Once DNS propagation is complete, proceed to Step 4 for SSL setup.

## Step 2: OCI Instance Setup

### 2.1 Launch OCI Compute Instance (Always Free Eligible)
1. Log into Oracle Cloud Console
2. Navigate to Compute > Instances
3. Create instance with:
   - Image: Oracle Linux 8
   - Shape: VM.Standard.E4.Flex (1 OCPU, 1 GB memory)
   - Storage: Keep defaults
   - Network: Use existing VCN or create new
   - SSH Key: Add your public key

### 2.2 Configure Security Lists
Add ingress rules to allow:
- Port 22 (SSH)
- Port 80 (HTTP)
- Port 443 (HTTPS)
- Ports 3001-3010 (Backend services)
- Port 8000 (AI service)

### 2.3 Connect to Instance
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

# Install PM2 (for process management)
npm install -g pm2

# Install Nginx
sudo yum install -y nginx

# Install MySQL client
sudo yum install -y mysql

# Install Certbot for SSL
sudo yum install -y certbot python3-certbot-nginx

# Install build tools
sudo yum groupinstall -y "Development Tools"
```

## Step 4: Database Setup (OCI MySQL Always Free)

### 4.1 Create MySQL Database Instance
1. Go to Oracle Cloud Console
2. Navigate to "MySQL Database"
3. Create new MySQL DB System (Always Free tier)
4. Note down the connection endpoint, username, and password

### 4.2 Create Database and Import Schema
```bash
# Connect to your MySQL instance using the endpoint from OCI
mysql -h [MYSQL_ENDPOINT] -u admin -p

# In MySQL prompt:
CREATE DATABASE ecommerce_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ecommerce_user'@'%' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'%';
FLUSH PRIVILEGES;
EXIT;

# Import the database schema
mysql -h [MYSQL_ENDPOINT] -u ecommerce_user -p ecommerce_platform < /path/to/your/schema/create-database.sql
```

## Step 5: Backend Services Deployment

### 5.1 Clone the Repository
```bash
cd /home/opc
git clone https://github.com/your-username/easyshop.git
cd easyshop
```

### 5.2 Install Dependencies for Each Service
```bash
# Install dependencies for backend services
cd /home/opc/easyshop/backend/user-service && npm install
cd /home/opc/easyshop/backend/product-service && npm install
cd /home/opc/easyshop/backend/order-service && npm install
cd /home/opc/easyshop/backend/payment-service && npm install
cd /home/opc/easyshop/backend/notification-service && npm install
cd /home/opc/easyshop/backend/admin-config-service && npm install
cd /home/opc/easyshop/backend/reviews-service && npm install
cd /home/opc/easyshop/backend/currency-service && npm install
cd /home/opc/easyshop/backend/language-service && npm install
cd /home/opc/easyshop/backend/loyalty-service && npm install
cd /home/opc/easyshop/backend/ai-service && pip3 install -r requirements.txt
```

### 5.3 Create Environment Files
```bash
# Create .env file in the home directory
cat > /home/opc/.env << EOF
# Database Configuration
DB_HOST=[YOUR_MYSQL_ENDPOINT]
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password
DB_NAME=ecommerce_platform

# JWT Configuration
JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventure_org_production

# API Base URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org

# Social Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop

# Payment Gateway (Update with your actual credentials)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_SECRET=your_paypal_secret

# Email Configuration (Update with your Hostinger email settings)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio or similar)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# Redis Configuration (if using Redis - optional for Always Free)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Service Port Configuration
USER_SERVICE_PORT=3001
PRODUCT_SERVICE_PORT=3002
ORDER_SERVICE_PORT=3003
PAYMENT_SERVICE_PORT=3004
NOTIFICATION_SERVICE_PORT=3005
ADMIN_CONFIG_SERVICE_PORT=3006
REVIEWS_SERVICE_PORT=3007
CURRENCY_SERVICE_PORT=3008
LANGUAGE_SERVICE_PORT=3009
LOYALTY_SERVICE_PORT=3010
AI_SERVICE_PORT=8000

# Environment
NODE_ENV=production
EOF
```

### 5.4 Create PM2 Ecosystem Configuration
```bash
cat > /home/opc/ecosystem.config.js << EOF
module.exports = {
  apps: [
    {
      name: 'user-service',
      script: './server.js',
      cwd: './easyshop/backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.USER_SERVICE_PORT || 3001,
        EMAIL_USER: process.env.EMAIL_USER,
        EMAIL_PASS: process.env.EMAIL_PASS,
        EMAIL_FROM: process.env.EMAIL_FROM,
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
        FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID,
        FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET
      },
      error_file: './logs/user-service-error.log',
      out_file: './logs/user-service-out.log',
      log_file: './logs/user-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'product-service',
      script: './server.js',
      cwd: './easyshop/backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.PRODUCT_SERVICE_PORT || 3002
      },
      error_file: './logs/product-service-error.log',
      out_file: './logs/product-service-out.log',
      log_file: './logs/product-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'order-service',
      script: './server.js',
      cwd: './easyshop/backend/order-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.ORDER_SERVICE_PORT || 3003
      },
      error_file: './logs/order-service-error.log',
      out_file: './logs/order-service-out.log',
      log_file: './logs/order-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'payment-service',
      script: './server.js',
      cwd: './easyshop/backend/payment-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.PAYMENT_SERVICE_PORT || 3004,
        STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
        PAYPAL_CLIENT_ID: process.env.PAYPAL_CLIENT_ID,
        PAYPAL_SECRET: process.env.PAYPAL_SECRET
      },
      error_file: './logs/payment-service-error.log',
      out_file: './logs/payment-service-out.log',
      log_file: './logs/payment-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'notification-service',
      script: './server.js',
      cwd: './easyshop/backend/notification-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.NOTIFICATION_SERVICE_PORT || 3005,
        EMAIL_HOST: process.env.EMAIL_HOST,
        EMAIL_PORT: process.env.EMAIL_PORT,
        EMAIL_USER: process.env.EMAIL_USER,
        EMAIL_PASS: process.env.EMAIL_PASS,
        TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
        TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
        TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER
      },
      error_file: './logs/notification-service-error.log',
      out_file: './logs/notification-service-out.log',
      log_file: './logs/notification-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'admin-config-service',
      script: './server.js',
      cwd: './easyshop/backend/admin-config-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.ADMIN_CONFIG_SERVICE_PORT || 3006
      },
      error_file: './logs/admin-config-service-error.log',
      out_file: './logs/admin-config-service-out.log',
      log_file: './logs/admin-config-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'reviews-service',
      script: './server.js',
      cwd: './easyshop/backend/reviews-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.REVIEWS_SERVICE_PORT || 3007
      },
      error_file: './logs/reviews-service-error.log',
      out_file: './logs/reviews-service-out.log',
      log_file: './logs/reviews-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'currency-service',
      script: './server.js',
      cwd: './easyshop/backend/currency-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.CURRENCY_SERVICE_PORT || 3008
      },
      error_file: './logs/currency-service-error.log',
      out_file: './logs/currency-service-out.log',
      log_file: './logs/currency-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'language-service',
      script: './server.js',
      cwd: './easyshop/backend/language-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.LANGUAGE_SERVICE_PORT || 3009
      },
      error_file: './logs/language-service-error.log',
      out_file: './logs/language-service-out.log',
      log_file: './logs/language-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'loyalty-service',
      script: './server.js',
      cwd: './easyshop/backend/loyalty-service',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        PORT: process.env.LOYALTY_SERVICE_PORT || 3010
      },
      error_file: './logs/loyalty-service-error.log',
      out_file: './logs/loyalty-service-out.log',
      log_file: './logs/loyalty-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      watch: false,
      time: true
    },
    {
      name: 'ai-service',
      script: './app.py',
      cwd: './easyshop/backend/ai-service',
      interpreter: 'python3',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        PORT: process.env.AI_SERVICE_PORT || 8000,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY  // Only if using OpenAI in AI service
      },
      error_file: './logs/ai-service-error.log',
      out_file: './logs/ai-service-out.log',
      log_file: './logs/ai-service-combined.log',
      max_restarts: 10,
      max_memory_restart: '400M',
      min_uptime: '10s',
      watch: false,
      time: true
    }
  ]
};
EOF
```

### 5.5 Start All Services with PM2
```bash
# Create logs directory
mkdir -p /home/opc/logs

# Start all services
pm2 start /home/opc/ecosystem.config.js

# Save PM2 configuration to persist across reboots
pm2 save

# Set PM2 to start on boot (setup startup script)
sudo env PATH=$PATH:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
```

## Step 6: Nginx Configuration

### 6.1 Create Nginx Configuration
```bash
sudo tee /etc/nginx/nginx.conf > /dev/null << 'EOF'
events {
    worker_connections 1024;
}

http {
    # Upstream definitions for each service
    upstream user_service {
        server localhost:3001;
    }

    upstream product_service {
        server localhost:3002;
    }

    upstream order_service {
        server localhost:3003;
    }

    upstream payment_service {
        server localhost:3004;
    }

    upstream notification_service {
        server localhost:3005;
    }

    upstream admin_config_service {
        server localhost:3006;
    }

    upstream reviews_service {
        server localhost:3007;
    }

    upstream currency_service {
        server localhost:3008;
    }

    upstream language_service {
        server localhost:3009;
    }

    upstream loyalty_service {
        server localhost:3010;
    }

    upstream ai_service {
        server localhost:8000;
    }

    # Server configuration for API
    server {
        listen 80;
        server_name api.easyshop.echelonxventures.org;
        
        # Redirect HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Server configuration for main website
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # Redirect HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # HTTPS server for API
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificates (will be added after certbot)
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
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # API routes - proxy to backend services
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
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
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
        }

        location /admin {
            proxy_pass http://admin_config_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
            
            # Add CORS headers
            add_header Access-Control-Allow-Origin *;
            add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
            add_header Access-Control-Allow-Headers 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
        }

        # Health check endpoint
        location /health {
            access_log off;
            return 200 '{"status": "healthy", "service": "API Gateway", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
        }
    }

    # HTTPS server for main website
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates (will be added after certbot)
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
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # Proxy to Hostinger frontend (in a real scenario, this would serve files directly from Hostinger)
        # For development purposes, we'll show a placeholder
        location / {
            # This would typically redirect to the frontend hosted on Hostinger
            # In a real deployment, you wouldn't need to proxy for the main domain
            # This is just for the documentation purposes
            return 301 https://easyshop.echelonxventures.org;
        }
    }
}
EOF
```

### 6.2 Test and Start Nginx
```bash
# Test nginx configuration
sudo nginx -t

# If successful, restart nginx
sudo systemctl restart nginx
sudo systemctl enable nginx
```

## Step 7: SSL Certificate Setup with Certbot

Wait for DNS propagation before proceeding (typically 24-48 hours):

```bash
# Once DNS is propagated, run certbot
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

# Set up automatic renewal
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -
```

## Step 8: Frontend Deployment to Hostinger

### 8.1 Build Frontend Locally
```bash
# On your local machine, in the frontend/web directory:
cd /path/to/your/local/easyshop/frontend/web

# Create .env.production file
echo "REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_WEBSITE_URL=https://easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org" > .env.production

# Install dependencies and build
npm install
npm run build
```

### 8.2 Upload to Hostinger
1. Connect to your Hostinger hosting via FTP
2. Upload the `build` folder contents to the `public_html` directory
3. Ensure all files maintain their directory structure

Or use Hostinger's File Manager:
1. Log into Hostinger cPanel
2. Navigate to File Manager
3. Upload the contents of the `build` folder to the `public_html` directory

## Step 9: Mobile App Configuration

Update the mobile app's environment configuration to use the domain:

```dart
// lib/config/app_config.dart
class AppConfig {
  static const String apiUrl = 'https://api.easyshop.echelonxventures.org';
  static const String domain = 'easyshop.echelonxventures.org';
  static const String websiteUrl = 'https://easyshop.echelonxventures.org';
  
  // Service endpoints
  static const String userService = '$apiUrl/user';
  static const String productService = '$apiUrl/product';
  static const String orderService = '$apiUrl/order';
  static const String paymentService = '$apiUrl/payment';
  static const String notificationService = '$apiUrl/notification';
  static const String adminConfigService = '$apiUrl/config';
  static const String reviewsService = '$apiUrl/reviews';
  static const String currencyService = '$apiUrl/currency';
  static const String languageService = '$apiUrl/language';
  static const String loyaltyService = '$apiUrl/loyalty';
  static const String aiService = '$apiUrl/ai';
  static const String adminSellerService = '$apiUrl/admin';
}
```

## Step 10: Verification and Testing

### 10.1 Check Service Status
```bash
# Check if all services are running
pm2 status

# Check service logs
pm2 logs

# Check nginx status
sudo systemctl status nginx
```

### 10.2 Verify API Endpoints
```bash
# Test health endpoints
curl https://api.easyshop.echelonxventures.org/health
curl https://api.easyshop.echelonxventures.org/user/health
curl https://api.easyshop.echelonxventures.org/product/health
curl https://api.easyshop.echelonxventures.org/order/health
```

## Step 11: Environment Variables for Production

Create a comprehensive production .env file:

```bash
cat > /home/opc/.env.production << 'EOF'
# Production Environment Configuration for EasyShop Platform

# Database Configuration
DB_HOST=your-oci-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventure_org_production_environment_that_must_be_at_least_32_characters

# Server Configuration
NODE_ENV=production
PORT=3001

# Frontend Configuration
FRONTEND_URL=https://easyshop.echelonxventures.org
API_BASE_URL=https://api.easyshop.echelonxventures.org

# Social Media Login Configuration
GOOGLE_CLIENT_ID=your_actual_google_client_id_for_easyshop
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret_for_easyshop
FACEBOOK_APP_ID=your_actual_facebook_app_id_for_easyshop
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret_for_easyshop

# Payment Gateway Configuration
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_actual_paypal_client_id_for_easyshop
PAYPAL_SECRET=your_actual_paypal_secret_for_easyshop

# Email Configuration
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_actual_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid_for_easyshop
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token_for_easyshop
TWILIO_PHONE_NUMBER=+12345678900

# Redis Configuration (optional for Always Free)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# AI/ML Configuration (only if using external AI services)
OPENAI_API_KEY=your_openai_api_key_if_used

# Service Port Configuration
USER_SERVICE_PORT=3001
PRODUCT_SERVICE_PORT=3002
ORDER_SERVICE_PORT=3003
PAYMENT_SERVICE_PORT=3004
NOTIFICATION_SERVICE_PORT=3005
ADMIN_CONFIG_SERVICE_PORT=3006
REVIEWS_SERVICE_PORT=3007
CURRENCY_SERVICE_PORT=3008
LANGUAGE_SERVICE_PORT=3009
LOYALTY_SERVICE_PORT=3010
AI_SERVICE_PORT=8000

# Security Headers
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org
SECURE_COOKIES=true
TRUST_PROXY=true

# Cache Configuration
CACHE_TTL=3600
ENABLE_CACHE=true
REDIS_URL=redis://localhost:6379

# Session Configuration
SESSION_SECRET=very_secure_session_secret_for_easyshop_echelonxventure_org
SESSION_COOKIE_NAME=easyshop_session
SESSION_EXPIRATION=86400000

# Feature Flags
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# Logging
LOG_LEVEL=info
LOG_FILE_PATH=/var/log/easyshop/app.log
EOF