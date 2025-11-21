#!/bin/bash

# EasyShop Platform Stop Script
# Stops all services for the EasyShop e-commerce platform

echo "=========================================="
echo "EasyShop Platform Shutdown"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
PID_DIR="/home/opc/pids"
LOG_DIR="/home/opc/logs"

if [ ! -d "$PID_DIR" ]; then
    echo "PID directory does not exist. Services may not be running."
    exit 0
fi

# Service list
services=(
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
    "ai-service"
)

# Stop each service
for service in "${services[@]}"; do
    pid_file="$PID_DIR/${service}.pid"
    
    if [ -f "$pid_file" ]; then
        pid=$(cat "$pid_file")
        if kill -0 "$pid" 2>/dev/null; then
            echo "Stopping $service (PID: $pid)..."
            kill "$pid"
            
            # Wait for graceful shutdown
            sleep 5
            
            # Force kill if still running
            if kill -0 "$pid" 2>/dev/null; then
                echo "Force stopping $service..."
                kill -9 "$pid"
            fi
            
            echo "✓ $service stopped"
        else
            echo "$service PID file exists but process not running"
        fi
        
        rm -f "$pid_file"
    else
        echo "$service is not running (no PID file)"
    fi
done

# Check nginx status
if sudo systemctl is-active --quiet nginx; then
    echo "Nginx is running, but not managed by this script"
    echo "To restart nginx: sudo systemctl restart nginx"
else
    echo "Nginx is not running"
fi

echo ""
echo "EasyShop Platform shutdown completed!"
echo "All services stopped."
echo "=========================================="