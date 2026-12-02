# Deployment Guide for EasyShop - AI-Powered E-Commerce Platform (Continued)

## Step 6: Frontend Deployment to Hostinger

### 6.1 Build Frontend Application

On your local machine:

```bash
cd easyshop/frontend/web
npm install
npm run build
```

### 6.2 Upload Frontend to Hostinger

You can upload the contents of the `build` folder using:
1. **Hostinger File Manager** via cPanel
2. **FTP** using FileZilla or other FTP clients
3. **Git deployment** if supported

If using FTP, upload all files from the `build` folder to the `public_html` directory of your domain.

### 6.3 Configure Environment Variables for Frontend

Create a `.env.production` file in your frontend project:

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
```

## Step 7: SSL Certificate Setup

### 7.1 Obtain SSL Certificate

Use Certbot to obtain SSL certificates for your domain:

```bash
# Stop nginx temporarily
sudo systemctl stop nginx

# Obtain certificates using Certbot
sudo certbot certonly --standalone -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos

# Restart nginx
sudo systemctl start nginx
```

### 7.2 Set up Auto-Renewal for SSL

```bash
# Add to crontab for automatic renewal
sudo crontab -e

# Add the following line to crontab
0 12 * * * /usr/bin/certbot renew --quiet
```

## Step 8: Nginx Configuration

### 8.1 Configure Nginx

Copy the nginx configuration file to the correct location:

```bash
sudo cp /home/opc/easyshop/deployment/nginx/nginx.conf /etc/nginx/nginx.conf
```

### 8.2 Update Nginx Configuration to Use SSL Certificates

```bash
sudo nano /etc/nginx/nginx.conf
```

Update the SSL certificate paths in the nginx configuration:

```
ssl_certificate /etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem;
```

### 8.3 Test and Restart Nginx

```bash
# Test nginx configuration
sudo nginx -t

# Restart nginx
sudo systemctl restart nginx
```

## Step 9: Start Backend Services with PM2

### 9.1 Start All Services

```bash
# Start all services using PM2
pm2 start /home/opc/ecosystem.config.js

# Save PM2 process list to restart on boot
pm2 save

# Set PM2 to start on boot
pm2 startup
```

### 9.2 Verify Services Are Running

```bash
# Check service status
pm2 status

# Check logs
pm2 logs
```

### 9.3 Configure PM2 to Automatically Restart on Boot

```bash
# Generate startup script
pm2 startup

# Save current processes
pm2 save

# Verify it's set up correctly
pm2 list
```

## Step 10: Local Development Setup

For local development, you can run the services on your machine. Create a local setup script:

```bash
cat > /home/opc/easyshop/local-dev-setup.sh << EOF
#!/bin/bash

# EasyShop Local Development Setup Script

# Install frontend dependencies
echo "Installing frontend dependencies..."
cd /home/opc/easyshop/frontend/web
npm install

# Start frontend in development mode
echo "Starting frontend development server..."
npm start &

# Install and start backend services
cd /home/opc/easyshop/backend/user-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/product-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/order-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/payment-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/notification-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/admin-config-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/reviews-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/currency-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/language-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/loyalty-service
npm install
npm run dev &

cd /home/opc/easyshop/backend/ai-service
pip3 install -r requirements.txt
python3 app.py &

cd /home/opc/easyshop/backend/admin-seller-service
npm install
npm run dev &

echo "All services started for local development!"
echo "Frontend: http://localhost:3000"
echo "User Service: http://localhost:3001"
echo "Product Service: http://localhost:3002"
echo "Order Service: http://localhost:3003"
echo "Payment Service: http://localhost:3004"
echo "Notification Service: http://localhost:3005"
echo "Admin Config Service: http://localhost:3006"
echo "Reviews Service: http://localhost:3007"
echo "Currency Service: http://localhost:3008"
echo "Language Service: http://localhost:3009"
echo "Loyalty Service: http://localhost:3010"
echo "AI Service: http://localhost:8000"
EOF

