# Continue from previous section...

### 4.3 Update Environment Variables
```bash
# Replace placeholder values with actual ones
export $(grep -v '^#' /home/opc/.env.production | xargs)
sed -i "s/\[YOUR_MYSQL_ENDPOINT\.oraclecloudapps\.com\]/$DB_HOST/g" /home/opc/.env.production

# Also set environment variables for the current session
eval $(grep -v '^#' /home/opc/.env.production | xargs)
```

---

## 🌐 Step 5: Nginx Configuration with Domain

### 5.1 Create Nginx Configuration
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
        server 127.0.0.1:3011;
    }

    # Main server block - redirects to Hostinger frontend
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # Let's Encrypt challenge location
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
            allow all;
        }
        
        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # API server block
    server {
        listen 80;
        server_name api.easyshop.echelonxventures.org;
        
        # Let's Encrypt challenge location
        location /.well-known/acme-challenge/ {
            root /var/www/certbot;
            allow all;
        }
        
        # Redirect all API HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Frontend (redirected to Hostinger in production)
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates will be set after Let's Encrypt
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

        # In production, frontend is served from Hostinger
        # We'll return a temporary redirect to the Hostinger hosted frontend
        # This assumes the frontend is deployed on Hostinger with same domain
        location / {
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificates will be set after Let's Encrypt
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

        # Rate limiting
        limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
        limit_req zone=api burst=20 nodelay;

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

    # Admin Portal (if needed as separate service)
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
        add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        location / {
            proxy_pass http://127.0.0.1:3006;  # Admin portal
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
```

### 5.2 Test and Restart Nginx
```bash
sudo nginx -t
sudo systemctl restart nginx
```

---

## 🛡️ Step 6: SSL Certificate Setup with Let's Encrypt

### 6.1 Set Up Certificate Challenge Directory
```bash
sudo mkdir -p /var/www/certbot
sudo chown opc:opc /var/www/certbot
```

### 6.2 Obtain SSL Certificate
```bash
# For the domain and all required subdomains
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect
```

### 6.3 Setup Auto-Renewal
```bash
# Add to crontab for SSL auto-renewal
echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet --no-self-upgrade" | sudo crontab -
```

---

## 🚀 Step 7: Starting Services with PM2

### 7.1 Create PM2 Ecosystem Configuration
```bash
cat > /home/opc/ecosystem.production.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/user-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'product-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/product-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'order-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/order-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'payment-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/payment-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'notification-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/notification-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'admin-config-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/admin-config-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'reviews-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/reviews-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'currency-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/currency-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'language-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/language-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'loyalty-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/loyalty-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '150M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'admin-seller-service',
      script: './server.js',
      cwd: '/home/opc/easyshop/backend/admin-seller-service',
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
      watch: false,
      max_restarts: 10,
      max_memory_restart: '200M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    },
    {
      name: 'ai-service',
      script: './app.py',
      cwd: '/home/opc/easyshop/backend/ai-service',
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
      error_file: '../logs/ai-service-error.log',
      out_file: '../logs/ai-service-out.log',
      log_file: '../logs/ai-service-combined.log',
      merge_logs: true,
      watch: false,
      max_restarts: 5,
      max_memory_restart: '400M',
      min_uptime: '10s',
      time: true,
      restart_delay: 2000
    }
  ]
};
EOF

# Create logs directory
mkdir -p /home/opc/logs

# Start all services with PM2
cd /home/opc
pm2 start ecosystem.production.js

# Save PM2 configuration
pm2 save

# Set PM2 to start on boot
sudo env PATH=$PATH:/usr/local/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 startup
```

---

## 🌐 Step 8: Frontend Deployment to Hostinger

### 8.1 Build Frontend for Production
```bash
# On your local machine
cd /Users/bipin/Desktop/Project/Shopping/frontend/web
npm install
npm run build
```

### 8.2 Create Production Environment for Frontend
```bash
# Create .env.production for frontend
cat > .env.production << 'EOF'
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_FRONTEND_URL=https://easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org
REACT_APP_WEBSITE_NAME=EasyShop - AI-Powered E-Commerce
REACT_APP_COMPANY_NAME=EasyShop EchelonXVentures

# Individual service URLs
REACT_APP_USER_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_PRODUCT_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_ORDER_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_PAYMENT_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_NOTIFICATION_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_CONFIG_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_REVIEWS_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_CURRENCY_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_LANGUAGE_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_LOYALTY_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_AI_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_ADMIN_SERVICE_URL=https://api.easyshop.echelonxventures.org

# Feature flags
REACT_APP_ENABLE_RECOMMENDATIONS=true
REACT_APP_ENABLE_CHATBOT=true
REACT_APP_ENABLE_DYNAMIC_PRICING=true
REACT_APP_ENABLE_MULTI_COUNTRY=true
REACT_APP_ENABLE_MULTI_CURRENCY=true
REACT_APP_ENABLE_MULTI_LANGUAGE=true
REACT_APP_ENABLE_LOYALTY_PROGRAM=true
REACT_APP_ENABLE_SOCIAL_LOGIN=true
REACT_APP_ENABLE_PWA=true

# Social Login (Update with your actual OAuth credentials in production)
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop_echelonxventure_org
REACT_APP_FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop_echelonxventure_org

# Payment Gateway (Public keys only)
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_live_...

# Performance and optimization
REACT_APP_CACHE_TTL=3600000
REACT_APP_ENABLE_ANALYTICS=true
REACT_APP_GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX

# Environment
REACT_APP_ENV=production
REACT_APP_VERSION=2.0.0
EOF
```

### 8.3 Deploy Frontend to Hostinger

Upload the contents of the `build` folder to the `public_html` directory of your Hostinger account via:
- File Manager in Hostinger cPanel
- SFTP/FTP client
- Git deployment (if available)

### 8.4 Configure Hostinger Email

Set up email forwarding or email accounts for the domain at:
- controlpanel.hostinger.com > Email Accounts
- Create email account: `support@easyshop.echelonxventures.org`
- Configure SMTP settings in backend services

---

## 🧪 Step 9: Testing and Verification

### 9.1 Verify All Services Are Running
```bash
# Check PM2 status
pm2 status

# Check Nginx status
sudo systemctl status nginx

# Test API endpoints
curl -I https://api.easyshop.echelonxventures.org/user/health
curl -I https://api.easyshop.echelonxventures.org/product/health
curl -I https://api.easyshop.echelonxventures.org/order/health
curl -I https://api.easyshop.echelonxventures.org/payment/health
curl -I https://api.easyshop.echelonxventures.org/ai/health
```

### 9.2 Test SSL Certificate
```bash
# Check SSL certificate status
sudo certbot certificates

# Test SSL with SSL Labs
curl -s https://www.ssllabs.com/ssltest/analyze.html?d=easyshop.echelonxventures.org
```

### 9.3 Verify Database Connection
```bash
# Test database connection from each service
mysql -h [YOUR_MYSQL_ENDPOINT] -u ecommerce_user -p -e "SELECT 1;" ecommerce_platform
```

---

## 🛠️ Step 10: Post-Deployment Tasks

### 10.1 Create Monitoring Script
```bash
cat > /home/opc/health-monitor.sh << 'EOF'
#!/bin/bash

# EasyShop Platform Health Monitoring Script
LOG_FILE="/home/opc/logs/health-monitor.log"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$DATE] EasyShop Platform Health Check" >> "$LOG_FILE"

