// frontend/web/src/services/api.js
import axios from 'axios';

// Base URLs - these change based on environment
const BASE_URLS = {
  development: {
    // Direct service URLs for development (can also use API gateway at localhost:8080)
    apiGateway: 'http://localhost:8080',
    user: 'http://localhost:3001',
    product: 'http://localhost:3002',
    order: 'http://localhost:3003',
    payment: 'http://localhost:3004',
    notification: 'http://localhost:3005',
    adminSeller: 'http://localhost:3011',
    reviews: 'http://localhost:3007',
    currency: 'http://localhost:3008',
    language: 'http://localhost:3009',
    loyalty: 'http://localhost:3010',
    ai: 'http://localhost:8000',
    config: 'http://localhost:3006'
  },
  production: {
    // All production traffic goes through API Gateway
    apiGateway: 'https://api.easyshop.echelonxventures.org',
    user: 'https://api.easyshop.echelonxventures.org',
    product: 'https://api.easyshop.echelonxventures.org',
    order: 'https://api.easyshop.echelonxventures.org',
    payment: 'https://api.easyshop.echelonxventures.org',
    notification: 'https://api.easyshop.echelonxventures.org',
    adminSeller: 'https://api.easyshop.echelonxventures.org',
    reviews: 'https://api.easyshop.echelonxventures.org',
    currency: 'https://api.easyshop.echelonxventures.org',
    language: 'https://api.easyshop.echelonxventures.org',
    loyalty: 'https://api.easyshop.echelonxventures.org',
    ai: 'https://api.easyshop.echelonxventures.org',
    config: 'https://api.easyshop.echelonxventures.org'
  }
};

// Determine environment
const appEnv = process.env.NODE_ENV === 'production' ? 'production' : 'development';

// Get the appropriate base URL for each service
const USER_SERVICE_URL = process.env.REACT_APP_USER_SERVICE_URL || BASE_URLS[appEnv].user;
const PRODUCT_SERVICE_URL = process.env.REACT_APP_PRODUCT_SERVICE_URL || BASE_URLS[appEnv].product;
const ORDER_SERVICE_URL = process.env.REACT_APP_ORDER_SERVICE_URL || BASE_URLS[appEnv].order;
const PAYMENT_SERVICE_URL = process.env.REACT_APP_PAYMENT_SERVICE_URL || BASE_URLS[appEnv].payment;
const NOTIFICATION_SERVICE_URL = process.env.REACT_APP_NOTIFICATION_SERVICE_URL || BASE_URLS[appEnv].notification;
const AI_SERVICE_URL = process.env.REACT_APP_AI_SERVICE_URL || BASE_URLS[appEnv].ai;
const ADMIN_SELLER_SERVICE_URL = process.env.REACT_APP_ADMIN_SELLER_SERVICE_URL || BASE_URLS[appEnv].adminSeller;
const WISHLIST_SERVICE_URL = process.env.REACT_APP_WISHLIST_SERVICE_URL || BASE_URLS[appEnv].user;
const CURRENCY_SERVICE_URL = process.env.REACT_APP_CURRENCY_SERVICE_URL || BASE_URLS[appEnv].currency;
const LANGUAGE_SERVICE_URL = process.env.REACT_APP_LANGUAGE_SERVICE_URL || BASE_URLS[appEnv].language;
const LOYALTY_SERVICE_URL = process.env.REACT_APP_LOYALTY_SERVICE_URL || BASE_URLS[appEnv].loyalty;
const REVIEWS_SERVICE_URL = process.env.REACT_APP_REVIEWS_SERVICE_URL || BASE_URLS[appEnv].reviews;
const CONFIG_SERVICE_URL = process.env.REACT_APP_CONFIG_SERVICE_URL || BASE_URLS[appEnv].config;

// Create axios instances for each service
const userAPI = axios.create({
  baseURL: USER_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const productAPI = axios.create({
  baseURL: PRODUCT_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const orderAPI = axios.create({
  baseURL: ORDER_SERVICE_URL,
  timeout: 15000, // Slightly higher timeout for order processing
  headers: {
    'Content-Type': 'application/json',
  },
});

const paymentAPI = axios.create({
  baseURL: PAYMENT_SERVICE_URL,
  timeout: 30000, // Higher timeout for payment processing
  headers: {
    'Content-Type': 'application/json',
  },
});

const notificationAPI = axios.create({
  baseURL: NOTIFICATION_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const aiAPI = axios.create({
  baseURL: AI_SERVICE_URL,
  timeout: 30000, // AI operations may take longer
  headers: {
    'Content-Type': 'application/json',
  },
});

const adminSellerAPI = axios.create({
  baseURL: ADMIN_SELLER_SERVICE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const currencyAPI = axios.create({
  baseURL: CURRENCY_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const languageAPI = axios.create({
  baseURL: LANGUAGE_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const loyaltyAPI = axios.create({
  baseURL: LOYALTY_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const reviewsAPI = axios.create({
  baseURL: REVIEWS_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const configAPI = axios.create({
  baseURL: CONFIG_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const wishlistAPI = axios.create({
  baseURL: WISHLIST_SERVICE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add interceptors to include JWT token in headers
const addAuthHeader = (apiInstance) => {
  apiInstance.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );
};

// Add response interceptors to handle common responses
const addResponseHandler = (apiInstance) => {
  apiInstance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        // Token might be expired, redirect to login
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
  );
};

// Apply interceptors to all API instances
const apis = [
  userAPI, productAPI, orderAPI, paymentAPI, notificationAPI, aiAPI,
  adminSellerAPI, currencyAPI, languageAPI, loyaltyAPI,
  reviewsAPI, configAPI, wishlistAPI
];

apis.forEach(apiInstance => {
  addAuthHeader(apiInstance);
  addResponseHandler(apiInstance);
});

// Export all API instances
export {
  userAPI as userApi,
  productAPI as productApi,
  orderAPI as orderApi,
  paymentAPI as paymentApi,
  notificationAPI as notificationApi,
  aiAPI as aiApi,
  adminSellerAPI as adminSellerApi,
  currencyAPI as currencyApi,
  languageAPI as languageApi,
  loyaltyAPI as loyaltyApi,
  reviewsAPI as reviewsApi,
  configAPI as configApi,
  wishlistAPI as wishlistApi
};