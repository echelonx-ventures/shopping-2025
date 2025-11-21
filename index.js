/*
 * Main Entry Point for EasyShop AI-Powered E-Commerce Platform
 * Domain: https://easyshop.echelonxventures.org
 * 
 * This file serves as the main orchestrator for local development
 * and provides information about the platform architecture.
 */

const fs = require('fs');
const path = require('path');

console.log('=============================================');
console.log('  🛒 EasyShop - AI-Powered E-Commerce Platform');
console.log('  🌐 Domain: easyshop.echelonxventures.org');
console.log('  🤖 AI-Powered Features: ON');
console.log('  🏗️  Microservices Architecture: COMPLETE');
console.log('  🔐 Secure Authentication: ACTIVE');
console.log('  📱 Multi-Platform Support: ENABLED');
console.log('  🌍 Multi-Country/Multi-Currency: SUPPORTED');
console.log('  🌐 Multi-Language: 15+ LANGUAGES');
console.log('  💰 Loyalty Programme: ACTIVE');
console.log('  🔑 Social Login Integration: CONFIGURED');
console.log('=============================================');

console.log('\nService Portfolio:');
console.log('├── 🎯 User Service (Authentication & User Management)');
console.log('├── 📦 Product Service (Catalog & Inventory)');
console.log('├── 📋 Order Service (Order Processing)');
console.log('├── 💳 Payment Service (Payment Processing)');
console.log('├── 📣 Notification Service (Email/SMS/Push)');
console.log('├── 🛠️  Admin Configuration Service');
console.log('├── ⭐ Reviews Service (Ratings & Reviews)');
console.log('├── 💱 Currency Service (Multi-Currency Support)');
console.log('├── 🌐 Language Service (Multi-Language Support)');
console.log('├── 🎁 Loyalty Service (Points & Rewards)');
console.log('├── 🤖 AI/ML Service (Recommendations & Pricing)');
console.log('└── 🏢 Admin/Seller Service (Marketplace Management)');

console.log('\nAI-Powered Features:');
console.log('├── 🤖 Recommendation Engine');
console.log('├── 💬 AI Chatbot');
console.log('├── 💰 Dynamic Pricing Engine');
console.log('├── 📊 Predictive Analytics');
console.log('├── 😊 Sentiment Analysis');
console.log('└── 📈 Sales Forecasting');

console.log('\nDeployment Options:');
console.log('├── 🏗️  Local Development: Direct on host');
console.log('└── ☁️  Production: OCI Always Free + Hostinger');

console.log('\nFor production deployment to easyshop.echelonxventures.org:');
console.log('1. Configure environment variables in .env.production');
console.log('2. Update database connection to OCI MySQL');
console.log('3. Run services individually with PM2');
console.log('4. Configure Nginx reverse proxy');
console.log('5. Obtain SSL certificates with Let\'s Encrypt');
console.log('6. Deploy frontend to Hostinger');
console.log('7. Update DNS records to point to OCI instance');

console.log('\nFor local development:');
console.log('1. Run: npm install');
console.log('2. Set up local MySQL database');
console.log('3. Start services: npm run dev');
console.log('4. Access at: http://localhost:3000');

console.log('\nCheck the documentation in /docs for full deployment guide.');
console.log('=============================================');

// Function to check if all required directories exist
function validateProjectStructure() {
    const requiredDirs = [
        'frontend/web',
        'backend/user-service',
        'backend/product-service',
        'backend/order-service',
        'backend/payment-service',
        'backend/notification-service',
        'backend/ai-service',
        'backend/admin-config-service',
        'backend/reviews-service',
        'backend/currency-service',
        'backend/language-service',
        'backend/loyalty-service',
        'backend/admin-seller-service',
        'database/schema',
        'docs',
        'deployment/scripts'
    ];

    console.log('\nValidating project structure...');
    let allFound = true;

    for (const dir of requiredDirs) {
        if (!fs.existsSync(path.join(__dirname, dir))) {
            console.log(`❌ Missing directory: ${dir}`);
            allFound = false;
        } else {
            console.log(`✅ Found directory: ${dir}`);
        }
    }

    if (allFound) {
        console.log('\n✅ All required directories found!');
    } else {
        console.log('\n❌ Some directories are missing!');
    }
}

// Validate project structure
validateProjectStructure();

module.exports = {
    name: 'EasyShop AI-Powered E-Commerce Platform',
    version: '2.0.0',
    domain: 'easyshop.echelonxventures.org',
    services: [
        'user-service',
        'product-service',
        'order-service',
        'payment-service',
        'notification-service',
        'admin-config-service',
        'reviews-service',
        'currency-service',
        'language-service',
        'loyalty-service',
        'ai-service',
        'admin-seller-service'
    ],
    features: [
        'AI-Powered Recommendations',
        'Dynamic Pricing',
        'Multi-Country Support',
        'Multi-Currency Support',
        'Multi-Language Support',
        'Loyalty Programme',
        'Social Login',
        'Advanced Analytics',
        'Chatbot Integration'
    ],
    deploymentTarget: {
        cloud: 'Oracle Cloud Infrastructure (Always Free Tier)',
        database: 'MySQL (OCI Always Free)',
        hosting: 'Hostinger (for frontend)',
        domain: 'easyshop.echelonxventures.org'
    }
};