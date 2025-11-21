import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/store';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import './App.css';

// Import components
import AnalyticsNavbar from './components/AnalyticsNavbar';
import AnalyticsFooter from './components/AnalyticsFooter';
import Dashboard from './pages/analytics/Dashboard';
import SalesReport from './pages/analytics/SalesReport';
import UserAnalytics from './pages/analytics/UserAnalytics';
import ProductAnalytics from './pages/analytics/ProductAnalytics';
import ConversionReport from './pages/analytics/ConversionReport';
import Login from './pages/analytics/Login';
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
              <Route path="/analytics/login" element={<Login />} />
              <Route 
                path="/analytics/*" 
                element={
                  <ProtectedRoute>
                    <AnalyticsLayout />
                  </ProtectedRoute>
                } 
              />
              <Route path="*" element={<Navigate to="/analytics/login" />} />
            </Routes>
          </div>
        </Router>
      </ThemeProvider>
    </Provider>
  );
}

function AnalyticsLayout() {
  return (
    <>
      <AnalyticsNavbar />
      <main style={{ minHeight: '70vh', paddingTop: '20px' }}>
        <Routes>
          <Route path="/analytics" element={<Dashboard />} />
          <Route path="/analytics/sales" element={<SalesReport />} />
          <Route path="/analytics/users" element={<UserAnalytics />} />
          <Route path="/analytics/products" element={<ProductAnalytics />} />
          <Route path="/analytics/conversion" element={<ConversionReport />} />
        </Routes>
      </main>
      <AnalyticsFooter />
    </>
  );
}

export default App;