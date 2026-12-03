# GitHub Secrets Configuration for EasyShop CI/CD

## Required Secrets for Production Deployment

### Infrastructure Secrets (from Terraform outputs)
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `PROD_HOST` | `130.210.77.30` | Public IP from `terraform output app_server_public_ip` |
| `PROD_PORT` | `22` | SSH port |
| `PROD_USER` | `ubuntu` | **Must be 'ubuntu'** (standard Ubuntu image user) |
| `PROD_SSH_KEY` | `<private_ssh_key>` | Private key matching `ssh_public_key` in terraform |

### Database & Cache (running on same instance via Docker)
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `DB_HOST` | `localhost` | MySQL runs on same instance |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` | `ecommerce_user` | Database user created by cloud-init |
| `DB_PASSWORD` | `EasyshopDB2026!SecurePass#Mumbai1` | From prod.tfvars |
| `DB_NAME` | `ecommerce_platform` | Database name |
| `REDIS_HOST` | `localhost` | Redis runs on same instance |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | `EasyshopRedis2026!SecurePass#Mumbai2` | From prod.tfvars |

### Application Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `JWT_SECRET` | `<generate_64_char_random>` | `openssl rand -base64 64` |
| `API_BASE_URL` | `https://api.easyshop.echelonxventures.org` | Production API URL |
| `FRONTEND_URL` | `https://easyshop.echelonxventures.org` | Production Frontend URL |

### Payment Provider Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `STRIPE_SECRET_KEY` | `sk_live_...` | Stripe secret key (live mode) |
| `STRIPE_PUBLISHABLE_KEY` | `pk_live_...` | Stripe publishable key |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | Stripe webhook signing secret |
| `PAYPAL_CLIENT_ID` | `<paypal_client_id>` | PayPal live client ID |
| `PAYPAL_SECRET` | `<paypal_secret>` | PayPal live secret |
| `PAYPAL_WEBHOOK_ID` | `<paypal_webhook_id>` | PayPal webhook ID |

### Email/SMS/Push Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `EMAIL_HOST` | `smtp.gmail.com` or other | SMTP host |
| `EMAIL_PORT` | `587` | SMTP port |
| `EMAIL_USER` | `<email_user>` | SMTP username |
| `EMAIL_PASS` | `<email_password>` | SMTP password/app password |
| `EMAIL_FROM` | `noreply@easyshop.echelonxventures.org` | From address |
| `TWILIO_ACCOUNT_SID` | `AC...` | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | `<twilio_token>` | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | `+1...` | Twilio phone number |
| `FCM_SERVER_KEY` | `<fcm_key>` | Firebase Cloud Messaging key |

### OAuth Provider Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `GOOGLE_CLIENT_ID` | `<google_client_id>` | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | `<google_client_secret>` | Google OAuth Secret |
| `FACEBOOK_APP_ID` | `<facebook_app_id>` | Facebook App ID |
| `FACEBOOK_APP_SECRET` | `<facebook_app_secret>` | Facebook App Secret |

### External Service Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `EXCHANGE_RATE_API_KEY` | `<api_key>` | Currency exchange API key |
| `FEDEX_API_KEY` | `<fedex_key>` | FedEx API key |
| `FEDEX_API_SECRET` | `<fedex_secret>` | FedEx API secret |
| `FEDEX_ACCOUNT_NUMBER` | `<fedex_account>` | FedEx account number |
| `UPS_CLIENT_ID` | `<ups_client_id>` | UPS Client ID |
| `UPS_CLIENT_SECRET` | `<ups_client_secret>` | UPS Client Secret |
| `UPS_ACCOUNT_NUMBER` | `<ups_account>` | UPS Account Number |
| `DHL_API_KEY` | `<dhl_key>` | DHL API key |
| `DHL_API_SECRET` | `<dhl_secret>` | DHL API secret |
| `DHL_ACCOUNT_NUMBER` | `<dhl_account>` | DHL Account Number |
| `ELASTICSEARCH_NODE` | `<es_endpoint>` | Elasticsearch endpoint |
| `MEILISEARCH_HOST` | `<meilisearch_url>` | Meilisearch host |
| `MEILISEARCH_API_KEY` | `<meilisearch_key>` | Meilisearch API key |
| `OPENAI_API_KEY` | `sk-...` | OpenAI API key for AI service |

### Security/Monitoring Secrets
| Secret Name | Value | Description |
|-------------|-------|-------------|
| `SNYK_TOKEN` | `<snyk_token>` | Snyk security scanning token |
| `GRAFANA_ADMIN_PASSWORD` | `EasyshopGrafana2026!SecurePass#Mumbai3` | Grafana admin password |

---

## How to Add Secrets to GitHub

1. Go to: `https://github.com/echelonx-ventures/shopping-2025/settings/secrets/actions`
2. Click "New repository secret"
3. Add each secret from the tables above

### Generate JWT Secret
```bash
openssl rand -base64 64 | tr -d '\n'
```

---

## Post-Deployment Steps

### 1. After Terraform Apply
```bash
# Get outputs
terraform output app_server_public_ip
terraform output mysql_private_ip
terraform output redis_private_ip
```

### 2. Configure DNS (Hostinger)
```
Type: A
Name: @
Value: 130.210.77.30
TTL: 3600

Type: A
Name: api
Value: 130.210.77.30
TTL: 3600
```

### 3. SSL Certificates (on production server)
```bash
ssh ubuntu@130.210.77.30
sudo apt update && sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d easyshop.echelonxventures.org -d api.easyshop.echelonxventures.org
```

### 4. Deploy via GitHub Actions
1. Push to master branch, or
2. Go to Actions → EasyShop CI/CD Pipeline → Run workflow → production

### 5. Verify Deployment
```bash
# Health checks
curl https://easyshop.echelonxventures.org/
curl https://api.easyshop.echelonxventures.org/health
curl https://api.easyshop.echelonxventures.org/api/users/health
# ... all service health endpoints

# Also test via IP before DNS propagates
curl http://130.210.77.30/health
curl http://130.210.77.30:3000/health
# ... all service ports
```

---

## Staging Environment (Optional)
Similar secrets with `STAGING_` prefix for staging deployment:
- `STAGING_HOST`, `STAGING_PORT`, `STAGING_USER`, `STAGING_SSH_KEY`
- Separate database/cache credentials for staging