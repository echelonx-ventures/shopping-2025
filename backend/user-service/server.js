// Backend services configuration with proper domain handling

// 1. User Service with domain-specific endpoints
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3001;

// Enable CORS for domain
app.use(cors({
  origin: [
    'https://easyshop.echelonxventures.org',
    'https://www.easyshop.echelonxventures.org',
    'https://api.easyshop.echelonxventures.org',
    'http://localhost:3000',
    'http://localhost:3001'
  ],
  credentials: true
}));

// Security headers
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000 // limit requests
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));

// Database connection
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'ecommerce_user',
  password: process.env.DB_PASSWORD || 'securepassword',
  database: process.env.DB_NAME || 'ecommerce_platform',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// JWT middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key', (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Routes for user service
app.get('/', (req, res) => {
  res.json({
    message: 'EasyShop User Service - AI-Powered E-Commerce Platform',
    domain: 'api.easyshop.echelonxventures.org',
    service: 'user-service',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    status: 'healthy'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'User Service Healthy',
    domain: 'api.easyshop.echelonxventures.org',
    service: 'user-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Additional routes would go here (register, login, profile, etc.)

app.listen(PORT, () => {
  console.log(`User Service running on port ${PORT}`);
  console.log(`Domain: https://api.easyshop.echelonxventures.org/user`);
});

module.exports = app;