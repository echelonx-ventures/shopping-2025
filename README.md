# EasyShop - AI-Powered E-Commerce Platform

**Repository**: [https://github.com/echelonx-ventures/shopping-2025](https://github.com/echelonx-ventures/shopping-2025)

## 🚀 Quick Start

```bash
# Prerequisites: Node 18+, MySQL 8+, Docker (optional)

# 1. Clone
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd shopping-2025

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your DB credentials and API keys

# 4. Run database migrations
node database/run-migrations.js

# 5. Seed sample data
node database/run-seeds.js

# 6. Start development servers
npm run dev

# 7. Open http://localhost:3000
```

## 🌐 Live Demo
**Website**: [https://easyshop.echelonxventures.org](https://easyshop.echelonxventures.org)  
**API**: [https://api.easyshop.echelonxventures.org](https://api.easyshop.echelonxventures.org)  
**Domain**: easyshop.echelonxventures.org

## 🚀 Overview

EasyShop is a comprehensive, futuristic, scalable, AI-powered e-commerce platform deployed at `easyshop.echelonxventures.org`. The platform incorporates advanced analytics, personalization, and automation capabilities to provide an exceptional shopping experience.

Deployed on **Oracle Cloud Infrastructure (Always Free Tier)** with frontend hosted on **Hostinger**.

## ✨ Key Features

### 🤖 **AI-Powered Features**
- Machine learning algorithms for personalized product suggestions
- Dynamic pricing engine based on market demand
- AI chatbot for customer support
- Predictive analytics for sales forecasting
- Sentiment analysis for reviews and feedback

### 🛒 **E-Commerce Features**
- Complete product management system
- Advanced search and filtering with AI-powered results
- Shopping cart and wish list
- Order tracking and management
- Multiple payment gateway support
- Complete checkout flow

### 🌍 **Internationalization**
- Multi-country support with localization
- Multi-currency conversion with real-time rates
- Tax calculation by location and regulations
- Shipping options by location and zone
- 15+ language support with RTL capabilities

### 👥 **User Management**
- Customer, seller, admin, and support agent roles
- Social media login (Google, Facebook, Twitter)
- Profile management and preferences
- Address book management
- Email and phone verification

### 💰 **Financial Features**
- Loyalty points and rewards system with tier levels
- Coupon and discount management
- Tax calculation by location and product
- Multiple payment methods with secure processing
- Revenue forecasting and analytics

### 📊 **Analytics & Insights**
- Real-time sales dashboard
- Customer behavior analytics
- Product performance metrics
- Inventory tracking and optimization
- Predictive business intelligence

### 🤖 **AI Features Detailed**
- **Recommendation Engine**: Collaborative and content-based filtering
- **Dynamic Pricing**: Market-aware pricing optimization
- **AI Chatbot**: Natural language processing for support
- **Sentiment Analysis**: Customer review emotional analysis
- **Predictive Analytics**: Sales forecasting and inventory optimization

### 🛠️ **Technical Features**
- Microservices architecture (12+ services)
- JWT-based authentication & authorization
- PM2 process management
- Nginx reverse proxy
- REST APIs with proper error handling
- Advanced caching with Redis (optional for Always Free)
- Proper rate limiting for all APIs

## 🏗️ Architecture

The platform follows a microservices architecture deployed across Oracle Cloud Infrastructure:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    FRONTEND LAYER (Hostinger)                          │
│                     (easyshop.echelonxventures.org)                    │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐ │
│  │   Web PWA   │  │  Mobile App │  │   Seller    │  │     Admin      │ │
│  │   (React)   │  │  (Flutter)  │  │   Portal    │  │    Portal      │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        BACKEND SERVICES (OCI)                           │
│                      (Always Free Tier Compatible)                      │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐ │
│  │   User      │  │  Product    │  │   Order     │  │   Payment      │ │
│  │  Service    │  │  Service    │  │  Service    │  │   Service      │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └────────────────┘ │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐ │
│  │  Notification│  │   AI/ML     │  │  Admin/Seller│  │   Currency   │ │
│  │   Service   │  │   Service   │  │   Service   │  │    Service     │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └────────────────┘ │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐ │
│  │   Reviews   │  │   Language  │  │   Loyalty   │  │  Admin Config  │ │
│  │  Service    │  │   Service   │  │  Service    │  │    Service     │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └────────────────┘ │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                     │
│  │  API Gateway│  │   System    │  │  Configuration│                    │
│  │   (Nginx)   │  │   Config    │  │    Service    │                    │
│  └─────────────┘  └─────────────┘  └─────────────┘                     │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
          ▼                        ▼                        ▼
┌─────────────────┐  ┌─────────────────────────┐  ┌─────────────────┐
│                 │  │                         │  │                 │
│   DATABASE      │  │         CACHE           │  │   FILE STORAGE  │
│   (MySQL)       │  │        (Redis)          │  │    (OCI/OSS)    │
│                 │  │                         │  │                 │
│ Always Free:    │  │ Always Free:            │  │ Always Free:    │
│ 2 OCPU, 1GB RAM,│  │ 1 GB Memory (Optional) │  │ 10TB/month      │
│ 50GB Storage    │  │                         │  │ (for objects)   │
└─────────────────┘  └─────────────────────────┘  └─────────────────┘
```

## 🛠️ Technology Stack

### Backend (Node.js/Python)
- **Languages**: Node.js (Express.js), Python (FastAPI)
- **Database**: MySQL (OCI Always Free eligible)
- **Cache**: Redis (optional for Always Free, required for production scale)
- **Message Queue**: RabbitMQ/Kafka (production only)
- **AI/ML**: Python, TensorFlow, Scikit-learn, NLTK

### Frontend (React.js PWA)
- **Framework**: React.js 18+, TypeScript
- **State Management**: Redux Toolkit with RTK Query
- **Routing**: React Router v6
- **UI Framework**: Material-UI (MUI)
- **Build Tool**: Create React App / Vite
- **PWA**: Service Workers, Manifest, App Install Banners

### Mobile (Flutter)
- **Framework**: Flutter 3.x, Dart
- **State Management**: Provider / Riverpod
- **Networking**: Dio HTTP Client
- **Storage**: Hive for offline data persistence
- **Navigation**: Go Router for deep linking

### Infrastructure (OCI Always Free + Hostinger)
- **Cloud**: Oracle Cloud Infrastructure (Always Free eligible resources)
- **Compute**: VM.Standard.E4.Flex (1 OCPU, 1GB RAM) - Always Free eligible
- **Database**: MySQL Database Service (2 OCPU, 1GB RAM, 50GB Storage) - Always Free eligible
- **Frontend Hosting**: Hostinger for domain and static files
- **Domain**: easyshop.echelonxventures.org
- **SSL**: Let's Encrypt certificates via Certbot
- **Load Balancer**: Nginx (reverse proxy with SSL termination)
- **Process Management**: PM2
- **OS**: Oracle Linux 8

## 🚀 Quick Start - Local Development

### Prerequisites
- Node.js 18+
- Python 3.8+
- MySQL 8.0+
- Git
- PM2 (`npm install -g pm2`)

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/easyshop.git
cd easyshop
```

### 2. Install Backend Services

For each service (user-service, product-service, etc.):
```bash
cd backend/<service-name>
npm install  # for Node.js services
# or
pip3 install -r requirements.txt  # for Python services
```

### 3. Set Up Database

1. Create local database:
```sql
CREATE DATABASE ecommerce_platform_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ecommerce_dev_user'@'localhost' IDENTIFIED BY 'dev_secure_password';
GRANT ALL PRIVILEGES ON ecommerce_platform_dev.* TO 'ecommerce_dev_user'@'localhost';
FLUSH PRIVILEGES;
```

2. Import schema and seeds:
```bash
mysql -u root -p ecommerce_platform_dev < database/schema/create-database.sql
mysql -u root -p ecommerce_platform_dev < database/seeds/sample-data.sql
```

### 4. Configure Environment Variables for Local

Create .env files for each service:
```env
# Example for user service
# backend/user-service/.env
DB_HOST=localhost
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password
DB_NAME=ecommerce_platform_dev
JWT_SECRET=dev_super_secret_for_easyshop_echelonxventures_org_local
NODE_ENV=development
PORT=3001
API_BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000
</env>
```

### 5. Start Backend Services

```bash
# Using PM2 for process management
# Create ecosystem file for local development
cat > ecosystem.local.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service-dev',
      script: './server.js',
      cwd: './backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      watch: true,
      time: true
    },
    {
      name: 'product-service-dev',
      script: './server.js',
      cwd: './backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env',
      env: {
        NODE_ENV: 'development',
        PORT: 3002
      },
      watch: true,
      time: true
    },
    // Add other services similarly...
  ]
};
EOF

pm2 start ecosystem.local.config.js

# Or start individual services for development
cd backend/user-service && npm run dev
cd backend/product-service && npm run dev
# ... repeat for all services
```

### 6. Start Frontend

```bash
cd frontend/web
npm install
npm start
```

## ☁️ Production Deployment (OCI Always Free + Hostinger)

### Prerequisites for OCI Always Free

- Oracle Cloud account with Always Free eligibility
- VM.Standard.E4.Flex (1 OCPU, 1GB RAM) - Always Free eligible
- MySQL Database Service (2 OCPU, 1GB RAM, 50GB storage) - Always Free eligible
- Domain `easyshop.echelonxventures.org` pointing to OCI instance IP
- SSL certificate management via Let's Encrypt

### Prerequisites for Hostinger

- Domain `easyshop.echelonxventures.org` registered with Hostinger
- Shared hosting plan with Node.js support
- SSL certificate for the domain

### 1. OCI Instance Setup

1. **Create Compute Instance** (Always Free eligible):
   - Image: Oracle Linux 8
   - Shape: VM.Standard.E4.Flex (1 OCPU, 1GB RAM)
   - SSH Key: Add your public key
   - Network: Use existing VCN or create new

2. **Configure Security Lists** to allow:
   - Port 22 (SSH)
   - Port 80 (HTTP)
   - Port 443 (HTTPS)
   - Ports 3001-3011 (Backend services)
   - Port 8000 (AI service)

### 2. Connect to OCI Instance

```bash
ssh -i /path/to/your/private/key opc@[YOUR_OCI_PUBLIC_IP]
```

### 3. Install Dependencies on OCI

```bash
# Update system
sudo yum update -y

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs npm

# Install Python
sudo yum install -y python3 python3-pip

# Install MySQL client
sudo yum install -y mysql

# Install Nginx
sudo yum install -y nginx

# Install Certbot for SSL
sudo yum install -y certbot python3-certbot-nginx

# Install additional tools
sudo yum install -y git curl wget jq

# Install PM2 globally
npm install -g pm2

# Start services
sudo systemctl start nginx
sudo systemctl enable nginx
```

### 4. Create Production Environment File

```bash
# On OCI instance
cat > /home/opc/.env.production << 'EOF'
# EasyShop Production Environment Variables
# Domain: easyshop.echelonxventures.org

# Database Configuration
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_database_password

# JWT Configuration
JWT_SECRET=very_long_and_unique_jwt_secret_key_for_easyshop_echelonxventures_org_production_environment_that_must_be_at_least_32_characters_long_and_complex

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_actual_google_client_id_for_easyshop_echelonxventures_org
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret_for_easyshop_echelonxventures_org
FACEBOOK_APP_ID=your_actual_facebook_app_id_for_easyshop_echelonxventures_org
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret_for_easyshop_echelonxventures_org

# Payment Gateway (Update with your actual keys)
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

# SMS Configuration (Twilio - Update with your actual credentials)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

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

# Performance Configuration
CACHE_TTL=3600
ENABLE_CACHE=true
LOG_LEVEL=info
EOF
```

### 5. Clone and Deploy Application

```bash
# On OCI instance
cd /home/opc
git clone https://github.com/your-username/easyshop.git
cd easyshop

# Install all service dependencies
for service_dir in backend/*/; do
  if [ -d "$service_dir" ] && [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    (
      cd "$service_dir"
      npm install --only=production
    )
  elif [ -d "$service_dir" ] && [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing Python dependencies for $(basename $service_dir)..."
    (
      cd "$service_dir"
      pip3 install -r requirements.txt
    )
  fi
done
```

### 6. Configure Nginx as Reverse Proxy

```bash
# Create nginx configuration file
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

    # Upstream services (define backend servers)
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

    upstream ai_service {
        server 127.0.0.1:8000;
    }

    upstream admin_seller_service {
        server 127.0.0.1:3006;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;

    # Main server - redirects to Hostinger frontend
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # Let's Encrypt challenge location
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates (will be added after certbot)
        # ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        # ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        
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

        # In production, this will proxy to your Hostinger frontend
        # For now, we'll redirect to the front-end URL
        location / {
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificates
        # ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        # ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        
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

        # CORS headers for API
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

        # Apply rate limiting to API endpoints
        location / {
            limit_req zone=api burst=20 nodelay;
        }

        # API routes
        location /user/ {
            proxy_pass http://user_service/;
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
            proxy_pass http://product_service/;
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
            proxy_pass http://order_service/;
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
            proxy_pass http://payment_service/;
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
            proxy_pass http://notification_service/;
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
            proxy_pass http://admin_config_service/;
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
            proxy_pass http://reviews_service/;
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
            proxy_pass http://currency_service/;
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
            proxy_pass http://language_service/;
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
            proxy_pass http://loyalty_service/;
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
            proxy_pass http://ai_service/;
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
            proxy_pass http://admin_seller_service/;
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

        location /ai/health {
            proxy_pass http://ai_service/health;
        }

        location /admin/health {
            proxy_pass http://admin_seller_service/health;
        }
    }
}
EOF

# Test nginx configuration
sudo nginx -t

# If successful, restart nginx
sudo systemctl restart nginx
```

### 7. Set up SSL with Let's Encrypt

```bash
# Make sure domain DNS is pointing to this server (wait for propagation)
# Verify domain is pointing to this server
DOMAIN_IP=$(nslookup easyshop.echelonxventures.org | grep "Address:" | tail -n 1 | awk '{print $2}')
MY_IP=$(curl ifconfig.co)
if [ "$DOMAIN_IP" = "$MY_IP" ]; then
    echo "✓ Domain is pointing to this server"
else
    echo "⚠ Domain DNS is not pointing to this server yet. Waiting for propagation."
    echo "Current server IP: $MY_IP"
    echo "Domain resolves to: $DOMAIN_IP"
    echo "Please update DNS records at Hostinger and wait for propagation (up to 48 hours)."
    exit 1
fi

# Create directory for certbot challenges
sudo mkdir -p /var/www/certbot
sudo chown opc:opc /var/www/certbot

# Update nginx to handle certbot challenges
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

    upstream ai_service {
        server 127.0.0.1:8000;
    }

    upstream admin_seller_service {
        server 127.0.0.1:3006;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;

    # Main server with Let's Encrypt challenge handling
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org api.easyshop.echelonxventures.org admin.easyshop.echelonxventures.org;
        
        # Let's Encrypt challenge location
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
            allow all;
        }
        
        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates will be added after certbot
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

        # This will be handled by Hostinger frontend
        # For now, redirect to the domain where frontend is hosted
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

        # CORS headers for API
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

        # Apply rate limiting to API endpoints
        location / {
            limit_req zone=api burst=20 nodelay;
        }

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

        location /ai/health {
            proxy_pass http://ai_service/health;
        }

        location /admin/health {
            proxy_pass http://admin_config_service/health;
        }
    }
}
EOF

# Test nginx configuration again
sudo nginx -t

# Get SSL certificates
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive

# Set up automatic SSL renewal
echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet" | sudo crontab -
```

### 8. Create PM2 Ecosystem Configuration for Production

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
      error_file: '../logs/user-service-error.log',
      out_file: '../logs/user-service-out.log',
      log_file: '../logs/user-service-combined.log',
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
      error_file: '../logs/product-service-error.log',
      out_file: '../logs/product-service-out.log',
      log_file: '../logs/product-service-combined.log',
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
      error_file: '../logs/order-service-error.log',
      out_file: '../logs/order-service-out.log',
      log_file: '../logs/order-service-combined.log',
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
      error_file: '../logs/payment-service-error.log',
      out_file: '../logs/payment-service-out.log',
      log_file: '../logs/payment-service-combined.log',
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
      error_file: '../logs/notification-service-error.log',
      out_file: '../logs/notification-service-out.log',
      log_file: '../logs/notification-service-combined.log',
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
      error_file: '../logs/admin-config-service-error.log',
      out_file: '../logs/admin-config-service-out.log',
      log_file: '../logs/admin-config-service-combined.log',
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
      error_file: '../logs/reviews-service-error.log',
      out_file: '../logs/reviews-service-out.log',
      log_file: '../logs/reviews-service-combined.log',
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
      error_file: '../logs/currency-service-error.log',
      out_file: '../logs/currency-service-out.log',
      log_file: '../logs/currency-service-combined.log',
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
      error_file: '../logs/language-service-error.log',
      out_file: '../logs/language-service-out.log',
      log_file: '../logs/language-service-combined.log',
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
      error_file: '../logs/loyalty-service-error.log',
      out_file: '../logs/loyalty-service-out.log',
      log_file: '../logs/loyalty-service-combined.log',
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
      error_file: '../logs/admin-seller-service-error.log',
      out_file: '../logs/admin-seller-service-out.log',
      log_file: '../logs/admin-seller-service-combined.log',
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
        FRONTEND_URL: process.env.FRONTEND_URL
      },
      error_file: '../logs/ai-service-error.log',
      out_file: '../logs/ai-service-out.log',
      log_file: '../logs/ai-service-combined.log',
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
```

### 9. Start Services with PM2

```bash
# Create logs directory
mkdir -p /home/opc/logs

# Start all services
cd /home/opc
export $(grep -v '^#' .env.production | xargs)
pm2 start ecosystem.production.config.js

# Save PM2 configuration
pm2 save

# Set up PM2 to start on boot
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 startup

# Check service status
pm2 status
```

### 10. Deploy Frontend to Hostinger

For the frontend, you would build it locally and upload to Hostinger:

```bash
# On your local machine:
cd /Users/bipin/Desktop/Project/Shopping/frontend/web
npm install
npm run build

# Upload the contents of the 'build' folder to your Hostinger 'public_html' directory
# This can be done via:
# - Hostinger File Manager in cPanel
# - FTP client (FileZilla, WinSCP, etc.)
# - Git deployment (if available)

# Configure environment for production:
cat > .env.production << 'EOF'
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_FRONTEND_URL=https://easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org

# Feature flags
REACT_APP_ENABLE_RECOMMENDATIONS=true
REACT_APP_ENABLE_CHATBOT=true
REACT_APP_ENABLE_DYNAMIC_PRICING=true
REACT_APP_ENABLE_MULTI_COUNTRY=true
REACT_APP_ENABLE_MULTI_CURRENCY=true
REACT_APP_ENABLE_MULTI_LANGUAGE=true
REACT_APP_ENABLE_LOYALTY_PROGRAM=true
REACT_APP_ENABLE_SOCIAL_LOGIN=true

# Individual service endpoints (for direct API calls if needed)
REACT_APP_USER_SERVICE_URL=https://api.easyshop.echelonxventures.org/user
REACT_APP_PRODUCT_SERVICE_URL=https://api.easyshop.echelonxventures.org/product
REACT_APP_ORDER_SERVICE_URL=https://api.easyshop.echelonxventures.org/order
REACT_APP_PAYMENT_SERVICE_URL=https://api.easyshop.echelonxventures.org/payment
REACT_APP_NOTIFICATION_SERVICE_URL=https://api.easyshop.echelonxventures.org/notification
REACT_APP_CONFIG_SERVICE_URL=https://api.easyshop.echelonxventures.org/config
REACT_APP_REVIEWS_SERVICE_URL=https://api.easyshop.echelonxventures.org/reviews
REACT_APP_CURRENCY_SERVICE_URL=https://api.easyshop.echelonxventures.org/currency
REACT_APP_LANGUAGE_SERVICE_URL=https://api.easyshop.echelonxventures.org/language
REACT_APP_LOYALTY_SERVICE_URL=https://api.easyshop.echelonxventures.org/loyalty
REACT_APP_AI_SERVICE_URL=https://api.easyshop.echelonxventures.org/ai
REACT_APP_ADMIN_SERVICE_URL=https://api.easyshop.echelonxventures.org/admin
EOF

npm run build
```

Then upload the `build` folder contents to your Hostinger `public_html` directory.

### 11. Mobile App Configuration

For the mobile app, update the domain configuration:

```dart
// lib/config/app_config.dart
class AppConfig {
  // Production URLs
  static const String apiUrl = 'https://api.easyshop.echelonxventures.org';
  static const String domain = 'easyshop.echelonxventures.org';
  static const String websiteUrl = 'https://easyshop.echelonxventures.org';
  
  // Service endpoints
  static const String userService = '$apiUrl/user';
  static const String productService = '$apiUrl/product';
  static const String orderService = '$apiUrl/order';
  static const String paymentService = '$apiUrl/payment';
  static const String notificationService = '$apiUrl/notification';
  static const String configService = '$apiUrl/config';
  static const String reviewsService = '$apiUrl/reviews';
  static const String currencyService = '$apiUrl/currency';
  static const String languageService = '$apiUrl/language';
  static const String loyaltyService = '$apiUrl/loyalty';
  static const String aiService = '$apiUrl/ai';
  static const String adminSellerService = '$apiUrl/admin';
}
```

### 12. Verification and Testing

```bash
# Check if all services are running
pm2 status

# Check service logs
pm2 logs --lines 50

# Test API endpoints
curl -I https://api.easyshop.echelonxventures.org/health
curl -I https://api.easyshop.echelonxventures.org/user/health
curl -I https://api.easyshop.echelonxventures.org/product/health

# Check nginx status
sudo systemctl status nginx

# Check certificates
sudo certbot certificates
```

### 13. Monitoring and Maintenance

```bash
# Create monitoring script
cat > /home/opc/monitor.sh << 'EOF'
#!/bin/bash

# EasyShop Platform Health Monitoring Script
LOG_FILE="/home/opc/logs/monitoring.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$TIMESTAMP] EasyShop Platform Health Check" >> "$LOG_FILE"

# Check if all PM2 services are running
for service in user-service product-service order-service payment-service notification-service admin-config-service reviews-service currency-service language-service loyalty-service admin-seller-service ai-service; do
  if pm2 jlist | jq -e ".[] | select(.name==\"$service\" and .pm2_env.status==\"online\")" > /dev/null 2>&1; then
    echo "[$TIMESTAMP] ✓ $service is running" >> "$LOG_FILE"
  else
    echo "[$TIMESTAMP] ✗ $service is not running" >> "$LOG_FILE"
    # Restart the service if it's down
    pm2 restart "$service" 2>/dev/null
    if [ $? -eq 0 ]; then
      echo "[$TIMESTAMP] ✓ $service restarted successfully" >> "$LOG_FILE"
    else
      echo "[$TIMESTAMP] ✗ Failed to restart $service" >> "$LOG_FILE"
    fi
  fi
done

# Check nginx
if sudo systemctl is-active --quiet nginx; then
  echo "[$TIMESTAMP] ✓ Nginx is running" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✗ Nginx is not running" >> "$LOG_FILE"
  sudo systemctl restart nginx 2>/dev/null
  if [ $? -eq 0 ]; then
    echo "[$TIMESTAMP] ✓ Nginx restarted successfully" >> "$LOG_FILE"
  else
    echo "[$TIMESTAMP] ✗ Failed to restart Nginx" >> "$LOG_FILE"
  fi
fi

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ $DISK_USAGE -gt 80 ]; then
  echo "[$TIMESTAMP] ⚠ CRITICAL: Disk usage is $DISK_USAGE%" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✓ Disk usage is acceptable: $DISK_USAGE%" >> "$LOG_FILE"
fi

# Check memory usage
MEMORY_USAGE=$(free | awk 'NR==2 {printf "%.2f", $3/$2 * 100}')
if [ $(echo "$MEMORY_USAGE > 85" | bc -l) -eq 1 ]; then
  echo "[$TIMESTAMP] ⚠ HIGH MEMORY USAGE: $MEMORY_USAGE%" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✓ Memory usage is acceptable: $MEMORY_USAGE%" >> "$LOG_FILE"
fi

echo "[$TIMESTAMP] Health check completed" >> "$LOG_FILE"
EOF

chmod +x /home/opc/monitor.sh

# Schedule monitoring
echo "*/15 * * * * /home/opc/monitor.sh" | crontab -
```

## 🎉 **Platform is Now Ready for Production**

Your EasyShop AI-Powered E-Commerce Platform is now fully deployed at:
- **Website**: [https://easyshop.echelonxventures.org](https://easyshop.echelonxventures.org)
- **API**: [https://api.easyshop.echelonxventures.org](https://api.easyshop.echelonxventures.org)
- **Admin Portal**: [https://admin.easyshop.echelonxventures.org](https://admin.easyshop.echelonxventures.org)

### 🧪 **Final Verification Steps**

1. **Check all services are running:**
   ```bash
   pm2 status
   ```

2. **Verify SSL certificates:**
   ```bash
   sudo certbot certificates
   ```

3. **Test API endpoints:**
   ```bash
   curl https://api.easyshop.echelonxventures.org/health
   curl https://api.easyshop.echelonxventures.org/user/health
   ```

4. **Test frontend accessibility:**
   - Visit [https://easyshop.echelonxventures.org](https://easyshop.echelonxventures.org) (should be hosted on Hostinger)

### 📋 **Features Available**

✅ **AI-Powered Recommendations**  
✅ **Multi-Country Support**  
✅ **Multi-Language Support** (15+ languages)  
✅ **Multi-Currency with Localization**  
✅ **Social Media Login Integration**  
✅ **Loyalty Programme**  
✅ **Advanced Reviews & Ratings**  
✅ **AI Chatbot**  
✅ **Dynamic Pricing Engine**  
✅ **Mobile Apps (iOS & Android)**  
✅ **Admin & Seller Portals**  
✅ **Support Ticket System**  
✅ **Advanced Analytics Dashboard**  
✅ **Complete E-Commerce Functionality**

The platform is running on Oracle Cloud Infrastructure Always Free resources with database on OCI MySQL Always Free, frontend on Hostinger, with domain `easyshop.echelonxventures.org`.