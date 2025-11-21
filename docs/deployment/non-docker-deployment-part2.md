# EasyShop Deployment Guide - OCI Always Free + Hostinger (continued)

## Step 5: Nginx Configuration for Domain

### 5.1 Configure Nginx

First, create the necessary directories:

```bash
sudo mkdir -p /var/www/html
sudo chown -R opc:opc /var/www/html
```

Then, create the nginx configuration using the file I created earlier:

```bash
sudo cp /home/opc/easyshop/deployment/nginx/nginx.conf /etc/nginx/nginx.conf
```

Update the SSL certificate paths in the nginx configuration to your actual certbot paths:
```bash
sudo sed -i 's|/etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem|/etc/letsencrypt/live/easyshop.echelonxventures.org/fullchain.pem|g' /etc/nginx/nginx.conf
sudo sed -i 's|/etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem|/etc/letsencrypt/live/easyshop.echelonxventures.org/privkey.pem|g' /etc/nginx/nginx.conf
```

### 5.2 Test and Start Nginx

```bash
# Test nginx configuration
sudo nginx -t

# Start nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

## Step 6: Obtain SSL Certificate

### 6.1 Get SSL Certificate with Certbot

```bash
# Get SSL certificate for your domain
sudo certbot --nginx -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos --non-interactive
```

### 6.2 Set up automatic renewal

```bash
# Add to crontab for automatic renewal
sudo crontab -l | { cat; echo "0 12 * * * /usr/bin/certbot renew --nginx --quiet"; } | sudo crontab -
```

## Step 7: Start Services with PM2

### 7.1 Install PM2 Global Dependencies

```bash
npm install -g pm2