# EasyShop Local Development Setup Script

echo "==============================="
echo "EasyShop Platform - Local Setup"
echo "Domain: easyshop.echelonxventures.org (local mapping)"
echo "==============================="

# 1. Update hosts file for local development
echo "127.0.0.1 easyshop.echelonxventures.org" | sudo tee -a /etc/hosts
echo "127.0.0.1 api.easyshop.echelonxventures.org" | sudo tee -a /etc/hosts
echo "127.0.0.1 admin.easyshop.echelonxventures.org" | sudo tee -a /etc/hosts

echo "✓ Local domain mappings added to hosts file"

# 2. Create local MySQL database
echo "Creating local MySQL database..."
mysql -u root -p -e "
CREATE DATABASE IF NOT EXISTS ecommerce_platform_dev 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'ecommerce_dev_user'@'localhost' IDENTIFIED BY 'dev_secure_password_2023!';
GRANT ALL PRIVILEGES ON ecommerce_platform_dev.* TO 'ecommerce_dev_user'@'localhost';
FLUSH PRIVILEGES;
"
echo "✓ Local database and user created"

# 3. Import development schema
cd /Users/bipin/Desktop/Project/Shopping

if [ -f "database/schema/create-database.sql" ]; then
    mysql -u root -p ecommerce_platform_dev < database/schema/create-database.sql
    echo "✓ Schema imported to local database"
else
    echo "✗ Schema file not found"
fi

# 4. Create local .env files for each service
echo "Creating local environment files..."

# User Service
cat > backend/user-service/.env.local << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform_dev
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password_2023!
PORT=3001
JWT_SECRET=dev_jwt_secret_key_for_easyshop_local
NODE_ENV=development
API_BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000
GOOGLE_CLIENT_ID=dev_google_client_id_for_easyshop_local
GOOGLE_CLIENT_SECRET=dev_google_client_secret_for_easyshop_local
FACEBOOK_APP_ID=dev_facebook_app_id_for_easyshop_local
FACEBOOK_APP_SECRET=dev_facebook_app_secret_for_easyshop_local
EOF

# Product Service
cat > backend/product-service/.env.local << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform_dev
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password_2023!
PORT=3002
JWT_SECRET=dev_jwt_secret_key_for_easyshop_local
NODE_ENV=development
API_BASE_URL=http://localhost:3002
FRONTEND_URL=http://localhost:3000
EOF

# Order Service
cat > backend/order-service/.env.local << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform_dev
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password_2023!
PORT=3003
JWT_SECRET=dev_jwt_secret_key_for_easyshop_local
NODE_ENV=development
API_BASE_URL=http://localhost:3003
FRONTEND_URL=http://localhost:3000
EOF

# Payment Service
cat > backend/payment-service/.env.local << 'EOF'
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ecommerce_platform_dev
DB_USER=ecommerce_dev_user
DB_PASSWORD=dev_secure_password_2023!
PORT=3004
JWT_SECRET=dev_jwt_secret_key_for_easyshop_local
NODE_ENV=development
API_BASE_URL=http://localhost:3004
FRONTEND_URL=http://localhost:3000
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
PAYPAL_CLIENT_ID=dev_paypal_client_id
PAYPAL_SECRET=dev_paypal_secret
EOF

echo "✓ Local environment files created"

# 5. Create local development ecosystem config
cat > ecosystem.development.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'user-service-dev',
      script: './server.js',
      cwd: './backend/user-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env.local',
      env: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      watch: true,
      ignore_watch: ['node_modules', 'logs'],
      max_memory_restart: '200M',
      time: true
    },
    {
      name: 'product-service-dev',
      script: './server.js',
      cwd: './backend/product-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env.local',
      env: {
        NODE_ENV: 'development',
        PORT: 3002
      },
      watch: true,
      ignore_watch: ['node_modules', 'logs'],
      max_memory_restart: '200M',
      time: true
    },
    {
      name: 'order-service-dev',
      script: './server.js',
      cwd: './backend/order-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env.local',
      env: {
        NODE_ENV: 'development',
        PORT: 3003
      },
      watch: true,
      ignore_watch: ['node_modules', 'logs'],
      max_memory_restart: '200M',
      time: true
    },
    {
      name: 'payment-service-dev',
      script: './server.js',
      cwd: './backend/payment-service',
      instances: 1,
      exec_mode: 'fork',
      env_file: './.env.local',
      env: {
        NODE_ENV: 'development',
        PORT: 3004
      },
      watch: true,
      ignore_watch: ['node_modules', 'logs'],
      max_memory_restart: '200M',
      time: true
    }
  ]
};
EOF

