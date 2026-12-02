#!/bin/bash

# EasyShop Platform Health Monitoring Script
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform Health Monitoring"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
LOG_FILE="/home/opc/logs/health-monitor.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

# Function to log messages
log_message() {
    echo "[$TIMESTAMP] $1" | tee -a "$LOG_FILE"
}

# Start monitoring
log_message "Starting EasyShop platform health check"

ALL_HEALTHY=true

# Check PM2 services
log_message "Checking PM2 service status..."

ACTIVE_SERVICES=$(pm2 jlist | jq -r '.[].name' 2>/dev/null || echo "")
if [ -z "$ACTIVE_SERVICES" ]; then
    log_message "❌ No active PM2 services found"
    ALL_HEALTHY=false
else
    for service in $ACTIVE_SERVICES; do
        status=$(pm2 jlist | jq -r ".[] | select(.name==\"$service\") | .pm2_env.status" 2>/dev/null)
        if [ "$status" = "online" ]; then
            log_message "✓ $service is running (status: $status)"
        else
            log_message "❌ $service is not running (status: $status)"
            ALL_HEALTHY=false
        fi
    done
fi

# Check nginx status
if sudo systemctl is-active --quiet nginx; then
    log_message "✓ Nginx is running and active"
else
    log_message "❌ Nginx is not running"
    ALL_HEALTHY=false
fi

# Check nginx process
if pgrep nginx >/dev/null; then
    log_message "✓ Nginx process is running"
else
    log_message "❌ Nginx process is not running"
    ALL_HEALTHY=false
fi

# Check if services are responding to health checks
log_message "Checking service health endpoints..."

# Check API gateway health
if curl -f -s --max-time 10 "http://localhost:8080/health" > /dev/null 2>&1 || 
   curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/health" > /dev/null 2>&1; then
    log_message "✓ API Gateway is responding"
else
    log_message "⚠ API Gateway is not responding"
    # Try to restart it
    pm2 restart "api-gateway" 2>/dev/null || true
fi

# Check if user service is responding
if curl -f -s --max-time 5 "http://localhost:3001/health" > /dev/null 2>&1; then
    log_message "✓ User Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/user/health" > /dev/null 2>&1; then
    log_message "✓ User Service is responding via proxy"
else
    log_message "⚠ User Service is not responding"
    ALL_HEALTHY=false
fi

# Check if product service is responding
if curl -f -s --max-time 5 "http://localhost:3002/health" > /dev/null 2>&1; then
    log_message "✓ Product Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/product/health" > /dev/null 2>&1; then
    log_message "✓ Product Service is responding via proxy"
else
    log_message "⚠ Product Service is not responding"
    ALL_HEALTHY=false
fi

# Check if order service is responding
if curl -f -s --max-time 5 "http://localhost:3003/health" > /dev/null 2>&1; then
    log_message "✓ Order Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/order/health" > /dev/null 2>&1; then
    log_message "✓ Order Service is responding via proxy"
else
    log_message "⚠ Order Service is not responding"
    ALL_HEALTHY=false
fi

# Check if payment service is responding
if curl -f -s --max-time 5 "http://localhost:3004/health" > /dev/null 2>&1; then
    log_message "✓ Payment Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/payment/health" > /dev/null 2>&1; then
    log_message "✓ Payment Service is responding via proxy"
else
    log_message "⚠ Payment Service is not responding"
    ALL_HEALTHY=false
fi

# Check if notification service is responding
if curl -f -s --max-time 5 "http://localhost:3005/health" > /dev/null 2>&1; then
    log_message "✓ Notification Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/notification/health" > /dev/null 2>&1; then
    log_message "✓ Notification Service is responding via proxy"
else
    log_message "⚠ Notification Service is not responding"
    ALL_HEALTHY=false
fi

# Check if admin config service is responding
if curl -f -s --max-time 5 "http://localhost:3006/health" > /dev/null 2>&1; then
    log_message "✓ Admin/Config Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/config/health" > /dev/null 2>&1; then
    log_message "✓ Admin/Config Service is responding via proxy"
else
    log_message "⚠ Admin/Config Service is not responding"
    ALL_HEALTHY=false
fi

# Check if reviews service is responding
if curl -f -s --max-time 5 "http://localhost:3007/health" > /dev/null 2>&1; then
    log_message "✓ Reviews Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/reviews/health" > /dev/null 2>&1; then
    log_message "✓ Reviews Service is responding via proxy"
else
    log_message "⚠ Reviews Service is not responding"
    ALL_HEALTHY=false
fi

# Check if currency service is responding
if curl -f -s --max-time 5 "http://localhost:3008/health" > /dev/null 2>&1; then
    log_message "✓ Currency Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/currency/health" > /dev/null 2>&1; then
    log_message "✓ Currency Service is responding via proxy"
else
    log_message "⚠ Currency Service is not responding"
    ALL_HEALTHY=false
fi

