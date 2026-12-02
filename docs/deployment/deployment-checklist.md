# EasyShop Deployment Checklist

## Pre-Deployment Checklist

### Domain & DNS
- [ ] Domain `easyshop.echelonxventures.org` registered and active
- [ ] DNS A records configured to point to OCI instance IP
  - [ ] `easyshop.echelonxventures.org` → OCI IP
  - [ ] `*.easyshop.echelonxventures.org` → OCI IP (wildcard for subdomains)
- [ ] DNS propagation verified using `nslookup easyshop.echelonxventures.org`

### Oracle Cloud Infrastructure (OCI)
- [ ] Compute instance created (Always Free tier eligible shape)
  - [ ] VM.Standard.E4.Flex (1 OCPU, 1 GB memory)
  - [ ] Oracle Linux 8 OS
  - [ ] Correct VCN/subnet attached
- [ ] Security Lists configured to allow:
  - [ ] Port 22 (SSH) - limited to admin IPs
  - [ ] Port 80 (HTTP) - open to world (0.0.0.0/0)
  - [ ] Port 443 (HTTPS) - open to world (0.0.0.0/0)
  - [ ] Ports 3001-3010 (Backend services) - internal only
  - [ ] Port 8000 (AI service) - internal only
- [ ] MySQL Database instance created on Always Free tier
  - [ ] Connection details noted
  - [ ] Database created: `ecommerce_platform`
  - [ ] User created: `ecommerce_user`

### Source Code
- [ ] Repository cloned on OCI instance: `/home/opc/easyshop`
- [ ] Code verified to use `easyshop.echelonxventures.org` domain
- [ ] All environment variables configured with correct domain references

## Deployment Steps

### 1. System Preparation
- [ ] Connect to OCI instance via SSH
- [ ] Update system: `sudo yum update -y`
- [ ] Install Node.js 18: `curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash - && sudo yum install -y nodejs`
- [ ] Install Python: `sudo yum install -y python3 python3-pip`
- [ ] Install Git: `sudo yum install -y git`
- [ ] Install PM2: `npm install -g pm2`
- [ ] Install Nginx: `sudo yum install -y nginx`
- [ ] Install MySQL client: `sudo yum install -y mysql`
- [ ] Install Certbot: `sudo yum install -y certbot python3-certbot-nginx`

### 2. Database Setup
- [ ] Import database schema: `mysql -h YOUR_MYSQL_ENDPOINT -u admin -p ecommerce_platform < /home/opc/easyshop/database/schema/create-database.sql`
- [ ] Import sample data: `mysql -h YOUR_MYSQL_ENDPOINT -u admin -p ecommerce_platform < /home/opc/easyshop/database/seeds/sample-data.sql`
- [ ] Verify tables created correctly

### 3. Backend Services Installation
- [ ] Navigate to each service directory and install dependencies:
  - [ ] `/home/opc/easyshop/backend/user-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/product-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/order-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/payment-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/notification-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/admin-config-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/reviews-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/currency-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/language-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/loyalty-service`: `npm install`
  - [ ] `/home/opc/easyshop/backend/ai-service`: `pip3 install -r requirements.txt`
  - [ ] `/home/opc/easyshop/backend/admin-seller-service`: `npm install`

### 4. Environment Configuration
- [ ] Create global environment file with correct domain/endpoint values
- [ ] Verify all database connection settings point to correct MySQL endpoint
- [ ] Verify JWT secret is set securely
- [ ] Configure social login credentials if needed
- [ ] Configure payment gateway credentials if needed

### 5. Nginx Configuration
- [ ] Copy nginx configuration to `/etc/nginx/nginx.conf`
- [ ] Update SSL certificate paths to reference Let's Encrypt certificates
- [ ] Test configuration: `sudo nginx -t`
- [ ] Restart nginx: `sudo systemctl restart nginx`