echo "✓ Local development ecosystem config created"

# 6. Install all backend service dependencies for development
echo "Installing backend dependencies for local development..."

for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    npm install
    cd ../..
  elif [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd ../..
  fi
done

# 7. Install frontend dependencies
echo "Installing frontend dependencies..."
cd frontend/web
npm install
cd ../..

echo "✓ All dependencies installed for local development"

# 8. Create local development guide
cat > docs/local-development-guide.md << 'LOCALDEV_EOF'
# EasyShop Local Development Guide

## System Requirements

- Node.js 18+ with npm
- Python 3.8+
- MySQL 8.0+
- Redis Server (optional for local)
- Git
- PM2 (install globally: `npm install -g pm2`)

## Setup Instructions

### 1. Clone Repository
```bash
git clone https://github.com/your-username/easyshop.git
cd easyshop
```

### 2. Add Local Domain Mappings
Add to your `/etc/hosts` file:
```
127.0.0.1 easyshop.echelonxventures.org
127.0.0.1 api.easyshop.echelonxventures.org
127.0.0.1 admin.easyshop.echelonxventures.org
```

### 3. Install Dependencies
```bash
# Backend services
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    cd "$service_dir"
    npm install
    cd ../..
  elif [ -f "$service_dir/requirements.txt" ]; then
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd ../..
  fi
done

# Frontend
cd frontend/web
npm install
```

### 4. Database Setup
```bash
# Create local database
mysql -u root -p -e "
CREATE DATABASE ecommerce_platform_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ecommerce_dev_user'@'localhost' IDENTIFIED BY 'dev_secure_password_2023!';
GRANT ALL PRIVILEGES ON ecommerce_platform_dev.* TO 'ecommerce_dev_user'@'localhost';
FLUSH PRIVILEGES;
"
```

Import the schema:
```bash
mysql -u root -p ecommerce_platform_dev < database/schema/create-database.sql
```

### 5. Environment Configuration
Create `.env.local` files for each service with local database configuration.

### 6. Start Backend Services
```bash
# Start with PM2
pm2 start ecosystem.development.config.js

# Or start individual services in separate terminals:
# cd backend/user-service && npm run dev
# cd backend/product-service && npm run dev
# cd backend/order-service && npm run dev
# etc.
```

### 7. Start Frontend
```bash
cd frontend/web
npm start
```

## Local Development URLs

- **Frontend**: http://localhost:3000
- **User Service**: http://localhost:3001
- **Product Service**: http://localhost:3002
- **Order Service**: http://localhost:3003
- **Payment Service**: http://localhost:3004
- **API Gateway**: http://localhost:8080 (if using local proxy)

## Testing Local Setup

1. Ensure all backend services are running
2. Test endpoints like `http://localhost:3001/health`
3. Test database connectivity
4. Test API functionality
5. Test frontend connectivity to backend

## Running Individual Services

For development, you can run individual services using nodemon:
```bash
cd backend/user-service
npm run dev  # Runs with nodemon for hot reloading
```

## Debugging Tips

- Check PM2 logs: `pm2 logs [service-name]`
- Use frontend proxy to backend services in package.json
- Configure CORS properly for local development
- Use separate local database for development
- Consider using Redis for caching in local setup too

This setup allows you to run the complete EasyShop platform locally with the domain easyshop.echelonxventures.org before deploying to production.
LOCALDEV_EOF

echo "✓ Local development guide created"

# 9. Create frontend proxy configuration
cat > frontend/web/setupProxy.js << 'PROXY_EOF'
const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    ['/api', '/user', '/product', '/order', '/payment', '/notification', '/config', '/reviews', '/currency', '/language', '/loyalty', '/ai', '/admin'],
    createProxyMiddleware({
      target: 'http://localhost:3001', // Primary service, will route appropriately
      changeOrigin: true,
    })
  );
  
  // Specific service proxies for local development
  app.use(
    '/api/user',
    createProxyMiddleware({
      target: 'http://localhost:3001',
      changeOrigin: true,
      pathRewrite: {
        '^/api/user': '/', // Remove /api/user from path when forwarding
      },
    })
  );
  
  app.use(
    '/api/product',
    createProxyMiddleware({
      target: 'http://localhost:3002',
      changeOrigin: true,
      pathRewrite: {
        '^/api/product': '/',
      },
    })
  );
  
  app.use(
    '/api/order',
    createProxyMiddleware({
      target: 'http://localhost:3003',
      changeOrigin: true,
      pathRewrite: {
        '^/api/order': '/',
      },
    })
  );
  
  app.use(
    '/api/payment',
    createProxyMiddleware({
      target: 'http://localhost:3004',
      changeOrigin: true,
      pathRewrite: {
        '^/api/payment': '/',
      },
    })
  );
  
  app.use(
    '/api/notification',
    createProxyMiddleware({
      target: 'http://localhost:3005',
      changeOrigin: true,
      pathRewrite: {
        '^/api/notification': '/',
      },
    })
  );
  
  app.use(
    '/api/config',
    createProxyMiddleware({
      target: 'http://localhost:3006',
      changeOrigin: true,
      pathRewrite: {
        '^/api/config': '/',
      },
    })
  );
  
  app.use(
    '/api/reviews',
    createProxyMiddleware({
      target: 'http://localhost:3007',
      changeOrigin: true,
      pathRewrite: {
        '^/api/reviews': '/',
      },
    })
  );
  
  app.use(
    '/api/currency',
    createProxyMiddleware({
      target: 'http://localhost:3008',
      changeOrigin: true,
      pathRewrite: {
        '^/api/currency': '/',
      },
    })
  );
  
  app.use(
    '/api/language',
    createProxyMiddleware({
      target: 'http://localhost:3009',
      changeOrigin: true,
      pathRewrite: {
        '^/api/language': '/',
      },
    })
  );
  
  app.use(
    '/api/loyalty',
    createProxyMiddleware({
      target: 'http://localhost:3010',
      changeOrigin: true,
      pathRewrite: {
        '^/api/loyalty': '/',
      },
    })
  );
  
  app.use(
    '/api/ai',
    createProxyMiddleware({
      target: 'http://localhost:8000',
      changeOrigin: true,
    })
  );
  
  app.use(
    '/api/admin',
    createProxyMiddleware({
      target: 'http://localhost:3006',
      changeOrigin: true,
      pathRewrite: {
        '^/api/admin': '/',
      },
    })
  );
};
PROXY_EOF

