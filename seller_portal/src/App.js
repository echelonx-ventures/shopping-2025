// seller-portal/src/App.js
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/store';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import './App.css';

// Import components
import SellerNavbar from './components/SellerNavbar';
import SellerFooter from './components/SellerFooter';
import SellerDashboard from './pages/seller/Dashboard';
import ProductList from './pages/seller/ProductList';
import AddProduct from './pages/seller/AddProduct';
import OrderManagement from './pages/seller/OrderManagement';
import Analytics from './pages/seller/Analytics';
import Profile from './pages/seller/Profile';
import Login from './pages/seller/Login';
import ProtectedRoute from './components/ProtectedRoute';

// Create theme
const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#e57373',
    },
    background: {
      default: '#f5f5f5',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 600,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 500,
    },
  },
});

function App() {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Router>
          <div className="App">
            <Routes>
              <Route path="/seller/login" element={<Login />} />
              <Route 
                path="/seller/*" 
                element={
                  <ProtectedRoute>
                    <SellerLayout />
                  </ProtectedRoute>
                } 
              />
              <Route path="*" element={<Navigate to="/seller/login" />} />
            </Routes>
          </div>
        </Router>
      </ThemeProvider>
    </Provider>
  );
}

function SellerLayout() {
  return (
    <>
      <SellerNavbar />
      <main style={{ minHeight: '70vh', paddingTop: '20px' }}>
        <Routes>
          <Route path="/seller" element={<SellerDashboard />} />
          <Route path="/seller/products/add" element={<AddProduct />} />
          <Route path="/seller/products" element={<ProductList />} />
          <Route path="/seller/orders" element={<OrderManagement />} />
          <Route path="/seller/analytics" element={<Analytics />} />
          <Route path="/seller/profile" element={<Profile />} />
        </Routes>
      </main>
      <SellerFooter />
    </>
  );
}

export default App;