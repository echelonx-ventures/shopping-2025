# 🚀 Production Deployment Guide: EasyShop Platform on OCI Always Free + Hostinger

## 🌐 Domain: easyshop.echelonxventures.org

## 🎯 Overview

This guide provides comprehensive instructions to deploy the AI-powered EasyShop E-Commerce Platform on Oracle Cloud Infrastructure (Always Free Tier) and Hostinger without Docker, using the domain `easyshop.echelonxventures.org`.

## 📋 Complete Deployment Checklist

### Pre-deployment
- [ ] Domain registered with Hostinger: `easyshop.echelonxventures.org`
- [ ] Domain pointed to OCI instance public IP
- [ ] OCI Always Free account with eligible resources
- [ ] Google/Facebook OAuth applications created
- [ ] Payment gateway accounts (Stripe, PayPal) created
- [ ] Email hosting configured at Hostinger
- [ ] SSL/TLS certificates ready for auto-configuration

### Infrastructure setup
- [ ] OCI compute instance created (Always Free eligible)
- [ ] Security lists configured for required ports
- [ ] MySQL database created on OCI (Always Free eligible)
- [ ] Database schema and sample data imported
- [ ] Backend services installed and configured
- [ ] Nginx reverse proxy configured
- [ ] SSL certificates obtained and configured
- [ ] PM2 process management configured
- [ ] Frontend build deployed to Hostinger

---

## 🏗️ Step 1: OCI Infrastructure Setup

### 1.1 Create Oracle Cloud Compute Instance (Always Free Tier)
```
1. Log into Oracle Cloud Console
2. Go to Compute > Instances
3. Create Instance with:
   - Name: "easyshop-backend"
   - Image: Oracle Linux 8 (Always Free eligible)
   - Shape: VM.Standard.E4.Flex (1 OCPU, 1GB Memory) - Always Free eligible
   - Add your SSH public key
   - Use existing VCN or create new
   - Boot Volume: 50GB (Always Free eligible)
4. Verify the instance is Always Free eligible
```

### 1.2 Configure Security Lists (Firewall Rules)
In your VCN's security list, add these **Ingress Rules**:

```
Rule 1: SSH Access
- Source CIDR: [YOUR_IP_ADDRESS]/32  (for security - only your IP)
- IP Protocol: TCP
- Source Port Range: All
- Destination Port Range: 22
- Description: SSH access to instance

Rule 2: HTTP Access
- Source CIDR: 0.0.0.0/0 (all IPs for public access)
- IP Protocol: TCP
- Source Port Range: All
- Destination Port Range: 80
- Description: HTTP traffic

Rule 3: HTTPS Access  
- Source CIDR: 0.0.0.0/0 (all IPs for public access)
- IP Protocol: TCP
- Source Port Range: All
- Destination Port Range: 443
- Description: HTTPS traffic

Rule 4: Backend Services
- Source CIDR: 0.0.0.0/0 (for API access)
- IP Protocol: TCP
- Source Port Range: All
- Destination Port Range: 3001-3011 (all backend services)
- Description: Backend microservices

Rule 5: AI Service
- Source CIDR: 0.0.0.0/0
- IP Protocol: TCP
- Source Port Range: All
- Destination Port Range: 8000
- Description: AI/ML service
```

### 1.3 Get Instance Public IP
Note down your instance's public IP address for domain configuration.

---

## 🗄️ Step 2: MySQL Database on OCI (Always Free)

### 2.1 Create MySQL Database System
```
1. In Oracle Cloud Console, go to "MySQL Database" 
2. Create DB System with Always Free shape:
   - Name: "easyshop-mysql"
   - Shape: MySQL.VM.Standard.E4.Flex (2 OCPU, 1GB Memory, 50GB Storage) - Always Free eligible
   - Administrator Username: "admin"
   - Password: [Your Strong Password]
   - Virtual Cloud Network: Select your VCN
3. Note down the MySQL connection endpoint
```

### 2.2 Create Database Schema and Import Data
Connect to your OCI instance and run:

