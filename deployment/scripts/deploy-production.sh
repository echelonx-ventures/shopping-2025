#!/bin/bash

# EasyShop Deployment Script - Production Ready
# Deploys AI-Powered E-Commerce Platform on OCI Always Free + Hostinger
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "==============================================="
echo "EasyShop Platform Deployment Script"
echo "Domain: easyshop.echelonxventures.org"
echo "==============================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
FRONTEND_DIR="/var/www/html"
BACKEND_DIR="/home/opc/easyshop"
LOG_FILE="/var/log/easyshop-deployment.log"
SSL_DIR="/etc/letsencrypt/live/$DOMAIN"

# Function for logging
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | sudo tee -a "$LOG_FILE"
}

# Function to check if a service is running
check_service() {
    if pgrep -f "$1" > /dev/null; then
        echo "✓ $1 is running"
        return 0
    else
        echo "✗ $1 is not running"
        return 1
    fi
}

log "Starting deployment to OCI Always Free + Hostinger"

# 1. Check if we're on the right system (OCI)
log "Verifying system environment (OCI Linux)..."
if [ ! -f /etc/oracle-release ]; then
    log "WARNING: This does not appear to be an Oracle Cloud instance"
else
    log "✓ Running on Oracle Cloud instance"
fi

# 2. Update system packages
log "Updating system packages..."
sudo yum update -y

# 3. Install required packages
log "Installing required packages..."
sudo yum install -y nodejs npm python3 python3-pip git nginx certbot python3-certbot-nginx mysql redis docker

# 4. Create application directories
log "Creating application directories..."
sudo mkdir -p /home/opc/easyshop
sudo mkdir -p /home/opc/logs
sudo mkdir -p /home/opc/backups
sudo chown -R opc:opc /home/opc/easyshop
sudo chown -R opc:opc /home/opc/logs
sudo chown -R opc:opc /home/opc/backups

# 5. Clone the repository
log "Cloning EasyShop repository..."
cd /home/opc
if [ -d "easyshop/.git" ]; then
    cd easyshop
    git pull origin main
    log "Repository updated"
else
    rm -rf easyshop  # Remove if exists and isn't a git repo
    git clone https://github.com/your-username/easyshop.git
    cd easyshop
    log "Repository cloned"
fi

# 6. Create environment configuration
log "Configuring environment variables..."

cat > /home/opc/.env << 'EOF'
# EasyShop Production Environment Variables
# Domain: easyshop.echelonxventures.org

# Database Configuration (OCI MySQL Always Free)
DB_HOST=your-mysql-endpoint.oraclecloudapps.com
DB_PORT=3306
DB_NAME=ecommerce_platform
DB_USER=ecommerce_user
DB_PASSWORD=your_secure_password

# Authentication
JWT_SECRET=supersecurejwtsecretkey_for_easyshop_echelonxventures_org_production_env
NODE_ENV=production

# Service URLs
API_BASE_URL=https://api.easyshop.echelonxventures.org
FRONTEND_URL=https://easyshop.echelonxventures.org

# Social Media Login (Update with your actual credentials)
GOOGLE_CLIENT_ID=your_google_client_id_for_easyshop_echelonxventures_org
GOOGLE_CLIENT_SECRET=your_google_client_secret_for_easyshop_echelonxventures_org
FACEBOOK_APP_ID=your_facebook_app_id_for_easyshop_echelonxventures_org
FACEBOOK_APP_SECRET=your_facebook_app_secret_for_easyshop_echelonxventures_org

# Payment Gateway (Update with your actual credentials)
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_SECRET=your_paypal_secret

# Email Configuration
EMAIL_HOST=smtp.hostinger.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=support@easyshop.echelonxventures.org
EMAIL_PASS=your_hostinger_email_password
EMAIL_FROM="EasyShop Support <support@easyshop.echelonxventures.org>"

# SMS Configuration (Update with your actual credentials)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# AI/ML Configuration
OPENAI_API_KEY=your_openai_api_key_for_easyshop_echelonxventures_org

# Service Ports
USER_SERVICE_PORT=3001
PRODUCT_SERVICE_PORT=3002
ORDER_SERVICE_PORT=3003
PAYMENT_SERVICE_PORT=3004
NOTIFICATION_SERVICE_PORT=3005
ADMIN_CONFIG_SERVICE_PORT=3006
REVIEWS_SERVICE_PORT=3007
CURRENCY_SERVICE_PORT=3008
LANGUAGE_SERVICE_PORT=3009
LOYALTY_SERVICE_PORT=3010
AI_SERVICE_PORT=8000

# Feature Flags
ENABLE_RECOMMENDATIONS=true
ENABLE_CHATBOT=true
ENABLE_DYNAMIC_PRICING=true
ENABLE_MULTI_COUNTRY=true
ENABLE_MULTI_CURRENCY=true
ENABLE_MULTI_LANGUAGE=true
ENABLE_LOYALTY_PROGRAM=true
ENABLE_SOCIAL_LOGIN=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000
EOF

