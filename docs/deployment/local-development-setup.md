# EasyShop Local Development Setup Guide

## Overview

This guide provides instructions for setting up and running the EasyShop AI-powered e-commerce platform locally without Docker. The complete platform with domain `easyshop.echelonxventures.org` will work both in local development and production environments.

## Prerequisites

- Node.js 18+ (with npm)
- Python 3.8+ (with pip3)
- MySQL 8.0+
- Git
- PM2 (Global installation: `npm install -g pm2`)
- Nginx (for reverse proxy in production setup)
- OpenSSL (for SSL certificate generation for local HTTPS)

## Step 1: Clone the Repository

```bash
# Create project directory
mkdir ~/easyshop-platform
cd ~/easyshop-platform

# Clone the repository
git clone https://github.com/echelonx-ventures/shopping-2025.git .
```

## Step 2: Database Setup

### 2.1 Create MySQL Database

```sql
-- Connect to MySQL server
mysql -u root -p

-- Create database
CREATE DATABASE ecommerce_platform
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

-- Create user
CREATE USER 'ecommerce_user'@'localhost' IDENTIFIED BY 'secure_password_for_local_dev';
GRANT ALL PRIVILEGES ON ecommerce_platform.* TO 'ecommerce_user'@'localhost';
FLUSH PRIVILEGES;

-- Exit MySQL
EXIT;
```

### 2.2 Import Database Schema

```bash
# Import schema
mysql -u ecommerce_user -p ecommerce_platform < database/schema/create-database.sql

# Import sample data (optional)
mysql -u ecommerce_user -p ecommerce_platform < database/seeds/sample-data.sql
```

## Step 3: Backend Services Setup

### 3.1 Install Backend Dependencies

For each backend service, run:

```bash
# Install Node.js services dependencies
cd backend/user-service && npm install
cd ../product-service && npm install
cd ../order-service && npm install
cd ../payment-service && npm install
cd ../notification-service && npm install
cd ../admin-config-service && npm install
cd ../reviews-service && npm install
cd ../currency-service && npm install
cd ../language-service && npm install
cd ../loyalty-service && npm install
cd ../admin-seller-service && npm install

# Install Python services dependencies
cd ../ai-service && pip3 install -r requirements.txt
```

### 3.2 Create Environment Files

Create .env file in each backend service directory:

```bash
# Create .env for user service
cat > backend/user-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3001
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop
EOF

# Create .env for product service
cat > backend/product-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3002
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3002
FRONTEND_URL=http://localhost:3000
REDIS_HOST=localhost
REDIS_PORT=6379
EOF

# Create .env for order service
cat > backend/order-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3003
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3003
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for payment service
cat > backend/payment-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3004
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3004
FRONTEND_URL=http://localhost:3000
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_SECRET=your_paypal_secret
EOF

# Create .env for notification service
cat > backend/notification-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3005
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3005
FRONTEND_URL=http://localhost:3000
EMAIL_HOST=localhost
EMAIL_PORT=587
EMAIL_USER=local_email_user
EMAIL_PASS=local_email_password
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890
EOF

# Create .env for admin config service
cat > backend/admin-config-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3006
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3006
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for reviews service
cat > backend/reviews-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3007
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3007
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for currency service
cat > backend/currency-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3008
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3008
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for language service
cat > backend/language-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3009
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3009
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for loyalty service
cat > backend/loyalty-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3010
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3010
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for admin-seller service
cat > backend/admin-seller-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=3011
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventures_org_local
NODE_ENV=development
API_BASE_URL=http://localhost:3006
FRONTEND_URL=http://localhost:3000
EOF

# Create .env for AI service
cat > backend/ai-service/.env << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=secure_password_for_local_dev
PORT=8000
NODE_ENV=development
API_BASE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
OPENAI_API_KEY=your_openai_api_key_for_local_dev
PYTHON_PATH=/usr/bin/python3
AI_MODEL_PATH=./models/recommendation_model.pkl
EOF
```

## Step 4: Start Backend Services

### 4.1 Using PM2 (Recommended)

Create an ecosystem file for all services:

