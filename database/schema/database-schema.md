# Database Schema Design for AI-Powered E-Commerce Platform

## Entity Relationship Diagram (ERD) Description

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│    Users        │       │   Categories    │       │    Products     │
│─────────────────│       │─────────────────│       │─────────────────│
│ - user_id (PK)  │       │ - cat_id (PK)   │       │ - prod_id (PK)  │
│ - email         │       │ - name          │       │ - name          │
│ - password_hash │       │ - description   │       │ - description   │
│ - first_name    │       │ - image_url     │       │ - price         │
│ - last_name     │       │ - parent_cat_id │       │ - stock_qty     │
│ - phone         │       └─────────┬───────┘       │ - category_id   │
│ - address       │                 │               │ - seller_id     │
│ - city          │                 │               │ - rating        │
│ - country       │                 │               │ - created_at    │
│ - user_type     │                 │ M             │ - updated_at    │
│ - created_at    │                 │               └─────────┬───────┘
│ - updated_at    │                 │                         │
└─────────┬───────┘                 │                         │ N
          │                         │                         │
          │                         │    ┌─────────────────────▼───────┐
          │                         │    │    Product_Category         │
          │                         │    │─────────────────────────────│
          │ N                       │    │ - prod_id (PK, FK)          │
          │                         │    │ - cat_id (PK, FK)           │
          │                         │    └─────────────────────────────┘
    M     │                         │
┌─────────▼────────┐                │
│   User_Addresses │                │
│──────────────────│                │
│ - addr_id (PK)   │                │
│ - user_id (FK)   │                │
│ - address_line1  │                │
│ - address_line2  │                │
│ - city           │                │
│ - state          │                │
│ - country        │                │
│ - postal_code    │                │
│ - is_default     │                │
│ - created_at     │                │
└─────────┬────────┘                │
          │                         │
          │ N                       │
          │                         │
┌─────────▼────────┐                │
│   Orders         │                │
│──────────────────│                │
│ - order_id (PK)  │                │
│ - user_id (FK)   │                │
│ - total_amount   │                │
│ - status         │                │
│ - created_at     │                │
│ - updated_at     │                │
└─────────┬────────┘                │
          │                         │
          │ N                       │
          │                         │
┌─────────▼────────┐                │
│  Order_Items     │                │
│──────────────────│                │
│ - item_id (PK)   │                │
│ - order_id (FK)  │                │
│ - prod_id (FK)   │                │
│ - quantity       │                │
│ - price          │                │
└─────────┬────────┘                │
          │                         │
          │ N                       │
          │                         │
┌─────────▼────────┐                │
│  Payments        │                │
│──────────────────│                │
│ - payment_id (PK)│                │
│ - order_id (FK)  │                │
│ - amount         │                │
│ - provider       │                │
│ - transaction_id │                │
│ - status         │                │
│ - created_at     │                │
└──────────────────┘                │
                                      │
                                      │
┌─────────────────┐                   │
│   Sellers       │                   │
│─────────────────│                   │
│ - seller_id (PK)│                   │
│ - company_name  │                   │
│ - description   │                   │
│ - rating        │                   │
│ - user_id (FK)  │                   │
│ - created_at    │                   │
└─────────┬───────┘                   │
          │                           │
          │ N                         │
          │                           │
