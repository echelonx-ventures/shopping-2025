# Complete Deployment Guide for EasyShop Platform

## Frontend Deployment to Hostinger

### 1. Prepare Frontend Build

On your local machine:

```bash
cd /path/to/easyshop/frontend/web
npm install
npm run build
```

### 2. Deploy Frontend to Hostinger

1. **Using FTP/SFTP:**
   - Connect to your Hostinger hosting via FTP
   - Upload contents of the `build` folder to the `public_html` directory
   - Ensure all files maintain their directory structure

2. **Using Hostinger File Manager:**
   - Log into Hostinger cPanel
   - Navigate to File Manager
   - Upload the contents of the `build` folder
   - Extract and place files in `public_html`

### 3. Configure Frontend Environment

Create/update your `.env.production` file for the frontend:

```
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_USER_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_PRODUCT_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_ORDER_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_PAYMENT_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_NOTIFICATION_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_AI_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_ADMIN_CONFIG_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_REVIEWS_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_CURRENCY_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_LANGUAGE_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_LOYALTY_SERVICE=https://api.easyshop.echelonxventures.org
REACT_APP_DOMAIN=https://easyshop.echelonxventures.org
REACT_APP_WEBSITE_NAME="EasyShop - AI-Powered E-Commerce"
REACT_APP_COMPANY_NAME="EasyShop EchelonXVenture"
```

## Backend Service Deployment on OCI

### 1. Complete Service Setup

After creating the ecosystem config, start all services:

```bash
# Start all services
pm2 start /home/opc/ecosystem.config.js

# Save PM2 configuration for auto-start on reboot
pm2 save

# Set up PM2 to start on system boot
pm2 startup

# Check status of all services
pm2 status

# View logs
pm2 logs
```

### 2. Configure Domain in Services

Update each service's .env file to use the proper domain:

For example, in `/home/opc/easyshop/backend/user-service/.env`:
```
DB_HOST=YOUR_MYSQL_ENDPOINT
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password
DB_NAME=ecommerce_platform
PORT=3001
JWT_SECRET=supersecretjwtkey_for_easyshop_echelonxventure_org_production_environment
FRONTEND_URL=https://easyshop.echelonxventures.org
API_BASE_URL=https://api.easyshop.echelonxventures.org
NODE_ENV=production