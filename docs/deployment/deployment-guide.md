# AI-Powered E-Commerce Platform Deployment Guide

## Overview

This document provides a comprehensive guide for deploying the AI-Powered E-Commerce Platform on Oracle Cloud Infrastructure (OCI) and hosting the frontend on Hostinger.

## Architecture Overview

The platform follows a microservices architecture with the following components:

- **Frontend**: React PWA, Flutter mobile app
- **Backend Services**: User, Product, Order, Payment, AI/ML services
- **Database**: MySQL (OCI Always Free Tier)
- **Cache**: Redis (OCI Always Free Tier)
- **File Storage**: OCI Object Storage
- **CDN**: OCI Content Delivery Network

## Prerequisites

### Oracle Cloud Infrastructure (OCI)

1. Oracle Cloud Account with Always Free Tier enabled
2. API Key and Configuration
3. Virtual Cloud Network (VCN) created
4. Security Lists configured

### Hostinger

1. Domain registered with Hostinger
2. Hosting plan with sufficient resources
3. FTP/SFTP access

### Development Tools

1. Docker and Docker Compose
2. Git
3. Node.js and npm
4. Python 3.8+

## Deployment Steps

### 1. Setting up Oracle Cloud Infrastructure

#### 1.1 Create Compute Instance

1. Log into Oracle Cloud Console
2. Navigate to Compute > Instances
3. Create a new instance using Oracle Linux 8
4. Select "Always Free" tier eligible shape (VM.Standard.E4.Flex)
5. Configure with 1 OCPU and 1 GB memory
6. Choose your compartment
7. Create or use existing VCN
8. Configure security lists to allow:
   - Port 22 (SSH)
   - Port 80 (HTTP)
   - Port 443 (HTTPS)
   - Port 3001-3004 (Backend services)
   - Port 8000 (AI/ML service)

#### 1.2 Configure Security Lists

Add ingress rules to your VCN security list:

```
Stateless: Yes
Source Type: CIDR
Source CIDR: 0.0.0.0/0
IP Protocol: TCP
Source Port Range: All
Destination Port Range: 22, 80, 443, 3001-3004, 8000
Description: Allow necessary ports
```

#### 1.3 Connect to Instance

```bash
ssh -i /path/to/your/private/key opc@<instance-public-ip>
```

#### 1.4 Install Required Software

```bash
# Update system
sudo yum update -y

# Install Docker
sudo yum install -y yum-utils
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo yum install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker opc
sudo systemctl start docker
sudo systemctl enable docker

# Install Node.js
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install Python and pip
sudo yum install -y python3 python3-pip

# Install MySQL Client
sudo yum install -y mysql
```

### 2. Setting up Database on OCI

#### 2.1 Create MySQL Database (Using Always Free)

1. Navigate to "MySQL Database" in OCI Console
2. Create a new MySQL instance in Always Free tier
3. Note down the connection details

#### 2.2 Database Configuration

Create database and import schema:

```sql
-- Connect to MySQL
mysql -h <mysql-endpoint> -u admin -p

-- Create database
CREATE DATABASE ecommerce_platform;

-- Use database
USE ecommerce_platform;

-- Run the schema from database/schema/create-database.sql
-- Run seed data from database/seeds/sample-data.sql
```

### 3. Backend Deployment

#### 3.1 Clone Repository

```bash
cd /home/opc
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd ecommerce-platform
```

#### 3.2 Configure Environment Variables

Create `.env` file for each service:

```bash
# backend/.env
DB_HOST=<mysql-endpoint>
DB_USER=admin
DB_PASSWORD=<your-password>
DB_NAME=ecommerce_platform
JWT_SECRET=your-super-secret-jwt-key
PORT=3001
NODE_ENV=production
```

#### 3.3 Build and Deploy Backend Services

Create a docker-compose.yml file:

