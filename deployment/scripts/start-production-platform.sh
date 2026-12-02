#!/bin/bash

# EasyShop Production Platform Startup Script
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform Production Startup"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Verify all required services are installed
required_commands=("node" "npm" "pm2" "mysql" "nginx" "certbot")
missing_commands=()

for cmd in "${required_commands[@]}"; do
    if ! command -v $cmd &> /dev/null; then
        missing_commands+=("$cmd")
    fi
done

if [ ${#missing_commands[@]} -ne 0 ]; then
    echo "❌ Missing required commands: ${missing_commands[*]}"
    echo "Please install the missing dependencies before proceeding."
    exit 1
fi

echo "✓ All required commands are available"

# Set up environment variables
if [ -f "/home/opc/.env.production" ]; then
    source /home/opc/.env.production
    echo "✓ Loaded production environment variables"
else
    echo "❌ Environment file /home/opc/.env.production not found"
    echo "Please create the environment file first."
    exit 1
fi

# Verify database connectivity
echo "Testing database connectivity..."
if mysqladmin ping -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" >/dev/null 2>&1; then
    echo "✓ Database connection successful"
else
    echo "❌ Database connection failed"
    echo "  Host: $DB_HOST"
    echo "  User: $DB_USER"
    echo "  Database: $DB_NAME"
    exit 1
fi

# Create logs directory
mkdir -p /home/opc/logs
echo "✓ Logs directory created"

# Check if all services exist
services_check=0
for service_dir in /home/opc/easyshop/backend/*/; do
    if [ -d "$service_dir" ]; then
        service_name=$(basename $service_dir)
        if [ -f "$service_dir/package.json" ] || [ -f "$service_dir/requirements.txt" ]; then
            echo "✓ Found $service_name service"
            ((services_check++))
        fi
    fi
done

if [ $services_check -lt 10 ]; then
    echo "❌ Not all services found. Expected at least 10 backend services."
    exit 1
fi

echo "✓ All backend services found"

# Check nginx configuration
echo "Testing Nginx configuration..."
sudo nginx -t
if [ $? -ne 0 ]; then
    echo "❌ Nginx configuration test failed"
    exit 1
else
    echo "✓ Nginx configuration is valid"
fi

# Start Nginx
echo "Starting Nginx..."
sudo systemctl start nginx
sudo systemctl enable nginx

if sudo systemctl is-active --quiet nginx; then
    echo "✓ Nginx started successfully"
else
    echo "❌ Failed to start Nginx"
    exit 1
fi

# Start all backend services with PM2
echo "Starting backend services with PM2..."

if [ -f "/home/opc/ecosystem.production.config.js" ]; then
    pm2 start /home/opc/ecosystem.production.config.js
    
    # Wait for services to start
    sleep 5
    
    # Check if services are running
    active_services=$(pm2 jlist | jq -r '.[].name' 2>/dev/null | wc -l || echo 0)
    
    if [ "$active_services" -ge 10 ]; then
        echo "✓ $active_services backend services started successfully"
    else
        echo "⚠ Only $active_services services started (expected 10+)"
    fi
    
    # Save PM2 configuration
    pm2 save
    
    # Set up PM2 to start on boot
    sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc
    pm2 startup
    
    echo "✓ PM2 configuration saved and startup enabled"
else
    echo "❌ PM2 ecosystem configuration file not found"
    exit 1
fi

# Show service status
echo ""
echo "=== Service Status ==="
pm2 status

# Verify service health
echo ""
echo "=== Verifying Service Health ==="

# Check if API gateway is accessible
if curl -f -s --connect-timeout 10 "https://api.easyshop.echelonxventures.org/health" > /dev/null 2>&1; then
    echo "✓ API Gateway is accessible"
else
    echo "⚠ API Gateway may not be accessible yet"
    echo "  This might be due to DNS propagation or SSL certificate setup"
fi

# Check if main site is accessible
if curl -f -s --connect-timeout 10 "https://easyshop.echelonxventures.org/health" > /dev/null 2>&1; then
    echo "✓ Main website is accessible"
else
    echo "⚠ Main website may not be accessible yet"
    echo "  This is expected when frontend is hosted on Hostinger"
fi

echo ""
echo "=========================================="
echo "PLATFORM STARTUP COMPLETED SUCCESSFULLY!"
echo "=========================================="
echo "Domain: https://easyshop.echelonxventures.org"
echo "API Gateway: https://api.easyshop.echelonxventures.org"
echo "Admin Portal: https://admin.easyshop.echelonxventures.org"
echo ""
echo "Services running under PM2:"
pm2 list
echo ""
echo "To view logs: pm2 logs"
echo "To restart services: pm2 restart all"
echo "To stop services: pm2 stop all"
echo "To check status: pm2 status"
echo "=========================================="

# Check SSL certificate status
echo ""
echo "=== SSL Certificate Status ==="
if [ -f "/etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem" ]; then
    echo "✓ SSL certificates are properly installed"
    
    # Get expiration date
    EXPIRY_DATE=$(sudo certbot certificates | grep "Expiry Date:" | awk '{print $3, $4, $5}')
    echo "Certificate expires: $EXPIRY_DATE"
else
    echo "⚠ SSL certificates are not yet installed or configured"
    echo "Run the SSL setup script once DNS propagation is complete:"
    echo "  bash /home/opc/easyshop/deployment/scripts/ssl-setup.sh"
fi