#!/bin/bash

# EasyShop SSL Certificate Setup Script
# Sets up Let's Encrypt SSL certificates for easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop SSL Certificate Setup"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
WWW_SUBDOMAIN="www.easyshop.echelonxventures.org"

# Check if domain is properly pointed to this server
IP_CHECK=$(curl -s ifconfig.me)
DNS_IP=$(nslookup "$DOMAIN" | grep -A1 "Name:" | tail -1 | awk '{print $2}')

if [ "$IP_CHECK" != "$DNS_IP" ]; then
    echo "⚠️  Warning: DNS does not seem to be pointing to this server"
    echo "Current server IP: $IP_CHECK"
    echo "Domain resolves to: $DNS_IP"
    echo "Please ensure your domain DNS records point to this server before proceeding"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Create directory for certbot challenges
sudo mkdir -p /var/www/certbot
sudo chown opc:opc /var/www/certbot

# Check if nginx is running
if ! sudo systemctl is-active --quiet nginx; then
    echo "Starting Nginx..."
    sudo systemctl start nginx
    sleep 2
fi

echo "Setting up SSL certificates for $DOMAIN and subdomains..."
echo "Using email: support@$DOMAIN"

# Get SSL certificates with Let's Encrypt
sudo certbot --nginx \
    -d $DOMAIN \
    -d $WWW_SUBDOMAIN \
    -d $API_SUBDOMAIN \
    -d $ADMIN_SUBDOMAIN \
    --email support@$DOMAIN \
    --agree-tos \
    --non-interactive \
    --redirect

if [ $? -eq 0 ]; then
    echo "✓ SSL certificates obtained successfully"
    echo "Certificates located at: /etc/letsencrypt/live/$DOMAIN/"
    
    # Verify certificates exist
    if [ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ] && [ -f "/etc/letsencrypt/live/$DOMAIN/privkey.pem" ]; then
        echo "✓ Certificate files verified"
        
        # Update nginx configuration to use SSL certificates
        echo "Updating Nginx configuration with SSL certificate paths..."
        sudo sed -i "s|ssl_certificate /etc/ssl/certs/easyshop.echelonxventures.org|ssl_certificate /etc/letsencrypt/live/$DOMAIN|g" /etc/nginx/nginx.conf
        sudo sed -i "s|ssl_certificate_key /etc/ssl/certs/easyshop.echelonxventures.org|ssl_certificate_key /etc/letsencrypt/live/$DOMAIN|g" /etc/nginx/nginx.conf
        
        # Restart Nginx to apply changes
        sudo systemctl reload nginx
        
        echo "✓ Nginx configuration updated with SSL certificates"
    else
        echo "✗ Certificate files not found in expected location"
        exit 1
    fi
    
    # Set up auto-renewal
    echo "Setting up automatic certificate renewal..."
    sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet --no-self-upgrade"; } | sudo crontab -
    
    echo "✓ Automatic renewal configured"
    
    # Verify SSL is working
    echo ""
    echo "Verifying SSL is working for all domains..."
    
    for domain in "$DOMAIN" "$API_SUBDOMAIN" "$ADMIN_SUBDOMAIN" "$WWW_SUBDOMAIN"; do
        if curl -f -s --connect-timeout 10 -I "https://$domain/health" > /dev/null 2>&1 || 
           curl -f -s --connect-timeout 10 -I "https://$domain/" > /dev/null 2>&1; then
            echo "✓ SSL is working for $domain"
        else
            echo "⚠ SSL may not be fully configured for $domain"
        fi
    done
    
    echo ""
    echo "SSL Certificate Setup Complete! 🎉"
    echo "Domain: https://$DOMAIN"
    echo "API: https://$API_SUBDOMAIN"
    echo "Admin: https://$ADMIN_SUBDOMAIN"
    echo ""
    echo "Certificate details can be viewed with: sudo certbot certificates"
    echo "Renewal status can be tested with: sudo certbot renew --dry-run"
    echo ""
else
    echo "✗ SSL certificate setup failed"
    echo "Possible reasons:"
    echo "  - Domain DNS not properly configured"
    echo "  - Port 80/443 blocked by firewall"
    echo "  - Server not accessible from internet"
    echo "  - Rate limited by Let's Encrypt (5 certificates per domain per week)"
    
    # Provide manual certbot command as fallback
    echo ""
    echo "Try manual SSL setup with:"
    echo "sudo certbot --nginx -d $DOMAIN -d $WWW_SUBDOMAIN -d $API_SUBDOMAIN -d $ADMIN_SUBDOMAIN --email support@$DOMAIN --agree-tos --non-interactive --redirect"
    exit 1
fi

echo "=========================================="
echo "SSL SETUP COMPLETE"
echo "=========================================="