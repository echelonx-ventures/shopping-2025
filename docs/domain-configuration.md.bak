# EasyShop Platform - Domain Configuration & Deployment Guide

## Domain Information
- **Primary Domain**: easyshop.echelonxventures.org
- **API Subdomain**: api.easyshop.echelonxventures.org
- **Admin Portal**: admin.easyshop.echelonxventures.org (future implementation)
- **Seller Portal**: seller.easyshop.echelonxventures.org (future implementation)

## DNS Configuration

For the domain easyshop.echelonxventures.org, configure the following DNS records:

### A Records
```
@     IN A    [OCI_INSTANCE_PUBLIC_IP]
www   IN A    [OCI_INSTANCE_PUBLIC_IP]
api   IN A    [OCI_INSTANCE_PUBLIC_IP]
admin IN A    [OCI_INSTANCE_PUBLIC_IP] (optional)
seller IN A   [OCI_INSTANCE_PUBLIC_IP] (optional)
```

### CNAME Records (if needed)
```
cdn   IN CNAME [your-cdn-provider].com
```

## SSL Certificate Configuration

The platform uses Let's Encrypt for SSL certificates. After deployment:

1. SSH into your OCI instance
2. Run the following command to obtain SSL certificates:

```bash
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect
```

3. Set up automatic renewal:

```bash
sudo crontab -e
# Add this line to automatically renew certificates
0 12 * * * /usr/bin/certbot renew --nginx --quiet
```

## Environment Variables for Production

Update your .env files to use the domain:

### Backend Services (.env)
```env
# Database
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password
DB_NAME=ecommerce_platform

# API Configuration
PORT=3001
NODE_ENV=production

# Authentication
JWT_SECRET=very_long_and_secure_secret_for_easyshop_echelonxventure_org
FRONTEND_URL=https://easyshop.echelonxventures.org
API_BASE_URL=https://api.easyshop.echelonxventures.org

# Social Media Login
GOOGLE_CALLBACK_URL=https://api.easyshop.echelonxventures.org/auth/google/callback
FACEBOOK_CALLBACK_URL=https://api.easyshop.echelonxventures.org/auth/facebook/callback

# Payment Configuration
STRIPE_WEBHOOK_ENDPOINT=https://api.easyshop.echelonxventures.org/payment/webhook

# Email Configuration
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"
SMTP_HOST=smtp.hostinger.com

# File Upload
IMAGE_UPLOAD_PATH=https://easyshop.echelonxventures.org/images/
DOCUMENT_UPLOAD_PATH=https://easyshop.echelonxventures.org/documents/
```

### Frontend (.env.production)
```env
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_WEBSITE_URL=https://easyshop.echelonxventures.org
REACT_APP_DOMAIN=easyshop.echelonxventures.org

REACT_APP_USER_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_PRODUCT_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_ORDER_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_PAYMENT_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_NOTIFICATION_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_AI_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_ADMIN_CONFIG_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_REVIEWS_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_CURRENCY_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_LANGUAGE_SERVICE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_LOYALTY_SERVICE_URL=https://api.easyshop.echelonxventures.org
```

## Nginx Configuration for Domain

The nginx configuration should be set up to properly handle the domain:

```nginx
# /etc/nginx/nginx.conf
events {
    worker_connections 1024;
}

http {
    # Upstream services
    upstream user_service {
        server 127.0.0.1:3001;
    }
    
    upstream product_service {
        server 127.0.0.1:3002;
    }
    
    # ... (other upstream configurations)

    # Main server configuration
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;
        
        # Redirect to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # SSL Configuration
        ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384;
        
        # Security Headers
        add_header X-Frame-Options SAMEORIGIN always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Referrer-Policy no-referrer-when-downgrade always;
        add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

        # Frontend (served from Hostinger, proxied for this example)
        location / {
            # For production, serve from Hostinger directly
            # This is a placeholder configuration
            root /var/www/html;
            index index.html index.htm;
            try_files $uri $uri/ /index.html;
        }

        # API routes
        location /api/user {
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

        location /api/product {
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

        # ... (other API proxy configurations)
    }
}
```

## Local Development Configuration

For local development with the domain, you can use local domain mapping by adding entries to your hosts file:

### macOS/Linux:
```bash
sudo nano /etc/hosts
```

### Windows:
```
C:\Windows\System32\drivers\etc\hosts
```

Add these lines:
```
127.0.0.1 easyshop.echelonxventures.org
127.0.0.1 api.easyshop.echelonxventures.org
127.0.0.1 www.easyshop.echelonxventures.org
```

## API Documentation for Domain-Specific Endpoints

All API endpoints are accessible via:
`https://api.easyshop.echelonxventures.org/[service-endpoint]`

Example endpoints:
- User Service: `https://api.easyshop.echelonxventures.org/api/user`
- Product Service: `https://api.easyshop.echelonxventures.org/api/product`
- Order Service: `https://api.easyshop.echelonxventures.org/api/order`
- Payment Service: `https://api.easyshop.echelonxventures.org/api/payment`

## CORS Configuration

The backend services are configured to accept requests from the domain:

```javascript
const corsOptions = {
  origin: [
    'https://easyshop.echelonxventures.org',
    'https://www.easyshop.echelonxventures.org',
    'capacitor://localhost', // For mobile app
    'ionic://localhost',     // For mobile app
    'http://localhost',      // For development
    'http://localhost:8080', // For development
    'http://localhost:3000'  // For development
  ],
  credentials: true,
  optionsSuccessStatus: 200
};
```

## Database Migration for Domain-Specific Data

When deploying to production, run the following to update any domain-specific configurations:

```sql
-- Update any hardcoded localhost URLs to production domain
UPDATE system_config 
SET setting_value = REPLACE(setting_value, 'localhost', 'easyshop.echelonxventures.org') 
WHERE setting_value LIKE '%localhost%';

-- Update base URLs in configuration table
INSERT INTO system_config (setting_key, setting_value, description) VALUES
('site.frontend_url', 'https://easyshop.echelonxventures.org', 'Frontend base URL'),
('site.api_url', 'https://api.easyshop.echelonxventures.org', 'API base URL'),
('site.domain', 'easyshop.echelonxventures.org', 'Primary domain');
```

## Monitoring and Analytics for Domain

The platform includes domain-specific tracking:

- Google Analytics property for easyshop.echelonxventures.org
- Performance monitoring for domain-specific metrics
- Uptime monitoring for domain availability
- SSL certificate monitoring and alerts

## Troubleshooting Domain Issues

### SSL Certificate Problems
- Check certificate validity: `openssl x509 -in /etc/letsencrypt/live/easyshop.echelonxventures.org/cert.pem -text -noout`
- Verify renewal: `sudo certbot certificates`

### DNS Propagation
- Check DNS resolution: `nslookup easyshop.echelonxventures.org`
- Use online tools like whatsmydns.net to verify global propagation

### Service Connectivity
- Verify backend services are running: `pm2 status`
- Check Nginx configuration: `sudo nginx -t`
- Review Nginx logs: `sudo tail -f /var/log/nginx/error.log`

## Performance Optimization for Domain

- Enable gzip compression in Nginx
- Implement caching headers for static assets
- Set up CDN for media assets
- Optimize database queries for production load
- Implement Redis caching for frequent requests