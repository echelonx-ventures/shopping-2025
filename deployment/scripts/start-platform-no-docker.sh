#!/bin/bash

# EasyShop Production Startup Script
# For OCI Always Free + Hostinger Deployment
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform Production Startup"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Load environment variables
if [ -f "/home/opc/.env.production" ]; then
    export $(grep -v '^#' /home/opc/.env.production | xargs)
fi

# Configuration
LOG_DIR="/home/opc/logs"
PID_DIR="/home/opc/pids"
APP_DIR="/home/opc/easyshop"
mkdir -p "$LOG_DIR" "$PID_DIR"

# Function to get port for service
get_port_for_service() {
    local service_name=$1
    case $service_name in
        "user-service") echo "3001" ;;
        "product-service") echo "3002" ;;
        "order-service") echo "3003" ;;
        "payment-service") echo "3004" ;;
        "notification-service") echo "3005" ;;
        "admin-config-service") echo "3006" ;;
        "reviews-service") echo "3007" ;;
        "currency-service") echo "3008" ;;
        "language-service") echo "3009" ;;
        "loyalty-service") echo "3010" ;;
        "admin-seller-service") echo "3011" ;;
        "ai-service") echo "8000" ;;
        *) echo "unknown" ;;
    esac
}

# Function to start a service
start_service() {
    local service_name=$1
    local service_dir=$2
    local port=$3
    local process_type=$4  # 'node' or 'python'
    
    echo "Starting $service_name on port $port..."
    
    cd "$APP_DIR/$service_dir"
    
    if [ "$process_type" = "node" ]; then
        # Start node service with specific environment
        PORT=$port DB_HOST=$DB_HOST DB_USER=$DB_USER DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME JWT_SECRET=$JWT_SECRET NODE_ENV=production nohup node server.js > "$LOG_DIR/${service_name}.log" 2>&1 &
        local pid=$!
        echo $pid > "$PID_DIR/${service_name}.pid"
    elif [ "$process_type" = "python" ]; then
        PORT=$port DB_HOST=$DB_HOST DB_USER=$DB_USER DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME NODE_ENV=production nohup python3 app.py > "$LOG_DIR/${service_name}.log" 2>&1 &
        local pid=$!
        echo $pid > "$PID_DIR/${service_name}.pid"
    fi
    
    # Wait a moment for service to start
    sleep 3
    
    # Check if the service is running
    if kill -0 $pid 2>/dev/null; then
        echo "✓ $service_name started successfully (PID: $pid, Port: $port)"
        return 0
    else
        echo "✗ Failed to start $service_name"
        rm -f "$PID_DIR/${service_name}.pid" 2>/dev/null
        return 1
    fi
}

# Start all services
services_started=()

echo "Starting backend services..."

# Start services in the correct order
if start_service "user-service" "backend/user-service" "3001" "node"; then
    services_started+=("user-service")
else
    echo "Failed to start user-service. Exiting."
    exit 1
fi

if start_service "product-service" "backend/product-service" "3002" "node"; then
    services_started+=("product-service")
else
    echo "Failed to start product-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "order-service" "backend/order-service" "3003" "node"; then
    services_started+=("order-service")
else
    echo "Failed to start order-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "payment-service" "backend/payment-service" "3004" "node"; then
    services_started+=("payment-service")
else
    echo "Failed to start payment-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "notification-service" "backend/notification-service" "3005" "node"; then
    services_started+=("notification-service")
else
    echo "Failed to start notification-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "admin-config-service" "backend/admin-config-service" "3006" "node"; then
    services_started+=("admin-config-service")
else
    echo "Failed to start admin-config-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "reviews-service" "backend/reviews-service" "3007" "node"; then
    services_started+=("reviews-service")
else
    echo "Failed to start reviews-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "currency-service" "backend/currency-service" "3008" "node"; then
    services_started+=("currency-service")
else
    echo "Failed to start currency-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "language-service" "backend/language-service" "3009" "node"; then
    services_started+=("language-service")
else
    echo "Failed to start language-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "loyalty-service" "backend/loyalty-service" "3010" "node"; then
    services_started+=("loyalty-service")
else
    echo "Failed to start loyalty-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "admin-seller-service" "backend/admin-seller-service" "3011" "node"; then
    services_started+=("admin-seller-service")
else
    echo "Failed to start admin-seller-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

if start_service "ai-service" "backend/ai-service" "8000" "python"; then
    services_started+=("ai-service")
else
    echo "Failed to start ai-service. Stopping already started services..."
    for service in "${services_started[@]}"; do
        pid=$(cat "$PID_DIR/${service}.pid" 2>/dev/null || echo "0")
        if [ "$pid" != "0" ] && kill -0 "$pid" 2>/dev/null; then
            kill "$pid"
        fi
        rm -f "$PID_DIR/${service}.pid" 2>/dev/null
    done
    exit 1
fi

# Start Nginx if not already running
if sudo systemctl is-active --quiet nginx; then
    echo "✓ Nginx is already running"
else
    echo "Starting Nginx..."
    sudo systemctl start nginx
    sleep 3
    if sudo systemctl is-active --quiet nginx; then
        echo "✓ Nginx started successfully"
    else
        echo "✗ Failed to start Nginx"
        exit 1
    fi
fi

echo ""
echo "=========================================="
echo "All services started successfully!"
echo "Domain: https://easyshop.echelonxventures.org"
echo "API: https://api.easyshop.echelonxventures.org"
echo ""
echo "Service Status:"

for service in "${services_started[@]}"; do
    pid_file="$PID_DIR/${service}.pid"
    if [ -f "$pid_file" ]; then
        pid=$(cat "$pid_file")
        port=$(get_port_for_service "$service")
        if kill -0 "$pid" 2>/dev/null; then
            echo "✓ $service is running (PID: $pid, Port: $port)"
        else
            echo "✗ $service is NOT running (PID file exists but process not active)"
        fi
    else
        echo "✗ $service is NOT running (no PID file)"
    fi
done
echo ""
echo "To stop all services, run: ./stop-platform.sh"
echo "To check logs: tail -f $LOG_DIR/*.log"
echo "=========================================="

# Health check all services
echo ""
echo "Performing health checks..."
for service in "${services_started[@]}"; do
    port=$(get_port_for_service "$service")
    if [ "$port" != "unknown" ]; then
        if curl -f -s --connect-timeout 5 "http://localhost:$port/health" > /dev/null 2>&1; then
            echo "✓ Health check passed for $service (port $port)"
        else
            echo "✗ Health check failed for $service (port $port)"
        fi
    fi
done

echo ""
echo "EasyShop Platform startup completed! 🚀"
echo "Ready for production at: https://easyshop.echelonxventures.org"