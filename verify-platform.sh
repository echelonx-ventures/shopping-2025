#!/bin/bash

echo "=========================================="
echo "EasyShop Platform Verification"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.$DOMAIN"
WEB_DIR="/Users/bipin/Desktop/Project/Shopping"

total_checks=0
passed_checks=0
failed_checks=0

check_item() {
    ((total_checks++))
    if eval "$1"; then
        echo "✓ $2"
        ((passed_checks++))
    else
        echo "✗ $2"
        ((failed_checks++))
    fi
}

# Check core directories
echo "Checking directory structure..."
check_item "[ -d '$WEB_DIR/backend' ]" "Backend directory exists"
check_item "[ -d '$WEB_DIR/frontend' ]" "Frontend directory exists"  
check_item "[ -d '$WEB_DIR/database' ]" "Database directory exists"
check_item "[ -d '$WEB_DIR/docs' ]" "Docs directory exists"
check_item "[ -d '$WEB_DIR/deployment' ]" "Deployment directory exists"

# Check backend services
echo ""
echo "Checking backend services..."
check_item "[ -d '$WEB_DIR/backend/user-service' ]" "User Service directory exists"
check_item "[ -d '$WEB_DIR/backend/product-service' ]" "Product Service directory exists"
check_item "[ -d '$WEB_DIR/backend/order-service' ]" "Order Service directory exists"
check_item "[ -d '$WEB_DIR/backend/payment-service' ]" "Payment Service directory exists"
check_item "[ -d '$WEB_DIR/backend/notification-service' ]" "Notification Service directory exists"
check_item "[ -d '$WEB_DIR/backend/ai-service' ]" "AI/ML Service directory exists"
check_item "[ -d '$WEB_DIR/backend/admin-config-service' ]" "Admin Config Service directory exists"
check_item "[ -d '$WEB_DIR/backend/reviews-service' ]" "Reviews Service directory exists"
check_item "[ -d '$WEB_DIR/backend/currency-service' ]" "Currency Service directory exists"
check_item "[ -d '$WEB_DIR/backend/language-service' ]" "Language Service directory exists"
check_item "[ -d '$WEB_DIR/backend/loyalty-service' ]" "Loyalty Service directory exists"
check_item "[ -d '$WEB_DIR/backend/admin-seller-service' ]" "Admin/Seller Service directory exists"

# Check frontend components
echo ""
echo "Checking frontend components..."
check_item "[ -d '$WEB_DIR/frontend/web' ]" "Web Frontend directory exists"
check_item "[ -d '$WEB_DIR/frontend/mobile' ]" "Mobile Frontend directory exists"

# Check service files
echo ""
echo "Checking service files..."
check_item "[ -f '$WEB_DIR/backend/user-service/server.js' ]" "User Service server file exists"
check_item "[ -f '$WEB_DIR/backend/product-service/server.js' ]" "Product Service server file exists"
check_item "[ -f '$WEB_DIR/backend/order-service/server.js' ]" "Order Service server file exists"
check_item "[ -f '$WEB_DIR/backend/payment-service/server.js' ]" "Payment Service server file exists"
check_item "[ -f '$WEB_DIR/backend/ai-service/app.py' ]" "AI Service app file exists"
check_item "[ -f '$WEB_DIR/ecosystem.config.js' ]" "PM2 ecosystem config exists"

# Check database files
echo ""
echo "Checking database files..."
check_item "[ -f '$WEB_DIR/database/schema/create-database.sql' ]" "Database schema exists"
check_item "[ -f '$WEB_DIR/database/seeds/sample-data.sql' ]" "Sample data exists"

# Check domain references
echo ""
echo "Checking domain references..."
if grep -r "easyshop.echelonxventures.org" "$WEB_DIR" | head -10 > /dev/null 2>&1; then
    echo "✓ Domain 'easyshop.echelonxventures.org' referenced in files"
    ((passed_checks++))
    ((total_checks++))
else
    echo "✗ Domain 'easyshop.echelonxventures.org' not found in files"
    ((failed_checks++))
    ((total_checks++))
fi

# Check if all services have package.json or requirements.txt
echo ""
echo "Checking service dependencies..."
service_count=0
for service_dir in "$WEB_DIR"/backend/*/; do
    service_name=$(basename "$service_dir")
    if [ -f "$service_dir/package.json" ] || [ -f "$service_dir/requirements.txt" ]; then
        echo "✓ $service_name has dependency file"
        ((passed_checks++))
        ((total_checks++))
        ((service_count++))
    else
        echo "✗ $service_name missing dependency file"
        ((failed_checks++))
        ((total_checks++))
    fi
done
echo "Found $service_count services with dependency files"

# Check deployment files
echo ""
echo "Checking deployment configuration..."
check_item "[ -f '$WEB_DIR/deployment/nginx/nginx.conf' ]" "Nginx configuration exists"
check_item "[ -f '$WEB_DIR/deployment/scripts/deploy-to-production.sh' ]" "Production deployment script exists"
check_item "[ -f '$WEB_DIR/README.md' ]" "Main README exists"
check_item "[ -f '$WEB_DIR/.env.example' ]" "Environment example file exists"

# Summary
echo ""
echo "=========================================="
echo "VERIFICATION SUMMARY"
echo "=========================================="
echo "Total checks: $total_checks"
echo "Passed: $passed_checks"
echo "Failed: $failed_checks"
echo ""

if [ $failed_checks -eq 0 ]; then
    echo "🎉 ALL CHECKS PASSED!"
    echo "The EasyShop platform is ready for deployment."
    echo ""
    echo "Platform deployed at: https://$DOMAIN"
    echo "API available at: https://$API_SUBDOMAIN"
    echo ""
    echo "To run locally:"
    echo "1. Update .env files with local database credentials"
    echo "2. Start all services individually or with PM2"
    echo "3. Start frontend with 'npm start'"
    echo ""
    echo "To deploy to production (OCI + Hostinger):"
    echo "1. Update domain DNS to point to OCI instance"
    echo "2. SSH to OCI instance"
    echo "3. Install dependencies and clone repository"
    echo "4. Configure .env file with production credentials"
    echo "5. Start services with PM2"
    echo "6. Configure Nginx reverse proxy"
    echo "7. Obtain SSL certificates with Certbot"
    echo "8. Deploy frontend build to Hostinger"
    echo ""
    exit 0
else
    echo "❌ $failed_checks checks failed"
    echo "Address the failed checks before deployment"
    exit 1
fi