### 6. SSL Certificate Setup
- [ ] Stop nginx: `sudo systemctl stop nginx`
- [ ] Obtain certificates: `sudo certbot certonly --standalone -d easyshop.echelonxventures.org -d www.easyshop.echelonxventures.org --email support@easyshop.echelonxventures.org --agree-tos`
- [ ] Update nginx config with correct certificate paths
- [ ] Restart nginx: `sudo systemctl start nginx`

### 7. Service Configuration with PM2
- [ ] Create ecosystem.config.js file
- [ ] Start all services: `pm2 start /home/opc/ecosystem.config.js`
- [ ] Save PM2 configuration: `pm2 save`
- [ ] Set PM2 to start on boot: `pm2 startup`
- [ ] Verify all services are running: `pm2 status`

### 8. Frontend Deployment (Hostinger)
- [ ] Build frontend locally: `cd /path/to/local/easyshop/frontend/web && npm run build`
- [ ] Upload contents of `build` folder to Hostinger's `public_html` directory
- [ ] Verify environment variables are configured for production domain
- [ ] Verify static assets are accessible

### 9. SSL on Hostinger
- [ ] Configure SSL certificate through Hostinger control panel
- [ ] Verify HTTPS is working for `https://easyshop.echelonxventures.org`

## Post-Deployment Verification

### Service Health Checks
- [ ] Visit `https://api.easyshop.echelonxventures.org/health` for each service
- [ ] Verify Nginx reverse proxy is routing correctly
- [ ] Check PM2 logs for any errors: `pm2 logs`
- [ ] Verify database connections are working

### Functional Testing
- [ ] Homepage loads at `https://easyshop.echelonxventures.org`
- [ ] API endpoints accessible at `https://api.easyshop.echelonxventures.org`
- [ ] User registration and login works
- [ ] Product browsing functions properly
- [ ] Shopping cart and checkout work
- [ ] Payment processing functions (with test methods)
- [ ] Admin panel accessible at `/admin`
- [ ] Seller portal accessible at `/seller`

### Performance Verification
- [ ] Page load times under 3 seconds
- [ ] API response times under 1 second
- [ ] Database query times optimized
- [ ] Memory usage within limits (Always Free tier constraints)

### Security Verification
- [ ] SSL certificate valid and trusted
- [ ] No mixed content warnings
- [ ] Proper security headers set
- [ ] Rate limiting working
- [ ] Authentication required for protected endpoints

## Monitoring & Maintenance Setup

### Health Checks
- [ ] Add health check script to cron: `*/15 * * * * /home/opc/health-check.sh`
- [ ] Verify backup script scheduled: `0 2 * * * /home/opc/backup.sh`

### Logs Monitoring
- [ ] Verify PM2 logs are being created and accessible
- [ ] Nginx access and error logs being populated
- [ ] Application-specific logs in `/home/opc/logs`

### System Resources
- [ ] Monitor CPU and memory usage stays within Always Free tier limits
- [ ] Disk space monitoring (especially logs and backups)
- [ ] Database connections and performance

## Rollback Plan

In case of issues after deployment:

1. **Immediate Actions**:
   - [ ] Stop new traffic to the system
   - [ ] Document current system state and errors

2. **Rollback Steps**:
   - [ ] Stop all services: `pm2 stop all`
   - [ ] Restore previous working version from backup if needed
   - [ ] Restart services: `pm2 start all`
   - [ ] Verify system is functioning

3. **Verification**:
   - [ ] All endpoints accessible
   - [ ] Database connectivity restored
   - [ ] Previous functionality maintained

## Go-Live Checklist

Before announcing the site as Live:

- [ ] All services responding correctly
- [ ] HTTPS working for all endpoints
- [ ] SSL certificates valid
- [ ] Database backup taken
- [ ] Performance benchmarks met
- [ ] Security measures verified
- [ ] Domain DNS propagation complete
- [ ] All functionality tested end-to-end
- [ ] Monitoring and alerting configured

## Post-Launch

- [ ] Monitor system performance for first 24 hours
- [ ] Check logs for any unexpected issues
- [ ] Verify all user flows are working properly
- [ ] Confirm SSL certificate renewals are scheduled
- [ ] Document any issues encountered and resolution steps