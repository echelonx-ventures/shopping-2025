# AI-Powered E-Commerce Platform - Complete Feature Documentation

## Table of Contents
1. [Overview](#overview)
2. [Multi-Country, Multi-Currency Support](#multi-country-multi-currency-support)
3. [Multi-Language Support](#multi-language-support)
4. [Social Media Login Integration](#social-media-login-integration)
5. [Loyalty Programme](#loyalty-programme)
6. [Reviews and Ratings System](#reviews-and-ratings-system)
7. [Admin Configuration System](#admin-configuration-system)
8. [Payment Gateway Integration](#payment-gateway-integration)
9. [API Documentation](#api-documentation)

## Overview

This document provides comprehensive documentation for all the enhanced features implemented in the AI-Powered E-Commerce Platform, including multi-country/multi-currency support, multi-language support, social media login integration, loyalty programme, etc.

## Multi-Country, Multi-Currency Support

### Features
- Support for 15+ countries with localization
- Dynamic currency conversion based on live rates
- Country-specific tax calculations
- Shipping options by country
- Internationalization of prices and displays

### Services
- Currency Service (Port 3008)
- Country/Region Configuration
- Tax Calculations per Country
- Currency Conversion API

### Database Changes
```sql
-- Currency Rates Table
CREATE TABLE currency_rates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    from_currency VARCHAR(3) NOT NULL,
    to_currency VARCHAR(3) NOT NULL,
    rate DECIMAL(10, 6) NOT NULL,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    source VARCHAR(50) DEFAULT 'internal',
    UNIQUE KEY unique_currency_pair (from_currency, to_currency)
);

-- Country Settings Table
CREATE TABLE country_settings (
    country_code CHAR(2) PRIMARY KEY,
    country_name VARCHAR(100) NOT NULL,
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    tax_rate DECIMAL(5, 4) DEFAULT 0.0000,
    shipping_zone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### API Endpoints
- `GET /countries` - Get all supported countries
- `GET /countries/:country_code` - Get specific country info
- `GET /currencies` - Get all supported currencies
- `GET /currencies/rates` - Get conversion rates
- `GET /currencies/convert?from&to&amount` - Convert between currencies
- `GET /shipping/:country_code` - Get shipping options for country
- `GET /tax/:country_code` - Get tax information for country
- `GET /pricing/:prod_id?country_code` - Get localized pricing for product

### Supported Countries & Currencies
| Country | Code | Currency | Symbol | Tax Rate |
|---------|------|----------|--------|----------|
| United States | US | USD | $ | 8% |
| Canada | CA | CAD | C$ | 5% |
| United Kingdom | GB | GBP | £ | 20% |
| Germany | DE | EUR | € | 19% |
| France | FR | EUR | € | 20% |
| Japan | JP | JPY | ¥ | 10% |
| India | IN | INR | ₹ | 18% |
| South Korea | KR | KRW | ₩ | 10% |

## Multi-Language Support

### Features
- Support for 15+ languages
- Dynamic UI translation
- Content translation
- Right-to-Left language support
- Language preference per user

### Services
- Language Service (Port 3009)
- Translation Management
- Localization API
- Language Detection

### Database Changes
```sql
-- Language Translations Table
CREATE TABLE language_translations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    language_code CHAR(2) NOT NULL,
    translation_key VARCHAR(255) NOT NULL,
    translation_value TEXT NOT NULL,
    context VARCHAR(100), -- Where this is used (admin, shop, checkout)
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE KEY unique_lang_key (language_code, translation_key),
    INDEX idx_language (language_code),
    INDEX idx_context (context),
    INDEX idx_active (is_active)
);
```

### Supported Languages
- English (en) - United States, United Kingdom
- Spanish (es) - Spain, Mexico, Argentina
- French (fr) - France, Canada, Belgium
- German (de) - Germany, Austria, Switzerland
- Italian (it) - Italy
- Portuguese (pt) - Portugal, Brazil
- Russian (ru) - Russia
- Chinese Simplified (zh) - China
- Japanese (ja) - Japan
- Korean (ko) - South Korea
- Arabic (ar) - Saudi Arabia, UAE, Egypt
- Hindi (hi) - India
- Turkish (tr) - Turkey
- Dutch (nl) - Netherlands, Belgium
- Swedish (sv) - Sweden

### API Endpoints
- `GET /languages` - Get all supported languages
- `GET /languages/:lang_code` - Get specific language info
- `GET /translations/:lang_code` - Get all translations for language
- `GET /translation/:lang_code/:key` - Get specific translation key
- `POST /translations` - Get translations for multiple keys
- `PUT /translations/:lang_code` - Update translation (admin only)
- `GET /user-settings` - Get user's language preference
- `PUT /user-settings` - Update user's language preference
- `GET /ui/:lang_code` - Get UI component translations

## Social Media Login Integration

### Features
- Google OAuth2 Login
- Facebook OAuth2 Login
- Social account linking
- Automatic user profile creation
- Social media sharing

### Services
- User Service (enhanced with social login) (Port 3001)
- OAuth2 Integration
- Social Profile Management

### Database Changes
```sql
-- Updated Users Table with Social Fields
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_id VARCHAR(255); -- For social login
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_provider ENUM('google', 'facebook', 'twitter') NULL;
```

### API Endpoints
- `GET /auth/google` - Initiate Google OAuth
- `GET /auth/google/callback` - Handle Google OAuth callback
- `GET /auth/facebook` - Initiate Facebook OAuth
- `GET /auth/facebook/callback` - Handle Facebook OAuth callback
- `POST /oauth/login` - Mobile/social login endpoint

## Loyalty Programme

### Features
- Points earning for purchases, reviews, referrals
- Tier system (Bronze, Silver, Gold, Platinum)
- Reward redemption system
- Leaderboard and rankings
- Custom reward creation
- Points expiry management

### Services
- Loyalty Service (Port 3010)
- Reward Management
- Points Tracking
- Redemption System

### Database Changes
```sql
-- Loyalty Programme Configuration Table
CREATE TABLE loyalty_programme_config (
    config_id INT AUTO_INCREMENT PRIMARY KEY,
    points_per_dollar_spent DECIMAL(5,2) DEFAULT 1.00,
    points_per_review INT DEFAULT 10,
    points_per_social_share INT DEFAULT 5,
    points_per_referral INT DEFAULT 100,
    points_per_birthday INT DEFAULT 50,
    minimum_points_to_redeem INT DEFAULT 100,
    points_to_dollar_ratio DECIMAL(5,4) DEFAULT 0.0100,
    expiry_days INT DEFAULT 365,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Loyalty Memberships Table
CREATE TABLE loyalty_memberships (
    user_id INT PRIMARY KEY,
    total_points INT DEFAULT 0,
    points_used INT DEFAULT 0,
    points_expired INT DEFAULT 0,
    current_level ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
    points_to_next_level INT DEFAULT 0,
    last_purchase_date TIMESTAMP NULL,
    last_reward_claimed_at TIMESTAMP NULL,
    last_activity_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- Loyalty Point Logs Table
CREATE TABLE loyalty_point_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action_type ENUM('purchase', 'review', 'social_share', 'referral', 'birthday', 'anniversary', 'other') NOT NULL,
    action_value DECIMAL(10,2) DEFAULT 0.00,
    points_awarded INT NOT NULL,
    order_id INT NULL,
    description TEXT,
    awarded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE SET NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_awarded_at (awarded_at)
);

-- Loyalty Rewards Table
CREATE TABLE loyalty_rewards (
    reward_id INT AUTO_INCREMENT PRIMARY KEY,
    reward_name VARCHAR(255) NOT NULL,
    description TEXT,
    points_required INT NOT NULL,
    reward_type ENUM('discount', 'free_product', 'exclusive_access', 'special_event') DEFAULT 'discount',
    reward_value DECIMAL(10,2),
    expiry_date DATE NULL,
    max_redemptions INT DEFAULT 1000,
    times_redeemed INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    INDEX idx_active (is_active),
    INDEX idx_points_required (points_required)
);

-- Loyalty Reward Logs Table
CREATE TABLE loyalty_reward_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    reward_id INT NOT NULL,
    points_used INT NOT NULL,
    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('completed', 'pending', 'cancelled') DEFAULT 'completed',
    order_associated INT,
    coupon_code VARCHAR(255),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (reward_id) REFERENCES loyalty_rewards(reward_id) ON DELETE CASCADE,
    FOREIGN KEY (order_associated) REFERENCES orders(order_id) ON DELETE SET NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_reward_id (reward_id),
    INDEX idx_redeemed_at (redeemed_at)
);
```

### Points Earning Rules
- 1 point per $1 spent
- 10 points per product review
- 5 points per social share
- 100 points per successful referral
- 50 points on birthday
- 25 points on anniversary

### Tier Benefits
| Level | Points Required | Benefits |
|-------|----------------|----------|
| Bronze | 0-499 | Welcome gift, Birthday bonus |
| Silver | 500-999 | All Bronze + Free shipping, 10% off sales |
| Gold | 1000-1999 | All Silver + 15% off sales, Early access to sales |
| Platinum | 2000+ | All Gold + 20% off sales, Exclusive events, Priority support |

### API Endpoints
- `GET /status/:user_id` - Get user's loyalty status
- `GET /rewards/:user_id` - Get user's available rewards
- `GET /rewards` - Get all rewards (admin only)
- `GET /configuration` - Get loyalty programme configuration (admin only)
- `PUT /configuration` - Update loyalty programme configuration (admin only)
- `POST /award-points` - Award points for action
- `POST /redeem-reward` - Redeem points for reward
- `GET /leaderboard` - Get loyalty leaderboard
- `GET /history/:user_id` - Get user's point history

## Reviews and Ratings System

### Features
- Detailed product reviews with star ratings
- Review verification (for verified purchasers)
- Review helpfulness voting
- Review moderation system
- Review reporting system
- Photo reviews
- Advanced analytics

### Services
- Reviews Service (Port 3007)
- Review Moderation
- Review Analytics

### Database Changes
```sql
-- Enhanced Reviews Table
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS helpful_count INT DEFAULT 0;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS total_votes INT DEFAULT 0;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS verified_purchase BOOLEAN DEFAULT FALSE;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;

-- Review Images Table
CREATE TABLE review_images (
    review_image_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    INDEX idx_review_id (review_id)
);

-- Review Reports Table
CREATE TABLE review_reports (
    report_id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    user_id INT NOT NULL,
    reason ENUM('spam', 'inappropriate', 'misleading', 'other') NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (review_id) REFERENCES reviews(review_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_user_review_report (user_id, review_id),
    INDEX idx_review_id (review_id)
);

-- Review Helpfulness Votes Table
CREATE TABLE review_helpfulness (
    vote_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    review_id INT NOT NULL,
    is_helpful BOOLEAN NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (review_id) REFERENCES reviews(review_id),
    UNIQUE KEY unique_user_review_vote (user_id, review_id),
    INDEX idx_review_id (review_id)
);

-- Product Rating Statistics Table
CREATE TABLE product_rating_stats (
    prod_id INT PRIMARY KEY,
    rating_5 INT DEFAULT 0,
    rating_4 INT DEFAULT 0,
    rating_3 INT DEFAULT 0,
    rating_2 INT DEFAULT 0,
    rating_1 INT DEFAULT 0,
    total_reviews INT DEFAULT 0,
    average_rating DECIMAL(3, 2) DEFAULT 0.00,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE
);
```

### API Endpoints
- `GET /product/:prod_id` - Get reviews for product
- `GET /user/:user_id` - Get user's reviews
- `POST /` - Create new review
- `PUT /:review_id` - Update a review
- `DELETE /:review_id` - Delete a review
- `GET /` - Get all reviews (admin only)
- `PUT /:review_id/approve` - Approve/reject review (admin only)
- `POST /:review_id/report` - Report a review
- `POST /:review_id/helpful` - Mark review as helpful
- `GET /product/:prod_id/average` - Get average rating for product

## Admin Configuration System

### Features
- Centralized configuration management
- Per-section configuration updates
- Feature flag management
- System monitoring dashboard
- Real-time configuration changes
- Configuration backup/restore

### Services
- Admin Configuration Service (Port 3006)
- Configuration Management
- System Monitoring

### Database Changes
```sql
-- System Configuration Table
CREATE TABLE system_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(255) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    setting_type ENUM('string', 'number', 'boolean', 'json', 'array') DEFAULT 'string',
    is_public BOOLEAN DEFAULT FALSE,
    is_encrypted BOOLEAN DEFAULT FALSE,
    category VARCHAR(100),
    sort_order INT DEFAULT 0,
    active BOOLEAN DEFAULT TRUE,
    created_by INT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(user_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    INDEX idx_setting_key (setting_key),
    INDEX idx_category (category),
    INDEX idx_active (active)
);
```

### Configuration Categories
1. **Site Settings**: Branding, contact info, timezone
2. **Shop Settings**: Registration, checkout, wishlist
3. **Tax Settings**: Tax rates, calculation methods
4. **Shipping Settings**: Methods, costs, zones
5. **Payment Settings**: Gateways, methods, options
6. **SEO Settings**: Meta tags, schemas, analytics
7. **Social Media**: Login, sharing, accounts
8. **Notifications**: Email, SMS, push settings
9. **Advanced**: Caching, security, performance

### API Endpoints
- `GET /settings` - Get all configuration settings
- `GET /settings/:section` - Get configuration for specific section
- `PUT /settings` - Update configuration settings
- `DELETE /settings/reset` - Reset configuration to defaults
- `GET /status` - Get system status and statistics
- `GET /overview` - Get system configuration overview
- `GET /feature-flags` - Get all feature flags
- `PUT /feature-flags/:flag_name` - Toggle feature flag

## Payment Gateway Integration

### Features
- Multiple payment methods support
- Real-time payment processing
- Payment refunds and reversals
- Multi-currency payment support
- Fraud detection integration
- Payment security (PCI DSS)

### Services
- Payment Service (Port 3004)
- Payment Processing
- Payment Gateway Integration

### API Endpoints
- `POST /process` - Process payment for order
- `GET /history` - Get payment history for user
- `GET /:payment_id` - Get payment by ID
- `POST /refund` - Refund payment (admin only)
- `GET /` - Get all payments (admin only)
- `POST /webhook` - Payment gateway webhook
- `GET /methods/:country_code` - Get payment methods for country

## API Documentation

### Authentication
All endpoints except login/register require JWT token in Authorization header:
```
Authorization: Bearer <jwt_token>
```

### Common Response Format
```json
{
  "message": "Success message",
  "data": { ... },
  "timestamp": "ISO datetime"
}
```

### Error Response Format
```json
{
  "message": "Error message",
  "error": "Detailed error",
  "code": "ERROR_CODE",
  "timestamp": "ISO datetime"
}
```

### Rate Limiting
All services implement rate limiting:
- 100 requests per 15 minutes per IP for anonymous users
- 500 requests per 15 minutes per IP for authenticated users
- 1000 requests per 15 minutes per IP for admin users

## Environment Variables

### Required Environment Variables
```
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=ecommerce_platform

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key

# Social Login (for actual deployment)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret

# Payment Gateway (for actual deployment)
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
```

## Deployment Notes

### Docker Configuration
All services are containerized with Docker and orchestrated using Docker Compose. The system includes:
- Nginx as reverse proxy
- Redis for caching and session storage
- MySQL database
- All microservices running in separate containers

### OCI Always Free Tier Compliance
- Uses minimal resource configuration (1 OCPU, 1GB RAM)
- Leverages Always Free tier MySQL database
- Optimized for free-tier resource limitations
- Includes auto-scaling considerations for paid usage

### Hostinger Integration
- Frontend PWA deployment ready
- SSL certificate integration
- Performance optimization for shared hosting
- CDN-ready assets
```

This documentation covers all the new features and enhancements implemented in the platform.