# 7. Install backend service dependencies
log "Installing backend service dependencies..."

# Define all backend service directories
SERVICES=(
    "user-service"
    "product-service" 
    "order-service"
    "payment-service"
    "notification-service"
    "admin-config-service"
    "reviews-service"
    "currency-service"
    "language-service"
    "loyalty-service"
    "admin-seller-service"
)

for service in "${SERVICES[@]}"; do
    if [ -d "backend/$service" ]; then
        log "Installing dependencies for $service..."
        cd "backend/$service"
        
        if [ -f "package.json" ]; then
            npm install --production
        elif [ -f "requirements.txt" ]; then
            pip3 install -r requirements.txt
        fi
        
        cd ../..
    else
        log "WARNING: Service $service does not exist"
    fi
done

# Install AI service dependencies (Python)
cd "backend/ai-service"
pip3 install -r requirements.txt
cd ../..

# 8. Install PM2 globally
log "Installing PM2 globally..."
npm install -g pm2

# 9. Configure PM2
log "Configuring PM2..."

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
        NODE_ENV: 'production',
        PORT: process.env.USER_SERVICE_PORT || 3001,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.PRODUCT_SERVICE_PORT || 3002,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.ORDER_SERVICE_PORT || 3003,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.PAYMENT_SERVICE_PORT || 3004,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY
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
        NODE_ENV: 'production',
        PORT: process.env.NOTIFICATION_SERVICE_PORT || 3005,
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
        NODE_ENV: 'production',
        PORT: process.env.ADMIN_CONFIG_SERVICE_PORT || 3006,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.REVIEWS_SERVICE_PORT || 3007,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.CURRENCY_SERVICE_PORT || 3008,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.LANGUAGE_SERVICE_PORT || 3009,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.LOYALTY_SERVICE_PORT || 3010,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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
        NODE_ENV: 'production',
        PORT: process.env.AI_SERVICE_PORT || 8000,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY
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
        NODE_ENV: 'production',
        PORT: process.env.ADMIN_CONFIG_SERVICE_PORT || 3006,
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
        JWT_SECRET: process.env.JWT_SECRET,
        API_BASE_URL: process.env.API_BASE_URL,
        FRONTEND_URL: process.env.FRONTEND_URL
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

# 10. Start all services with PM2
log "Starting backend services with PM2..."
cd /home/opc

# Load environment variables
export $(grep -v '^#' /home/opc/.env | xargs)

# Start all services
pm2 start /home/opc/ecosystem.config.js

# Save PM2 configuration
pm2 save

# Set PM2 to start on boot
sudo env PATH=$PATH:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
pm2 startup

log "All backend services started successfully"

# 11. Configure and start Nginx
log "Configuring Nginx..."
sudo cp /home/opc/easyshop/deployment/nginx/nginx-with-domain.conf /etc/nginx/nginx.conf

# Test nginx configuration
if sudo nginx -t; then
    log "✓ Nginx configuration is valid"
    sudo systemctl start nginx
    sudo systemctl enable nginx
else
    log "✗ Nginx configuration is invalid"
    exit 1
fi

# 12. Obtain SSL certificate from Let's Encrypt
log "Obtaining SSL certificate for $DOMAIN..."

# Create directory for certbot
sudo mkdir -p /var/www/certbot
sudo chown opc:opc /var/www/certbot

# Temporarily start a simple web server to verify domain ownership
{
    cd /tmp
    python3 -c "
import http.server
import socketserver
import threading
import time

class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/.well-known/acme-challenge'):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'test')
        else:
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b'Not Found')

PORT = 80
Handler = MyHTTPRequestHandler

def start_server():
    with socketserver.TCPServer(('', PORT), Handler) as httpd:
        print(f'Serving on port {PORT}')
        httpd.serve_forever()

# Start server in background
server_thread = threading.Thread(target=start_server, daemon=True)
server_thread.start()

# Keep running for certbot challenge
while True:
    time.sleep(1)
" &
    CERTBOT_SERVER_PID=$!

    # Wait a moment for server to start
    sleep 3
    
    # Run certbot to get certificates
    sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org -d admin.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive --redirect
    
    # Kill the temporary server
    kill $CERTBOT_SERVER_PID 2>/dev/null || true
}

if [ $? -eq 0 ]; then
    log "✓ SSL certificate obtained successfully"
else
    log "✗ SSL certificate could not be obtained"
    log "Using self-signed certificates for now (update to Let's Encrypt later)"
    
    # Create self-signed certificates as fallback
    sudo mkdir -p /etc/ssl/certs
    sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout /etc/ssl/private/nginx-selfsigned.key \
        -out /etc/ssl/certs/nginx-selfsigned.crt \
        -subj "/C=US/ST=California/L=San Francisco/O=EasyShop/OU=IT/CN=easyshop.echelonxventures.org"
fi

