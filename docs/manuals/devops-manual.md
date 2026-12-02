# DevOps Manual for AI-Powered E-Commerce Platform

## Overview

This document provides comprehensive DevOps procedures for the AI-Powered E-Commerce Platform. It covers deployment, monitoring, scaling, security, and operational procedures for the microservices architecture running on Oracle Cloud Infrastructure.

## Architecture Overview

The platform follows a microservices architecture with the following components:
- 7 backend services (User, Product, Order, Payment, Notification, AI, Admin/Seller)
- Frontend React PWA
- Flutter mobile app
- MySQL database
- Redis cache
- Nginx API gateway
- Docker containerization

## Infrastructure Setup

### Oracle Cloud Infrastructure (OCI) Requirements

#### Compute Resources
- **Shape**: VM.Standard.E4.Flex (1 OCPU, 1 GB RAM) - Always Free Eligible
- **Boot Volume**: 50 GB (Minimum)
- **VNIC**: Public IP required
- **Availability Domain**: Any available AD

#### Required Services
- MySQL Database (Always Free Tier)
- Object Storage (for file uploads)
- Load Balancer (if scaling horizontally)
- Monitoring (Metrics, Alarms, Notifications)

### Network Configuration

#### Security Lists
```
Ingress Rules:
- Port 22 (SSH) - Your IP only
- Port 80 (HTTP) - 0.0.0.0/0
- Port 443 (HTTPS) - 0.0.0.0/0
- Port 3001-3006 (Backend services) - Internal only
- Port 8000 (AI service) - Internal only
- Port 3306 (MySQL) - Internal only
- Port 6379 (Redis) - Internal only
```

## Deployment Process

### 1. Initial Setup

#### Connect to OCI Instance
```bash
ssh -i /path/to/private-key opc@<your-instance-ip>
```

#### Update System
```bash
sudo yum update -y
sudo yum install -y yum-utils device-mapper-persistent-data lvm2
```

#### Install Docker
```bash
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo yum install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker opc
sudo systemctl start docker
sudo systemctl enable docker
```

#### Install Git and Clone Repository
```bash
sudo yum install -y git
git clone https://github.com/echelonx-ventures/shopping-2025.git
cd shopping-2025
```

### 2. Environment Configuration

#### Create Environment Files
```bash
# Create .env file in root directory
cat > .env << EOF
DB_HOST=172.17.0.1
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password
DB_NAME=ecommerce_platform
JWT_SECRET=your_super_secret_jwt_key
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_email_app_password
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
TWILIO_PHONE_NUMBER=+1234567890
NODE_ENV=production
EOF
```

### 3. Database Setup

#### Deploy MySQL Container
```bash
# Create MySQL data directory
mkdir -p /opt/mysql-data

# Run MySQL container
docker run -d \
  --name ecommerce-mysql \
  -e MYSQL_ROOT_PASSWORD=rootpassword \
  -e MYSQL_DATABASE=ecommerce_platform \
  -e MYSQL_USER=ecommerce_user \
  -e MYSQL_PASSWORD=your_secure_password \
  -p 3306:3306 \
  -v /opt/mysql-data:/var/lib/mysql \
  mysql:8.0 \
  --default-authentication-plugin=mysql_native_password
```

#### Initialize Database Schema
```bash
# Wait for MySQL to start (about 30 seconds)
sleep 30

# Import schema and seed data
docker cp database/schema/create-database.sql ecommerce-mysql:/tmp/
docker cp database/seeds/sample-data.sql ecommerce-mysql:/tmp/

docker exec ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password ecommerce_platform -e "source /tmp/create-database.sql;"
docker exec ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password ecommerce_platform -e "source /tmp/sample-data.sql;"
```

### 4. Service Deployment

#### Build and Deploy All Services
```bash
cd deployment/docker

# Deploy all services using docker-compose
docker-compose up -d --build
```

#### Verify All Services are Running
```bash
docker-compose ps
```

Expected services to be running:
- ecommerce_mysql
- ecommerce_redis
- ecommerce_nginx
- ecommerce_user_service
- ecommerce_product_service
- ecommerce_order_service
- ecommerce_payment_service
- ecommerce_notification_service
- ecommerce_ai_service
- ecommerce_admin_seller_service
- ecommerce_frontend

### 5. SSL Certificate Setup

