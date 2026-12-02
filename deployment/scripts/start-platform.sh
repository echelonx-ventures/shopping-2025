#!/bin/bash

# EasyShop Startup Script for OCI Always Free + Hostinger
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "===================================="
echo "EasyShop Platform Startup Script"
echo "Domain: easyshop.echelonxventures.org"
echo "===================================="

# Load environment variables
if [ -f /home/opc/.env.production ]; then
    export $(grep -v '^#' /home/opc/.env.production | xargs)
fi

# Configuration
LOG_DIR="/home/opc/logs"
PID_DIR="/home/opc/pids"
mkdir -p "$LOG_DIR" "$PID_DIR"

# Function to start a service
start_service() {
    local service_name=$1
    local service_dir=$2
    local port=$3
    local process_type=$4  # 'node' or 'python'
    
    echo "Starting $service_name on port $port..."
    
    cd "/home/opc/easyshop/$service_dir"
    
    if [ "$process_type" = "node" ]; then
        # Start node service with specific environment
        nohup node server.js > "$LOG_DIR/${service_name}.log" 2>&1 &
        echo $! > "$PID_DIR/${service_name}.pid"
    elif [ "$process_type" = "python" ]; then
        nohup python3 app.py > "$LOG_DIR/${service_name}.log" 2>&1 &
        echo $! > "$PID_DIR/${service_name}.pid"
    fi
    
    # Wait a moment for service to start
    sleep 3
    
    # Check if service started successfully
    if kill -0 $(cat "$PID_DIR/${service_name}.pid" 2>/dev/null) 2>/dev/null; then
        echo "✓ $service_name started successfully (PID: $(cat $PID_DIR/${service_name}.pid))"
        return 0
    else
        echo "✗ Failed to start $service_name"
        return 1
    fi
}

# Start all services sequentially
services_started=()

echo "Starting backend services..."
services_to_start=(
    "user-service:backend/user-service:3001:node"
    "product-service:backend/product-service:3002:node"
    "order-service:backend/order-service:3003:node"
    "payment-service:backend/payment-service:3004:node"
    "notification-service:backend/notification-service:3005:node"
    "admin-config-service:backend/admin-config-service:3006:node"
    "reviews-service:backend/reviews-service:3007:node"
    "currency-service:backend/currency-service:3008:node"
    "language-service:backend/language-service:3009:node"
    "loyalty-service:backend/loyalty-service:3010:node"
    "admin-seller-service:backend/admin-seller-service:3011:node"
    "ai-service:backend/ai-service:8000:python"
)

for service_config in "${services_to_start[@]}"; do
    IFS=':' read -r service_name service_dir port process_type <<< "$service_config"
    
    if start_service "$service_name" "$service_dir" "$port" "$process_type"; then
        services_started+=("$service_name")
    else
        echo "Failed to start $service_name. Stopping already started services..."
        
        # Stop already started services
        for started_service in "${services_started[@]}"; do
            echo "Stopping $started_service..."
            PID=$(cat "$PID_DIR/${started_service}.pid" 2>/dev/null || echo "")
            if [ -n "$PID" ]; then
                kill "$PID" 2>/dev/null || true
                rm -f "$PID_DIR/${started_service}.pid"
            fi
        done
        
        exit 1
    fi
done

# Start Nginx if not already running
if sudo systemctl is-active --quiet nginx; then
    echo "✓ Nginx is already running"
else
    echo "Starting Nginx..."
    sudo systemctl start nginx
    sleep 2
    if sudo systemctl is-active --quiet nginx; then
        echo "✓ Nginx started successfully"
    else
        echo "✗ Failed to start Nginx"
        exit 1
    fi
fi

echo ""
echo "===================================="
echo "All services started successfully!"
echo "Domain: https://easyshop.echelonxventures.org"
echo "API: https://api.easyshop.echelonxventures.org"
echo ""
echo "Service Status:"
for service_name in "${services_started[@]}"; do
    if [ -f "$PID_DIR/${service_name}.pid" ] && kill -0 $(cat "$PID_DIR/${service_name}.pid" 2>/dev/null) 2>/dev/null; then
        echo "✓ $service_name is running (PID: $(cat $PID_DIR/${service_name}.pid))"
    else
        echo "✗ $service_name is NOT running"
    fi
done
echo ""
echo "To stop all services, run: ./stop-platform.sh"
echo "To restart, run: ./restart-platform.sh"
echo "To check logs: tail -f logs/*.log"
echo "===================================="

# Health check all services
echo ""
echo "Performing health checks..."
for service_config in "${services_to_start[@]}"; do
    IFS=':' read -r service_name service_dir port process_type <<< "$service_config"
    
    if curl -f -s --connect-timeout 5 "http://localhost:$port/health" > /dev/null 2>&1; then
        echo "✓ Health check passed for $service_name (port $port)"
    else
        echo "✗ Health check failed for $service_name (port $port)"
    fi
done

echo ""
echo "Platform startup completed! 🚀"