```bash
cat > ecosystem.local.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service',
      script: './server.js',
      cwd: './backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      watch: false,
      time: true,
      max_memory_restart: '200M',
      error_file: '../logs/user-service-error.log',
      out_file: '../logs/user-service-out.log',
      log_file: '../logs/user-service-combined.log'
    },
    {
      name: 'product-service',
      script: './server.js',
      cwd: './backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3002
      },
      watch: false,
      time: true,
      max_memory_restart: '200M',
      error_file: '../logs/product-service-error.log',
      out_file: '../logs/product-service-out.log',
      log_file: '../logs/product-service-combined.log'
    },
    {
      name: 'order-service',
      script: './server.js',
      cwd: './backend/order-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3003
      },
      watch: false,
      time: true,
      max_memory_restart: '200M',
      error_file: '../logs/order-service-error.log',
      out_file: '../logs/order-service-out.log',
      log_file: '../logs/order-service-combined.log'
    },
    {
      name: 'payment-service',
      script: './server.js',
      cwd: './backend/payment-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3004
      },
      watch: false,
      time: true,
      max_memory_restart: '200M',
      error_file: '../logs/payment-service-error.log',
      out_file: '../logs/payment-service-out.log',
      log_file: '../logs/payment-service-combined.log'
    },
    {
      name: 'notification-service',
      script: './server.js',
      cwd: './backend/notification-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3005
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/notification-service-error.log',
      out_file: '../logs/notification-service-out.log',
      log_file: '../logs/notification-service-combined.log'
    },
    {
      name: 'admin-config-service',
      script: './server.js',
      cwd: './backend/admin-config-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3006
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/admin-config-service-error.log',
      out_file: '../logs/admin-config-service-out.log',
      log_file: '../logs/admin-config-service-combined.log'
    },
    {
      name: 'reviews-service',
      script: './server.js',
      cwd: './backend/reviews-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3007
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/reviews-service-error.log',
      out_file: '../logs/reviews-service-out.log',
      log_file: '../logs/reviews-service-combined.log'
    },
    {
      name: 'currency-service',
      script: './server.js',
      cwd: './backend/currency-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3008
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/currency-service-error.log',
      out_file: '../logs/currency-service-out.log',
      log_file: '../logs/currency-service-combined.log'
    },
    {
      name: 'language-service',
      script: './server.js',
      cwd: './backend/language-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3009
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/language-service-error.log',
      out_file: '../logs/language-service-out.log',
      log_file: '../logs/language-service-combined.log'
    },
    {
      name: 'loyalty-service',
      script: './server.js',
      cwd: './backend/loyalty-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3010
      },
      watch: false,
      time: true,
      max_memory_restart: '150M',
      error_file: '../logs/loyalty-service-error.log',
      out_file: '../logs/loyalty-service-out.log',
      log_file: '../logs/loyalty-service-combined.log'
    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: './backend/admin-seller-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3011
      },
      watch: false,
      time: true,
      max_memory_restart: '200M',
      error_file: '../logs/admin-seller-service-error.log',
      out_file: '../logs/admin-seller-service-out.log',
      log_file: '../logs/admin-seller-service-combined.log'
    },
    {
      name: 'ai-service',
      script: './app.py',
      cwd: './backend/ai-service',
      interpreter: 'python3',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 8000
      },
      watch: false,
      time: true,
      max_memory_restart: '400M',
      error_file: '../logs/ai-service-error.log',
      out_file: '../logs/ai-service-out.log',
      log_file: '../logs/ai-service-combined.log'
    }
  ]
};
EOF

# Create logs directory
mkdir -p logs

# Start all services
pm2 start ecosystem.local.config.js

# View status
pm2 status

# View logs
pm2 logs
```

### 4.2 Alternative: Start Services Manually (for debugging)

```bash
# Terminal 1 - User Service
cd backend/user-service && npm start

# Terminal 2 - Product Service
cd backend/product-service && npm start

# Terminal 3 - Order Service
cd backend/order-service && npm start

# Terminal 4 - Payment Service
cd backend/payment-service && npm start

# Terminal 5 - Notification Service
cd backend/notification-service && npm start

# Terminal 6 - Admin Config Service
cd backend/admin-config-service && npm start

# Terminal 7 - Reviews Service
cd backend/reviews-service && npm start

# Terminal 8 - Currency Service
cd backend/currency-service && npm start

# Terminal 9 - Language Service
cd backend/language-service && npm start

# Terminal 10 - Loyalty Service
cd backend/loyalty-service && npm start

# Terminal 11 - Admin/Seller Service
cd backend/admin-seller-service && npm start

# Terminal 12 - AI Service
cd backend/ai-service && python3 app.py
```