#### Install Certbot
```bash
sudo yum install -y certbot

# Obtain SSL certificate (run on an instance with port 80 accessible)
sudo certbot certonly --standalone -d easyshop.echelonxventures.org --email admin@echelonxventures.org --agree-tos
```

#### Update Nginx Configuration with SSL
Update the nginx configuration to include SSL certificates:
```bash
sudo mkdir -p /etc/nginx/ssl
sudo cp /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem /etc/nginx/ssl/
sudo cp /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem /etc/nginx/ssl/
```

## Monitoring and Observability

### Service Health Checks

#### Check Application Logs
```bash
# View logs for all services
docker-compose logs -f

# View logs for specific service
docker-compose logs -f user-service
docker-compose logs -f product-service
docker-compose logs -f nginx
```

#### Health Check Endpoints
- User Service: `http://localhost:3001/health`
- Product Service: `http://localhost:3002/health`
- Order Service: `http://localhost:3003/health`
- Payment Service: `http://localhost:3004/health`
- Notification Service: `http://localhost:3005/health`
- Admin/Seller Service: `http://localhost:3006/health`
- AI Service: `http://localhost:8000/health`
- Nginx: `http://localhost/health`

### Performance Monitoring

#### System Resources
```bash
# Monitor system resources
htop
# or
top

# Monitor Docker container resources
docker stats

# Check disk space
df -h

# Check memory usage
free -h
```

#### Database Monitoring
```bash
# Connect to MySQL and check status
docker exec -it ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password

# Check database connections
SHOW PROCESSLIST;

# Check database size
SELECT table_schema "Database", 
       ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) "Size (MB)" 
FROM information_schema.tables 
GROUP BY table_schema;
```

## Security Procedures

### 1. Access Control

#### SSH Access
```bash
# Use SSH key authentication only (disable password)
sudo nano /etc/ssh/sshd_config
# Set: PasswordAuthentication no
sudo systemctl restart sshd
```

#### Firewall Configuration
```bash
# Configure firewall to allow only required ports
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

### 2. Database Security

#### Secure MySQL
```bash
# Run MySQL secure installation
docker exec -it ecommerce-mysql mysql_secure_installation
```

#### Database Backups
```bash
# Create backup script
cat > /home/opc/backup.sh << EOF
#!/bin/bash
DATE=\$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/opc/backups"
mkdir -p \$BACKUP_DIR

docker exec ecommerce-mysql mysqldump -u ecommerce_user -pyour_secure_password ecommerce_platform > \$BACKUP_DIR/ecommerce_\$DATE.sql
gzip \$BACKUP_DIR/ecommerce_\$DATE.sql

# Optional: Upload to OCI Object Storage
# (Add your OCI CLI configuration here)

echo "Backup created: ecommerce_\$DATE.sql.gz"
EOF

chmod +x /home/opc/backup.sh

# Schedule daily backups at 2 AM
echo "0 2 * * * /home/opc/backup.sh" | crontab -
```

### 3. API Security

#### Rate Limiting
Rate limiting is configured in each service using express-rate-limit:
```javascript
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
```

#### JWT Security
- Use strong random secrets for JWT signing
- Set short expiration times (24 hours)
- Implement token refresh mechanism
- Use HTTPS only for token transmission

## Scaling Procedures

### Horizontal Scaling

#### Add More Service Instances
```bash
# Scale a specific service
docker-compose up -d --scale user-service=2
docker-compose up -d --scale product-service=2
```

#### Configure Load Balancer (if needed)
For production with multiple instances, configure OCI Load Balancer to distribute traffic.

### Vertical Scaling

#### Increase OCI Instance Resources
1. Stop the OCI instance
2. Change the shape to a larger one (VM.Standard.E4.Flex with more OCPUs/memory)
3. Start the instance
4. Redeploy the application

## Update and Maintenance

### 1. Service Updates

#### Pull Latest Changes
```bash
git pull origin main
```

#### Redeploy Services
```bash
cd deployment/docker
docker-compose down
docker-compose pull
docker-compose up -d --build
```

### 2. Database Migrations

#### Backup Before Migration
```bash
/home/opc/backup.sh
```

#### Apply Schema Changes
```bash
# Copy new migration file
docker cp path/to/migration.sql ecommerce-mysql:/tmp/

# Apply migration
docker exec ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password ecommerce_platform -e "source /tmp/migration.sql;"
```

### 3. Rolling Updates

For production environments, use blue-green deployment:
```bash
# Deploy new version to staging
docker-compose -f docker-compose.staging.yml up -d

