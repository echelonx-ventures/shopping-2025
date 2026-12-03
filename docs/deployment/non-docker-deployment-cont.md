# EasyShop Deploy without Docker - OCI Always Free + Hostinger Guide (continued)

## Step 6: PM2 Process Management Configuration

### 6.1 Create PM2 Ecosystem Configuration
```bash
cat > /home/opc/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service',
      script: './server.js',
      cwd: './easyshop/backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env',
      env: {
        PORT: 3001,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3002,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3003,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3004,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3005,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3006,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3007,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3008,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3009,
        NODE_ENV: 'production'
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
      env_file: '/home/opc/.env',
      env: {
        PORT: 3010,
        NODE_ENV: 'production'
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
      name: 'ai-service',
      script: './app.py',
      cwd: './easyshop/backend/ai-service',
      interpreter: 'python3',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env',
      env: {
        PORT: 8000,
        NODE_ENV: 'production'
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
    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: './easyshop/backend/admin-seller-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: '/home/opc/.env',
      env: {
        PORT: 3006,
        NODE_ENV: 'production'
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
    }
  ]
};
EOF
```

### 6.2 Create Logs Directory
```bash
mkdir -p /home/opc/logs
```

### 6.3 Start Services with PM2
```bash
# Start all services
pm2 start /home/opc/ecosystem.config.js

# Save PM2 configuration for auto restart
pm2 save

# Set PM2 to start on system boot
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc

# Verify all services are running
pm2 status

# Check logs for any errors
pm2 logs
```

## Step 7: Nginx Configuration

### 7.1 Create Nginx Configuration
```bash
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

    upstream admin_seller_service {
        server localhost:3006;
    }

    # Main server configuration
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org api.easyshop.echelonxventures.org admin.easyshop.echelonxventures.org;
        
        # Let's Encrypt verification
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect all HTTP to HTTPS
        location / {
            return 301 https://$server_name$request_uri;
        }
    }

    # HTTPS server for main website
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates are configured after obtaining them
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

        # This would proxy to your Hostinger frontend in production
        # For local development/testing, you could serve a simple index
        location / {
            # For production, frontend will be served from Hostinger
            # This is a placeholder response
            return 200 '<html><body><h1>Welcome to EasyShop</h1><p>The frontend is served from Hostinger. API endpoints are available at https://api.easyshop.echelonxventures.org</p></body></html>';
            add_header Content-Type text/html;
        }
    }

    # HTTPS server for API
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

        # API Routes
        location /user {
            proxy_pass http://user_service;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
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
            proxy_redirect off;
            proxy_cache_bypass $http_upgrade;
        }

        # Health check endpoints
        location /health {
            access_log off;
            return 200 '{"status": "API Gateway Healthy", "domain": "easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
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
```

### 7.2 Test and Start Nginx
```bash
# Test nginx configuration
sudo nginx -t

# Start nginx (if successful)
sudo systemctl start nginx
sudo systemctl enable nginx
```

## Step 8: SSL Certificate Setup

### 8.1 Obtain SSL Certificate from Let's Encrypt
```bash
# Create directory for certbot
sudo mkdir -p /var/www/certbot

# Get SSL certificate
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive

# Or if nginx isn't serving the site yet, use standalone
sudo certbot certonly --standalone -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive

# Then update nginx configuration to use the certificates
sudo sed -i 's|/etc/letsencrypt/live/easyshop.echelonxventures.org/|/etc/letsencrypt/live/easyshop.echelonxventures.org/|g' /etc/nginx/nginx.conf
```

### 8.2 Set up Automatic Certificate Renewal
```bash
# Add to crontab
echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet" | sudo crontab -
```

## Step 9: Frontend Deployment to Hostinger

### 9.1 Build Frontend Locally
```bash
# On your local machine or build server
cd /home/opc/easyshop/frontend/web

# Create .env.production for the domain
cat > .env.production << 'EOF'
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org
REACT_APP_WEBSITE_NAME=EasyShop
REACT_APP_COMPANY_NAME=EasyShop EchelonXVentures
REACT_APP_CONTACT_EMAIL=support@easyshop.echelonxventures.org
REACT_APP_ENABLE_AI_FEATURES=true
REACT_APP_ENABLE_MULTICURRENCY=true
REACT_APP_ENABLE_MULTILANGUAGE=true
REACT_APP_ENABLE_LOYALTY=true
EOF

# Install dependencies and build
npm install
npm run build
```

### 9.2 Deploy Frontend to Hostinger
The built frontend files in `/home/opc/easyshop/frontend/web/build` would be uploaded to Hostinger via:
1. File Manager in cPanel
2. FTP client
3. Git deployment if available

Upload the contents of the `build` folder to the `public_html` directory of your Hostinger hosting account.

## Step 10: Mobile App Configuration

### 10.1 Update Mobile App for Domain
```dart
// lib/config/app_config.dart (for Flutter mobile app)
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

## Step 11: Final Verification and Testing

### 11.1 Check Service Status
```bash
# Check if all services are running
pm2 status

# Check nginx status
sudo systemctl status nginx

# Verify SSL certificates are active
sudo certbot certificates
```

### 11.2 Test API Endpoints
```bash
# Test health endpoints
curl https://api.easyshop.echelonxventures.org/health
curl https://api.easyshop.echelonxventures.org/user/health
curl https://api.easyshop.echelonxventures.org/product/health
curl https://api.easyshop.echelonxventures.org/order/health
```

### 11.3 Environment Variable Verification
Verify all services have correct environment variables:
```bash
# In each service directory, verify .env or environment
cd /home/opc/easyshop/backend/user-service
node -e "console.log(process.env.DB_HOST, process.env.API_BASE_URL)"

# Repeat for other services
```

## Step 12: Monitoring and Maintenance

### 12.1 Set up Monitoring
```bash
# Create monitoring script
cat > /home/opc/monitor.sh << 'EOF'
#!/bin/bash

echo "EasyShop Platform Health Check - $(date)"

# Check PM2 services
echo "=== PM2 Services Status ==="
pm2 status

# Check disk space
echo "=== Disk Space ==="
df -h

# Check memory usage
echo "=== Memory Usage ==="
free -m

# Check nginx
echo "=== Nginx Status ==="
sudo systemctl status nginx