# Check services status
SERVICES=("user-service" "product-service" "order-service" "payment-service" "notification-service" "admin-config-service" "reviews-service" "currency-service" "language-service" "loyalty-service" "admin-seller-service")

for service in "${SERVICES[@]}"; do
    if pm2 jlist | grep -q "\"name\":\"$service\",\"pm2_env\":{\"status\":\"online\"}"; then
        echo "[$DATE] ✓ $service is running" >> "$LOG_FILE"
    else
        echo "[$DATE] ✗ $service is NOT running" >> "$LOG_FILE"
        # Optionally restart service
        pm2 restart "$service"
    fi
done

# Check nginx
if sudo systemctl is-active --quiet nginx; then
    echo "[$DATE] ✓ Nginx is running" >> "$LOG_FILE"
else
    echo "[$DATE] ✗ Nginx is NOT running" >> "$LOG_FILE"
    sudo systemctl start nginx
fi

# Check database connectivity
if mysqladmin ping -h [YOUR_MYSQL_ENDPOINT] -u ecommerce_user -p'[YOUR_PASSWORD]' 2>/dev/null; then
    echo "[$DATE] ✓ Database connection is healthy" >> "$LOG_FILE"
else
    echo "[$DATE] ✗ Database connection is unhealthy" >> "$LOG_FILE"
