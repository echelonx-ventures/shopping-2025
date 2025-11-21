    }
  ]
};
EOF

# Start all services
pm2 start /home/opc/ecosystem.config.js

# Save PM2 configuration for auto-restart
pm2 save

# Set up PM2 startup
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc

# Verify services are running
pm2 status

### Step 9: Configure Nginx Reverse Proxy
```bash
# Create nginx configuration
cat > /home/opc/nginx.conf << 'EOF'
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;
    
    # Logging format
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';
    
    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Upstream services for backend APIs
    upstream user_service {
        server 127.0.0.1:3001;
        keepalive 32;
    }

    upstream product_service {
        server 127.0.0.1:3002;
        keepalive 32;
    }

    upstream order_service {
        server 127.0.0.1:3003;
        keepalive 32;
    }

    upstream payment_service {
        server 127.0.0.1:3004;
        keepalive 32;
    }

    upstream notification_service {
        server 127.0.0.1:3005;
        keepalive 32;
    }

    upstream admin_config_service {
        server 127.0.0.1:3006;
        keepalive 32;
    }

    upstream reviews_service {
        server 127.0.0.1:3007;
        keepalive 32;
    }

    upstream currency_service {
        server 127.0.0.1:3008;
        keepalive 32;
    }

    upstream language_service {
        server 127.0.0.1:3009;
        keepalive 32;
    }

    upstream loyalty_service {
        server 127.0.0.1:3010;
        keepalive 32;
    }

    upstream admin_seller_service {
        server 127.0.0.1:3011;
        keepalive 32;
    }

    upstream ai_service {
        server 127.0.0.1:8000;
        keepalive 32;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
    limit_req_zone $binary_remote_addr zone=general:10m rate=30r/m;

    # Redirect HTTP to HTTPS for all domains
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org api.easyshop.echelonxventures.org admin.easyshop.echelonxventures.org;
        
        # Handle Let's Encrypt ACME challenge
        location ~ ^/.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Main website server (serves frontend from Hostinger)
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificates (to be added later with certbot)
        # ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        # ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        
        # For local testing only - will be replaced by certbot
        ssl_certificate /etc/nginx/ssl/nginx-selfsigned.crt;
        ssl_certificate_key /etc/nginx/ssl/nginx-selfsigned.key;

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

        # In production, the frontend will be served from Hostinger
        # This configuration is for when the API and frontend are on the same OCI instance
        # For production with Hostinger frontend, the frontend files would be served from there directly
        # The following is just a placeholder to demonstrate the concept in OCI only setup
        
        location / {
            # Apply general rate limiting
            limit_req zone=general burst=5 nodelay;
            
            # This would normally serve the React/PWA build files from Hostinger
            # In this setup we'll redirect to the actual frontend hosted on Hostinger
            # For the actual deployment, frontend files would be served from Hostinger
            proxy_pass https://easyshop.echelonxventures.org;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
        
        # Static assets (in a real Hostinger setup, these would be served from there)
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            proxy_pass https://easyshop.echelonxventures.org;
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
        
        # Health check
        location /health {
            limit_req zone=general burst=3 nodelay;
            access_log off;
            return 200 '{"status": "Main server healthy", "domain": "easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
        }
    }

    # API Gateway server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificates (to be added later with certbot)
        # ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        # ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        
        # For local testing only - will be replaced by certbot
        ssl_certificate /etc/nginx/ssl/nginx-selfsigned.crt;
        ssl_certificate_key /etc/nginx/ssl/nginx-selfsigned.key;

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

        # Enable CORS for APIs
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

        # Apply rate limiting to all API routes
        location / {
            limit_req zone=api burst=20 nodelay;
        }

        # API routes
        location /user/ {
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

        location /product/ {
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

        location /order/ {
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

        location /payment/ {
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

        location /notification/ {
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

        location /config/ {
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

        location /reviews/ {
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

        location /currency/ {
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

        location /language/ {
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

        location /loyalty/ {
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

        location /ai/ {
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

        location /admin/ {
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

        # Health checks for individual services
        location /health {
            limit_req zone=api burst=3 nodelay;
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

# Move nginx configuration to the correct location
sudo mv /home/opc/nginx.conf /etc/nginx/nginx.conf

# Test nginx configuration
sudo nginx -t

# Enable and start nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

### Step 10: SSL Certificate Setup
```bash
# Create directory for SSL challenges
sudo mkdir -p /var/www/certbot

