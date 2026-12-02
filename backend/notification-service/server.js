# Notification Service for AI-Powered E-Commerce Platform
# Built with Node.js, Express.js, and supporting multiple channels

const express = require('express');
const mysql = require('mysql2/promise');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer'); // For email
const twilio = require('twilio'); // For SMS
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3005;

// Middleware
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Database connection
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ecommerce_platform',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// JWT middleware (for admin/seller access)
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

// Email configuration (using nodemailer)
const emailTransporter = nodemailer.createTransporter({
  service: 'gmail', // or your email service
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// SMS configuration (using Twilio)
const smsClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Function to send email
const sendEmail = async (to, subject, html) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    subject,
    html
  };

  try {
    const result = await emailTransporter.sendMail(mailOptions);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Email error:', error);
    return { success: false, error: error.message };
  }
};

// Function to send SMS
const sendSMS = async (to, body) => {
  try {
    const message = await smsClient.messages.create({
      body,
      from: process.env.TWILIO_PHONE_NUMBER,
      to
    });
    return { success: true, sid: message.sid };
  } catch (error) {
    console.error('SMS error:', error);
    return { success: false, error: error.message };
  }
};

// Function to send push notification (placeholder)
const sendPushNotification = async (userId, title, body) => {
  // This would integrate with FCM or APNs in a real implementation
  console.log(`Push notification to ${userId}: ${title} - ${body}`);
  return { success: true, notificationId: `push_${Date.now()}` };
};

// Routes

// Send notification
app.post('/send', authenticateToken, async (req, res) => {
  try {
    const { user_id, notification_type, title, message, email, phone } = req.body;

    // Validate required fields
    if (!user_id && !email && !phone) {
      return res.status(400).json({ message: 'Either user_id, email, or phone is required' });
    }

    if (!notification_type || !message) {
      return res.status(400).json({ message: 'Notification type and message are required' });
    }

    // Get user details if user_id provided
    let user = null;
    if (user_id) {
      const [users] = await db.execute('SELECT email, phone FROM users WHERE user_id = ?', [user_id]);
      if (users.length > 0) {
        user = users[0];
      } else {
        return res.status(404).json({ message: 'User not found' });
      }
    }

    // Use provided contact info or user's info
    const targetEmail = email || (user && user.email);
    const targetPhone = phone || (user && user.phone);

    let emailResult = null;
    let smsResult = null;
    let pushResult = null;

    // Send email if requested and email is available
    if (notification_type === 'email' && targetEmail) {
      emailResult = await sendEmail(targetEmail, title || 'Notification', message);
    }

    // Send SMS if requested and phone is available
    if (notification_type === 'sms' && targetPhone) {
      smsResult = await sendSMS(targetPhone, message);
    }

    // Send push notification
    if (notification_type === 'push' && user_id) {
      pushResult = await sendPushNotification(user_id, title || 'Notification', message);
    }

    // Store notification in database
    const [result] = await db.execute(
      `INSERT INTO notifications (user_id, notification_type, title, message, status, created_at) 
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [user_id || null, notification_type, title || '', message, 'sent']
    );

    res.json({
      message: 'Notification sent successfully',
      notification_id: result.insertId,
      email_result: emailResult,
      sms_result: smsResult,
      push_result: pushResult
    });
  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create notification template
app.post('/template', authenticateToken, async (req, res) => {
  try {
    const { name, subject, body, notification_type } = req.body;

    if (!name || !body || !notification_type) {
      return res.status(400).json({ message: 'Name, body, and notification_type are required' });
    }

    const [result] = await db.execute(
      `INSERT INTO notification_templates (name, subject, body, notification_type, created_by) 
       VALUES (?, ?, ?, ?, ?)`,
      [name, subject || '', body, notification_type, req.user.user_id]
    );

    res.status(201).json({
      message: 'Template created successfully',
      template_id: result.insertId
    });
  } catch (error) {
    console.error('Create template error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user notifications
app.get('/user/:user_id', authenticateToken, async (req, res) => {
  try {
    // Check if user is requesting their own notifications or is admin
    if (req.user.user_id != req.params.user_id && req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const [notifications] = await db.execute(
      `SELECT notification_id, notification_type, title, message, status, created_at
       FROM notifications 
       WHERE user_id = ? 
       ORDER BY created_at DESC`,
      [req.params.user_id]
    );

    res.json(notifications);
  } catch (error) {
    console.error('Get user notifications error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get notification templates
app.get('/templates', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const [templates] = await db.execute(
      'SELECT template_id, name, subject, body, notification_type FROM notification_templates ORDER BY created_at DESC'
    );

    res.json(templates);
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Bulk notification (admin only)
app.post('/bulk', authenticateToken, async (req, res) => {
  try {
    if (req.user.user_type !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    const { user_ids, notification_type, title, message } = req.body;

    if (!Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({ message: 'Valid user_ids array is required' });
    }

    if (!notification_type || !message) {
      return res.status(400).json({ message: 'Notification type and message are required' });
    }

    // Get user details for notifications
    const placeholders = user_ids.map(() => '?').join(',');
    const [users] = await db.execute(
      `SELECT user_id, email, phone FROM users WHERE user_id IN (${placeholders})`,
      user_ids
    );

    const results = [];
    for (const user of users) {
      let result = null;
      
      if (notification_type === 'email' && user.email) {
        result = await sendEmail(user.email, title || 'Notification', message);
      } else if (notification_type === 'sms' && user.phone) {
        result = await sendSMS(user.phone, message);
      } else if (notification_type === 'push') {
        result = await sendPushNotification(user.user_id, title || 'Notification', message);
      }

      // Store notification in database
      const [dbResult] = await db.execute(
        `INSERT INTO notifications (user_id, notification_type, title, message, status, created_at) 
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [user.user_id, notification_type, title || '', message, result?.success ? 'sent' : 'failed']
      );

      results.push({
        user_id: user.user_id,
        notification_id: dbResult.insertId,
        success: result?.success || false
      });
    }

    res.json({
      message: 'Bulk notifications processed',
      results
    });
  } catch (error) {
    console.error('Bulk notification error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'Notification Service', timestamp: new Date().toISOString() });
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

app.listen(PORT, () => {
  console.log(`Notification Service is running on port ${PORT}`);
});