chmod +x /home/opc/easyshop/local-dev-setup.sh
```

## Step 11: Health Checks and Monitoring

### 11.1 Create Health Check Script

```bash
cat > /home/opc/health-check.sh << EOF
#!/bin/bash

# Health Check Script for EasyShop Services

echo "Checking EasyShop services health..."

# Check each service
services=(
    "http://localhost:3001/health"
    "http://localhost:3002/health"
    "http://localhost:3003/health"
    "http://localhost:3004/health"
    "http://localhost:3005/health"
    "http://localhost:3006/health"
    "http://localhost:3007/health"
    "http://localhost:3008/health"
    "http://localhost:3009/health"
    "http://localhost:3010/health"
    "http://localhost:8000/health"
)

for service in "\${services[@]}"; do
    response=\$(curl -s -o /dev/null -w "%{http_code}" "\$service")
    if [ "\$response" -eq 200 ]; then
        echo "✅ \$(basename "\$service" | cut -d'/' -f1) is healthy (HTTP \$response)"
    else
        echo "❌ \$(basename "\$service" | cut -d'/' -f1) is unhealthy (HTTP \$response)"
    fi
done

# Check nginx
nginx_status=\$(sudo systemctl is-active nginx)
if [ "\$nginx_status" = "active" ]; then
    echo "✅ Nginx is running"
else
    echo "❌ Nginx is not running"
fi

# Check database connection
mysql -h YOUR_MYSQL_ENDPOINT -u ecommerce_user -p'your_secure_password' -e "SELECT 1;" >/dev/null 2>&1
if [ \$? -eq 0 ]; then
    echo "✅ Database connection is healthy"
else
    echo "❌ Database connection is unhealthy"
fi

echo "Health check completed at \$(date)"
EOF

chmod +x /home/opc/health-check.sh
```

### 11.2 Create Cron Job for Health Checks

```bash
# Add health check to run every 15 minutes
echo "*/15 * * * * /home/opc/health-check.sh" | sudo crontab -
```

## Step 12: Backup Strategy

### 12.1 Create Backup Script

```bash
cat > /home/opc/backup.sh << EOF
#!/bin/bash

# EasyShop Backup Script
DATE=\$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/opc/backups/\$DATE"
LOG_FILE="/home/opc/logs/backup_\$DATE.log"

# Create backup directory
mkdir -p \$BACKUP_DIR

echo "Starting backup process at \$(date)" >> \$LOG_FILE

# Backup database
echo "Backing up database..." >> \$LOG_FILE
mysqldump -h YOUR_MYSQL_ENDPOINT -u ecommerce_user -p'your_secure_password' ecommerce_platform > \$BACKUP_DIR/database_\$DATE.sql
gzip \$BACKUP_DIR/database_\$DATE.sql
echo "Database backup completed" >> \$LOG_FILE

# Backup application code
echo "Backing up application code..." >> \$LOG_FILE
tar -czf \$BACKUP_DIR/application_\$DATE.tar.gz -C /home/opc easyshop
echo "Application code backup completed" >> \$LOG_FILE

# Backup PM2 configuration
echo "Backing up PM2 configuration..." >> \$LOG_FILE
pm2 dump
cp /home/opc/.pm2/dump.pm2.json \$BACKUP_DIR/pm2_config_\$DATE.json
echo "PM2 configuration backup completed" >> \$LOG_FILE

# Clean old backups (keep last 7 days)
find /home/opc/backups -mindepth 1 -maxdepth 1 -type d -ctime +7 -exec rm -rf {} \\;
echo "Old backups cleaned" >> \$LOG_FILE

echo "Backup process completed at \$(date)" >> \$LOG_FILE
EOF

chmod +x /home/opc/backup.sh

