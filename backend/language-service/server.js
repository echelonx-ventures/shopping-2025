// Multi-Language Support Service for AI-Powered E-Commerce Platform
// Built with Node.js, Express.js, and MySQL
// Uses ProviderRegistry for database connection management

const express = require('express');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

// Import shared provider infrastructure
const {
  initializeServiceProviders,
  getRequiredProvider,
  shutdownServiceProviders,
  healthCheckAll,
  ProviderRegistry
} = require('../shared');

const app = express();
const PORT = process.env.PORT || 3009;
const SERVICE_NAME = 'language-service';

// Middleware
app.use(helmet());

// Enable CORS for specified origins
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      'https://easyshop.echelonxventures.org',
      'https://www.easyshop.echelonxventures.org',
      'https://api.easyshop.echelonxventures.org',
      'http://localhost:3000',
      'http://localhost:3001',
      'capacitor://localhost',
      'ionic://localhost'
    ];

    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // Unlisted origin: send no CORS headers (browsers then block cross-site
      // reads) instead of failing the request, so same-origin requests still work
      callback(null, false);
    }
  },
  credentials: true
};
app.use(cors(corsOptions));

app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Database provider (will be initialized on startup)
let db = null;

// JWT middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token is required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Authorization middleware for specific user types
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.user_type)) {
      return res.status(403).json({ message: 'Access denied. Insufficient privileges.' });
    }
    next();
  };
};

// Supported languages
const supportedLanguages = {
  'en': { name: 'English', native_name: 'English', flag: '🇺🇸' },
  'es': { name: 'Spanish', native_name: 'Español', flag: '🇪🇸' },
  'fr': { name: 'French', native_name: 'Français', flag: '🇫🇷' },
  'de': { name: 'German', native_name: 'Deutsch', flag: '🇩🇪' },
  'it': { name: 'Italian', native_name: 'Italiano', flag: '🇮🇹' },
  'pt': { name: 'Portuguese', native_name: 'Português', flag: '🇵🇹' },
  'ru': { name: 'Russian', native_name: 'Русский', flag: '🇷🇺' },
  'zh': { name: 'Chinese', native_name: '中文', flag: '🇨🇳' },
  'ja': { name: 'Japanese', native_name: '日本語', flag: '🇯🇵' },
  'ko': { name: 'Korean', native_name: '한국어', flag: '🇰🇷' },
  'ar': { name: 'Arabic', native_name: 'العربية', flag: '🇸🇦' },
  'hi': { name: 'Hindi', native_name: 'हिन्दी', flag: '🇮🇳' },
  'tr': { name: 'Turkish', native_name: 'Türkçe', flag: '🇹🇷' },
  'nl': { name: 'Dutch', native_name: 'Nederlands', flag: '🇳🇱' },
  'sv': { name: 'Swedish', native_name: 'Svenska', flag: '🇸🇪' }
};