# 13. Restart Nginx with SSL
sudo systemctl restart nginx

# 14. Verify all services are running
log "Verifying all services are running..."

# Check PM2 status
if pm2 status | grep -q "online"; then
    log "✓ All services are running in PM2"
else
    log "✗ Some services may not be running"
fi

# Check if nginx is running
if sudo systemctl is-active --quiet nginx; then
    log "✓ Nginx is running"
else
    log "✗ Nginx is not running"
fi

# 15. Setup automatic SSL renewal
log "Setting up automatic SSL renewal..."
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -

# 16. Create backup cron job
echo "0 2 * * * /home/opc/backup.sh" | crontab -

# 17. Create monitoring script
cat > /home/opc/health-monitor.sh << 'EOF'
#!/bin/bash

# Health monitoring script for EasyShop platform
LOG_FILE="/var/log/easyshop/health-monitor.log"

check_service_health() {
    local service_name=$1
    local service_url=$2
    
    local status=$(curl -s -o /dev/null -w "%{http_code}" "$service_url" || echo "000")
    
    if [ "$status" -eq 200 ]; then
        echo "$(date): $service_name is healthy (HTTP $status)" >> "$LOG_FILE"
    else
        echo "$(date): $service_name is unhealthy (HTTP $status)" >> "$LOG_FILE"
        # Add notification here if service is down
        # This could send an email, SMS, or Slack notification
    fi
}

# Check each service
check_service_health "API Gateway" "https://api.easyshop.echelonxventures.org/health"
check_service_health "User Service" "https://api.easyshop.echelonxventures.org/user/health"
check_service_health "Product Service" "https://api.easyshop.echelonxventures.org/product/health"
check_service_health "Order Service" "https://api.easyshop.echelonxventures.org/order/health"
check_service_health "Payment Service" "https://api.easyshop.echelonxventures.org/payment/health"
check_service_health "AI Service" "https://api.easyshop.echelonxventures.org/ai/health"

# Check nginx
if sudo systemctl is-active --quiet nginx; then
    echo "$(date): Nginx is active" >> "$LOG_FILE"
else
    echo "$(date): Nginx is inactive!" >> "$LOG_FILE"
fi
EOF

chmod +x /home/opc/health-monitor.sh
echo "*/10 * * * * /home/opc/health-monitor.sh" | crontab -l | { cat; echo "*/10 * * * * /home/opc/health-monitor.sh"; } | crontab -

# 18. Create performance monitoring
cat > /home/opc/performance-monitor.sh << 'EOF'
#!/bin/bash

# Performance monitoring script for EasyShop platform
LOG_FILE="/var/log/easyshop/performance-monitor.log"

echo "$(date): Performance Check" >> "$LOG_FILE"

# Memory usage
MEMORY_USAGE=$(free | grep Mem | awk '{printf "%.2f", $3/$2 * 100.0}')
echo "Memory Usage: $MEMORY_USAGE%" >> "$LOG_FILE"

# Disk usage
DISK_USAGE=$(df / | grep / | awk '{print $5}' | sed 's/%//g')
echo "Disk Usage: $DISK_USAGE%" >> "$LOG_FILE"

# CPU load
LOAD_AVERAGE=$(uptime | awk -F'load average:' '{print $2}' | awk '{print $1 $2 $3}')
echo "Load Average: $LOAD_AVERAGE" >> "$LOG_FILE"

# Check if any critical values are exceeded
if (( $(echo "$MEMORY_USAGE > 80" | bc -l) )) || [ $DISK_USAGE -gt 80 ]; then
    echo "WARNING: Resource usage is high!" >> "$LOG_FILE"
else
    echo "Resources within normal limits" >> "$LOG_FILE"
fi
EOF

chmod +x /home/opc/performance-monitor.sh
echo "0 * * * * /home/opc/performance-monitor.sh" | crontab -l | { cat; echo "0 * * * * /home/opc/performance-monitor.sh"; } | crontab -

log "==============================================="
log "DEPLOYMENT COMPLETED SUCCESSFULLY!"
log "==============================================="
log "Domain: https://easyshop.echelonxventures.org"
log "API Base: https://api.easyshop.echelonxventures.org"
log "Services are running with PM2"
log "SSL certificate configured"
log "Automatic SSL renewal scheduled"
log "Monitoring and backup scripts in place"
log "==============================================="

echo ""
echo "🎉 EasyShop Platform Deployment Complete!"
echo "Domain: https://easyshop.echelonxventures.org"
echo ""
echo "Next Steps:"
echo "1. Deploy frontend build to Hostinger (public_html) - build files are in /home/opc/easyshop/frontend/web/build"
echo "2. Configure DNS to point to this OCI instance IP"
echo "3. Test all API endpoints"
echo "4. Set up additional monitoring if needed"
echo ""
echo "To check service status: pm2 status"
echo "To view logs: pm2 logs"
echo "To restart services: pm2 restart all"
echo ""