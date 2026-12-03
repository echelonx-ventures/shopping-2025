#!/bin/bash

# EasyShop Platform Health Check & Verification Script
# Validates that all components are properly configured for easyshop.echelonxventures.org

echo "============================================="
echo "EasyShop Platform Health Check & Verification"
echo "Domain: easyshop.echelonxventures.org"
echo "============================================="

# Configuration
API_BASE_URL="https://api.easyshop.echelonxventures.org"
FRONTEND_URL="https://easyshop.echelonxventures.org"
SERVICES=("user" "product" "order" "payment" "notification" "config" "reviews" "currency" "language" "loyalty" "admin")
BACKEND_PORTS=(3001 3002 3003 3004 3005 3006 3007 3008 3009 3010 3011 8000)
LOG_DIR="/home/opc/logs"
ENV_FILE="/home/opc/.env.production"

# Result counters
PASS_COUNT=0
FAIL_COUNT=0
TOTAL_CHECKS=0

# Logging function
log_result() {
    local status=$1
    local message=$2
    
    if [ "$status" = "PASS" ]; then
        echo "✓ $message"
        ((PASS_COUNT++))
    else
        echo "✗ $message"
        ((FAIL_COUNT++))
    fi
    ((TOTAL_CHECKS++))
}

# Check 1: Environment file exists and is properly configured
if [ -f "$ENV_FILE" ]; then
    log_result "PASS" "Environment file found at $ENV_FILE"
else
    log_result "FAIL" "Environment file not found at $ENV_FILE"
fi

# Check 2: Environment variables are loaded
if [ -n "${DB_HOST:-}" ]; then
    log_result "PASS" "Database configuration loaded"
else
    log_result "FAIL" "Database configuration missing"
fi

# Check 3: Backend services are running (via PM2 or via checking ports)
echo "Checking backend service status..."
for port in "${BACKEND_PORTS[@]}"; do
    if nc -z localhost $port; then
        log_result "PASS" "Service running on port $port"
    else
        log_result "FAIL" "Service NOT running on port $port"
    fi
done

# Check 4: PM2 status
if command -v pm2 &> /dev/null; then
    if pm2 status | grep -q "online"; then
        log_result "PASS" "PM2 is running and managing services"
    else
        log_result "FAIL" "PM2 reports no online services"
    fi
else
    log_result "FAIL" "PM2 is not installed"
fi

# Check 5: Nginx is running
if sudo systemctl is-active --quiet nginx; then
    log_result "PASS" "Nginx reverse proxy is running"
else
    log_result "FAIL" "Nginx reverse proxy is NOT running"
fi

# Check 6: API endpoints are responsive
echo "Checking API endpoint responsiveness..."
if curl -f -s --connect-timeout 10 "$API_BASE_URL/health" > /dev/null 2>&1; then
    log_result "PASS" "API Gateway is responsive at $API_BASE_URL/health"
else
    log_result "FAIL" "API Gateway is NOT responsive at $API_BASE_URL/health"
fi

# Check 7: Database connectivity
if mysql -h "${DB_HOST:-localhost}" -u "${DB_USER:-ecommerce_user}" -p"${DB_PASSWORD:-}" -e "SELECT 1;" "${DB_NAME:-ecommerce_platform}" > /dev/null 2>&1; then
    log_result "PASS" "Database connection is successful"
else
    log_result "FAIL" "Database connection failed"
fi

# Check 8: SSL certificate exists
if [ -f "/etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem" ] && [ -f "/etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem" ]; then
    log_result "PASS" "SSL certificates are properly configured"
else
    log_result "FAIL" "SSL certificates not found at expected location"
fi

# Check 9: All required directories exist
DIRECTORIES=("/home/opc/easyshop" "/home/opc/logs" "/home/opc/pids" "/home/opc/backups")
for dir in "${DIRECTORIES[@]}"; do
    if [ -d "$dir" ]; then
        log_result "PASS" "Directory exists: $dir"
    else
        log_result "FAIL" "Directory missing: $dir"
    fi
done

# Check 10: All backend service directories exist
BACKEND_SERVICES=("user-service" "product-service" "order-service" "payment-service" "notification-service" "admin-config-service" "reviews-service" "currency-service" "language-service" "loyalty-service" "ai-service" "admin-seller-service")
for service_dir in "${BACKEND_SERVICES[@]}"; do
    if [ -d "/home/opc/easyshop/backend/$service_dir" ]; then
        log_result "PASS" "Backend service directory exists: $service_dir"
    else
        log_result "FAIL" "Backend service directory missing: $service_dir"
    fi
done

# Check 11: Frontend build directory exists (for Hostinger deployment)
if [ -d "/home/opc/easyshop/frontend/web/build" ]; then
    log_result "PASS" "Frontend build directory exists for Hostinger deployment"
else
    log_result "FAIL" "Frontend build directory missing. Run: cd frontend/web && npm run build"
fi

# Check 12: API files exist with domain reference
if grep -r "easyshop.echelonxventures.org" /home/opc/easyshop/backend/ > /dev/null 2>&1; then
    log_result "PASS" "API services contain domain reference 'easyshop.echelonxventures.org'"
else
    log_result "FAIL" "API services may not contain proper domain references"
fi

# Check 13: Log files exist and are writable
if [ -d "$LOG_DIR" ]; then
    if touch "$LOG_DIR/test-permissions.log" 2>/dev/null; then
        rm -f "$LOG_DIR/test-permissions.log"
        log_result "PASS" "Logs directory is writable"
    else
        log_result "FAIL" "Logs directory is not writable"
    fi
else
    log_result "FAIL" "Logs directory does not exist"
fi

# Check 14: Configuration tables exist in database
if mysql -h "${DB_HOST:-localhost}" -u "${DB_USER:-ecommerce_user}" -p"${DB_PASSWORD:-}" -D "${DB_NAME:-ecommerce_platform}" -e "SHOW TABLES LIKE 'system_config';" | grep -q "system_config"; then
    log_result "PASS" "System configuration table exists in database"
else
    log_result "FAIL" "System configuration table does not exist in database"
fi

# Check 15: All necessary scripts exist
SCRIPTS=("start-platform.sh" "stop-platform.sh" "restart-platform.sh")
for script in "${SCRIPTS[@]}"; do
    if [ -f "/home/opc/easyshop/deployment/scripts/$script" ]; then
        log_result "PASS" "Deployment script found: $script"
    else
        log_result "FAIL" "Deployment script missing: $script"
    fi
done

# Summary
echo ""
echo "============================================="
echo "HEALTH CHECK SUMMARY"
echo "============================================="
echo "Total Checks: $TOTAL_CHECKS"
echo "Passed: $PASS_COUNT"
echo "Failed: $FAIL_COUNT"
echo ""
if [ $FAIL_COUNT -eq 0 ]; then
    echo "🎉 ALL CHECKS PASSED! Platform is ready for production."
    echo "Domain: https://easyshop.echelonxventures.org"
    echo "API: https://api.easyshop.echelonxventures.org"
    echo ""
    echo "Services running:"
    pm2 status | head -20
    exit 0
else
    echo "⚠️  $FAIL_COUNT checks failed. Please review and fix issues before production."
    echo "For detailed information about each service:"
    echo "  - Check logs: pm2 logs"
    echo "  - Check status: pm2 status"
    echo "  - Check Nginx: sudo systemctl status nginx"
    echo "  - Check database: mysql -h [HOST] -u [USER] -p [DB]"
    exit 1
fi