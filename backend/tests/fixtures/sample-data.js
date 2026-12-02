/**
 * Sample fixture data for use across all backend service tests.
 *
 * Every object matches the shape of the corresponding database table row.
 * Tests can require() this file and destructure / override any field.
 *
 * Usage:
 *   const { sampleUser, sampleProduct } = require('../tests/fixtures/sample-data');
 *   mockDb.query.mockResolvedValue([[sampleUser], []]);
 */

module.exports = {
  /**
   * User — customer role
   * password_hash is a bcryptjs hash of "password123" (cost 10).
   */
  sampleUser: {
    user_id: 1,
    email: 'test@example.com',
    password_hash: '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    first_name: 'John',
    last_name: 'Doe',
    user_type: 'customer',
    is_active: true,
  },

  /**
   * Admin user
   */
  sampleAdmin: {
    user_id: 2,
    email: 'admin@example.com',
    password_hash: '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    first_name: 'Admin',
    last_name: 'User',
    user_type: 'admin',
    is_active: true,
  },

  /**
   * Seller user
   */
  sampleSeller: {
    user_id: 3,
    email: 'seller@example.com',
    password_hash: '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    first_name: 'Seller',
    last_name: 'User',
    user_type: 'seller',
    is_active: true,
  },

  /**
   * Product
   */
  sampleProduct: {
    prod_id: 1,
    name: 'Test Product',
    description: 'Test description',
    price: 99.99,
    stock_quantity: 100,
    is_active: true,
    is_deleted: false,
    category_id: 1,
  },

  /**
   * Order
   */
  sampleOrder: {
    order_id: 1,
    user_id: 1,
    order_number: 'ORD20241201001',
    status: 'pending',
    total_amount: 99.99,
    created_at: '2024-12-01T00:00:00.000Z',
  },

  /**
   * Review
   */
  sampleReview: {
    review_id: 1,
    prod_id: 1,
    user_id: 1,
    rating: 5,
    title: 'Great!',
    comment: 'Loved it',
    is_approved: true,
  },

  /**
   * Cart item
   */
  sampleCartItem: {
    cart_id: 1,
    user_id: 1,
    prod_id: 1,
    quantity: 2,
  },

  /**
   * Notification
   */
  sampleNotification: {
    notification_id: 1,
    user_id: 1,
    type: 'order_confirmation',
    title: 'Order Confirmed',
    message: 'Your order has been placed',
    is_read: false,
  },

  /**
   * Coupon / discount
   */
  sampleCoupon: {
    coupon_id: 1,
    code: 'SAVE10',
    discount_type: 'percentage',
    discount_value: 10,
    minimum_order_amount: 50,
    maximum_discount_amount: 25,
    is_active: true,
  },

  /**
   * Payment record
   */
  samplePayment: {
    payment_id: 1,
    order_id: 1,
    amount: 99.99,
    status: 'completed',
    payment_method: 'card',
    transaction_id: 'txn_12345',
  },

  /**
   * Application settings
   */
  sampleSettings: {
    setting_id: 1,
    section: 'general',
    key: 'site_name',
    value: 'EasyShop',
    is_encrypted: false,
  },
};