# Schedule daily backups at 2 AM
echo "0 2 * * * /home/opc/backup.sh" | crontab -
```

## Step 13: Performance Optimization

### 13.1 MySQL Configuration

Create optimized MySQL configuration:

```bash
sudo tee /etc/my.cnf.d/optimized-mysql.cnf > /dev/null << EOF
[mysqld]
# Performance optimization for Always Free tier
innodb_buffer_pool_size = 256M
innodb_log_file_size = 64M
innodb_flush_log_at_trx_commit = 2
query_cache_type = 1
query_cache_size = 64M
max_connections = 100
table_open_cache = 400
sort_buffer_size = 2M
read_buffer_size = 1M
read_rnd_buffer_size = 256K
myisam_sort_buffer_size = 64M
thread_cache_size = 8
EOF
```

### 13.2 Redis Cache Setup (Optional for Performance)

For improved performance, you can set up Redis:

```bash
# Install Redis
sudo yum install -y redis

# Configure Redis for performance
sudo sed -i 's/bind 127.0.0.1 ::1/bind 127.0.0.1/g' /etc/redis.conf
sudo sed -i 's/# maxmemory <bytes>/maxmemory 128mb/g' /etc/redis.conf
sudo sed -i 's/# maxmemory-policy noeviction/maxmemory-policy allkeys-lru/g' /etc/redis.conf

# Start Redis
sudo systemctl enable redis
sudo systemctl start redis
```

## Step 14: Security Hardening

### 14.1 SSH Configuration

```bash
sudo nano /etc/ssh/sshd_config

# Add these lines (adjust as needed):
# PermitRootLogin no
# PasswordAuthentication no
# AllowUsers opc
# MaxAuthTries 3
# ClientAliveInterval 300
# ClientAliveCountMax 2

# Restart SSH
sudo systemctl restart sshd
```

### 14.2 Firewall Configuration

```bash
# Configure firewall to allow only necessary ports
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --permanent --add-port=3001-3010/tcp
sudo firewall-cmd --permanent --add-port=8000/tcp
sudo firewall-cmd --reload
```

## Step 15: Testing the Live System

### 15.1 API Health Check

Visit the following URLs to verify all services are responding:
- `https://api.easyshop.echelonxventures.org/health`
- `https://easyshop.echelonxventures.org/` (frontend should load)
- Individual service health checks at their respective endpoints

### 15.2 End-to-End Testing

Perform the following tests:
1. User registration and login
2. Product browsing and search
3. Cart functionality and checkout
4. Payment processing (with test cards)
5. Order placement and tracking
6. Reviews and ratings
7. Language switching
8. Currency conversion
9. Loyalty points earning and redemption
10. Admin functions and seller portal

## Troubleshooting Common Issues

### 1. Service Not Starting
Check logs with: `pm2 logs <service-name>`

### 2. Database Connection Issues
Verify MySQL endpoint, credentials, and firewall rules

### 3. SSL Certificate Issues
Check certificate files and nginx configuration

### 4. Frontend Not Loading
Verify nginx proxy configuration and CORS settings

### 5. API Calls Failing
Check firewall rules and service endpoints

## Maintenance Tasks

### 1. Regular Updates
```bash
# Update system
sudo yum update -y

# Update Node.js packages
cd /path/to/service && npm update

# Update Python packages
pip3 install --upgrade -r requirements.txt
```

### 2. Log Rotation
Configure log rotation in `/etc/logrotate.d/easyshop`:

```
/home/opc/logs/*.log {
    daily
    rotate 7
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

## Going Live

Once you've completed the installation and verified all functionality, your EasyShop platform will be live at:
- **Website**: `https://easyshop.echelonxventures.org`
- **API**: `https://api.easyshop.echelonxventures.org`
- **Admin Panel**: `https://easyshop.echelonxventures.org/admin`
- **Seller Portal**: `https://easyshop.echelonxventures.org/seller`

The platform is now fully operational using Oracle Cloud Infrastructure (Always Free Tier) for backend services and database, with frontend hosted on Hostinger using the domain `easyshop.echelonxventures.org`.

## Scaling Considerations

For increased traffic, consider:
1. Upgrading OCI instance to higher tier
2. Using Redis for caching
3. Implementing read replicas for database
4. CDN for static assets
5. Horizontal scaling with multiple service instances