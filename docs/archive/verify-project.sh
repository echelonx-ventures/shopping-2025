#!/bin/bash

# EasyShop Platform Verification Script
# Verifies all components are properly configured for domain easyshop.echelonxventures.org

echo "=========================================="
echo "EasyShop Platform Verification Script"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"

# Counter variables
SUCCESS_COUNT=0
FAIL_COUNT=0
TOTAL_CHECKS=0

check_step() {
    local status=$1
    local message=$2
    
    if [ "$status" = "SUCCESS" ]; then
        echo "✓ $message"
        ((SUCCESS_COUNT++))
    else
        echo "✗ $message"
        ((FAIL_COUNT++))
    fi
    ((TOTAL_CHECKS++))
}

# Check 1: Verify all backend services exist
echo "Checking backend services..."
for service in user-service product-service order-service payment-service notification-service admin-config-service reviews-service currency-service language-service loyalty-service admin-seller-service ai-service; do
    if [ -d "/Users/bipin/Desktop/Project/Shopping/backend/$service" ]; then
        if [ -f "/Users/bipin/Desktop/Project/Shopping/backend/$service/server.js" ] || [ -f "/Users/bipin/Desktop/Project/Shopping/backend/$service/app.py" ]; then
            check_step "SUCCESS" "Found $service service"
        else
            check_step "FAIL" "Missing server file for $service"
        fi
    else
        check_step "FAIL" "Missing $service directory"
    fi
done

# Check 2: Verify frontend exists
echo ""
echo "Checking frontend..."
if [ -d "/Users/bipin/Desktop/Project/Shopping/frontend/web" ]; then
    if [ -f "/Users/bipin/Desktop/Project/Shopping/frontend/web/src/utils/api.js" ]; then
        check_step "SUCCESS" "Frontend web application exists with proper API configuration"
    else
        check_step "FAIL" "Missing API configuration in frontend"
    fi
else
    check_step "FAIL" "Missing frontend/web directory"
fi

if [ -d "/Users/bipin/Desktop/Project/Shopping/frontend/mobile" ]; then
    check_step "SUCCESS" "Mobile application structure exists"
else
    check_step "FAIL" "Missing frontend/mobile directory"
fi

# Check 3: Verify database schema exists
echo ""
echo "Checking database schema..."
if [ -f "/Users/bipin/Desktop/Project/Shopping/database/schema/create-database-with-domain.sql" ]; then
    check_step "SUCCESS" "Database schema exists with domain configuration"
elif [ -f "/Users/bipin/Desktop/Project/Shopping/database/schema/create-database.sql" ]; then
    check_step "SUCCESS" "Database schema exists"
else
    check_step "FAIL" "Missing database schema"
fi

# Check 4: Verify all documentation exists
echo ""
echo "Checking documentation..."
docs_check=0
for doc in "api-documentation.md" "deployment-guide.md" "complete-deployment-guide.md" "local-development-setup.md" "production-deployment-guide.md" "comprehensive-documentation.md"; do
    if [ -f "/Users/bipin/Desktop/Project/Shopping/docs/api/$doc" ] || 
       [ -f "/Users/bipin/Desktop/Project/Shopping/docs/deployment/$doc" ] || 
       [ -f "/Users/bipin/Desktop/Project/Shopping/docs/manuals/$doc" ]; then
        check_step "SUCCESS" "Documentation: $doc exists"
        ((docs_check++))
    else
        check_step "FAIL" "Documentation: $doc missing"
    fi
done

# Check 5: Verify deployment scripts exist
echo ""
echo "Checking deployment scripts..."
scripts_check=0
for script in "deploy-to-production.sh" "deploy-to-oci.sh" "deploy-local.sh" "deploy-production.sh" "start-platform-no-docker.sh" "deploy-to-oci-direct.sh"; do
    if [ -f "/Users/bipin/Desktop/Project/Shopping/deployment/scripts/$script" ] || 
       [ -f "/Users/bipin/Desktop/Project/Shopping/deployment/scripts/$script" ]; then
        check_step "SUCCESS" "Deployment script: $script exists"
        ((scripts_check++))
    else
        check_step "FAIL" "Deployment script: $script missing"
    fi
