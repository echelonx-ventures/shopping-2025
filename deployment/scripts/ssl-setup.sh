#!/bin/bash

# SSL Certificate Setup Script for EasyShop Platform
# Domain: easyshop.echelonxventures.org

set -euo pipefail

echo "=========================================="
echo "EasyShop Platform SSL Certificate Setup"
echo "Domain: easyshop.echelonxventures.org"
echo "=========================================="

# Configuration
DOMAIN="easyshop.echelonxventures.org"
API_SUBDOMAIN="api.easyshop.echelonxventures.org"
ADMIN_SUBDOMAIN="admin.easyshop.echelonxventures.org"
WWW_SUBDOMAIN="www.easyshop.echelonxventures.org"

# Verify domain is properly pointed to this server
echo "Verifying domain DNS resolution..."
SERVER_IP=$(curl -s ifconfig.co)

if command -v dig &> /dev/null; then
  DNS_IP=$(dig +short $DOMAIN | head -n 1)
  API_DNS_IP=$(dig +short $API_SUBDOMAIN | head -n 1)
  ADMIN_DNS_IP=$(dig +short $ADMIN_SUBDOMAIN | head -n 1)
else
  # Alternative using nslookup
  DNS_IP=$(nslookup $DOMAIN | grep -A 1 "Name:" | tail -n 1 | awk '{print $2}')
  API_DNS_IP=$(nslookup $API_SUBDOMAIN | grep -A 1 "Name:" | tail -n 1 | awk '{print $2}')
  ADMIN_DNS_IP=$(nslookup $ADMIN_SUBDOMAIN | grep -A 1 "Name:" | tail -n 1 | awk '{print $2}')
fi

echo "Server IP: $SERVER_IP"
echo "Domain $DOMAIN resolves to: $DNS_IP"
echo "API subdomain resolves to: $API_DNS_IP"
echo "Admin subdomain resolves to: $ADMIN_DNS_IP"

if [ "$DNS_IP" != "$SERVER_IP" ] || [ "$API_DNS_IP" != "$SERVER_IP" ] || [ "$ADMIN_DNS_IP" != "$SERVER_IP" ]; then
    echo "⚠️  Warning: Domain DNS does not point to this server."
    echo "Please update your DNS settings at Hostinger to point:"
    echo "  - A Record for $DOMAIN to $SERVER_IP"
    echo "  - A Record for $API_SUBDOMAIN to $SERVER_IP"
    echo "  - A Record for $ADMIN_SUBDOMAIN to $SERVER_IP"
    echo "  - A Record for $WWW_SUBDOMAIN to $SERVER_IP"
    echo ""
    echo "DNS propagation can take up to 48 hours (typically 4-6 hours)."
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled."
        exit 1
    fi
fi

echo "Creating directory for Certbot challenges..."
sudo mkdir -p /var/www/certbot
sudo chown opc:opc /var/www/certbot

# Test Nginx configuration before SSL setup
echo "Testing Nginx configuration..."
sudo nginx -t

if [ $? -ne 0 ]; then
    echo "❌ Nginx configuration test failed. Please fix before proceeding."
    exit 1
fi

echo "✓ Nginx configuration is valid"

# Stop Nginx temporarily to allow Certbot challenge
echo "Stopping Nginx temporarily..."
sudo systemctl stop nginx

# Get SSL certificates
echo "Obtaining SSL certificates from Let's Encrypt..."
sudo certbot certonly --standalone \
    -d $DOMAIN \
    -d $WWW_SUBDOMAIN \
    -d $API_SUBDOMAIN \
    -d $ADMIN_SUBDOMAIN \
    --email support@$DOMAIN \
    --agree-tos \
    --non-interactive \
    --preferred-challenges http

if [ $? -eq 0 ]; then
    echo "✓ SSL certificates obtained successfully"
    
    # Update nginx configuration to use SSL certificates
    echo "Updating Nginx configuration with SSL certificates..."
    sudo sed -i "s|ssl_certificate /etc/nginx/ssl/nginx-selfsigned.crt;|ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;|g" /etc/nginx/nginx.conf
    sudo sed -i "s|ssl_certificate_key /etc/nginx/ssl/nginx-selfsigned.key;|ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;|g" /etc/nginx/nginx.conf
    
    # Start Nginx with SSL certificates
    echo "Starting Nginx with SSL certificates..."
    sudo systemctl start nginx
    
    # Add auto-renewal to crontab
    echo "Setting up SSL certificate auto-renewal..."
    echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet --no-self-upgrade" | sudo crontab -
    
    echo "=========================================="
    echo "SSL SETUP COMPLETED SUCCESSFULLY!"
    echo "Domain: https://$DOMAIN"
    echo "API: https://$API_SUBDOMAIN"
    echo "Certificates will auto-renew every day at 12 PM"
    echo "=========================================="
else
    echo "❌ SSL certificate setup failed. This may be due to:"
    echo "  - DNS not propagated yet"
    echo "  - Port 80/443 blocked"
    echo "  - Rate limited by Let's Encrypt (5 certificates per domain per week)"
    echo "  - Incorrect domain name"
    
    echo ""
    echo "Trying nginx configuration with self-signed certificates for now..."
    
    # Ensure nginx is started with the current configuration
    sudo systemctl start nginx
    
    echo "You'll need to run the SSL command manually after DNS propagation:"
    echo "sudo certbot --nginx -d $DOMAIN -d $WWW_SUBDOMAIN -d $API_SUBDOMAIN -d $ADMIN_SUBDOMAIN --email support@$DOMAIN --agree-tos --non-interactive --redirect"
fi

# Verify SSL certificates (if they exist)
if [ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
    echo "SSL certificates are installed and valid:"
    sudo certbot certificates
else
    echo "⚠️  SSL certificates not yet installed. Using self-signed for now."
fi