# Get SSL certificates with Let's Encrypt
# Note: This will fail initially if DNS hasn't propagated yet (wait up to 48 hours for DNS to propagate)
# After DNS is properly setup, run this command:
# sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

# For now, create a self-signed certificate for testing
sudo mkdir -p /etc/nginx/ssl
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/nginx-selfsigned.key \
    -out /etc/nginx/ssl/nginx-selfsigned.crt \
    -subj "/C=US/ST=California/L=San Francisco/O=EasyShop/OU=IT/CN=*.easyshop.echelonxventures.org"

# Create self-signed certificates for all subdomains
sudo tee /etc/nginx/nginx.conf > /dev/null << 'EOF'
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;
    
    # Logging format
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';
    
    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Upstream services for backend APIs
    upstream user_service {
        server 127.0.0.1:3001;
        keepalive 32;
    }

    upstream product_service {
        server 127.0.0.1:3002;
        keepalive 32;
    }

    upstream order_service {
        server 127.0.0.1:3003;
        keepalive 32;
    }

    upstream payment_service {
        server 127.0.0.1:3004;
        keepalive 32;
    }

    upstream notification_service {
        server 127.0.0.1:3005;
        keepalive 32;
    }

    upstream admin_config_service {
        server 127.0.0.1:3006;
        keepalive 32;
    }

    upstream reviews_service {
        server 127.0.0.1:3007;
        keepalive 32;
    }

    upstream currency_service {
        server 127.0.0.1:3008;
        keepalive 32;
    }

    upstream language_service {
        server 127.0.0.1:3009;
        keepalive 32;
    }

    upstream loyalty_service {
        server 127.0.0.1:3010;
        keepalive 32;
    }

    upstream admin_seller_service {
        server 127.0.0.1:3011;
        keepalive 32;
    }

    upstream ai_service {
        server 127.0.0.1:8000;
        keepalive 32;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/m;
    limit_req_zone $binary_remote_addr zone=general:10m rate=30r/m;

    # Redirect HTTP to HTTPS for all domains
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org api.easyshop.echelonxventures.org admin.easyshop.echelonxventures.org;
        
        # Handle Let's Encrypt ACME challenge
        location ~ ^/.well-known/acme-challenge/ {
            root /var/www/certbot;
        }
        
        # Redirect all HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    # Main website server (serves frontend from Hostinger)
    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL certificate configuration
        ssl_certificate /etc/nginx/ssl/nginx-selfsigned.crt;
        ssl_certificate_key /etc/nginx/ssl/nginx-selfsigned.key;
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

        # This configuration is for when the frontend is hosted on Hostinger
        # Hostinger will serve the actual frontend files, not OCI
        # For development/testing purposes, we'll have this placeholder
        
        # Health check
        location /health {
            limit_req zone=general burst=3 nodelay;
            access_log off;
            return 200 '{"status": "Main server healthy", "domain": "easyshop.echelonxventures.org", "timestamp": "'$(date -Iseconds)'"}\n';
            add_header Content-Type application/json;
        }
        
        # In production, all other requests would be handled by Hostinger
        location / {
            # In a production setup, your frontend would be served from Hostinger
            # This is just a placeholder for the API gateway approach
            # For the actual implementation, this would redirect to the frontend
            return 301 https://easyshop.echelonxventures.org$request_uri;
        }
    }

    # API Gateway server
    server {
        listen 443 ssl http2;
        server_name api.easyshop.echelonxventures.org;

        # SSL certificate configuration
        ssl_certificate /etc/nginx/ssl/nginx-selfsigned.crt;
        ssl_certificate_key /etc/nginx/ssl/nginx-selfsigned.key;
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

        # Enable CORS for APIs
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

        # Apply rate limiting to all API routes
        location / {
            limit_req zone=api burst=20 nodelay;
        }

        # API routes
        location /user/ {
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

        location /product/ {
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

        location /order/ {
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

        location /payment/ {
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

        location /notification/ {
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

        location /config/ {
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

        location /reviews/ {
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

        location /currency/ {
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

        location /language/ {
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

        location /loyalty/ {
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

        location /ai/ {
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

        location /admin/ {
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

        # Health checks for individual services
        location /health {
            limit_req zone=api burst=3 nodelay;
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

# Reload nginx with the updated configuration
sudo systemctl reload nginx
```

### Step 11: Local Development Setup
For local development before deployment, you can run the services on your local machine:

```bash
# In your local machine (not OCI)
cd /Users/bipin/Desktop/Project/Shopping

# Install dependencies for all services
for service_dir in backend/*/; do
  if [ -d "$service_dir" ] && [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    npm install
    cd ../..
  elif [ -d "$service_dir" ] && [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing Python dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd ../..
  fi
done

# For local development, create a .env.development file for each service
# Start all services individually during development:
# Terminal 1: cd backend/user-service && npm run dev
# Terminal 2: cd backend/product-service && npm run dev
# Terminal 3: cd backend/order-service && npm run dev
# Terminal 4: cd backend/payment-service && npm run dev
# Terminal 5: cd backend/notification-service && npm run dev
# Terminal 6: cd backend/admin-config-service && npm run dev
# Terminal 7: cd backend/reviews-service && npm run dev
# Terminal 8: cd backend/currency-service && npm run dev
# Terminal 9: cd backend/language-service && npm run dev
# Terminal 10: cd backend/loyalty-service && npm run dev
# Terminal 11: cd backend/ai-service && python3 app.py
# Terminal 12: cd backend/admin-seller-service && npm run dev

# For frontend development:
cd frontend/web
npm install
npm start
```

### Step 12: Frontend Build for Hostinger
```bash
# On your local machine, build the frontend for production:
cd /Users/bipin/Desktop/Project/Shopping/frontend/web

# Create environment file for production domain
cat > .env.production << 'EOF'
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_FRONTEND_URL=https://easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org

# Individual service URLs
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

# Feature flags
REACT_APP_ENABLE_RECOMMENDATIONS=true
REACT_APP_ENABLE_CHATBOT=true
REACT_APP_ENABLE_DYNAMIC_PRICING=true
REACT_APP_ENABLE_MULTI_COUNTRY=true
REACT_APP_ENABLE_MULTI_CURRENCY=true
REACT_APP_ENABLE_MULTI_LANGUAGE=true
REACT_APP_ENABLE_LOYALTY_PROGRAM=true
REACT_APP_ENABLE_SOCIAL_LOGIN=true

# Payment Gateway (Public keys only)
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_live_...

# Social Login (Public IDs only)
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id
REACT_APP_FACEBOOK_APP_ID=your_facebook_app_id

# Other settings
REACT_APP_COMPANY_NAME=EasyShop EchelonXVenture
REACT_APP_CONTACT_EMAIL=support@easyshop.echelonxventures.org
EOF

# Install dependencies and build
npm install
npm run build
```

### Step 13: Upload Frontend to Hostinger
After building, upload the contents of the `build` folder to your Hostinger `public_html` directory:

1. **Via Hostinger File Manager**:
   - Log into Hostinger control panel
   - Go to Files > File Manager
   - Navigate to `public_html` directory
   - Upload all files from the `build` directory

2. **Via FTP**:
   - Use an FTP client (FileZilla, Cyberduck, etc.)
   - Connect to your Hostinger server using FTP credentials
   - Upload all files from `build` directory to `public_html`

### Step 14: Mobile App Configuration
Update the mobile app configuration to use the domain:

```dart
// In your Flutter mobile app - lib/config/app_config.dart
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

### Step 15: Final Verification
```bash
# Check all services are running
pm2 status

# Check nginx is running
sudo systemctl status nginx

# Check if services are accessible (once SSL is set up)
curl -I https://api.easyshop.echelonxventures.org/health
curl -I https://api.easyshop.echelonxventures.org/user/health
curl -I https://api.easyshop.echelonxventures.org/product/health

# Check logs for any errors
pm2 logs --lines 50
sudo tail -n 50 /var/log/nginx/error.log
```

### Step 16: Set up SSL Certificates (After DNS Propagation)
Once DNS has propagated (might take 4-48 hours), run this command to get real SSL certificates:

```bash
# Stop nginx temporarily
sudo systemctl stop nginx

# Run certbot to get real certificates
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

# Start nginx again
sudo systemctl start nginx

# Set up automatic renewal
echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet" | sudo crontab -
```

### Step 17: Monitoring and Maintenance
```bash
# Create logs directory
mkdir -p /home/opc/logs

# Create monitoring script
cat > /home/opc/monitor.sh << 'EOF'
#!/bin/bash
# EasyShop Platform Health Monitoring Script

LOG_FILE="/home/opc/logs/monitor.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$TIMESTAMP] EasyShop Platform Health Check" >> "$LOG_FILE"

# Check PM2 services
for service in $(pm2 jlist | jq -r '.[].name' 2>/dev/null || echo "user-service"); do
  if pm2 jlist | jq -e ".[] | select(.name==\"$service\" and .pm2_env.status==\"online\")" >/dev/null 2>&1; then
    echo "[$TIMESTAMP] ✓ $service is running" >> "$LOG_FILE"
  else
    echo "[$TIMESTAMP] ✗ $service is not running" >> "$LOG_FILE"
    # Auto-restart if needed
    pm2 restart "$service" 2>/dev/null || echo "[$TIMESTAMP] Failed to restart $service" >> "$LOG_FILE"
  fi
done

# Check nginx status
if sudo systemctl is-active --quiet nginx; then
  echo "[$TIMESTAMP] ✓ Nginx is running" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✗ Nginx is not running" >> "$LOG_FILE"
  sudo systemctl start nginx 2>/dev/null
fi

# Check database connectivity
if mysqladmin ping -h [YOUR_MYSQL_ENDPOINT] -u ecommerce_user -p'[YOUR_PASSWORD]' >/dev/null 2>&1; then
  echo "[$TIMESTAMP] ✓ Database connection is healthy" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✗ Database connection is unhealthy" >> "$LOG_FILE"
fi

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ "$DISK_USAGE" -gt 80 ]; then
  echo "[$TIMESTAMP] ⚠ CRITICAL: Disk usage is $DISK_USAGE%" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✓ Disk usage is healthy: $DISK_USAGE%" >> "$LOG_FILE"
fi

# Check memory usage
MEMORY_USAGE=$(free | awk 'NR==2{printf("%.2f"), $3*100/$2}')
if [ "$(echo "$MEMORY_USAGE > 85" | bc -l)" -eq 1 ]; then
  echo "[$TIMESTAMP] ⚠ MEMORY: Usage is HIGH: $MEMORY_USAGE%" >> "$LOG_FILE"
else
  echo "[$TIMESTAMP] ✓ Memory usage is healthy: $MEMORY_USAGE%" >> "$LOG_FILE"
fi

echo "[$TIMESTAMP] Health check completed" >> "$LOG_FILE"
EOF

chmod +x /home/opc/monitor.sh

# Schedule monitoring
echo "*/15 * * * * /home/opc/monitor.sh" | crontab -
```

### 🎉 **Final Steps to Go Live**

1. **Wait for DNS Propagation** (up to 48 hours but usually 4-6 hours)
2. **Run SSL certificate command** when DNS is propagated
3. **Upload frontend build** to Hostinger public_html
4. **Test all services** with the domain
5. **Monitor for any issues**

## 🚀 **Your Platform is Ready!**

**Website**: https://easyshop.echelonxventures.org  
**API Gateway**: https://api.easyshop.echelonxventures.org  
**Admin Portal**: https://admin.easyshop.echelonxventures.org  
**Domain**: Managed by Hostinger  
**Backend**: Running on OCI Always Free Tier  
**Database**: MySQL on OCI Always Free Tier  
**Features**: All AI features, multi-country, multi-currency, loyalty program, social login, etc.

Your AI-Powered E-Commerce Platform is now ready to be deployed live using only Oracle Cloud Infrastructure (Always Free Tier), MySQL (Always Free Tier), and Hostinger for domain hosting with the domain easyshop.echelonxventures.org.