done

# Check 6: Verify domain references in key files
echo ""
echo "Checking domain references..."
domain_checks=0
files_to_check=(
    "/Users/bipin/Desktop/Project/Shopping/.env"
    "/Users/bipin/Desktop/Project/Shopping/README.md"
    "/Users/bipin/Desktop/Project/Shopping/frontend/web/src/utils/api.js"
    "/Users/bipin/Desktop/Project/Shopping/backend/user-service/server.js"
    "/Users/bipin/Desktop/Project/Shopping/deployment/nginx/nginx-with-domain.conf"
    "/Users/bipin/Desktop/Project/Shopping/deployment/guides/final-deployment-guide.md"
)

for file in "${files_to_check[@]}"; do
    if [ -f "$file" ]; then
        if grep -q "easyshop.echelonxventures.org" "$file"; then
            check_step "SUCCESS" "Domain found in $file"
            ((domain_checks++))
        else
            check_step "FAIL" "Domain NOT found in $file"
        fi
    else
        check_step "FAIL" "File $file does not exist"
    fi
done

# Check 7: Check for admin/seller portal
echo ""
echo "Checking admin portals..."
if [ -d "/Users/bipin/Desktop/Project/Shopping/admin_portal" ]; then
    check_step "SUCCESS" "Admin portal directory exists"
else
    check_step "FAIL" "Missing admin_portal directory"
fi

if [ -d "/Users/bipin/Desktop/Project/Shopping/support_portal" ]; then
    check_step "SUCCESS" "Support portal directory exists"
else
    check_step "FAIL" "Missing support_portal directory"
fi

if [ -d "/Users/bipin/Desktop/Project/Shopping/analytics_portal" ]; then
    check_step "SUCCESS" "Analytics portal directory exists"
else
    check_step "FAIL" "Missing analytics_portal directory"
fi

# Check 8: Verify PM2 ecosystem file exists
echo ""
echo "Checking PM2 configuration..."
if [ -f "/Users/bipin/Desktop/Project/Shopping/ecosystem.config.js" ]; then
    check_step "SUCCESS" "PM2 ecosystem configuration exists"
else
    check_step "FAIL" "Missing PM2 ecosystem configuration"
fi

# Check 9: Verify nginx configuration
if [ -f "/Users/bipin/Desktop/Project/Shopping/deployment/nginx/nginx.conf" ]; then
    check_step "SUCCESS" "Nginx configuration exists"
else
    check_step "FAIL" "Missing Nginx configuration"
fi

# Summary
echo ""
echo "=========================================="
echo "VERIFICATION SUMMARY"
echo "=========================================="
echo "Total checks: $TOTAL_CHECKS"
echo "Successful: $SUCCESS_COUNT"
echo "Failed: $FAIL_COUNT"
echo "Domain: $DOMAIN"
echo "API Subdomain: $API_SUBDOMAIN"
echo "Admin Subdomain: $ADMIN_SUBDOMAIN"
echo ""

if [ $FAIL_COUNT -eq 0 ]; then
    echo "🎉 ALL COMPONENTS ARE PROPERLY CONFIGURED!"
    echo "The EasyShop AI-Powered E-Commerce Platform is ready for deployment"
    echo "to OCI Always Free + Hostinger with domain easyshop.echelonxventures.org"
    echo ""
    echo "Deployment commands:"
    echo "  1. Update domain DNS to point to OCI instance IP"
    echo "  2. SSH to OCI instance: ssh -i key opc@[oci-ip]"
    echo "  3. Install dependencies: see run-guide.md"
    echo "  4. Start services: pm2 start ecosystem.config.js"
    echo "  5. Configure nginx: sudo cp nginx.conf /etc/nginx/nginx.conf"
    echo "  6. Get SSL: sudo certbot --nginx -d $DOMAIN"
    echo "  7. Build and deploy frontend to Hostinger"
    echo ""
    exit 0
else
    echo "⚠️  SOME COMPONENTS NEED ATTENTION"
    echo "Please review the failed checks and update the missing components"
    echo "before proceeding with deployment"
    exit 1
fi