fi

# Check SSL certificate expiry
CERT_EXPIRY=$(sudo openssl x509 -in /etc/letsencrypt/live/easyshop.echelonxventures.org/cert.pem -text -noout | grep -A 2 "Validity" | grep "Not After" | awk '{print $4, $5, $6, $7}')
echo "[$DATE] SSL Certificate expires on: $CERT_EXPIRY" >> "$LOG_FILE"

echo "[$DATE] Health check completed" >> "$LOG_FILE"
EOF

chmod +x /home/opc/health-monitor.sh

# Schedule regular health checks
echo "*/15 * * * * /home/opc/health-monitor.sh" | crontab -
```

### 10.2 Set Up Backup Strategy
```bash
cat > /home/opc/backup.sh << 'EOF'
#!/bin/bash

# EasyShop Platform Backup Script
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/opc/backups/$DATE"
MYSQL_ENDPOINT="[YOUR_MYSQL_ENDPOINT]"
MYSQL_USER="ecommerce_user"
MYSQL_PASSWORD="[YOUR_MYSQL_PASSWORD]"
MYSQL_DB="ecommerce_platform"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Database backup
mysqldump -h "$MYSQL_ENDPOINT" -u "$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DB" > "$BACKUP_DIR/database.sql"
gzip "$BACKUP_DIR/database.sql"

# Configuration backup
cp /home/opc/.env.production "$BACKUP_DIR/env.production"
cp /etc/nginx/nginx.conf "$BACKUP_DIR/nginx.conf"
cp /home/opc/ecosystem.production.js "$BACKUP_DIR/ecosystem.js"

# PM2 process backup
pm2 dump

# Clean up old backups (older than 7 days)
find /home/opc/backups -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf {} \;

# Log backup completion
echo "$(date '+%Y-%m-%d %H:%M:%S') - Backup completed to $BACKUP_DIR" >> /home/opc/logs/backup.log
EOF

chmod +x /home/opc/backup.sh

# Schedule daily backups
echo "0 2 * * * /home/opc/backup.sh" | crontab -l | { cat; echo "0 2 * * * /home/opc/backup.sh"; } | crontab -
```

---

## 📞 Support and Maintenance

### 11.1 Service Management
```bash
# Start services
pm2 start ecosystem.production.js

# Stop services
pm2 stop ecosystem.production.js

# Restart services
pm2 restart ecosystem.production.js

# View logs
pm2 logs

# Monitor resource usage
pm2 monit

# Update configuration and restart
pm2 reload ecosystem.production.js
```

### 11.2 Troubleshooting
Common issues and solutions:

1. **Port conflicts**: Check with `lsof -i :3001-3011,8000`
2. **Database connection**: Verify credentials and security rules
3. **SSL certificate**: Run `sudo certbot renew --nginx --dry-run`
4. **Service crashes**: Check logs with `pm2 logs [service-name]`
5. **Nginx configuration**: Test with `sudo nginx -t`

---

🎉 **Congratulations! Your EasyShop AI-Powered E-Commerce Platform is now live and fully functional at:**

- **Website**: [https://easyshop.echelonxventures.org](https://easyshop.echelonxventures.org)
- **API**: [https://api.easyshop.echelonxventures.org](https://api.easyshop.echelonxventures.org)
- **Admin Portal**: [https://admin.easyshop.echelonxventures.org](https://admin.easyshop.echelonxventures.org)

✅ **Features implemented and live:**
- AI-powered recommendations and chatbot
- Multi-country and multi-currency support
- Multi-language support
- Social media login integration
- Loyalty programme with points and rewards
- Complete e-commerce functionality
- Advanced analytics and reporting
- Mobile app ready for deployment
- Optimized for OCI Always Free Tier

The platform is now running on Oracle Cloud Infrastructure Always Free resources with database on OCI MySQL Always Free, and frontend on Hostinger, accessible via the domain easyshop.echelonxventures.org.