```yaml
version: '3.8'

services:
  user-service:
    build:
      context: ./backend/user-service
      dockerfile: Dockerfile
    ports:
      - "3001:3001"
    environment:
      - DB_HOST=${DB_HOST}
      - DB_USER=${DB_USER}
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=${DB_NAME}
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    restart: always

  product-service:
    build:
      context: ./backend/product-service
      dockerfile: Dockerfile
    ports:
      - "3002:3002"
    environment:
      - DB_HOST=${DB_HOST}
      - DB_USER=${DB_USER}
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=${DB_NAME}
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    restart: always

  order-service:
    build:
      context: ./backend/order-service
      dockerfile: Dockerfile
    ports:
      - "3003:3003"
    environment:
      - DB_HOST=${DB_HOST}
      - DB_USER=${DB_USER}
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=${DB_NAME}
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    restart: always

  payment-service:
    build:
      context: ./backend/payment-service
      dockerfile: Dockerfile
    ports:
      - "3004:3004"
    environment:
      - DB_HOST=${DB_HOST}
      - DB_USER=${DB_USER}
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=${DB_NAME}
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    restart: always

  ai-service:
    build:
      context: ./backend/ai-service
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - DB_HOST=${DB_HOST}
      - DB_USER=${DB_USER}
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_NAME=${DB_NAME}
      - NODE_ENV=production
    restart: always

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - user-service
      - product-service
      - order-service
      - payment-service
      - ai-service
    restart: always
```

#### 3.4 Create Dockerfiles

Create Dockerfile for each backend service:

```dockerfile
# For Node.js services (user, product, order, payment)
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3001

CMD ["npm", "start"]
```

#### 3.5 Configure Nginx Reverse Proxy

Create nginx.conf:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream user_service {
        server user-service:3001;
    }

    upstream product_service {
        server product-service:3002;
    }

    upstream order_service {
        server order-service:3003;
    }

    upstream payment_service {
        server payment-service:3004;
    }

    upstream ai_service {
        server ai-service:8000;
    }

    # API Gateway
    server {
        listen 80;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        # Redirect to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name easyshop.echelonxventures.org www.easyshop.echelonxventures.org;

        ssl_certificate /etc/nginx/ssl/your-certificate.crt;
        ssl_certificate_key /etc/nginx/ssl/your-private.key;

        # API routes
        location /api/user {
            proxy_pass http://user_service;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/product {
            proxy_pass http://product_service;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/order {
            proxy_pass http://order_service;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/payment {
            proxy_pass http://payment_service;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/ai {
            proxy_pass http://ai_service;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Frontend (served by Hostinger)
        location / {
            proxy_pass http://frontend-server;  # This will be your Hostinger URL
        }
    }
}
```

### 4. Frontend Deployment on Hostinger

#### 4.1 Prepare Frontend Build

On your local machine:

```bash
cd /path/to/your/project/frontend/web
npm install
npm run build
```

#### 4.2 Deploy to Hostinger

1. Log into Hostinger control panel
2. Go to File Manager or use FTP
3. Upload the build folder contents to the public_html directory
4. Set up domain to point to this directory

#### 4.3 Configure Environment Variables for Frontend

Create .env file for the frontend:

```env
REACT_APP_API_BASE_URL=https://api.easyshop.echelonxventures.org
REACT_APP_USER_SERVICE=https://api.easyshop.echelonxventures.org/api/user
REACT_APP_PRODUCT_SERVICE=https://api.easyshop.echelonxventures.org/api/product
REACT_APP_ORDER_SERVICE=https://api.easyshop.echelonxventures.org/api/order
REACT_APP_PAYMENT_SERVICE=https://api.easyshop.echelonxventures.org/api/payment
REACT_APP_AI_SERVICE=https://api.easyshop.echelonxventures.org/api/ai
```

### 5. SSL/HTTPS Configuration

#### 5.1 Obtain SSL Certificate

1. Get a free SSL certificate from Let's Encrypt or purchase one
2. For Let's Encrypt, use Certbot on the OCI instance:

```bash
# Install Certbot
sudo yum install -y certbot

# Get certificate (use standalone method if nginx is not running)
sudo certbot certonly --standalone -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org
```

#### 5.2 Configure SSL in Nginx

Update nginx.conf with SSL paths:

```nginx
ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
```

### 6. Domain Configuration

#### 6.1 Point Domain to OCI

1. In your domain registrar's DNS settings:
2. Create an A record pointing to your OCI instance public IP
3. Set TTL to 300 for faster propagation

```
Type: A
Name: @
Value: <OCI-INSTANCE-PUBLIC-IP>
TTL: 300

