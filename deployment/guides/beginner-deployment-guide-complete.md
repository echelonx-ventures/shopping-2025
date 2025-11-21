# 🚀 EasyShop Platform: Complete Deployment Guide for Non-Techies

## 🎯 **What We're Going to Do**

This guide will walk you through deploying your own AI-Powered E-Commerce Website and Mobile App (like Amazon, Flipkart, eBay) using **FREE** resources from Oracle Cloud and Hostinger. Even if you don't know much about technology, I'll explain everything step-by-step.

---

## 📋 **What You'll Need Before We Start**

### 🏷️ **Get Your Domain**
1. Go to [Hostinger.com](https://www.hostinger.com)
2. Search for "easyshop.yourbusinessname.com" (replace with your idea)
3. Buy the domain (usually $10-15/year)
4. Write down your domain name - maybe `easyshop.mybusiness.com`

### 🖥️ **Get Your Free Cloud Server**
1. Go to [Oracle Cloud](https://www.oracle.com/cloud/)
2. Create a FREE account using your email
3. Verify your account and phone number
4. You'll get FREE cloud resources forever

**Note: In this guide, I'll use `easyshop.echelonxventures.org` as the example domain. Replace it with your actual domain name.**

---

## 📖 **Step 1: Understanding What We're Building**

Think of your e-commerce platform like a restaurant:
- **Your Domain (easyshop.echelonxventures.org)** = Your restaurant's street address
- **Cloud Server** = Your kitchen where orders are processed
- **Database** = Your storage room for ingredients and customer records
- **Frontend (Website/Mobile App)** = Your dining area where customers see and order food
- **API Services** = Communication between kitchen and dining area

When someone visits your website (`easyshop.echelonxventures.org`), they see menu items. When they order, the info goes to your kitchen (cloud server) which processes it and prepares the meal.

---

## 📥 **Step 2: Getting Your Code onto the Cloud Server**

### What This Means in Simple Terms:
Your code is like a recipe book. You need to send a copy of this recipe book to your cloud "kitchen" so it knows what to prepare.

### How to Do It:
1. **Open a "Terminal" (like a command messenger)**
   - On Windows: Hold `Windows` key + press `R`, type `cmd`, press Enter
   - On Mac: Press `Cmd + Space`, type `Terminal`, press Enter

2. **Connect to Your Cloud Server (Like Calling Your Kitchen)**
   - Oracle Cloud will give you these details:
     - Server IP Address (something like: `123.456.789.012`)
     - Username: `opc`
     - SSH Key File (they'll provide this)

3. **Use This Command to Connect:**
   ```
   ssh -i your-ssh-key-file opc@123.456.789.012
   ```

   **In simple terms:**
   - `ssh` = secret way to connect to remote computer
   - `-i your-ssh-key-file` = your secret identification card
   - `opc` = your username (like employee ID)
   - `123.456.789.012` = your cloud server address

4. **When Connected, You'll See Something Like:**
   ```
   [opc@your-server ~]$
   ```
   This means you're now "inside" your cloud server, ready to work.

---

## 🏗️ **Step 3: Set Up Your Cloud Kitchen (Server Setup)**

### What This Means:
Just like a kitchen needs appliances and utensils, your server needs programs to run your website.

### How to Do It:
Run these commands one by one (just copy-paste each line and press Enter):

```bash
# Update your server (like updating kitchen equipment)
sudo yum update -y

# Install Node.js (like installing a special cooking tool)
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs npm

# Install Python (another cooking tool for AI features)
sudo yum install -y python3 python3-pip

# Install Git (tool to download your recipe book)
sudo yum install -y git

# Install PM2 (like an automated kitchen manager)
npm install -g pm2

# Install Nginx (like a waiter who serves food to customers)
sudo yum install -y nginx

# Install MySQL client (tool to connect to storage room)
sudo yum install -y mysql

# Install SSL certificate tool (like security badges for your restaurant)
sudo yum install -y certbot python3-certbot-nginx
```

Each command installs something your server needs, like installing apps on your phone.

---

## 🗄️ **Step 4: Set Up Your Storage Room (Database)**

### What This Means:
Every restaurant needs a storage room. Your e-commerce site needs a database to store customer info, product catalogs, orders, etc.

### How to Do It on Oracle Cloud:
1. Go back to Oracle Cloud Console in your web browser
2. Click "MySQL Database" in the menu
3. Click "Create DB System"
4. Choose "Always Free" tier options
5. Write down the connection details (like your storage room address)

### In Simple Terms:
The database is like your warehouse where you store:
- Customer information (names, emails, passwords)
- Product information (names, prices, images)
- Orders (what people bought)
- Reviews (what people say about products)

---

## 📦 **Step 5: Download and Install Your Recipe Book (The Website Code)**

### What This Means:
Download your e-commerce website code to your cloud server and set it up.

### How to Do It:
```bash
# Go to the home directory
cd /home/opc

# Download your code (like copying the recipe book to your kitchen)
git clone https://github.com/your-username/easyshop.git

# Install all the parts of your website (like assembling kitchen appliances)
cd easyshop

# Create logs directory (like keeping track of what happened in kitchen)
mkdir -p logs

# Install the backend services (like setting up kitchen stations)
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

# Go back to the main folder
cd /home/opc/easyshop
```

### Explanation:
- `git clone` downloads your code from GitHub (like downloading an app)
- `npm install` installs the necessary parts for Node.js services (like installing ingredients)
- `pip3 install -r requirements.txt` installs the necessary parts for Python services (like installing AI tools)

---

## ⚙️ **Step 6: Configure Everything (Tell Your Server What to Do)**

### What This Means:
Now you need to tell your server where your database is, what your domain name is, and other important settings.

### How to Do It:
```bash
# Create a file with your configuration
cat > /home/opc/.env.production << 'EOF'
# Your EasyShop Configuration
# Domain: easyshop.echelonxventures.org (replace with your actual domain)

# Database Connection Details (from Step 4)
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_mysql_password

# Security Keys (create a random secret phrase)
JWT_SECRET=very_long_and_secure_phrase_that_no_one_knows_about_your_easyshop_store

# Server Environment Settings
NODE_ENV=production
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Feature Flags (what to turn on/off)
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

**Replace these values with your real ones:**
- `your-mysql-endpoint.oraclecloudapps.com` → Your actual database address from Step 4
- `your_mysql_password` → Your actual database password
- `easyshop.echelonxventures.org` → Your actual domain name

### In Simple Terms:
This is like writing down the rules for your restaurant:
- Where to find ingredients (database location)
- What security measures to use (secret phrases)
- What features to enable (AI recommendations, loyalty program, etc.)

---

## 🚀 **Step 7: Start All Your Kitchen Stations (Services)**

### What This Means:
Now we'll start all the different services that handle different parts of your website (like having stations for drinks, appetizers, main course, etc.).

### How to Do It:
Create a file that tells the server what to start:

```bash
# Create a configuration file for PM2 (your kitchen manager)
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
        FRONTEND_URL: process.env.FRONTEND_URL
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
        FRONTEND_URL: process.env.FRONTEND_URL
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
        FRONTEND_URL: process.env.FRONTEND_URL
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
        FRONTEND_URL: process.env.FRONTEND_URL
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

# Start all services (like opening all kitchen stations)
cd /home/opc
pm2 start ecosystem.production.config.js

# Check if all services started correctly
pm2 status
```

---

## 🌐 **Step 8: Configure Your Waiter (Nginx)**

### What This Means:
Nginx acts as a waiter directing customers to the right kitchen stations based on their orders.

### How to Configure It:
```bash
# Create Nginx configuration file for your domain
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

    # Upstream services (define your kitchen stations)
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

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;

    # Main server configuration
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # Let's Encrypt challenge location
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Main website (for your visitors)
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates will be added later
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
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # For production, this serves from your Hostinger frontend
        # In the meantime, we'll redirect to your domain where the frontend is hosted
        location / {
            # In production, your frontend will be served from Hostinger
            # This is a placeholder redirect to simulate frontend hosting
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway server (where your kitchen stations receive orders)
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

        # Apply rate limiting
        limit_req zone=api burst=20 nodelay;

        # API routes - direct customers to appropriate kitchen station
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
            return 200 "{\"status\": \"API Gateway Healthy\", \"domain\": \"api.easyshop.echelonxventures.org\", \"timestamp\": \"$(date -Iseconds)\"}\n";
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

    # Admin portal server
    server {
        listen 443 ssl http2;
        server_name admin.easyshop.echelonxventures.org;

        # SSL certificates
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

        # In production, admin portal would be served from a separate frontend or as part of the main app
        location / {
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
    }
}
EOF

# Test Nginx configuration
sudo nginx -t

# If successful, restart Nginx
sudo systemctl restart nginx
sudo systemctl enable nginx