# Check if language service is responding
if curl -f -s --max-time 5 "http://localhost:3009/health" > /dev/null 2>&1; then
    log_message "✓ Language Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/language/health" > /dev/null 2>&1; then
    log_message "✓ Language Service is responding via proxy"
else
    log_message "⚠ Language Service is not responding"
    ALL_HEALTHY=false
fi

# Check if loyalty service is responding
if curl -f -s --max-time 5 "http://localhost:3010/health" > /dev/null 2>&1; then
    log_message "✓ Loyalty Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/loyalty/health" > /dev/null 2>&1; then
    log_message "✓ Loyalty Service is responding via proxy"
else
    log_message "⚠ Loyalty Service is not responding"
    ALL_HEALTHY=false
fi

# Check if AI service is responding
if curl -f -s --max-time 5 "http://localhost:8000/health" > /dev/null 2>&1; then
    log_message "✓ AI Service is responding"
elif curl -f -s --max-time 10 "https://api.easyshop.echelonxventures.org/ai/health" > /dev/null 2>&1; then
    log_message "✓ AI Service is responding via proxy"
else
    log_message "⚠ AI Service is not responding"
    ALL_HEALTHY=false
fi

# Check database connectivity
log_message "Checking database connectivity..."
if mysqladmin ping -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" --silent; then
    log_message "✓ Database connection is healthy"
else
    log_message "❌ Database connection is unhealthy"
    ALL_HEALTHY=false
fi

# Check disk space
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ $DISK_USAGE -gt 80 ]; then
    log_message "⚠ CRITICAL: Disk usage is high ($DISK_USAGE%)"
    ALL_HEALTHY=false
elif [ $DISK_USAGE -gt 70 ]; then
    log_message "⚠ WARNING: Disk usage is moderate ($DISK_USAGE%)"
elif [ $DISK_USAGE -gt 90 ]; then
    log_message "❌ CRITICAL: Disk usage is extremely high ($DISK_USAGE%) - Immediate attention needed"
    ALL_HEALTHY=false
else
    log_message "✓ Disk usage is acceptable ($DISK_USAGE%)"
fi

# Check memory usage
MEMORY_USED=$(free | awk 'NR==2{printf "%.2f", $3*100/$2}')
if [ $(echo "$MEMORY_USED > 85" | bc -l 2>/dev/null || echo "0") -eq 1 ]; then
    log_message "⚠ CRITICAL: Memory usage is high ($MEMORY_USED%)"
    ALL_HEALTHY=false
elif [ $(echo "$MEMORY_USED > 75" | bc -l 2>/dev/null || echo "0") -eq 1 ]; then
    log_message "⚠ WARNING: Memory usage is elevated ($MEMORY_USED%)"
else
    log_message "✓ Memory usage is acceptable ($MEMORY_USED%)"
fi

# Check system uptime
UPTIME=$(uptime | awk -F'( |,|:)+' '{print $6,$7,"hours",$8,"minutes"}')
log_message "System uptime: $UPTIME"

# Check if SSL certificates are properly configured
if [ -f "/etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem" ]; then
    log_message "✓ SSL certificates are properly installed"
    
    # Check certificate expiration
    EXPIRY_DATE=$(sudo openssl x509 -in /etc/letsencrypt/live/easyshop.echelonxventures.org/cert.pem -text -noout | grep "Not After" | awk '{print $4, $5, $7}')
    log_message "SSL Certificate expires: $EXPIRY_DATE"
    
    # Check if within 30 days of expiration
    EXPIRY_TIMESTAMP=$(date -d "$EXPIRY_DATE" +%s 2>/dev/null || echo 0)
    CURRENT_TIMESTAMP=$(date +%s)
    DAYS_LEFT=$(( (EXPIRY_TIMESTAMP - CURRENT_TIMESTAMP) / 86400 ))
    
    if [ $DAYS_LEFT -lt 30 ]; then
        log_message "⚠ WARNING: SSL Certificate expires in $DAYS_LEFT days"
    else
        log_message "✓ SSL Certificate has sufficient validity ($DAYS_LEFT days remaining)"
    fi
else
    log_message "⚠ SSL certificates not yet installed (using self-signed or none)"
fi

# Log overall health status
if [ "$ALL_HEALTHY" = true ]; then
    log_message "🎉 ALL SYSTEMS OPERATIONAL - Platform is healthy"
    exit_status=0
else
    log_message "❌ SYSTEM ALERT - Platform has issues requiring attention"
    exit_status=1
fi

log_message "Health check completed at $TIMESTAMP"
echo ""

# Summary for quick reference
echo "=== Quick Health Summary ==="
pm2 status --no-color | head -n 20
echo ""
echo "Nginx Status: $(sudo systemctl is-active nginx 2>/dev/null || echo 'unknown')"
echo "Database Connection: $(mysqladmin ping -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" --silent 2>/dev/null && echo 'healthy' || echo 'unhealthy')"
echo "Disk Usage: ${DISK_USAGE}%"
echo "Memory Usage: ${MEMORY_USED}%"
echo "=========================================="

# Exit with appropriate status
exit $exit_status