echo "✓ Frontend proxy configuration created"

# 10. Create documentation for live deployment
cat > docs/live-deployment-guide.md << 'LIVEDEPLOY_EOF'
# Live Deployment Guide for EasyShop Platform

## Domain Configuration

The platform uses the domain `easyshop.echelonxventures.org` with the following subdomains:
- Main Website: `https://easyshop.echelonxventures.org`
- API Gateway: `https://api.easyshop.echelonxventures.org`
- Admin Portal: `https://admin.easyshop.echelonxventures.org`

## Deployment Process without Docker

### Prerequisites

#### Oracle Cloud Infrastructure (Always Free Tier)
- VM.Standard.E4.Flex (1 OCPU, 1GB memory) - Always Free eligible
- MySQL Database Service (Always Free: 2 OCPU, 1GB memory, 50GB storage)
- Security Lists configured for required ports:
  - 22 (SSH)
  - 80 (HTTP)
  - 443 (HTTPS)
  - 3001-3011 (Backend services)
  - 8000 (AI Service)

#### Hostinger
- Domain `easyshop.echelonxventures.org` registered and configured
- Shared hosting plan with enough resources
- SSL certificate for the domain
- Node.js support enabled

### Step 1: Domain Setup at Hostinger

1. Log into Hostinger control panel
2. Navigate to DNS Management
3. Add A records for:
   - `@` -> [OCI_INSTANCE_PUBLIC_IP]
   - `www` -> [OCI_INSTANCE_PUBLIC_IP]
   - `api` -> [OCI_INSTANCE_PUBLIC_IP]
   - `admin` -> [OCI_INSTANCE_PUBLIC_IP]

### Step 2: Install Dependencies on OCI

```bash
# SSH to your OCI instance
ssh -i /path/to/your/key opc@[OCI_PUBIC_IP]

# Update system
sudo yum update -y

# Install Node.js
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Python
sudo yum install -y python3 python3-pip

# Install Git and other dependencies
sudo yum install -y git nginx certbot python3-certbot-nginx mysql jq curl wget bc

# Install PM2 globally
npm install -g pm2
```