Type: A
Name: www
Value: <OCI-INSTANCE-PUBLIC-IP>
TTL: 300
```

#### 6.2 Configure Subdomains

```
Type: A
Name: api
Value: <OCI-INSTANCE-PUBLIC-IP>
TTL: 300
```

### 7. CI/CD Pipeline Setup

#### 7.1 GitHub Actions Configuration

Create .github/workflows/deploy.yml:

```yaml
name: Deploy to OCI

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'

    - name: Install dependencies
      run: |
        cd backend/user-service
        npm install
        cd ../product-service
        npm install
        cd ../order-service
        npm install
        cd ../payment-service
        npm install

    - name: Deploy to OCI
      uses: appleboy/ssh-action@v0.1.5
      with:
        host: ${{ secrets.HOST }}
        username: ${{ secrets.USERNAME }}
        key: ${{ secrets.KEY }}
        script: |
          cd /home/opc/ecommerce-platform
          git pull origin main
          docker-compose down
          docker-compose build --no-cache
          docker-compose up -d
```

### 8. Monitoring and Health Checks

#### 8.1 Configure Health Checks

Add to each service's Dockerfile:

```dockerfile
# Add health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1
```

#### 8.2 Set up Logging

In docker-compose.yml:

```yaml
services:
  user-service:
    # ... other configurations
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

### 9. Database Backup Strategy

#### 9.1 Automated Backups

Create a backup script:

```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
DUMP_FILE="/home/opc/backups/ecommerce_$DATE.sql"

mkdir -p /home/opc/backups

mysqldump -h <mysql-endpoint> -u admin -p<password> ecommerce_platform > $DUMP_FILE

# Compress the backup
gzip $DUMP_FILE

# Optional: Upload to OCI Object Storage
# oci os object put --namespace <namespace> --bucket-name <bucket> --name "backups/ecommerce_$DATE.sql.gz" --file "$DUMP_FILE.gz"
```

Set up cron job for automated backups:

```bash
# Add to crontab for daily backups at 2 AM
0 2 * * * /home/opc/backup.sh
```

### 10. Performance Optimization

#### 10.1 Caching Configuration

Set up Redis for caching:

```yaml
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: always
```

#### 10.2 CDN Configuration

Configure OCI Content Delivery Network for static assets (images, CSS, JS) from your Hostinger hosting.

### 11. Troubleshooting Common Issues

#### 11.1 Service Not Starting

Check service logs:
```bash
docker-compose logs <service-name>
```

#### 11.2 Database Connection Issues

1. Verify MySQL instance is running
2. Check security lists allow database port
3. Confirm connection parameters in .env files

#### 11.3 SSL Certificate Issues

1. Verify certificate files exist and have proper permissions
2. Check nginx SSL configuration
3. Use SSL testing tools (like SSL Labs)

### 12. Maintenance Tasks

#### 12.1 Regular Updates

```bash
# Update Docker images
docker-compose pull
docker-compose up -d

# Update system packages
sudo yum update -y
```

#### 12.2 Log Rotation

Configure log rotation in /etc/logrotate.d/ecommerce:

```
/home/opc/ecommerce-platform/*.log {
    daily
    rotate 7
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

## Post-Deployment Verification

1. Check all services are running: `docker-compose ps`
2. Verify API endpoints are accessible
3. Test frontend connectivity to backend
4. Confirm database connectivity
5. Verify SSL certificate is working
6. Test user registration and login
7. Place a test order

## Scaling Considerations

For increased traffic:

1. Upgrade to higher OCI instance shapes
2. Implement load balancing with OCI Load Balancer
3. Use OCI Container Engine for Kubernetes (OKE)
4. Scale database using OCI MySQL HeatWave
5. Implement Redis clustering for caching

## Security Best Practices

1. Regular security updates
2. Use HTTPS for all communications
3. Implement rate limiting
4. Sanitize all inputs
5. Use parameterized queries to prevent SQL injection
6. Regular security audits
7. Use secrets management for sensitive data