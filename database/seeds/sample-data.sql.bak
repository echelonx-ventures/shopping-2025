-- Sample Seed Data for E-Commerce Platform
-- This file contains sample data to populate the database for testing

USE ecommerce_platform;

-- Insert sample categories
INSERT INTO categories (name, slug, description, level) VALUES
('Electronics', 'electronics', 'Electronic devices and gadgets', 0),
('Computers & Tablets', 'computers-tablets', 'Laptops, desktops, and tablets', 1),
('Smartphones', 'smartphones', 'Mobile phones and accessories', 1),
('Cameras', 'cameras', 'Digital cameras and photography equipment', 1),
('Home & Garden', 'home-garden', 'Home improvement and gardening supplies', 0),
('Furniture', 'furniture', 'Indoor and outdoor furniture', 1),
('Kitchen & Dining', 'kitchen-dining', 'Kitchen appliances and dining sets', 1),
('Clothing', 'clothing', 'Apparel for men, women, and children', 0),
('Men\'s Fashion', 'mens-fashion', 'Clothing and accessories for men', 1),
('Women\'s Fashion', 'womens-fashion', 'Clothing and accessories for women', 1);

-- Insert sample users
INSERT INTO users (email, password_hash, first_name, last_name, phone, user_type) VALUES
('admin@ecommerce.com', '$2y$10$example_admin_password_hash', 'Admin', 'User', '+1234567890', 'admin'),
('seller1@ecommerce.com', '$2y$10$example_seller_password_hash', 'Tech', 'Seller', '+1234567891', 'seller'),
('customer1@ecommerce.com', '$2y$10$example_customer_password_hash', 'John', 'Doe', '+1234567892', 'customer'),
('customer2@ecommerce.com', '$2y$10$example_customer_password_hash', 'Jane', 'Smith', '+1234567893', 'customer'),
('support1@ecommerce.com', '$2y$10$example_support_password_hash', 'Support', 'Agent', '+1234567894', 'support');

-- Insert sample sellers
INSERT INTO sellers (user_id, company_name, description, is_approved, is_active, verification_status) VALUES
(2, 'Tech Gadgets Inc.', 'Leading seller of electronic gadgets', TRUE, TRUE, 'verified');

-- Insert sample products
INSERT INTO products (name, slug, description, price, stock_quantity, category_id, seller_id, is_active, is_featured) VALUES
('iPhone 15 Pro', 'iphone-15-pro', 'Latest Apple iPhone 15 Pro with advanced camera system', 999.99, 50, 3, 2, TRUE, TRUE),
('MacBook Air M2', 'macbook-air-m2', 'Apple MacBook Air with M2 chip', 1199.99, 25, 2, 2, TRUE),
('Sony Alpha A7 IV', 'sony-alpha-a7-iv', 'Professional mirrorless camera with 33MP sensor', 2499.99, 15, 4, 2, TRUE),
('Modern Leather Sofa', 'modern-leather-sofa', 'Comfortable 3-seater leather sofa for living room', 899.99, 10, 6, 2, FALSE),
('Stainless Steel Cookware Set', 'stainless-steel-cookware', '10-piece professional cookware set', 299.99, 30, 7, 2, FALSE),
('Men\'s Designer Watch', 'mens-designer-watch', 'Luxury stainless steel watch with leather strap', 349.99, 40, 9, 2, TRUE),
('Women\'s Evening Dress', 'womens-evening-dress', 'Elegant long evening dress for special occasions', 129.99, 20, 10, 2, FALSE);

-- Insert sample product images
INSERT INTO product_images (prod_id, image_url, alt_text, is_primary, sort_order) VALUES
(1, 'https://example.com/images/iphone15.jpg', 'iPhone 15 Pro', TRUE, 1),
(1, 'https://example.com/images/iphone15-back.jpg', 'iPhone 15 Pro back view', FALSE, 2),
(2, 'https://example.com/images/macbookair.jpg', 'MacBook Air M2', TRUE, 1),
(3, 'https://example.com/images/sonyalpha.jpg', 'Sony Alpha A7 IV', TRUE, 1),
(4, 'https://example.com/images/leathersofa.jpg', 'Modern Leather Sofa', TRUE, 1),
(5, 'https://example.com/images/cookware.jpg', 'Stainless Steel Cookware Set', TRUE, 1),
(6, 'https://example.com/images/watch.jpg', 'Men\'s Designer Watch', TRUE, 1),
(7, 'https://example.com/images/dress.jpg', 'Women\'s Evening Dress', TRUE, 1);

-- Insert sample addresses
INSERT INTO user_addresses (user_id, address_type, address_line1, city, state, country, postal_code, is_default) VALUES
(3, 'home', '123 Main St', 'New York', 'NY', 'USA', '10001', TRUE),
(3, 'office', '456 Business Ave', 'New York', 'NY', 'USA', '10002', FALSE),
(4, 'home', '789 Oak Street', 'Los Angeles', 'CA', 'USA', '90001', TRUE);