// Default translations for common UI strings
const defaultTranslations = {
  en: {
    'welcome': 'Welcome',
    'login': 'Login',
    'register': 'Register',
    'logout': 'Logout',
    'cart': 'Cart',
    'search': 'Search',
    'products': 'Products',
    'categories': 'Categories',
    'orders': 'Orders',
    'profile': 'Profile',
    'settings': 'Settings',
    'checkout': 'Checkout',
    'price': 'Price',
    'description': 'Description',
    'reviews': 'Reviews',
    'add_to_cart': 'Add to Cart',
    'buy_now': 'Buy Now',
    'home': 'Home',
    'about': 'About',
    'contact': 'Contact',
    'help': 'Help',
    'support': 'Support',
    'account': 'Account',
    'wishlist': 'Wishlist',
    'compare': 'Compare',
    'new_arrivals': 'New Arrivals',
    'best_sellers': 'Best Sellers',
    'on_sale': 'On Sale',
    'featured': 'Featured',
    'customer_service': 'Customer Service',
    'shipping_info': 'Shipping Information',
    'returns': 'Returns',
    'track_order': 'Track Order',
    'size_chart': 'Size Chart',
    'sizing': 'Sizing',
    'material': 'Material',
    'color': 'Color',
    'quantity': 'Quantity',
    'total': 'Total',
    'subtotal': 'Subtotal',
    'tax': 'Tax',
    'shipping': 'Shipping',
    'discount': 'Discount',
    'coupon_code': 'Coupon Code',
    'apply': 'Apply',
    'remove': 'Remove',
    'update': 'Update',
    'save': 'Save',
    'cancel': 'Cancel',
    'edit': 'Edit',
    'delete': 'Delete',
    'continue': 'Continue',
    'proceed': 'Proceed',
    'confirm': 'Confirm',
    'success': 'Success',
    'error': 'Error',
    'warning': 'Warning',
    'info': 'Information',
    'loading': 'Loading...',
    'no_results': 'No results found',
    'try_different_search': 'Try a different search',
    'out_of_stock': 'Out of Stock',
    'in_stock': 'In Stock',
    'add_to_wishlist': 'Add to Wishlist',
    'share': 'Share',
    'print': 'Print',
    'email': 'Email',
    'phone': 'Phone',
    'address': 'Address',
    'payment': 'Payment',
    'billing': 'Billing',
    'shipping_address': 'Shipping Address',
    'billing_address': 'Billing Address',
    'first_name': 'First Name',
    'last_name': 'Last Name',
    'email_address': 'Email Address',
    'password': 'Password',
    'confirm_password': 'Confirm Password',
    'forgot_password': 'Forgot Password?',
    'remember_me': 'Remember Me',
    'create_account': 'Create Account',
    'already_have_account': 'Already have an account?',
    'dont_have_account': 'Don\'t have an account?',
    'sign_up': 'Sign Up',
    'sign_in': 'Sign In',
    'order_summary': 'Order Summary',
    'order_number': 'Order Number',
    'order_date': 'Order Date',
    'order_status': 'Order Status',
    'delivery_address': 'Delivery Address',
    'payment_method': 'Payment Method',
    'order_total': 'Order Total',
    'estimated_tax': 'Estimated Tax',
    'estimated_shipping': 'Estimated Shipping',
    'free_shipping': 'Free Shipping',
    'in_stock_count': '{count} in stock',
    'rating': 'Rating',
    'reviews_count': '{count} reviews',
    'based_on_reviews': 'Based on {count} reviews',
    'write_review': 'Write a Review',
    'read_more': 'Read More',
    'read_less': 'Read Less',
    'all_categories': 'All Categories',
    'view_all': 'View All',
    'view_cart': 'View Cart',
    'back_to_shopping': 'Back to Shopping',
    'continue_shopping': 'Continue Shopping',
    'go_to_checkout': 'Go to Checkout',
    'keep_shopping': 'Keep Shopping',
    'thank_you': 'Thank You',
    'order_confirmed': 'Order Confirmed',
    'your_order_number': 'Your order number is',
    'order_details': 'Order Details',
    'tracking_number': 'Tracking Number',
    'estimated_delivery': 'Estimated Delivery',
    'track_your_order': 'Track Your Order',
    'return_policy': 'Return Policy',
    'privacy_policy': 'Privacy Policy',
    'terms_of_service': 'Terms of Service',
    'cookie_policy': 'Cookie Policy',
    'about_us': 'About Us',
    'careers': 'Careers',
    'press': 'Press',
    'affiliate': 'Affiliate',
    'gift_cards': 'Gift Cards',
    'store_locator': 'Store Locator',
    'size_guide': 'Size Guide',
    'faq': 'FAQ',
    'contact_us': 'Contact Us',
    'live_chat': 'Live Chat',
    'phone_support': 'Phone Support',
    'email_support': 'Email Support',
    'help_center': 'Help Center',
    'shipping_returns': 'Shipping & Returns',
    'size_returns': 'Size & Returns',
    'product_care': 'Product Care',
    'materials': 'Materials',
    'sustainability': 'Sustainability',
    'our_story': 'Our Story',
    'mission': 'Mission',
    'values': 'Values',
    'sustainability_initiatives': 'Sustainability Initiatives'
  }
};

// ============================================
// SERVICE INITIALIZATION
// ============================================

