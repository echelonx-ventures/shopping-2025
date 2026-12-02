// components/AdminNavbar.js
import React from 'react';
import { AppBar, Toolbar, Typography, Button, Box, Menu, MenuItem } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { adminLogout } from '../store/slices/authSlice';

const AdminNavbar = () => {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  const { user } = useSelector(state => state.auth);
  
  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };
  
  const handleMenuClose = () => {
    setAnchorEl(null);
  };
  
  const handleLogout = () => {
    dispatch(adminLogout());
    handleMenuClose();
    navigate('/admin/login');
  };
  
  return (
    <AppBar position="static" sx={{ mb: 2 }}>
      <Toolbar>
        <Typography 
          variant="h6" 
          component={Link} 
          to="/admin" 
          sx={{ 
            flexGrow: 1, 
            textDecoration: 'none', 
            color: 'inherit' 
          }}
        >
          Admin Portal
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Button 
            color="inherit" 
            component={Link} 
            to="/admin"
          >
            Dashboard
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/admin/users"
          >
            Users
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/admin/products"
          >
            Products
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/admin/orders"
          >
            Orders
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/admin/analytics"
          >
            Analytics
          </Button>
          
          <Button 
            color="inherit" 
            onClick={handleMenuOpen}
          >
            {user?.first_name || user?.email || 'Admin'}
          </Button>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
          >
            <MenuItem onClick={handleMenuClose}>
              Profile
            </MenuItem>
            <MenuItem onClick={handleMenuClose}>
              Settings
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              Logout
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default AdminNavbar;