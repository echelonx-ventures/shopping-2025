#!/bin/bash

# EasyShop Platform - Native Startup Script
# This script starts all services directly on the host without Docker
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform Native Startup Script"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
export DB_HOST=your-mysql-endpoint.oraclecloudapps.com
export DB_USER=ecommerce_user
export DB_PASSWORD=your_secure_password
export DB_NAME=ecommerce_platform
export JWT_SECRET=very_long_and_secure_jwt_secret_key_for_easyshop_echelonxventure_org_production
export NODE_ENV=production
export API_BASE_URL=https://api.easyshop.echelonxventures.org
export FRONTEND_URL=https://easyshop.echelonxventures.org

# Create logs directory
mkdir -p /home/opc/easyshop-logs

# Function to start a service
start_service() {
    local service_name=$1
    local port=$2
    local service_path=$3
    local script_name=$4

    echo "Starting $service_name on port $port..."
    
    # Set environment variables for this service
    export PORT=$port
    
    cd "/home/opc/easyshop/$service_path"
    
    # Install dependencies if not already installed
    if [ ! -d "node_modules" ] && [ -f "package.json" ]; then
        echo "Installing dependencies for $service_name..."
        npm install --production
    elif [ ! -f "requirements-installed.txt" ] && [ -f "requirements.txt" ]; then
        echo "Installing Python dependencies for $service_name..."
        pip3 install -r requirements.txt
        touch requirements-installed.txt
    fi
    
    # Start the service using PM2
    pm2 start "$script_name" \
        --name "$service_name" \
        --cwd "/home/opc/easyshop/$service_path" \
        --error "/home/opc/easyshop-logs/${service_name}-error.log" \
        --output "/home/opc/easyshop-logs/${service_name}-out.log" \
        --log "/home/opc/easyshop-logs/${service_name}-combined.log" \
        --env "production" \
        --time
    
    if [ $? -eq 0 ]; then
        echo "✓ $service_name started successfully"
    else
        echo "✗ Failed to start $service_name"
    fi
}

# Start all backend services
echo "Starting backend services..."

start_service "user-service" "3001" "backend/user-service" "server.js"
start_service "product-service" "3002" "backend/product-service" "server.js"
start_service "order-service" "3003" "backend/order-service" "server.js"
start_service "payment-service" "3004" "backend/payment-service" "server.js"
start_service "notification-service" "3005" "backend/notification-service" "server.js"
start_service "admin-config-service" "3006" "backend/admin-config-service" "server.js"
start_service "reviews-service" "3007" "backend/reviews-service" "server.js"
start_service "currency-service" "3008" "backend/currency-service" "server.js"
start_service "language-service" "3009" "backend/language-service" "server.js"
start_service "loyalty-service" "3010" "backend/loyalty-service" "server.js"
start_service "admin-seller-service" "3011" "backend/admin-seller-service" "server.js"
start_service "ai-service" "8000" "backend/ai-service" "app.py"

# Wait a moment for services to initialize
echo "Waiting for services to initialize..."
sleep 10

# Verify all services are running
echo "Verifying services are running..."
pm2 status

# Save PM2 configuration so services restart on boot
echo "Saving PM2 configuration..."
pm2 save

# Set up PM2 to start on system boot
echo "Setting up PM2 startup script..."
sudo env PATH=$PATH:/usr/bin:/home/opc/.nvm/versions/node/$(node -v | cut -d'v' -f2)/bin pm2 startup -u opc --hp /home/opc

echo "=========================================="
echo "All EasyShop services started!"
echo "Domain: easyshop.echelonxventures.org"
echo "API Subdomain: api.easyshop.echelonxventures.org"
echo ""
echo "Service Status:"
pm2 list
echo ""
echo "View logs: pm2 logs"
echo "Stop all services: pm2 stop all"
echo "Restart all services: pm2 restart all"
echo "=========================================="