┌─────────▼────────┐                  │
│ Seller_Products  │                  │
│──────────────────│                  │
│ - seller_prod_id │                  │
│     (PK)         │                  │
│ - seller_id (FK) │◄─────────────────┘
│ - prod_id (FK)   │
│ - stock_quantity │
│ - selling_price  │
│ - created_at     │
└──────────────────┘
```

## Database Schema (MySQL)

### 1. Users Table
```sql
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    user_type ENUM('customer', 'seller', 'admin', 'support') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_user_type (user_type)
);
```

### 2. Categories Table
```sql
CREATE TABLE categories (
    cat_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE,
    description TEXT,
    image_url VARCHAR(500),
    parent_cat_id INT,
    level INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_cat_id) REFERENCES categories(cat_id),
    INDEX idx_parent_cat (parent_cat_id),
    INDEX idx_slug (slug)
);
```

### 3. Products Table
```sql
CREATE TABLE products (
    prod_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    description LONGTEXT,
    short_description VARCHAR(500),
    price DECIMAL(10, 2) NOT NULL,
    sale_price DECIMAL(10, 2),
    cost_price DECIMAL(10, 2),
    sku VARCHAR(100) UNIQUE,
    stock_quantity INT DEFAULT 0,
    min_stock_level INT DEFAULT 0,
    weight DECIMAL(8, 2),
    dimensions VARCHAR(100), -- e.g., "LxWxH"
    brand VARCHAR(100),
    model VARCHAR(100),
    color VARCHAR(50),
    size VARCHAR(50),
    material VARCHAR(100),
    category_id INT,
    seller_id INT,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    num_reviews INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(cat_id),
    FOREIGN KEY (seller_id) REFERENCES users(user_id),
    INDEX idx_category (category_id),
    INDEX idx_seller (seller_id),
    INDEX idx_price (price),
    INDEX idx_rating (rating),
    INDEX idx_slug (slug),
    INDEX idx_sku (sku),
    INDEX idx_status (is_active, is_deleted)
);
```

### 4. User Addresses Table
```sql
CREATE TABLE user_addresses (
    addr_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    address_type ENUM('home', 'office', 'other') DEFAULT 'home',
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_default (user_id, is_default)
);
```

### 5. Orders Table
```sql
CREATE TABLE orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    billing_address_id INT,
    shipping_address_id INT,
    order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded') DEFAULT 'pending',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    payment_method VARCHAR(50),
    subtotal DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) DEFAULT 0.00,
    shipping_cost DECIMAL(10, 2) DEFAULT 0.00,
    discount_amount DECIMAL(10, 2) DEFAULT 0.00,
    total_amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    tracking_number VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (billing_address_id) REFERENCES user_addresses(addr_id),
    FOREIGN KEY (shipping_address_id) REFERENCES user_addresses(addr_id),
    INDEX idx_user_id (user_id),
    INDEX idx_order_status (order_status),
    INDEX idx_payment_status (payment_status),
    INDEX idx_order_number (order_number),
    INDEX idx_created_at (created_at)
);
```

### 6. Order Items Table
```sql
CREATE TABLE order_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    prod_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    INDEX idx_order_id (order_id),
    INDEX idx_prod_id (prod_id)
);
```

### 7. Payments Table
```sql
CREATE TABLE payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    payment_gateway VARCHAR(50),
    transaction_id VARCHAR(255),
    payment_status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
    payment_response TEXT, -- JSON response from payment gateway
    is_refund BOOLEAN DEFAULT FALSE,
    refund_transaction_id VARCHAR(255),
    refund_amount DECIMAL(10, 2),
    refunded_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    INDEX idx_order_id (order_id),
    INDEX idx_transaction_id (transaction_id),
    INDEX idx_payment_status (payment_status)
);
```

### 8. Product Images Table
```sql
CREATE TABLE product_images (
    img_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    is_primary BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    INDEX idx_prod_id (prod_id),
    INDEX idx_primary (prod_id, is_primary)
);
```

### 9. Reviews and Ratings Table
```sql
CREATE TABLE reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(255),
    review_text TEXT,
    is_verified_purchase BOOLEAN DEFAULT FALSE,
    is_approved BOOLEAN DEFAULT FALSE,
    helpful_count INT DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    UNIQUE KEY unique_user_product_review (user_id, prod_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_rating (rating),
    INDEX idx_approved (is_approved, is_deleted)
);
```

### 10. Shopping Cart Table
```sql
CREATE TABLE cart (
    cart_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    session_id VARCHAR(255), -- for guest users
    prod_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_session_product (user_id, session_id, prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_session_id (session_id)
);
```

### 11. Coupons Table
```sql
CREATE TABLE coupons (
    coupon_id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    discount_type ENUM('percentage', 'fixed_amount') NOT NULL,
    discount_value DECIMAL(10, 2) NOT NULL,
    minimum_order_amount DECIMAL(10, 2) DEFAULT 0.00,
    maximum_discount_amount DECIMAL(10, 2),
    usage_limit INT,
    used_count INT DEFAULT 0,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_code (code),
    INDEX idx_dates (start_date, end_date),
    INDEX idx_active (is_active)
);
```

### 12. Coupon Usage Table
```sql
CREATE TABLE coupon_usage (
    usage_id INT AUTO_INCREMENT PRIMARY KEY,
    coupon_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coupon_id) REFERENCES coupons(coupon_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    UNIQUE KEY unique_coupon_user_order (coupon_id, user_id, order_id)
);
```

### 13. Wishlist Table
```sql
CREATE TABLE wishlist (
    wishlist_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    prod_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_product (user_id, prod_id),
    INDEX idx_user_id (user_id)
);
```

### 14. Product Tags Table
```sql
CREATE TABLE tags (
    tag_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE product_tags (
    prod_tag_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    tag_id INT NOT NULL,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE,
    UNIQUE KEY unique_product_tag (prod_id, tag_id),
    INDEX idx_product (prod_id),
    INDEX idx_tag (tag_id)
);
```

### 15. Sellers Table
```sql
CREATE TABLE sellers (
    seller_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    description TEXT,
    business_license VARCHAR(255),
    tax_id VARCHAR(100),
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(255),
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    rating DECIMAL(3, 2) DEFAULT 0.00,
    num_reviews INT DEFAULT 0,
    is_approved BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT FALSE,
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    UNIQUE KEY unique_company_name (company_name),
    INDEX idx_user_id (user_id),
    INDEX idx_status (is_approved, is_active)
);
```

### 16. Product Inventory Table
```sql
CREATE TABLE product_inventory (
    inv_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    seller_id INT NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0, -- for pending orders
    available_quantity INT GENERATED ALWAYS AS (stock_quantity - reserved_quantity) STORED,
    min_stock_level INT DEFAULT 0,
    max_stock_level INT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    FOREIGN KEY (seller_id) REFERENCES sellers(seller_id),
    UNIQUE KEY unique_product_seller (prod_id, seller_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_available (available_quantity)
);
```

### 17. Support Tickets Table
```sql
CREATE TABLE support_tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_id INT,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
    status ENUM('open', 'in_progress', 'resolved', 'closed') DEFAULT 'open',
    assigned_to INT, -- support agent user_id
    resolution_details TEXT,
    resolved_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (assigned_to) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_status (status),
    INDEX idx_priority (priority),
    INDEX idx_assigned_to (assigned_to)
);
```

### 18. Product Analytics Table
```sql
CREATE TABLE product_analytics (
    analytics_id INT AUTO_INCREMENT PRIMARY KEY,
    prod_id INT NOT NULL,
    date_recorded DATE NOT NULL,
    views_count INT DEFAULT 0,
    add_to_cart_count INT DEFAULT 0,
    purchase_count INT DEFAULT 0,
    revenue DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    UNIQUE KEY unique_prod_date (prod_id, date_recorded),
    INDEX idx_prod_id (prod_id),
    INDEX idx_date (date_recorded)
);
```

### 19. User Sessions Table (for analytics)
```sql
CREATE TABLE user_sessions (
    session_id VARCHAR(255) PRIMARY KEY,
    user_id INT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_started_at (started_at),
    INDEX idx_last_activity (last_activity)
);
```

### 20. AI Recommendations Table
```sql
CREATE TABLE ai_recommendations (
    recommendation_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    session_id VARCHAR(255),
    prod_id INT NOT NULL,
    recommendation_type ENUM('collaborative', 'content_based', 'trending', 'seasonal') NOT NULL,
    reason TEXT, -- Why this product was recommended
    score DECIMAL(5, 4), -- Confidence score (0.0000 to 1.0000)
    clicked BOOLEAN DEFAULT FALSE,
    purchased BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (prod_id) REFERENCES products(prod_id),
    INDEX idx_user_id (user_id),
    INDEX idx_prod_id (prod_id),
    INDEX idx_type (recommendation_type),
    INDEX idx_created_at (created_at)
);
```

## Indexing Strategy

The schema includes strategic indexing to optimize common queries:

1. **Primary Lookups**: All foreign key columns are indexed
2. **Filtering**: Status fields and boolean flags have indexes
3. **Search**: Email, product name, and category fields have indexes
4. **Performance**: Time-based indexes for reporting queries
5. **Uniqueness**: Unique constraints prevent data duplication

## Triggers and Procedures (Sample)

### Trigger to Update Product Rating
```sql
DELIMITER $$
CREATE TRIGGER update_product_rating 
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
    UPDATE products 
    SET rating = (
        SELECT AVG(rating) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    ),
    num_reviews = (
        SELECT COUNT(*) 
        FROM reviews 
        WHERE prod_id = NEW.prod_id 
        AND is_approved = TRUE 
        AND is_deleted = FALSE
    )
    WHERE prod_id = NEW.prod_id;
END$$
DELIMITER ;
```

### Function to Generate Order Number
```sql
DELIMITER $$
CREATE FUNCTION generate_order_number() 
RETURNS VARCHAR(50)
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE order_num VARCHAR(50);
    DECLARE current_date VARCHAR(8);
    
    SET current_date = DATE_FORMAT(NOW(), '%Y%m%d');
    SET order_num = CONCAT('ORD', current_date, LPAD(FLOOR(RAND() * 1000000), 6, '0'));
    
    WHILE EXISTS(SELECT 1 FROM orders WHERE order_number = order_num) DO
        SET order_num = CONCAT('ORD', current_date, LPAD(FLOOR(RAND() * 1000000), 6, '0'));
    END WHILE;
    
    RETURN order_num;
END$$
DELIMITER ;
```

This database schema provides:
- Complete data model for an e-commerce platform
- Support for multiple sellers, products, orders, and users
- Analytics and AI recommendation tracking
- Support ticketing system
- Flexible categorization system
- Inventory management
- Customer reviews and ratings
- Shopping cart and wishlist functionality
- Proper indexing for performance
- Triggers and functions for business logic automation