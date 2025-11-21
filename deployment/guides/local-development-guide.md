# Quick Local Development Start Guide

## Overview
This guide helps you run the EasyShop platform locally for development and testing before deployment.

## Prerequisites
- Node.js 18+ installed
- Python 3.8+ installed
- MySQL 8.0+ installed and running
- Git installed

## Step 1: Local Setup
```bash
# 1. Clone the repository
git clone https://github.com/your-username/easyshop.git
cd easyshop

# 2. Create local MySQL database
mysql -u root -p
# In MySQL:
# CREATE DATABASE ecommerce_platform_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
# CREATE USER 'ecommerce_dev'@'localhost' IDENTIFIED BY 'dev_secure_password';
# GRANT ALL PRIVILEGES ON ecommerce_platform_dev.* TO 'ecommerce_dev'@'localhost';
# FLUSH PRIVILEGES;
# EXIT;

# 3. Import database schema
mysql -u root -p ecommerce_platform_dev < database/schema/create-database-with-domain.sql

# 4. Install all dependencies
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
cd ../ai-service && pip3 install -r requirements.txt
cd ../admin-seller-service && npm install
cd ../../frontend/web && npm install
```

## Step 2: Local Environment Configuration
Create these .env files:

**For each backend service (example for user service):**
```bash
cd backend/user-service
cat > .env << 'EOF'
DB_HOST=localhost
DB_USER=ecommerce_dev
DB_PASSWORD=dev_secure_password
DB_NAME=ecommerce_platform_dev
JWT_SECRET=local_dev_secret_for_easyshop_echelonxventure_org
NODE_ENV=development
PORT=3001
API_BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000
EOF
```

**For frontend/web:**
```bash
cd frontend/web
cat > .env.development << 'EOF'
REACT_APP_API_BASE_URL=http://localhost:8080
REACT_APP_FRONTEND_URL=http://localhost:3000
REACT_APP_DOMAIN=localhost

# Individual service URLs for local development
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
REACT_APP_ADMIN_SERVICE_URL=http://localhost:3006

# Feature flags for development
REACT_APP_ENABLE_RECOMMENDATIONS=true
REACT_APP_ENABLE_CHATBOT=true
REACT_APP_ENABLE_DYNAMIC_PRICING=true
REACT_APP_ENABLE_MULTI_COUNTRY=true
REACT_APP_ENABLE_MULTI_CURRENCY=true
REACT_APP_ENABLE_MULTI_LANGUAGE=true
REACT_APP_ENABLE_LOYALTY_PROGRAM=true
REACT_APP_ENABLE_SOCIAL_LOGIN=true
EOF
```

## Step 3: Start Services Locally
```bash
# Terminal 1: Start user service
cd backend/user-service
npm run dev

# Terminal 2: Start product service
cd backend/product-service
npm run dev

# Terminal 3: Start order service
cd backend/order-service
npm run dev

# Terminal 4: Start payment service
cd backend/payment-service
npm run dev

# Terminal 5: Start notification service
cd backend/notification-service
npm run dev

# Terminal 6: Start admin config service
cd backend/admin-config-service
npm run dev

# Terminal 7: Start reviews service
cd backend/reviews-service
npm run dev

# Terminal 8: Start currency service
cd backend/currency-service
npm run dev

# Terminal 9: Start language service
cd backend/language-service
npm run dev

# Terminal 10: Start loyalty service
cd backend/loyalty-service
npm run dev

# Terminal 11: Start admin seller service
cd backend/admin-seller-service
npm run dev

# Terminal 12: Start AI service
cd backend/ai-service
python3 app.py

# Terminal 13: Start API gateway (nginx config for local dev)
# For local development, configure your computer's hosts file to map:
# 127.0.0.1 easyshop.local
# 127.0.0.1 api.easyshop.local
# 127.0.0.1 admin.easyshop.local

# Terminal 14: Start frontend
cd frontend/web
npm start
```

## Local URLs
- **Frontend**: `http://localhost:3000`
- **User Service**: `http://localhost:3001`
- **Product Service**: `http://localhost:3002`
- **Order Service**: `http://localhost:3003`
- **Payment Service**: `http://localhost:3004`
- **API Gateway**: `http://localhost:8080` (if using separate proxy)
- **AI Service**: `http://localhost:8000`

## Local Development Environment
- Use `easyshop.local` domain (requires hosts file entry)
- All services on localhost with different ports
- MySQL database on localhost
- No SSL (HTTP only for local)
- Full functionality for testing

## Deployment Readiness Check
Before deploying to production:
1. ✅ Update all environment files with production values
2. ✅ Test API endpoints with production domain
3. ✅ Ensure SSL configuration works
4. ✅ Verify database connections to OCI MySQL
5. ✅ Test all features: AI, multi-language, multi-currency, loyalty, etc.