## Step 5: Frontend Setup

### 5.1 Install Frontend Dependencies

```bash
cd frontend/web
npm install
```

### 5.2 Create Frontend Environment

```bash
# Create .env file for frontend
cat > .env << 'EOF'
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_WEBSITE_URL=https://easyshop.echelonxventures.org

# Individual service URLs (for direct API calls)
REACT_APP_USER_SERVICE_URL=http://localhost:3001
REACT_APP_PRODUCT_SERVICE_URL=http://localhost:3002
REACT_APP_ORDER_SERVICE_URL=http://localhost:3003
REACT_APP_PAYMENT_SERVICE_URL=http://localhost:3004
REACT_APP_NOTIFICATION_SERVICE_URL=http://localhost:3005
REACT_APP_CONFIG_SERVICE_URL=http://localhost:3006
REACT_APP_REVIEWS_SERVICE_URL=http://localhost:3007
REACT_APP_CURRENCY_SERVICE_URL=http://localhost:3008
REACT_APP_LANGUAGE_SERVICE_URL=http://localhost:3009
REACT_APP_LOYALTY_SERVICE_URL=http://localhost:3010
REACT_APP_AI_SERVICE_URL=http://localhost:8000
REACT_APP_ADMIN_SELLER_SERVICE_URL=http://localhost:3011

# Feature flags
REACT_APP_ENABLE_AI_FEATURES=true
REACT_APP_ENABLE_RECOMMENDATIONS=true
REACT_APP_ENABLE_CHATBOT=true
REACT_APP_ENABLE_DYNAMIC_PRICING=true
REACT_APP_ENABLE_MULTI_COUNTRY=true
REACT_APP_ENABLE_MULTI_CURRENCY=true
REACT_APP_ENABLE_MULTI_LANGUAGE=true
REACT_APP_ENABLE_LOYALTY_PROGRAM=true
REACT_APP_ENABLE_SOCIAL_LOGIN=true

# Google Maps API (optional)
REACT_APP_GOOGLE_MAPS_API_KEY=your_google_maps_api_key

# Social Login (for development)
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop
REACT_APP_FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop
EOF
```

### 5.3 Start Frontend

```bash
npm start
```

## Step 6: Local Nginx Configuration (Optional - for local domain simulation)

For local development with domain-like access, you can configure nginx to proxy to your development services:

```bash
# Create local nginx configuration
sudo tee /etc/nginx/sites-available/easyshop-local << 'EOF'
# EasyShop Local Development Configuration
server {
    listen 80;
    server_name easyshop.local;

    # Security headers
    add_header X-Frame-Options SAMEORIGIN always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Frontend (React dev server)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # API routes - forward to respective services
    location /api/user {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/product {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/order {
        proxy_pass http://localhost:3003;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/payment {
        proxy_pass http://localhost:3004;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/notifications {
        proxy_pass http://localhost:3005;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/config {
        proxy_pass http://localhost:3006;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/reviews {
        proxy_pass http://localhost:3007;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/currency {
        proxy_pass http://localhost:3008;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/language {
        proxy_pass http://localhost:3009;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/loyalty {
        proxy_pass http://localhost:3010;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/ai {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/admin {
        proxy_pass http://localhost:3011;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Health check endpoint
    location /health {
        access_log off;
        return 200 '{"status": "healthy", "service": "EasyShop Local Gateway", "timestamp": "'$(date -Iseconds)'"}\n';
        add_header Content-Type application/json;
    }
}
EOF

# Enable the site
sudo ln -s /etc/nginx/sites-available/easyshop-local /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Add to hosts file to map the local domain
echo "127.0.0.1 easyshop.local" | sudo tee -a /etc/hosts
```

## Step 7: Mobile App Configuration

### 7.1 Update Mobile App for Local/Production Environments

For the Flutter mobile app (using flutter_dotenv plugin):

```dart
// lib/config/app_config.dart
class AppConfig {
  static const String apiUrl = String.fromEnvironment('API_BASE_URL', 
    defaultValue: 'http://10.0.2.2:3001'); // Use 10.0.2.2 for Android emulator, localhost for iOS simulator
  static const String domain = String.fromEnvironment('DOMAIN', 
    defaultValue: 'easyshop.local');
  static const String websiteUrl = String.fromEnvironment('WEBSITE_URL', 
    defaultValue: 'http://easyshop.local');
  
  // In production, these values would be:
  // static const String apiUrl = 'https://api.easyshop.echelonxventures.org';
  // static const String domain = 'easyshop.echelonxventures.org';
  // static const String websiteUrl = 'https://easyshop.echelonxventures.org';
}
```