-- Insert sample coupons
INSERT INTO coupons (code, name, description, discount_type, discount_value, minimum_order_amount, usage_limit, start_date, end_date, is_active) VALUES
('WELCOME10', 'Welcome Discount', '10% off for new customers', 'percentage', 10.00, 50.00, 100, '2025-01-01', '2025-12-31', TRUE),
('FREESHIP30', 'Free Shipping', 'Free shipping on orders over $30', 'fixed_amount', 0.00, 30.00, 500, '2025-01-01', '2025-12-31', TRUE);

-- Insert sample tags
INSERT INTO tags (name, slug, is_active) VALUES
('Smartphone', 'smartphone', TRUE),
('Apple', 'apple', TRUE),
('Camera', 'camera', TRUE),
('Furniture', 'furniture', TRUE),
('Luxury', 'luxury', TRUE);

-- Associate products with tags
INSERT INTO product_tags (prod_id, tag_id) VALUES
(1, 1), (1, 2), -- iPhone 15: Smartphone, Apple
(2, 2), -- MacBook: Apple
(3, 3), -- Camera: Camera
(4, 4), -- Sofa: Furniture
(6, 5); -- Watch: Luxury

-- Insert sample reviews
INSERT INTO reviews (prod_id, user_id, order_id, rating, title, review_text, is_verified_purchase, is_approved) VALUES
(1, 3, 1, 5, 'Excellent phone!', 'The iPhone 15 Pro is amazing with great camera quality.', TRUE, TRUE),
(1, 4, 2, 4, 'Good but expensive', 'Great features but a bit overpriced for my budget.', TRUE, TRUE),
(2, 3, 3, 5, 'Perfect for work', 'The MacBook Air M2 handles all my work tasks perfectly.', TRUE, TRUE),
(3, 4, 4, 5, 'Professional quality', 'As a photographer, I\'m very satisfied with this camera.', TRUE, TRUE);

-- Insert sample orders
INSERT INTO orders (order_number, user_id, billing_address_id, shipping_address_id, order_status, payment_status, subtotal, tax_amount, shipping_cost, total_amount) VALUES
('ORD20250101001', 3, 1, 1, 'delivered', 'paid', 999.99, 80.00, 15.00, 1094.99),
('ORD20250101002', 4, 3, 3, 'shipped', 'paid', 1199.99, 96.00, 15.00, 1310.99),
('ORD20250101003', 3, 1, 2, 'processing', 'paid', 899.99, 72.00, 15.00, 986.99);

-- Insert sample order items
INSERT INTO order_items (order_id, prod_id, quantity, unit_price, total_price) VALUES
(1, 1, 1, 999.99, 999.99),
(2, 2, 1, 1199.99, 1199.99),
(3, 4, 1, 899.99, 899.99);

-- Insert sample payments
INSERT INTO payments (order_id, amount, payment_method, payment_gateway, transaction_id, payment_status) VALUES
(1, 1094.99, 'credit_card', 'stripe', 'txn_123456789', 'completed'),
(2, 1310.99, 'paypal', 'paypal', 'PAY-987654321', 'completed'),
(3, 986.99, 'debit_card', 'stripe', 'txn_456789123', 'completed');

-- Insert sample wishlist items
INSERT INTO wishlist (user_id, prod_id) VALUES
(3, 3), -- John wants Sony camera
(4, 6); -- Jane added the watch

-- Insert sample cart items
INSERT INTO cart (user_id, prod_id, quantity) VALUES
(3, 5, 2), -- John has 2 cookware sets in cart
(4, 7, 1); -- Jane has 1 dress in cart

-- Insert sample support tickets
INSERT INTO support_tickets (user_id, order_id, subject, description, priority, status) VALUES
(3, 1, 'Delivery Delay', 'My order is taking longer than expected', 'medium', 'in_progress'),
(4, 2, 'Product Question', 'Does this MacBook come with a warranty?', 'low', 'open');

-- Insert sample product analytics
INSERT INTO product_analytics (prod_id, date_recorded, views_count, add_to_cart_count, purchase_count, revenue) VALUES
(1, '2025-01-15', 150, 25, 12, 11998.88),
(2, '2025-01-15', 95, 18, 8, 9599.92),
(3, '2025-01-15', 75, 10, 3, 7499.97);

-- Insert sample AI recommendations
INSERT INTO ai_recommendations (user_id, prod_id, recommendation_type, reason, score) VALUES
(3, 2, 'collaborative', 'Users who bought iPhone also bought MacBook', 0.85),
(4, 1, 'content_based', 'Based on your interest in electronics', 0.78),
(3, 6, 'trending', 'Trending product in your category', 0.65);