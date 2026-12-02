# AI-Powered E-Commerce Platform API Documentation

## Overview

This document provides comprehensive API documentation for the AI-Powered E-Commerce Platform microservices architecture. The platform consists of multiple services that communicate via REST APIs.

## Base URLs

### Production
- **API Gateway**: `https://api.easyshop.echelonxventures.org`
- **User Service**: `https://api.easyshop.echelonxventures.org/api/user`
- **Product Service**: `https://api.easyshop.echelonxventures.org/api/product`
- **Order Service**: `https://api.easyshop.echelonxventures.org/api/order`
- **Payment Service**: `https://api.easyshop.echelonxventures.org/api/payment`
- **AI/ML Service**: `https://api.easyshop.echelonxventures.org/api/ai`

### Local Development
- **User Service**: `http://localhost:3001`
- **Product Service**: `http://localhost:3002`
- **Order Service**: `http://localhost:3003`
- **Payment Service**: `http://localhost:3004`
- **AI/ML Service**: `http://localhost:8000`

## Authentication

Most endpoints require authentication using JWT tokens. Include the token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

## Common Response Format

All API endpoints follow a consistent response format:

**Success Response:**
```json
{
  "message": "Success message",
  "data": { ... }
}
```

**Error Response:**
```json
{
  "message": "Error message",
  "error": "Error details"
}
```

## User Service API (Port 3001)

### Authentication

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
  "user_type": "customer"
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

### User Profile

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
  "phone": "+0987654321"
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
    "created_at": "2023-01-01T12:00:00Z"
  }
]
```

## Product Service API (Port 3002)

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

**Response:**
```json
{
  "products": [
    {
      "prod_id": 1,
      "name": "iPhone 15 Pro",
      "description": "Latest Apple iPhone...",
      "price": 999.99,
      "stock_quantity": 50,
      "category_name": "Smartphones",
      "rating": 4.8,
      "num_reviews": 42,
      "is_active": true,
      "is_featured": true,
      "primary_image": "https://example.com/image.jpg"
    }
  ],
  "pagination": {
    "current_page": 1,
    "total_pages": 5,
    "total_items": 100,
    "items_per_page": 20
  }
}
```

#### GET /products/{prod_id}
Get a specific product by ID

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
  ]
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
  "is_featured": false
}
```

**Response:**
```json
{
  "message": "Product created successfully",
  "prod_id": 123
}
```

#### PUT /products/{prod_id}
Update a product (seller/admin only)

**Request Body:**
```json
{
  "name": "Updated Product Name",
  "price": 89.99,
  "stock_quantity": 80
}
```

**Response:**
```json
{
  "message": "Product updated successfully"
}
```

#### DELETE /products/{prod_id}
Delete a product (mark as deleted) (seller/admin only)

**Response:**
```json
{
  "message": "Product deleted successfully"
}
```

## Order Service API (Port 3003)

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
  "coupon_code": "SAVE10"
}
```

**Response:**
```json
{
  "message": "Order created successfully",
  "order_id": 456,
  "order_number": "ORD202312010001",
  "total_amount": 199.98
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

#### PUT /orders/{order_id}/status
Update order status (admin/seller only)

**Request Body:**
```json
{
  "order_status": "shipped"
}
```

**Response:**
```json
{
  "message": "Order status updated successfully"
}
```

## Payment Service API (Port 3004)

### Payment Processing

#### POST /payment/process
Process payment for an order (requires authentication)

**Request Body:**
```json
{
  "order_id": 456,
  "payment_method": "credit_card"
}
```

**Response:**
```json
{
  "message": "Payment processed successfully",
  "payment_id": "txn_123456789",
  "payment_status": "completed"
}
```

#### GET /payment/history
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
    "created_at": "2023-12-01T10:05:00Z"
  }
]
```

## AI/ML Service API (Port 8000)

### Recommendations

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

### Chatbot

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

### Dynamic Pricing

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

## Error Codes

- `400`: Bad Request - Invalid input parameters
- `401`: Unauthorized - Authentication required
- `403`: Forbidden - Insufficient privileges
- `404`: Not Found - Resource not found
- `409`: Conflict - Resource already exists
- `500`: Internal Server Error - Server error

## Rate Limiting

All services implement rate limiting to prevent abuse:
- Anonymous users: 100 requests per 15 minutes
- Authenticated users: 500 requests per 15 minutes
- Admin users: 1000 requests per 15 minutes