/**
 * Initialize service providers (database, cache, etc.)
 */
async function initializeService() {
  console.log(`[${SERVICE_NAME}] Starting service initialization...`);

  try {
    // Initialize providers through shared infrastructure
    const providers = await initializeServiceProviders({
      serviceName: SERVICE_NAME,
      requiredProviders: ['mysql'],
      customConfigs: {
        mysql: {
          host: process.env.DB_HOST || 'localhost',
          port: parseInt(process.env.DB_PORT) || 3306,
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: process.env.DB_NAME || 'ecommerce_platform',
          connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
          queueLimit: 0,
          waitForConnections: true,
          connectTimeout: 10000,
          ssl: process.env.DB_SSL === 'true',
          timezone: process.env.DB_TIMEZONE || 'UTC',
          multipleStatements: false,
          dateStrings: true,
          supportBigNumbers: true,
          bigNumberStrings: true,
        }
      }
    });

    // Get database provider
    db = getRequiredProvider('mysql');

    console.log(`[${SERVICE_NAME}] Service initialized successfully`);
    return providers;
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Failed to initialize service:`, error);
    throw error;
  }
}

/**
 * Graceful shutdown
 */
async function shutdownService() {
  console.log(`[${SERVICE_NAME}] Shutting down...`);
  try {
    await shutdownServiceProviders();
    console.log(`[${SERVICE_NAME}] Shutdown complete`);
  } catch (error) {
    console.error(`[${SERVICE_NAME}] Shutdown error:`, error);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  await shutdownService();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await shutdownService();
  process.exit(0);
});

// ============================================
// ROUTES
// ============================================

// Get all supported languages
app.get('/languages', async (req, res) => {
  try {
    const languages = Object.entries(supportedLanguages).map(([code, details]) => ({
      code,
      name: details.name,
      native_name: details.native_name,
      flag: details.flag
    }));

    res.json(languages);
  } catch (error) {
    console.error('Get languages error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get language by code
app.get('/languages/:lang_code', async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    res.json({
      code: lang_code,
      name: supportedLanguages[lang_code].name,
      native_name: supportedLanguages[lang_code].native_name,
      flag: supportedLanguages[lang_code].flag,
      translations: defaultTranslations[lang_code] || defaultTranslations.en
    });
  } catch (error) {
    console.error('Get language error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get translations for a language
app.get('/translations/:lang_code', async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    // Get translations from database or default
    const translations = defaultTranslations[lang_code] || defaultTranslations.en;

    res.json({
      language: lang_code,
      translations
    });
  } catch (error) {
    console.error('Get translations error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get translation for specific key
app.get('/translation/:lang_code/:key', async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();
    const key = req.params.key;

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    const translations = defaultTranslations[lang_code] || defaultTranslations.en;
    const translation = translations[key] || defaultTranslations.en[key] || key;

    res.json({
      key,
      translation,
      language: lang_code
    });
  } catch (error) {
    console.error('Get translation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get translations for a product in specific language
app.get('/product-translations/:prod_id/:lang_code', async (req, res) => {
  try {
    const { prod_id, lang_code } = req.params;

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    // Get product from database
    const product = await db.queryOne(
      'SELECT prod_id, name, description, short_description, category_id FROM products WHERE prod_id = ?',
      [prod_id]
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // In a real implementation, we would have a separate table for product translations
    // For now, we'll return the original text as is
    // But in a real app, we'd look up the translated version

    res.json({
      product_id: product.prod_id,
      name: product.name, // In real app, this would be the translated name
      description: product.description, // In real app, this would be the translated description
      short_description: product.short_description, // In real app, this would be the translated short description
      language: lang_code,
      is_translated: false, // In real app, this would be true if translation exists
      original_text: {
        name: product.name,
        description: product.description,
        short_description: product.short_description
      }
    });
  } catch (error) {
    console.error('Get product translation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get translations for multiple keys
app.post('/translations', async (req, res) => {
  try {
    const { lang_code, keys } = req.body;

    if (!lang_code || !Array.isArray(keys) || keys.length === 0) {
      return res.status(400).json({ message: 'Language code and keys array are required' });
    }

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    const translations = {};
    const langTranslations = defaultTranslations[lang_code] || defaultTranslations.en;

    for (const key of keys) {
      translations[key] = langTranslations[key] || defaultTranslations.en[key] || key;
    }

    res.json({
      language: lang_code,
      translations
    });
  } catch (error) {
    console.error('Get multiple translations error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update translation (admin only)
app.put('/translations/:lang_code', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();
    const { key, value } = req.body;

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    if (!key || value === undefined) {
      return res.status(400).json({ message: 'Translation key and value are required' });
    }

    // Initialize language translations if they don't exist
    if (!defaultTranslations[lang_code]) {
      defaultTranslations[lang_code] = { ...defaultTranslations.en };
    }

    // Update translation
    defaultTranslations[lang_code][key] = value;

    res.json({
      message: 'Translation updated successfully',
      language: lang_code,
      key,
      value
    });
  } catch (error) {
    console.error('Update translation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Bulk update translations (admin only)
app.put('/translations/:lang_code/bulk', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();
    const { translations } = req.body;

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    if (!translations || typeof translations !== 'object') {
      return res.status(400).json({ message: 'Translations object is required' });
    }

    // Initialize language translations if they don't exist
    if (!defaultTranslations[lang_code]) {
      defaultTranslations[lang_code] = { ...defaultTranslations.en };
    }

    // Update translations
    for (const [key, value] of Object.entries(translations)) {
      defaultTranslations[lang_code][key] = value;
    }

    res.json({
      message: 'Translations updated successfully',
      language: lang_code,
      updated_count: Object.keys(translations).length
    });
  } catch (error) {
    console.error('Bulk update translations error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get available locales with their status
app.get('/locales', async (req, res) => {
  try {
    const locales = {};

    for (const [langCode, langDetails] of Object.entries(supportedLanguages)) {
      const translationCount = Object.keys(defaultTranslations[langCode] || {}).length;
      const defaultCount = Object.keys(defaultTranslations.en).length;

      locales[langCode] = {
        name: langDetails.name,
        native_name: langDetails.native_name,
        flag: langDetails.flag,
        translation_completion: translationCount > 0 ?
          Math.round((translationCount / defaultCount) * 100) : 0,
        total_keys: defaultCount,
        translated_keys: translationCount,
        is_active: translationCount > 0
      };
    }

    res.json(locales);
  } catch (error) {
    console.error('Get locales error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get language settings for user
app.get('/user-settings', authenticateToken, async (req, res) => {
  try {
    // Get user's preferred language from database
    const user = await db.queryOne(
      'SELECT user_id, email, preferred_language FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const preferredLang = user.preferred_language || 'en';

    res.json({
      user_id: user.user_id,
      preferred_language: preferredLang,
      language_info: supportedLanguages[preferredLang] || supportedLanguages.en,
      available_languages: Object.keys(supportedLanguages)
    });
  } catch (error) {
    console.error('Get user language settings error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update user's language preference
app.put('/user-settings', authenticateToken, async (req, res) => {
  try {
    const { preferred_language } = req.body;

    if (!preferred_language || !supportedLanguages[preferred_language]) {
      return res.status(400).json({ message: 'Valid preferred language is required' });
    }

    // Update user's language preference in database
    const result = await db.query(
      'UPDATE users SET preferred_language = ? WHERE user_id = ?',
      [preferred_language, req.user.user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Language preference updated successfully',
      preferred_language
    });
  } catch (error) {
    console.error('Update user language preference error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get translations for UI components
app.get('/ui/:lang_code', async (req, res) => {
  try {
    const lang_code = req.params.lang_code.toLowerCase();

    if (!supportedLanguages[lang_code]) {
      return res.status(404).json({ message: 'Language not supported' });
    }

    // Get all UI translations for the requested language
    const uiTranslations = defaultTranslations[lang_code] || defaultTranslations.en;

    res.json({
      language: lang_code,
      component_translations: {
        header: {
          home: uiTranslations.home || 'Home',
          products: uiTranslations.products || 'Products',
          categories: uiTranslations.categories || 'Categories',
          search: uiTranslations.search || 'Search',
          cart: uiTranslations.cart || 'Cart',
          account: uiTranslations.account || 'Account'
        },
        navigation: {
          about: uiTranslations.about || 'About',
          contact: uiTranslations.contact || 'Contact',
          help: uiTranslations.help || 'Help',
          support: uiTranslations.support || 'Support'
        },
        buttons: {
          add_to_cart: uiTranslations.add_to_cart || 'Add to Cart',
          buy_now: uiTranslations.buy_now || 'Buy Now',
          checkout: uiTranslations.checkout || 'Checkout',
          login: uiTranslations.login || 'Login',
          register: uiTranslations.register || 'Register',
          logout: uiTranslations.logout || 'Logout',
          continue: uiTranslations.continue || 'Continue',
          save: uiTranslations.save || 'Save',
          cancel: uiTranslations.cancel || 'Cancel',
          update: uiTranslations.update || 'Update'
        },
        forms: {
          email: uiTranslations.email || 'Email',
          password: uiTranslations.password || 'Password',
          confirm_password: uiTranslations.confirm_password || 'Confirm Password',
          first_name: uiTranslations.first_name || 'First Name',
          last_name: uiTranslations.last_name || 'Last Name',
          phone: uiTranslations.phone || 'Phone',
          address: uiTranslations.address || 'Address'
        },
        product: {
          price: uiTranslations.price || 'Price',
          description: uiTranslations.description || 'Description',
          reviews: uiTranslations.reviews || 'Reviews',
          in_stock: uiTranslations.in_stock || 'In Stock',
          out_of_stock: uiTranslations.out_of_stock || 'Out of Stock',
          rating: uiTranslations.rating || 'Rating',
          quantity: uiTranslations.quantity || 'Quantity',
          add_to_wishlist: uiTranslations.add_to_wishlist || 'Add to Wishlist'
        },
        cart: {
          cart: uiTranslations.cart || 'Cart',
          order_summary: uiTranslations.order_summary || 'Order Summary',
          subtotal: uiTranslations.subtotal || 'Subtotal',
          tax: uiTranslations.tax || 'Tax',
          shipping: uiTranslations.shipping || 'Shipping',
          total: uiTranslations.total || 'Total',
          remove: uiTranslations.remove || 'Remove',
          update: uiTranslations.update || 'Update'
        },
        checkout: {
          checkout: uiTranslations.checkout || 'Checkout',
          billing_address: uiTranslations.billing_address || 'Billing Address',
          shipping_address: uiTranslations.shipping_address || 'Shipping Address',
          payment_method: uiTranslations.payment_method || 'Payment Method',
          order_total: uiTranslations.order_total || 'Order Total',
          confirm_order: uiTranslations.confirm || 'Confirm Order'
        },
        footer: {
          customer_service: uiTranslations.customer_service || 'Customer Service',
          shipping_info: uiTranslations.shipping_info || 'Shipping Information',
          returns: uiTranslations.returns || 'Returns',
          contact_us: uiTranslations.contact_us || 'Contact Us'
        }
      }
    });
  } catch (error) {
    console.error('Get UI translations error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const health = await healthCheckAll();
    const dbHealth = health.mysql || { status: 'unknown' };

    res.json({
      status: dbHealth.status === 'healthy' ? 'OK' : 'Degraded',
      service: 'Multi-Language Service',
      timestamp: new Date().toISOString(),
      supported_languages: Object.keys(supportedLanguages).length,
      total_translation_keys: Object.keys(defaultTranslations.en).length,
      providers: health
    });
  } catch (error) {
    res.status(503).json({
      status: 'Unhealthy',
      service: 'Multi-Language Service',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Export app and initialization functions for testing
module.exports = app;
module.exports.initializeService = initializeService;
module.exports.shutdownService = shutdownService;

// Allow setting db for testing
module.exports.__setDb = (database) => {
  db = database;
};

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  // Initialize service and start server
  initializeService()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Multi-Language Service is running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`[${SERVICE_NAME}] Failed to start:`, error);
      process.exit(1);
    });
}