```bash
# SSH to OCI instance
ssh -i /path/to/your/key opc@[YOUR_OCI_PUBLIC_IP]

# Download the database schema
wget https://raw.githubusercontent.com/your-username/easyshop/main/database/schema/create-database.sql

# Set database variables (update with your actual details)
MYSQL_ENDPOINT="[YOUR_MYSQL_ENDPOINT.oraclecloudapps.com]"
MYSQL_PASSWORD="[YOUR_MYSQL_ADMIN_PASSWORD]"
DB_NAME="ecommerce_platform"
DB_USER="ecommerce_user"
DB_PASS="your_secure_password_for_mysql"

# Create the application database and user
mysql -h $MYSQL_ENDPOINT -u admin -p$MYSQL_PASSWORD -e "
CREATE DATABASE IF NOT EXISTS $DB_NAME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'%' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON $DB_NAME.* TO '$DB_USER'@'%';
FLUSH PRIVILEGES;
"

# Import schema
mysql -h $MYSQL_ENDPOINT -u admin -p$MYSQL_PASSWORD $DB_NAME < create-database.sql

# Verify schema import
mysql -h $MYSQL_ENDPOINT -u $DB_USER -p$DB_PASS $DB_NAME -e "SHOW TABLES;"
```

---

## 🛠️ Step 3: System Setup on OCI

### 3.1 Update System and Install Dependencies
```bash
# Update system
sudo yum update -y

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Python 3.8+
sudo yum install -y python3 python3-pip

# Install Git, Nginx, Certbot
sudo yum install -y git nginx certbot python3-certbot-nginx

# Install MySQL client
sudo yum install -y mysql

# Install PM2 process manager
npm install -g pm2

# Install additional tools
sudo yum install -y wget curl jq bc zip unzip telnet netcat

# Start Nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### 3.2 Clone Repository and Create Directory Structure
```bash
# Create application directory
mkdir -p /home/opc/easyshop/{backend,frontend,docs,logs,config}

# Clone the repository
cd /home/opc
git clone https://github.com/your-username/easyshop.git easyshop
cd easyshop

# Create logs directory
mkdir -p /home/opc/logs
```

---

## 📦 Step 4: Backend Services Deployment

### 4.1 Install Backend Service Dependencies
```bash
cd /home/opc/easyshop

# Install dependencies for all Node.js services
for service_dir in backend/*/; do
  if [ -f "$service_dir/package.json" ]; then
    echo "Installing dependencies for $(basename $service_dir)..."
    (
      cd "$service_dir"
      npm ci --only=production
    )
  elif [ -f "$service_dir/requirements.txt" ]; then
    echo "Installing Python dependencies for $(basename $service_dir)..."
    (
      cd "$service_dir"
      pip3 install --no-cache-dir -r requirements.txt
    )
  fi
done
```

### 4.2 Create Production Environment File
```bash
cat > /home/opc/.env.production << 'EOF'
# EasyShop Production Environment Variables
# Domain: easyshop.echelonxventures.org

# Database Configuration (Update with your actual values)
DB_HOST=[YOUR_MYSQL_ENDPOINT.oraclecloudapps.com]
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password_for_mysql

# JWT Configuration
JWT_SECRET=very_long_secure_jwt_secret_key_for_easyshop_echelonxventures_org_production_environment_that_must_be_at_least_32_characters_long_and_unique_generated_for_easyshop_deployment

# Server Configuration
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Login (Update with your actual credentials after creating OAuth apps)
GOOGLE_CLIENT_ID=your_actual_google_client_id_for_easyshop_echelonxventure_org
GOOGLE_CLIENT_SECRET=your_actual_google_client_secret_for_easyshop_echelonxventure_org
FACEBOOK_APP_ID=your_actual_facebook_app_id_for_easyshop_echelonxventure_org
FACEBOOK_APP_SECRET=your_actual_facebook_app_secret_for_easyshop_echelonxventure_org

# Payment Gateway (Update with your actual credentials after creating accounts)
STRIPE_PUBLISHABLE_KEY=pk_live_actual_key_from_stripe
STRIPE_SECRET_KEY=sk_live_actual_key_from_stripe
PAYPAL_CLIENT_ID=your_actual_paypal_client_id_for_easyshop
PAYPAL_SECRET=your_actual_paypal_secret_for_easyshop

# Email Configuration (Hostinger SMTP)
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_actual_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Twilio - Update with your actual credentials)
TWILIO_ACCOUNT_SID=your_actual_twilio_account_sid_for_easyshop
TWILIO_AUTH_TOKEN=your_actual_twilio_auth_token_for_easyshop
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration (Update with your actual key)
OPENAI_API_KEY=your_actual_openai_api_key_for_easyshop_echelonxventures_org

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