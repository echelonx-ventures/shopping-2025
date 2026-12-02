// src/utils/api.js
import axios from 'axios';

// Base API URLs for EasyShop Platform
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'https://api.easyshop.echelonxventures.org';
const FRONTEND_URL = process.env.REACT_APP_FRONTEND_URL || 'https://easyshop.echelonxventures.org';

// Create axios instances for each service
const createServiceAPI = (baseURL) => {
  const api = axios.create({
    baseURL: baseURL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
  });

  // Request interceptor to add auth token
  api.interceptors.request.use(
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

  // Response interceptor to handle errors
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
  );

  return api;
};

// Service APIs
export const userAPI = createServiceAPI(`${API_BASE_URL}/user`);
export const productAPI = createServiceAPI(`${API_BASE_URL}/product`);
export const orderAPI = createServiceAPI(`${API_BASE_URL}/order`);
export const paymentAPI = createServiceAPI(`${API_BASE_URL}/payment`);
export const notificationAPI = createServiceAPI(`${API_BASE_URL}/notification`);
export const adminConfigAPI = createServiceAPI(`${API_BASE_URL}/config`);
export const reviewsAPI = createServiceAPI(`${API_BASE_URL}/reviews`);
export const currencyAPI = createServiceAPI(`${API_BASE_URL}/currency`);
export const languageAPI = createServiceAPI(`${API_BASE_URL}/language`);
export const loyaltyAPI = createServiceAPI(`${API_BASE_URL}/loyalty`);
export const aiAPI = createServiceAPI(`${API_BASE_URL}/ai`);
export const adminSellerAPI = createServiceAPI(`${API_BASE_URL}/admin`);

// Export base URLs
export { API_BASE_URL, FRONTEND_URL };

// Health check function
export const checkServiceHealth = async (serviceName) => {
  try {
    const response = await axios.get(`${API_BASE_URL}/${serviceName}/health`);
    return response.data;
  } catch (error) {
    console.error(`Health check failed for ${serviceName}:`, error);
    return { status: 'error', message: error.message };
  }
};