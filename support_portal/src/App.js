import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/store';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import './App.css';

// Import components
import SupportNavbar from './components/SupportNavbar';
import SupportFooter from './components/SupportFooter';
import Dashboard from './pages/support/Dashboard';
import TicketList from './pages/support/TicketList';
import TicketDetail from './pages/support/TicketDetail';
import FaqManagement from './pages/support/FaqManagement';
import ChatInterface from './pages/support/ChatInterface';
import Login from './pages/support/Login';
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
              <Route path="/support/login" element={<Login />} />
              <Route 
                path="/support/*" 
                element={
                  <ProtectedRoute>
                    <SupportLayout />
                  </ProtectedRoute>
                } 
              />
              <Route path="*" element={<Navigate to="/support/login" />} />
            </Routes>
          </div>
        </Router>
      </ThemeProvider>
    </Provider>
  );
}

function SupportLayout() {
  return (
    <>
      <SupportNavbar />
      <main style={{ minHeight: '70vh', paddingTop: '20px' }}>
        <Routes>
          <Route path="/support" element={<Dashboard />} />
          <Route path="/support/tickets" element={<TicketList />} />
          <Route path="/support/tickets/:id" element={<TicketDetail />} />
          <Route path="/support/faq" element={<FaqManagement />} />
          <Route path="/support/chat" element={<ChatInterface />} />
        </Routes>
      </main>
      <SupportFooter />
    </>
  );
}

export default App;