# Test staging environment
# Switch traffic to staging when ready
# Decommission old version
```

## Disaster Recovery

### 1. Backup Procedures

#### Database Backups
Daily automated backups are configured via cron job.

#### Code and Configuration Backups
```bash
# Backup Docker configuration
tar -czf /home/opc/config_backup_$(date +%Y%m%d).tar.gz deployment/

# Backup environment files
cp .env /home/opc/backup/.env.backup.$(date +%Y%m%d)
```

### 2. Recovery Procedures

#### Database Recovery
```bash
# Restore from backup
gunzip -c /home/opc/backups/ecommerce_YYYYMMDD_HHMMSS.sql.gz | \
docker exec -i ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password ecommerce_platform
```

#### Service Recovery
```bash
# In case of service failure
docker-compose down
docker-compose up -d
```

## Troubleshooting

### Common Issues and Solutions

#### Service Won't Start
```bash
# Check container logs
docker-compose logs <service-name>

# Check resource limits
docker stats

# Check port conflicts
netstat -tulpn | grep :<port-number>
```

#### Database Connection Issues
```bash
# Test database connectivity
docker exec -it ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password -e "SELECT 1;"

# Check if MySQL is running
docker ps | grep mysql

# Check MySQL logs
docker logs ecommerce-mysql
```

#### Performance Issues
```bash
# Check system resources
docker stats
htop

# Check slow queries
docker exec ecommerce-mysql mysql -u ecommerce_user -pyour_secure_password -e "SHOW PROCESSLIST;"
```

#### SSL Certificate Issues
```bash
# Check certificate validity
openssl x509 -in /etc/nginx/ssl/fullchain.pem -text -noout | grep -A 2 "Validity"

# Renew certificate
sudo certbot renew
```

## Monitoring Dashboard Setup

### Set up Prometheus and Grafana
```bash
# Create monitoring directory
mkdir -p /opt/monitoring/{prometheus,grafana}

# Example prometheus.yml configuration
cat > /opt/monitoring/prometheus/prometheus.yml << EOF
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['localhost:9100']
  
  - job_name: 'docker'
    static_configs:
      - targets: ['localhost:9323']
  
  - job_name: 'ecommerce-services'
    static_configs:
      - targets: ['localhost:3001', 'localhost:3002', 'localhost:3003', 'localhost:3004', 'localhost:3005', 'localhost:3006', 'localhost:8000']
EOF

# Run monitoring containers
docker run -d -p 9090:9090 -v /opt/monitoring/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml --name prometheus prom/prometheus

docker run -d -p 3000:3000 --name grafana grafana/grafana
```

## Security Best Practices

### 1. Secrets Management
- Never hardcode secrets in code
- Use environment variables for configuration
- Consider using OCI Vault for production
- Rotate secrets regularly

### 2. Network Security
- Use private subnets for internal services
- Implement network segmentation
- Use VPN for administrative access
- Monitor network traffic

### 3. Application Security
- Keep dependencies updated
- Perform regular security scans
- Implement proper error handling
- Use security headers

## Automation Scripts

### Health Check Script
```bash
cat > /home/opc/health-check.sh << EOF
#!/bin/bash

echo "Checking service health..."

# Check all services
SERVICES=("user-service" "product-service" "order-service" "payment-service" "notification-service" "admin-seller-service" "ai-service")
for service in \${SERVICES[@]}; do
  if docker-compose ps | grep -q "\$service.*Up"; then
    echo "✓ \$service is healthy"
  else
    echo "✗ \$service is unhealthy"
    # Optional: Restart service
    # docker-compose restart \$service
  fi
done

# Check database
if docker exec ecommerce-mysql mysqladmin ping -u ecommerce_user -pyour_secure_password > /dev/null 2>&1; then
  echo "✓ Database connection is healthy"
else
  echo "✗ Database connection is unhealthy"
fi

# Check nginx
if curl -f http://localhost/health > /dev/null 2>&1; then
  echo "✓ Nginx is healthy"
else
  echo "✗ Nginx is unhealthy"
fi

echo "Health check complete."
EOF

chmod +x /home/opc/health-check.sh

# Run every 5 minutes
echo "*/5 * * * * /home/opc/health-check.sh" | crontab -
```

This DevOps manual provides comprehensive procedures for deploying, managing, and operating the AI-Powered E-Commerce Platform on Oracle Cloud Infrastructure with a microservices architecture.