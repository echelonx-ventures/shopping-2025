// seller-portal/src/components/SellerNavbar.js
import React from 'react';
import { AppBar, Toolbar, Typography, Button, Box, Menu, MenuItem } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { sellerLogout } from '../store/slices/authSlice';

const SellerNavbar = () => {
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
    dispatch(sellerLogout());
    handleMenuClose();
    navigate('/seller/login');
  };
  
  return (
    <AppBar position="static" sx={{ mb: 2 }}>
      <Toolbar>
        <Typography 
          variant="h6" 
          component={Link} 
          to="/seller" 
          sx={{ 
            flexGrow: 1, 
            textDecoration: 'none', 
            color: 'inherit' 
          }}
        >
          Seller Portal
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Button 
            color="inherit" 
            component={Link} 
            to="/seller"
          >
            Dashboard
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/seller/products"
          >
            Products
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/seller/orders"
          >
            Orders
          </Button>
          <Button 
            color="inherit" 
            component={Link} 
            to="/seller/analytics"
          >
            Analytics
          </Button>
          
          <Button 
            color="inherit" 
            onClick={handleMenuOpen}
          >
            {user?.first_name || user?.email || 'Seller'}
          </Button>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
          >
            <MenuItem component={Link} to="/seller/profile" onClick={handleMenuClose}>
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

export default SellerNavbar;