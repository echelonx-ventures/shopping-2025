// API Gateway Service for EasyShop Platform
// Serves as the central entry point for all API requests
// Domain: api.easyshop.echelonxventures.org

const express = require('express');
const { createProxyMiddleware, fixRequestBody } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;

// Security middleware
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

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Parse JSON bodies with size limit
app.use(express.json({ limit: '10kb' }));

// JWT validation middleware
const validateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    // Not all requests require authentication
    return next();
  }
  
  const token = authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }
  
  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key', (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
};

// Service endpoints configuration
const SERVICES = {
  user: process.env.USER_SERVICE_URL || 'http://localhost:3001',
  product: process.env.PRODUCT_SERVICE_URL || 'http://localhost:3002',
  order: process.env.ORDER_SERVICE_URL || 'http://localhost:3003',
  payment: process.env.PAYMENT_SERVICE_URL || 'http://localhost:3004',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3005',
  admin: process.env.ADMIN_CONFIG_SERVICE_URL || 'http://localhost:3006',
  reviews: process.env.REVIEWS_SERVICE_URL || 'http://localhost:3007',
  currency: process.env.CURRENCY_SERVICE_URL || 'http://localhost:3008',
  language: process.env.LANGUAGE_SERVICE_URL || 'http://localhost:3009',
  loyalty: process.env.LOYALTY_SERVICE_URL || 'http://localhost:3010',
  ai: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  adminSeller: process.env.ADMIN_SELLER_SERVICE_URL || 'http://localhost:3011'
};

// Create proxy middlewares for each service
const userProxy = createProxyMiddleware({
  target: SERVICES.user,
  changeOrigin: true,
  pathRewrite: {
    '^/api/user': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    // Add security headers to responses
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const productProxy = createProxyMiddleware({
  target: SERVICES.product,
  changeOrigin: true,
  pathRewrite: {
    '^/api/product': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const orderProxy = createProxyMiddleware({
  target: SERVICES.order,
  changeOrigin: true,
  pathRewrite: {
    '^/api/order': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const paymentProxy = createProxyMiddleware({
  target: SERVICES.payment,
  changeOrigin: true,
  pathRewrite: {
    '^/api/payment': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const notificationProxy = createProxyMiddleware({
  target: SERVICES.notification,
  changeOrigin: true,
  pathRewrite: {
    '^/api/notification': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const adminConfigProxy = createProxyMiddleware({
  target: SERVICES.admin,
  changeOrigin: true,
  pathRewrite: {
    '^/api/config': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const reviewsProxy = createProxyMiddleware({
  target: SERVICES.reviews,
  changeOrigin: true,
  pathRewrite: {
    '^/api/reviews': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const currencyProxy = createProxyMiddleware({
  target: SERVICES.currency,
  changeOrigin: true,
  pathRewrite: {
    '^/api/currency': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const languageProxy = createProxyMiddleware({
  target: SERVICES.language,
  changeOrigin: true,
  pathRewrite: {
    '^/api/language': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const loyaltyProxy = createProxyMiddleware({
  target: SERVICES.loyalty,
  changeOrigin: true,
  pathRewrite: {
    '^/api/loyalty': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const aiProxy = createProxyMiddleware({
  target: SERVICES.ai,
  changeOrigin: true,
  pathRewrite: {
    '^/api/ai': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

const adminSellerProxy = createProxyMiddleware({
  target: SERVICES.adminSeller,
  changeOrigin: true,
  pathRewrite: {
    '^/api/admin': '',
  },
  onProxyReq: (proxyReq, req, res) => {
    proxyReq.setHeader('x-forwarded-host', req.headers.host);
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress);
    // express.json() above already read the body; re-send it to the service.
    // Must come last: it writes the body, after which headers can't change.
    fixRequestBody(proxyReq, req);
  },
  onProxyRes: (proxyRes, req, res) => {
    proxyRes.headers['X-Frame-Options'] = 'DENY';
    proxyRes.headers['X-Content-Type-Options'] = 'nosniff';
    proxyRes.headers['X-XSS-Protection'] = '1; mode=block';
  }
});

// Define routes for each API service
app.use('/api/user', userProxy);
app.use('/api/product', productProxy);
app.use('/api/order', orderProxy);
app.use('/api/payment', paymentProxy);
app.use('/api/notification', notificationProxy);
app.use('/api/config', adminConfigProxy);
app.use('/api/reviews', reviewsProxy);
app.use('/api/currency', currencyProxy);
app.use('/api/language', languageProxy);
app.use('/api/loyalty', loyaltyProxy);
app.use('/api/ai', aiProxy);
app.use('/api/admin', adminSellerProxy);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'EasyShop API Gateway - AI-Powered E-Commerce Platform',
    domain: 'api.easyshop.echelonxventures.org',
    services: Object.keys(SERVICES),
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'API Gateway Healthy',
    domain: 'api.easyshop.echelonxventures.org',
    timestamp: new Date().toISOString(),
    services: {
      user: SERVICES.user,
      product: SERVICES.product,
      order: SERVICES.order,
      payment: SERVICES.payment,
      notification: SERVICES.notification,
      config: SERVICES.admin,
      reviews: SERVICES.reviews,
      currency: SERVICES.currency,
      language: SERVICES.language,
      loyalty: SERVICES.loyalty,
      ai: SERVICES.ai,
      admin: SERVICES.adminSeller
    }
  });
});

// Favicon handler
app.get('/favicon.ico', (req, res) => {
  res.status(204); // No content
});

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    message: 'API endpoint not found',
    domain: 'api.easyshop.echelonxventures.org',
    available_services: Object.keys(SERVICES),
    path: req.path
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('API Gateway Error:', error);
  res.status(500).json({
    message: 'Internal Server Error',
    domain: 'api.easyshop.echelonxventures.org',
    error: process.env.NODE_ENV === 'production' ? 'An error occurred' : error.message
  });
});

// Only start server if not in test mode
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`API Gateway is running on port ${PORT}`);
    console.log(`Domain: https://api.easyshop.echelonxventures.org`);
    console.log(`Available services: ${Object.keys(SERVICES).join(', ')}`);
  });
}

module.exports = app;