### Step 3: Database Setup

1. Create MySQL instance on OCI Always Free
2. Create database schema: `CREATE DATABASE ecommerce_platform ...`
3. Import SQL schema file provided in `database/schema/create-database.sql`
4. Configure database connection in environment files

### Step 4: Clone and Configure Application

```bash
cd /home/opc
git clone https://github.com/your-username/easyshop.git
cd easyshop

# Create production .env file with actual credentials
# Update with your actual OCI MySQL endpoint, keys, etc.
cp /home/opc/.env.prod.template /home/opc/.env.prod
```

### Step 5: Install Dependencies for All Services

```bash
# Backend services
cd /home/opc/easyshop
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    cd "$service_dir"
    npm install --production
    cd ../..
  elif [ -f "$service_dir/requirements.txt" ]; then
    cd "$service_dir"
    pip3 install -r requirements.txt
    cd ../..
  fi
done
```

### Step 6: Start Services with PM2

```bash
# Start services using the production ecosystem file
cd /home/opc
pm2 start ecosystem.production.config.js

# Set up auto-start on reboot
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 save
```

### Step 7: Configure Nginx

```bash
# Use the nginx.conf provided in the deployment directory
sudo cp /home/opc/easyshop/deployment/nginx/nginx.conf /etc/nginx/nginx.conf

# Test configuration
sudo nginx -t

# Start nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Step 8: SSL Certificate

```bash
# Obtain SSL certificate
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect

# Set up auto-renewal
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -
```

### Step 9: Frontend Deployment to Hostinger

1. On your local machine, create production build:
```bash
cd frontend/web
npm run build
```

2. Upload the contents of the `build` folder to Hostinger's `public_html` directory via FTP/File Manager
3. Configure environment variables with:
```bash
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_WEBSITE_URL=https://easyshop.echelonxventures.org
```

### Step 10: Verification

After deployment and DNS propagation (up to 48 hours, usually 4-6 hours):

1. Test main website: `https://easyshop.echelonxventures.org`
2. Test API: `https://api.easyshop.echelonxventures.org/health`
3. Test individual services:
   - `https://api.easyshop.echelonxventures.org/user/health`
   - `https://api.easyshop.echelonxventures.org/product/health`
   - `https://api.easyshop.echelonxventures.org/order/health`
4. Test frontend functionality
5. Test all API endpoints
6. Verify SSL certificates are active
7. Check that all services are responding

## Monitoring and Maintenance

- Monitor service status with `pm2 status`
- View logs with `pm2 logs`
- Set up monitoring scripts to check service health
- Regular backups using the provided backup script
- SSL auto-renewal configured in cron
- Performance monitoring for the system

## Troubleshooting Common Issues

1. **Domain not resolving**: Check DNS propagation and verify A records are pointing to correct IP
2. **SSL certificate issues**: Verify domain is pointing to server, check Certbot logs
3. **Database connectivity**: Confirm connection details, check security lists
4. **Services not starting**: Check PM2 logs, verify environment variables
5. **API endpoints not responding**: Check Nginx configuration, verify service ports

The EasyShop platform is now ready to be deployed live on OCI Always Free and Hostinger with the domain easyshop.echelonxventures.org.
LIVEDEPLOY_EOF

echo "✓ Live deployment guide created"

echo ""
echo "==============================="
echo "LOCAL SETUP COMPLETE!"
echo "==============================="
echo "Domain mappings added to /etc/hosts"
echo "Local database created"
echo "Environment files configured for local development"
echo "Development ecosystem file created"
echo "All dependencies installed"
echo "Proxy configuration for frontend created"
echo ""
echo "To start local development:"
echo "1. Ensure MySQL is running locally"
echo "2. Update .env files with your local database credentials"
echo "3. Start backend services: pm2 start ecosystem.development.config.js"
echo "4. Start frontend: cd frontend/web && npm start"
echo ""
echo "Local URLs:"
echo "- Frontend: http://localhost:3000"
echo "- User Service: http://localhost:3001"
echo "- Product Service: http://localhost:3002"
echo "- Order Service: http://localhost:3003"
echo "- Payment Service: http://localhost:3004"
echo ""
echo "For live deployment, use the production deployment script:"
echo "./deployment/scripts/deploy-to-oci-native-complete.sh"
echo "==============================="