## Step 8: Domain Configuration for Live Deployment

### 8.1 Update Hostinger DNS Settings

Set these DNS records at Hostinger:
```
Type: A
Name: easyshop
Value: [YOUR_OCI_PUBLIC_IP]

Type: A
Name: api
Value: [YOUR_OCI_PUBLIC_IP]

Type: A
Name: admin
Value: [YOUR_OCI_PUBLIC_IP]

Type: A
Name: www
Value: [YOUR_OCI_PUBLIC_IP]
```

### 8.2 Production Environment Configuration

For production deployment on OCI + Hostinger, create these environment files:

```bash
# Create production .env for all services
cat > backend/.env.production << 'EOF'
# Production Environment Variables for easyshop.echelonxventures.org

# Database Configuration (OCI MySQL Always Free)
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password
DB_NAME=ecommerce_platform
DB_PORT=3306

# JWT Configuration
JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventures_org_production

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login Credentials (Production)
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop_echelonxventures_org
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop_echelonxventures_org
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop_echelonxventures_org
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop_echelonxventures_org

# Payment Gateway Credentials (Production)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_paypal_live_client_id
PAYPAL_SECRET=your_paypal_live_secret

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Production)
TWILIO_ACCOUNT_SID=your_real_twilio_account_sid
TWILIO_AUTH_TOKEN=your_real_twilio_auth_token
TWILIO_PHONE_NUMBER=your_real_twilio_phone_number

# AI/ML Configuration
OPENAI_API_KEY=your_openai_api_key_for_easyshop_echelonxventures_org_productions
PYTHON_PATH=/usr/bin/python3

# Security Configuration
CORS_ORIGINS=https://easyshop.echelonxventures.org,https://www.easyshop.echelonxventures.org,https://api.easyshop.echelonxventures.org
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
EOF
```

## Step 9: Production Deployment to OCI + Hostinger

### 9.1 Prepare Frontend Build for Hostinger

```bash
cd frontend/web
npm run build
```

Upload the contents of the `build` folder to Hostinger's `public_html` directory.

### 9.2 Deploy Backend to OCI

Follow the same steps as local deployment, but with production environment variables:

```bash
# In your OCI instance
cd /home/opc
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd easyshop

# Install dependencies for all services
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    npm install --production
    cd ..
  elif [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd ..
  fi
done

# Create production environment files with actual production values
# Start services with PM2
pm2 start ecosystem.local.config.js

# Configure nginx with SSL certificates for production
sudo certbot --nginx -d easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive
```

## Step 10: Testing the Local Setup

### 10.1 Verify All Services Are Running

```bash
# Check with PM2
pm2 status

# Test service endpoints
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
curl http://localhost:3004/health
curl http://localhost:3005/health
curl http://localhost:3006/health
curl http://localhost:3007/health
curl http://localhost:3008/health
curl http://localhost:3009/health
curl http://localhost:3010/health
curl http://localhost:8000/health
curl http://localhost:3011/health
```

### 10.2 Frontend Testing

The frontend should be accessible at:
- Local: `http://localhost:3000`
- Local with nginx proxy: `http://easyshop.local`

## Step 11: Troubleshooting

### Common Issues:

1. **Port conflicts**: Make sure ports 3001-3011 and 8000 are open
2. **Database connections**: Ensure MySQL server is running and credentials are correct
3. **Cross-origin issues**: Configure CORS properly in backend services
4. **SSL certificates**: Use Let's Encrypt in production, ignore for local development
5. **Environment variables**: Ensure all services have proper environment configurations

### Service Health Checks:

Each service should respond with status 200 at the `/health` endpoint.

## Step 12: Local Development Tips

1. **Environment**: Use different .env files for development and production
2. **Database**: Consider using a local MySQL instance for development
3. **Frontend**: Use React dev server with proxy to local backend services
4. **API Testing**: Use Postman collections for comprehensive API testing
5. **Debugging**: Use PM2 logs to troubleshoot service issues

This setup allows you to run the complete EasyShop platform locally for development and testing before deploying to OCI and Hostinger with the domain `easyshop.echelonxventures.org`.