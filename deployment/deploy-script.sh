#!/bin/bash

# EasyShop Platform Deployment Script
# For Oracle Cloud Infrastructure (Always Free) + Hostinger

set -e  # Exit immediately if a command exits with a non-zero status

echo "==========================================="
echo "EasyShop Platform Deployment Script"
echo "==========================================="

# Check if running as root or with sudo
if [[ $EUID -eq 0 ]]; then
   echo "This script should NOT be run as root" 
   exit 1
fi

echo " "
echo "Prerequisites:"
echo "1. Oracle Cloud Infrastructure account with Always Free eligibility"
echo "2. Domain registered and pointing to OCI instance IP"
echo "3. MySQL instance set up (Autonomous MySQL or standard)"
echo "4. SSH access to OCI instance"
echo " "

read -p "Have you completed the prerequisites? (y/n): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Please complete prerequisites before continuing."
    exit 1
fi

# Ask for required information
echo " "
echo "Enter the following information:"
read -p "MySQL Host (Endpoint): " MYSQL_HOST
read -p "MySQL User: " MYSQL_USER
read -s -p "MySQL Password: " MYSQL_PASSWORD
echo
read -p "MySQL Database Name: " MYSQL_DB_NAME
read -p "Domain (without https://): " DOMAIN_NAME
read -p "Admin Email for SSL: " ADMIN_EMAIL

# Create deployment directory
DEPLOY_DIR="/home/opc/easyshop-deployment"
mkdir -p $DEPLOY_DIR
cd $DEPLOY_DIR

echo " "
echo "Step 1: Installing system dependencies..."
sudo yum update -y
sudo yum install -y nodejs npm python3 python3-pip git nginx certbot python3-certbot-nginx mysql

echo " "
echo "Step 2: Installing PM2 globally..."
npm install -g pm2

echo " "
echo "Step 3: Cloning EasyShop repository..."
git clone https://github.com/your-username/easyshop.git

echo " "
echo "Step 4: Installing backend dependencies..."
cd /home/opc/easyshop

# Install dependencies for each Node.js service
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    npm install --only=production
    cd /home/opc/easyshop
  fi
done

# Install dependencies for Python service
cd backend/ai-service
pip3 install -r requirements.txt
cd /home/opc/easyshop

echo " "
echo "Step 5: Setting up environment configuration..."

# Create .env file with domain-specific values
cat > /home/opc/.env << EOF
# Database Configuration
DB_HOST=$MYSQL_HOST
DB_USER=$MYSQL_USER
DB_PASSWORD=$MYSQL_PASSWORD
DB_NAME=$MYSQL_DB_NAME

# JWT Configuration
JWT_SECRET=$(openssl rand -hex 32)_$(date +%s)

# Environment
NODE_ENV=production

# URLs
FRONTEND_URL=https://$DOMAIN_NAME
API_BASE_URL=https://api.$DOMAIN_NAME

# Social Login (Update with real values after deployment)
GOOGLE_CLIENT_ID=your_google_client_id_for_$DOMAIN_NAME
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_$DOMAIN_NAME
FACEBOOK_APP_ID=your_facebook_app_id_for_$DOMAIN_NAME
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_$DOMAIN_NAME

# Payment Gateway (Update with real values after deployment)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...

# Email Configuration (Update with real values after deployment)
EMAIL_USER=support@$DOMAIN_NAME
EMAIL_PASS=your_smtp_password
EMAIL_FROM="EasyShop Support <support@$DOMAIN_NAME>"
EOF

# Apply environment variables to all service .env files
find /home/opc/easyshop/backend -name ".env*" -exec cp /home/opc/.env {} \;

echo " "
echo "Step 6: Configuring Nginx..."

# Create Nginx configuration
sudo tee /etc/nginx/nginx.conf > /dev/null << EOF
events {
    worker_connections 1024;
}

http {
    # Define service upstreams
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

    # Main server configuration
    server {
        listen 80;
        server_name $DOMAIN_NAME www.$DOMAIN_NAME;

        # Redirect HTTP to HTTPS
        return 301 https://\$server_name\$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name $DOMAIN_NAME www.$DOMAIN_NAME;

        # SSL Configuration - Update with your actual certificate paths
        ssl_certificate /etc/letsencrypt/live/$DOMAIN_NAME/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/$DOMAIN_NAME/privkey.pem;

        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # Security Headers
        add_header X-Frame-Options DENY;
        add_header X-Content-Type-Options nosniff;
        add_header X-XSS-Protection "1; mode=block";
        add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload";

        # Main location - serves the frontend (we'll set this up later)
        location / {
            root /var/www/html;
            index index.html index.htm;
            try_files \$uri \$uri/ /index.html;
        }

        # API routes - routed to respective backend services
        location /api/user {
            proxy_pass http://user_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/product {
            proxy_pass http://product_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/order {
            proxy_pass http://order_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/payment {
            proxy_pass http://payment_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/notification {
            proxy_pass http://notification_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/config {
            proxy_pass http://admin_config_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/reviews {
            proxy_pass http://reviews_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/currency {
            proxy_pass http://currency_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/language {
            proxy_pass http://language_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/loyalty {
            proxy_pass http://loyalty_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/ai {
            proxy_pass http://ai_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        location /api/admin {
            proxy_pass http://admin_config_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade \$http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host \$host;
            proxy_set_header X-Real-IP \$remote_addr;
            proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto \$scheme;
            proxy_cache_bypass \$http_upgrade;
        }

        # Health checks
        location /health {
            access_log off;
            return 200 "healthy\\n";
            add_header Content-Type text/plain;
        }

        # Error pages
        error_page 404 /404.html;
        error_page 500 502 503 504 /50x.html;

        location = /50x.html {
            root /usr/share/nginx/html;
        }

        # Logging
        access_log /var/log/nginx/easyshop.access.log;
        error_log /var/log/nginx/easyshop.error.log;
    }
}
EOF

