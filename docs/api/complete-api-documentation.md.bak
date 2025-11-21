# Complete API Documentation for AI-Powered E-Commerce Platform

## Table of Contents
1. [Overview](#overview)
2. [Authentication](#authentication)
3. [User Service (Port 3001)](#user-service-port-3001)
4. [Product Service (Port 3002)](#product-service-port-3002)
5. [Order Service (Port 3003)](#order-service-port-3003)
6. [Payment Service (Port 3004)](#payment-service-port-3004)
7. [Notification Service (Port 3005)](#notification-service-port-3005)
8. [Admin Configuration Service (Port 3006)](#admin-configuration-service-port-3006)
9. [Reviews Service (Port 3007)](#reviews-service-port-3007)
10. [Currency & Localization Service (Port 3008)](#currency--localization-service-port-3008)
11. [Language Service (Port 3009)](#language-service-port-3009)
12. [Loyalty Service (Port 3010)](#loyalty-service-port-3010)
13. [AI/ML Service (Port 8000)](#ai/ml-service-port-8000)
14. [Admin/Seller Service (Port 3006)](#admin/seller-service-port-3006)

## Overview

This API documentation covers all the services in the microservices architecture of the AI-Powered E-Commerce Platform. Each service runs on a dedicated port with specific responsibilities.

### Base URLs
- **User Service**: `http://localhost:3001`
- **Product Service**: `http://localhost:3002`
- **Order Service**: `http://localhost:3003`
- **Payment Service**: `http://localhost:3004`
- **Notification Service**: `http://localhost:3005`
- **Admin Configuration Service**: `http://localhost:3006`
- **Reviews Service**: `http://localhost:3007`
- **Currency Service**: `http://localhost:3008`
- **Language Service**: `http://localhost:3009`
- **Loyalty Service**: `http://localhost:3010`
- **AI/ML Service**: `http://localhost:8000`

### Common Response Format
```json
{
  "message": "Success or error message",
  "data": { /* Response data */ },
  "timestamp": "2023-12-17T10:00:00Z"
}
```

### Common Error Response
```json
{
  "message": "Error message",
  "error": "Technical error details",
  "timestamp": "2023-12-17T10:00:00Z"
}
```

### Rate Limiting
All services implement rate limiting:
- Anonymous users: 100 requests per 15 minutes
- Authenticated users: 500 requests per 15 minutes
- Admin users: 1000 requests per 15 minutes

## Authentication

Most endpoints require JWT authentication:

```
Authorization: Bearer <jwt_token>
```

### Token Generation
Tokens are generated during login and have a 24-hour expiration. Refresh tokens may be implemented for longer sessions.

---

## User Service (Port 3001)

### Authentication Endpoints

#### POST /register
Register a new user

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "secure_password",
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "user_type": "customer",
  "social_id": "social_account_id",
  "social_provider": "google"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "user_id": 123,
  "token": "jwt_token"
}
```

#### POST /login
Login an existing user

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "secure_password"
}
```

**Response:**
```json
{
  "message": "Login successful",
  "token": "jwt_token",
  "user": {
    "user_id": 123,
    "email": "user@example.com",
    "user_type": "customer"
  }
}
```

#### POST /oauth/login
Social media login endpoint

**Request Body:**
```json
{
  "provider": "google|facebook|twitter",
  "access_token": "valid_oauth_access_token",
  "id_token": "optional_id_token"
}
```

**Response:**
```json
{
  "message": "Provider login successful",
  "token": "jwt_token",
  "user": {
    "user_id": 123,
    "email": "user@example.com",
    "user_type": "customer"
  }
}
```

### User Profile Endpoints

#### GET /profile
Get user profile (requires authentication)

**Response:**
```json
{
  "user_id": 123,
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "user_type": "customer",
  "social_provider": "google",
  "preferred_language": "en",
  "created_at": "2023-01-01T12:00:00Z"
}
```

#### PUT /profile
Update user profile (requires authentication)

**Request Body:**
```json
{
  "first_name": "Jane",
  "last_name": "Smith",
  "phone": "+0987654321",
  "preferred_language": "es"
}
```

**Response:**
```json
{
  "message": "Profile updated successfully"
}
```

### Admin Endpoints

#### GET /
Get all users (admin only)

**Response:**
```json
[
  {
    "user_id": 123,
    "email": "user@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "phone": "+1234567890",
    "user_type": "customer",
    "is_active": true,
    "social_provider": "google",
    "created_at": "2023-01-01T12:00:00Z"
  }
]
```

---

## Product Service (Port 3002)

### Product Management

#### GET /products
Get all products with filtering and pagination

**Query Parameters:**
- `category_id`: Filter by category ID
- `min_price`: Minimum price filter
- `max_price`: Maximum price filter
- `search`: Search term for product name/description
- `sort_by`: Sort field (name, price, rating, created_at) - default: created_at
- `order`: Sort order (ASC, DESC) - default: DESC
- `page`: Page number - default: 1
- `limit`: Items per page - default: 20
- `country_code`: Country for price localization
- `currency`: Currency for price display

**Response:**
```json
{
  "products": [
    {
      "prod_id": 1,
      "name": "iPhone 15 Pro",
      "description": "Latest Apple iPhone...",
      "price": 999.99,
      "sale_price": 949.99,
      "stock_quantity": 50,
      "category_name": "Smartphones",
      "rating": 4.8,
      "num_reviews": 42,
      "is_active": true,
      "is_featured": true,
      "primary_image": "https://example.com/image.jpg",
      "localized_price": 1099.99,
      "currency": "EUR",
      "tax_rate": 0.19,
      "price_incl_tax": 1299.99
    }
  ],
  "pagination": {
    "current_page": 1,
    "total_pages": 5,
    "total_items": 100,
    "items_per_page": 20
  },
  "locale": {
    "country": "Germany",
    "country_code": "DE",
    "currency": "EUR",
    "tax_rate": 0.19
  }
}
```

#### GET /products/{prod_id}
Get a specific product by ID (supports localization)

**Query Parameters:**
- `country_code`: Country for price localization
- `currency`: Currency for price display

**Response:**
```json
{
  "prod_id": 1,
  "name": "iPhone 15 Pro",
  "description": "Latest Apple iPhone...",
  "price": 999.99,
  "sale_price": 949.99,
  "stock_quantity": 50,
  "category_name": "Smartphones",
  "rating": 4.8,
  "num_reviews": 42,
  "images": [
    {
      "image_url": "https://example.com/image1.jpg",
      "alt_text": "Front view",
      "is_primary": true
    }
  ],
  "localized_price": 1099.99,
  "currency": "EUR",
  "tax_rate": 0.19,
  "price_incl_tax": 1299.99
}
```

#### POST /products
Create a new product (seller/admin only)

**Request Body:**
```json
{
  "name": "New Product",
  "description": "Product description",
  "price": 99.99,
  "stock_quantity": 100,
  "category_id": 1,
  "is_featured": false,
  "attributes": {
    "color": "Blue",
    "size": "Large",
    "material": "Cotton"
  },
  "images": [
    {
      "image_url": "https://example.com/image1.jpg",
      "alt_text": "Front view"
    }
  ]
}
```

**Response:**
```json
{
  "message": "Product created successfully",
  "prod_id": 123
}
```

---

## Order Service (Port 3003)

### Order Management

#### POST /orders
Create a new order (requires authentication)

**Request Body:**
```json
{
  "billing_address_id": 123,
  "shipping_address_id": 123,
  "items": [
    {
      "prod_id": 1,
      "quantity": 2
    }
  ],
  "payment_method": "credit_card",
  "coupon_code": "SAVE10",
  "points_to_use": 100
}
```

**Response:**
```json
{
  "message": "Order created successfully",
  "order_id": 456,
  "order_number": "ORD202312010001",
  "total_amount": 199.98,
  "points_earned": 199
}
```

#### GET /orders/my-orders
Get user's orders (requires authentication)

**Response:**
```json
[
  {
    "order_id": 456,
    "order_number": "ORD202312010001",
    "order_status": "delivered",
    "payment_status": "paid",
    "total_amount": 199.98,
    "points_earned": 199,
    "created_at": "2023-12-01T10:00:00Z",
    "item_count": 2
  }
]
```

#### GET /orders/{order_id}
Get order details by ID (requires authentication)

**Response:**
```json
{
  "order_id": 456,
  "order_number": "ORD202312010001",
  "order_status": "delivered",
  "payment_status": "paid",
  "total_amount": 199.98,
  "points_earned": 199,
  "created_at": "2023-12-01T10:00:00Z",
  "updated_at": "2023-12-05T14:30:00Z",
  "items": [
    {
      "item_id": 789,
      "prod_id": 1,
      "quantity": 2,
      "unit_price": 99.99,
      "total_price": 199.98,
      "product_name": "iPhone 15 Pro",
      "product_image": "https://example.com/image.jpg"
    }
  ],
  "payments": [
    {
      "payment_id": 101,
      "amount": 199.98,
      "payment_method": "credit_card",
      "payment_status": "completed",
      "transaction_id": "txn_123456789",
      "created_at": "2023-12-01T10:05:00Z"
    }
  ]
}
```

---

## Payment Service (Port 3004)

### Payment Processing

#### POST /process
Process payment for an order (requires authentication)

**Request Body:**
```json
{
  "order_id": 456,
  "payment_method": "credit_card",
  "currency": "USD",
  "country": "US"
}
```

**Response:**
```json
{
  "message": "Payment processed successfully",
  "payment_id": "txn_123456789",
  "payment_status": "completed",
  "transaction_id": "ch_abc123xyz"
}
```

#### GET /history
Get user's payment history (requires authentication)

**Response:**
```json
[
  {
    "payment_id": 101,
    "order_number": "ORD202312010001",
    "amount": 199.98,
    "payment_method": "credit_card",
    "payment_status": "completed",
    "currency": "USD",
    "created_at": "2023-12-01T10:05:00Z"
  }
]
```

---

## Notification Service (Port 3005)

### Notification Management

#### POST /send
Send a notification (admin/seller only)

**Request Body:**
```json
{
  "user_id": 123,
  "notification_type": "email",
  "title": "Order Shipped!",
  "message": "Your order has been shipped.",
  "email": "user@example.com",
  "phone": "+1234567890"
}
```

**Response:**
```json
{
  "message": "Notification sent successfully",
  "notification_id": 12345
}
```

#### GET /user/{user_id}
Get user's notifications (requires authentication)

**Response:**
```json
[
  {
    "notification_id": 12345,
    "notification_type": "email",
    "title": "Order Shipped!",
    "message": "Your order has been shipped.",
    "status": "sent",
    "created_at": "2023-12-01T10:00:00Z"
  }
]
```

---

## Admin Configuration Service (Port 3006)

### System Configuration

#### GET /settings
Get all configuration settings (admin only)

**Response:**
```json
{
  "site": {
    "name": "AI E-Commerce Platform",
    "description": "AI-Powered E-Commerce Platform...",
    "timezone": "UTC",
    "currency": "USD",
    "locale": "en-US"
  },
  "shop": {
    "enable_registration": true,
    "enable_guest_checkout": true,
    "enable_wishlist": true
  },
  "tax": {
    "enable_tax": true,
    "tax_rate": 0.08,
    "calculate_tax_based_on": "shipping_address"
  }
}
```

#### PUT /settings
Update configuration settings (admin only)

**Request Body:**
```json
{
  "shop": {
    "enable_registration": true,
    "enable_guest_checkout": false
  },
  "tax": {
    "tax_rate": 0.10
  }
}
```

**Response:**
```json
{
  "message": "Configuration settings updated successfully",
  "updated_settings": {
    "shop": {
      "enable_registration": true,
      "enable_guest_checkout": false
    },
    "tax": {
      "tax_rate": 0.10
    }
  }
}
```

#### GET /status
Get system status and statistics (admin only)

**Response:**
```json
{
  "system_status": {
    "server_time": "2023-12-17T10:00:00Z",
    "uptime": 3600,
    "memory_usage": {},
    "database_status": "connected"
  },
  "user_statistics": [
    {
      "user_type": "customer",
      "count": 1000
    }
  ],
  "product_statistics": {
    "total_products": 500,
    "total_stock": 10000,
    "avg_price": 49.99
  }
}
```

---

## Reviews Service (Port 3007)

### Reviews and Ratings

#### GET /product/{prod_id}
Get reviews for a product

**Query Parameters:**
- `page`: Page number - default: 1
- `limit`: Items per page - default: 10
- `sort`: Sort order (newest, highest, lowest, helpful) - default: newest
- `verified_only`: Only verified purchases - default: false

**Response:**
```json
{
  "reviews": [
    {
      "review_id": 123,
      "prod_id": 1,
      "user_id": 456,
      "first_name": "John",
      "last_name": "Doe",
      "rating": 5,
      "title": "Excellent product!",
      "review_text": "Very good product...",
      "is_verified_purchase": true,
      "helpful_count": 10,
      "total_votes": 12,
      "image_count": 2,
      "created_at": "2023-12-01T10:00:00Z"
    }
  ],
  "pagination": {
    "current_page": 1,
    "total_pages": 5,
    "total_items": 50,
    "items_per_page": 10
  },
  "rating_distribution": {
    "5": 30,
    "4": 15,
    "3": 4,
    "2": 1,
    "1": 0
  }
}
```

#### POST /
Create a new review (requires authentication)

**Request Body:**
```json
{
  "prod_id": 1,
  "rating": 5,
  "title": "Excellent product!",
  "review_text": "This product is amazing!",
  "images": [
    {
      "url": "https://example.com/image1.jpg",
      "alt_text": "Product view"
    }
  ]
}
```

**Response:**
```json
{
  "message": "Review submitted successfully. Awaiting approval.",
  "review_id": 123
}
```

---

## Currency & Localization Service (Port 3008)

### Multi-Country and Multi-Currency Support

#### GET /countries
Get all supported countries

**Response:**
```json
{
  "US": {
    "name": "United States",
    "currency": "USD",
    "symbol": "$",
    "tax_rate": 0.08
  },
  "CA": {
    "name": "Canada",
    "currency": "CAD",
    "symbol": "C$",
    "tax_rate": 0.05
  }
}
```

#### GET /currencies/rates
Get currency conversion rates

**Response:**
```json
{
  "base_currency": "USD",
  "rates": {
    "USD": 1.0,
    "EUR": 0.85,
    "GBP": 0.73,
    "JPY": 110.0
  },
  "last_updated": "2023-12-17T09:00:00Z"
}
```

#### GET /currencies/convert
Convert price between currencies

**Query Parameters:**
- `from`: Source currency code
- `to`: Target currency code
- `amount`: Amount to convert

**Response:**
```json
{
  "original_amount": 100,
  "original_currency": "USD",
  "converted_amount": 85,
  "converted_currency": "EUR",
  "exchange_rate": 0.85
}
```

#### GET /shipping/{country_code}
Get shipping options for a country

**Response:**
```json
{
  "country": "US",
  "options": [
    {
      "id": "standard",
      "name": "Standard Shipping",
      "cost": 5.99,
      "delivery_time": "5-7 business days"
    }
  ]
}
```

---

## Language Service (Port 3009)

### Multi-Language Support

#### GET /languages
Get all supported languages

**Response:**
```json
{
  "en": {
    "name": "English",
    "native_name": "English",
    "flag": "🇺🇸"
  },
  "es": {
    "name": "Spanish",
    "native_name": "Español",
    "flag": "🇪🇸"
  }
}
```

#### GET /translations/{lang_code}/{key}
Get translation for a specific key

**Response:**
```json
{
  "key": "welcome",
  "translation": "Welcome",
  "language": "en"
}
```

#### GET /ui/{lang_code}
Get translations for UI components

**Response:**
```json
{
  "language": "es",
  "component_translations": {
    "header": {
      "home": "Inicio",
      "products": "Productos",
      "cart": "Carrito"
    },
    "buttons": {
      "add_to_cart": "Añadir al carrito",
      "checkout": "Finalizar compra"
    }
  }
}
```

---

## Loyalty Service (Port 3010)

### Loyalty Programme

#### GET /status/{user_id}
Get user's loyalty status (requires authentication)

**Response:**
```json
{
  "user_id": 123,
  "is_member": true,
  "total_points": 1250,
  "points_used": 250,
  "points_available": 1000,
  "current_level": "silver",
  "level_name": "Silver Member",
  "progress_to_next_level": 75,
  "next_level": "gold",
  "next_level_points": 250,
  "rewards_available": [
    {
      "reward_id": 1,
      "reward_name": "10% Discount",
      "points_required": 500,
      "type": "discount"
    }
  ]
}
```

#### POST /award-points
Award points for an action (requires authentication)

**Request Body:**
```json
{
  "user_id": 123,
  "action_type": "purchase",
  "action_value": 100.50,
  "order_id": 456
}
```

**Response:**
```json
{
  "message": "100 points awarded successfully for purchase",
  "points_awarded": 100,
  "new_total_points": 1350
}
```

#### POST /redeem-reward
Redeem points for a reward (requires authentication)

**Request Body:**
```json
{
  "user_id": 123,
  "reward_id": 1
}
```

**Response:**
```json
{
  "message": "Reward \"10% Discount\" redeemed successfully!",
  "reward_name": "10% Discount",
  "points_used": 500,
  "new_available_points": 500,
  "coupon_code": "LOY_123456789",
  "coupon_expiry": "2024-01-17"
}
```

#### GET /leaderboard
Get loyalty leaderboard

**Query Parameters:**
- `limit`: Number of users - default: 10
- `time_period`: Time period (all_time, this_month, this_quarter, this_year) - default: all_time

**Response:**
```json
{
  "period": "all_time",
  "leaderboard": [
    {
      "rank": 1,
      "user_id": 123,
      "name": "John Doe",
      "available_points": 12500,
      "level": "platinum",
      "level_name": "Platinum Member"
    }
  ],
  "total_participants": 50
}
```

---

## AI/ML Service (Port 8000)

### AI-Powered Features

#### POST /recommendations
Get product recommendations

**Request Body:**
```json
{
  "user_id": 123,
  "session_id": "session_123",
  "limit": 10
}
```

**Response:**
```json
{
  "recommendations": [
    {
      "prod_id": 1,
      "name": "iPhone 15 Pro",
      "price": 999.99,
      "score": 0.95,
      "reason": "Users with similar preferences bought this"
    }
  ]
}
```

#### POST /chat
Chat with AI assistant

**Request Body:**
```json
{
  "user_input": "What products do you have?",
  "user_id": 123,
  "session_id": "session_123"
}
```

**Response:**
```json
{
  "response": "We have a wide range of products...",
  "intent": "product_inquiry"
}
```

#### POST /pricing
Get dynamic pricing suggestion

**Request Body:**
```json
{
  "prod_id": 1,
  "base_price": 999.99,
  "market_factors": {
    "competitor_price": 1049.99,
    "demand_level": 0.7,
    "inventory_level": 0.3
  }
}
```

**Response:**
```json
{
  "suggested_price": 989.99,
  "confidence": 0.85,
  "factors_considered": ["competitor_price", "demand_level"]
}
```

---

## Admin/Seller Service (Port 3006)

### Business Operations

#### GET /dashboard
Get dashboard statistics (requires authentication)

**Response:**
```json
{
  "userCounts": [
    {
      "user_type": "customer",
      "count": 1000
    }
  ],
  "orderCounts": [
    {
      "order_status": "delivered",
      "count": 500
    }
  ],
  "totalRevenue": 125430,
  "totalOrders": 1242,
  "totalProducts": 3421,
  "monthlyRevenue": [
    {
      "month": "2023-10",
      "revenue": 21000
    }
  ]
}
```

#### GET /sellers
Get all sellers (admin only)

**Response:**
```json
{
  "seller_id": 123,
  "company_name": "Tech Gadgets Inc.",
  "description": "Leading seller of electronic gadgets",
  "is_approved": true,
  "is_active": true,
  "rating": 4.8,
  "num_reviews": 42
}
```

---

## Error Codes

- `400`: Bad Request - Invalid input parameters
- `401`: Unauthorized - Authentication required
- `403`: Forbidden - Insufficient privileges
- `404`: Not Found - Resource not found
- `409`: Conflict - Resource already exists
- `422`: Unprocessable Entity - Validation error
- `429`: Too Many Requests - Rate limit exceeded
- `500`: Internal Server Error - Server error

## Security Headers

All services return appropriate security headers including:
- Strict-Transport-Security
- X-Content-Type-Options
- X-Frame-Options
- X-XSS-Protection