echo " "
echo "Step 7: Testing Nginx configuration..."
sudo nginx -t

if [ $? -eq 0 ]; then
    echo "Nginx configuration is valid!"
else
    echo "Nginx configuration has errors, please check!"
    exit 1
fi

echo " "
echo "Step 8: Starting Nginx..."
sudo systemctl start nginx
sudo systemctl enable nginx

echo " "
echo "Step 9: Getting SSL certificate with Certbot..."
sudo certbot --nginx -d $DOMAIN_NAME -d www.$DOMAIN_NAME --email $ADMIN_EMAIL --agree-tos --non-interactive --redirect

echo " "
echo "Step 10: Creating PM2 process file..."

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
        PORT: 3001,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '200M',
      error_file: './logs/user-service-error.log',
      out_file: './logs/user-service-out.log',
      log_file: './logs/user-service-combined.log',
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
        PORT: 3002,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '200M',
      error_file: './logs/product-service-error.log',
      out_file: './logs/product-service-out.log',
      log_file: './logs/product-service-combined.log',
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
        PORT: 3003,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '200M',
      error_file: './logs/order-service-error.log',
      out_file: './logs/order-service-out.log',
      log_file: './logs/order-service-combined.log',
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
        PORT: 3004,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '200M',
      error_file: './logs/payment-service-error.log',
      out_file: './logs/payment-service-out.log',
      log_file: './logs/payment-service-combined.log',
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
        PORT: 3005,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/notification-service-error.log',
      out_file: './logs/notification-service-out.log',
      log_file: './logs/notification-service-combined.log',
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
        PORT: 3006,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/admin-config-service-error.log',
      out_file: './logs/admin-config-service-out.log',
      log_file: './logs/admin-config-service-combined.log',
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
        PORT: 3007,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/reviews-service-error.log',
      out_file: './logs/reviews-service-out.log',
      log_file: './logs/reviews-service-combined.log',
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
        PORT: 3008,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/currency-service-error.log',
      out_file: './logs/currency-service-out.log',
      log_file: './logs/currency-service-combined.log',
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
        PORT: 3009,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/language-service-error.log',
      out_file: './logs/language-service-out.log',
      log_file: './logs/language-service-combined.log',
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
        PORT: 3010,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        JWT_SECRET: '$(openssl rand -hex 32)',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '150M',
      error_file: './logs/loyalty-service-error.log',
      out_file: './logs/loyalty-service-out.log',
      log_file: './logs/loyalty-service-combined.log',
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
        PORT: 8000,
        DB_HOST: '$MYSQL_HOST',
        DB_USER: '$MYSQL_USER',
        DB_PASSWORD: '$MYSQL_PASSWORD',
        DB_NAME: '$MYSQL_DB_NAME',
        FRONTEND_URL: 'https://$DOMAIN_NAME',
        API_BASE_URL: 'https://api.$DOMAIN_NAME'
      },
      max_memory_restart: '400M',
      error_file: './logs/ai-service-error.log',
      out_file: './logs/ai-service-out.log',
      log_file: './logs/ai-service-combined.log',
      time: true
    }
  ]
};
EOF

# Create logs directory
mkdir -p /home/opc/logs

echo " "
echo "Step 11: Starting services with PM2..."
pm2 start /home/opc/ecosystem.config.js

echo " "
echo "Step 12: Saving PM2 configuration..."
pm2 save

echo " "
echo "Step 13: Setting up PM2 to start on boot..."
pm2 startup

echo " "
echo "Step 14: Checking service status..."
pm2 status

echo " "
echo "=========================================="
echo "DEPLOYMENT COMPLETED SUCCESSFULLY!"
echo "=========================================="
echo " "
echo "Platform is now running with the following configuration:"
echo "Domain: https://$DOMAIN_NAME"
echo "API Base: https://api.$DOMAIN_NAME"
echo " "
echo "Services:"
echo "- User Service: Running on port 3001"
echo "- Product Service: Running on port 3002"
echo "- Order Service: Running on port 3003"
echo "- Payment Service: Running on port 3004"
echo "- Notification Service: Running on port 3005"
echo "- Admin Config Service: Running on port 3006"
echo "- Reviews Service: Running on port 3007"
echo "- Currency Service: Running on port 3008"
echo "- Language Service: Running on port 3009"
echo "- Loyalty Service: Running on port 3010"
echo "- AI Service: Running on port 8000"
echo " "
echo "To manage services:"
echo "  - Check status: pm2 status"
echo "  - View logs: pm2 logs"
echo "  - Restart all: pm2 restart all"
echo "  - Stop all: pm2 stop all"
echo " "
echo "Frontend files should be uploaded to your Hostinger hosting:"
echo "  - Upload contents of frontend/web/build to public_html via FTP/File Manager"
echo " "
echo "For SSL certificate renewal:"
echo "  - Certbot will auto-renew, but you can test with: sudo certbot renew --dry-run"
echo " "
echo "Remember to update your .env files with real API keys for production!"
echo "Also update frontend environment variables for production."