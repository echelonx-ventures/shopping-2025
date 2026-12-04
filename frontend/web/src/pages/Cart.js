// pages/Cart.js
import React from 'react';
import { Container, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Button, Box, IconButton } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { removeFromCart, updateQuantity } from '../store/slices/cartSlice';
import { Add, Remove } from '@mui/icons-material';
import { fixed } from '../utils/format';

const Cart = () => {
  const dispatch = useDispatch();
  const { cartItems } = useSelector(state => state.cart);

  const handleRemoveItem = (prod_id) => {
    dispatch(removeFromCart(prod_id));
  };

  const handleUpdateQuantity = (prod_id, newQuantity) => {
    if (newQuantity <= 0) {
      dispatch(removeFromCart(prod_id));
    } else {
      dispatch(updateQuantity({ prod_id, quantity: newQuantity }));
    }
  };

  const calculateSubtotal = () => {
    return cartItems.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const calculateTax = () => {
    return calculateSubtotal() * 0.08; // 8% tax
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax() + calculateShipping();
  };

  const calculateShipping = () => {
    return calculateSubtotal() > 100 ? 0 : 15; // Free shipping over $100
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Shopping Cart
      </Typography>
      
      {cartItems.length === 0 ? (
        <Typography variant="h6">Your cart is empty</Typography>
      ) : (
        <>
          <TableContainer component={Paper} sx={{ mb: 3 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell>Price</TableCell>
                  <TableCell>Quantity</TableCell>
                  <TableCell>Total</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cartItems.map(item => (
                  <TableRow key={item.prod_id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          style={{ width: 60, height: 60, marginRight: 10, objectFit: 'cover' }} 
                        />
                        <Typography>{item.name}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>${fixed(item.price)}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <IconButton 
                          size="small" 
                          onClick={() => handleUpdateQuantity(item.prod_id, item.quantity - 1)}
                        >
                          <Remove />
                        </IconButton>
                        <Typography sx={{ mx: 2 }}>{item.quantity}</Typography>
                        <IconButton 
                          size="small" 
                          onClick={() => handleUpdateQuantity(item.prod_id, item.quantity + 1)}
                        >
                          <Add />
                        </IconButton>
                      </Box>
                    </TableCell>
                    <TableCell>${(item.price * item.quantity).toFixed(2)}</TableCell>
                    <TableCell>
                      <Button 
                        color="error" 
                        onClick={() => handleRemoveItem(item.prod_id)}
                      >
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <Box>
              <Typography variant="h6">Subtotal: ${calculateSubtotal().toFixed(2)}</Typography>
              <Typography variant="h6">Tax: ${calculateTax().toFixed(2)}</Typography>
              <Typography variant="h6">Shipping: ${calculateShipping().toFixed(2)}</Typography>
              <Typography variant="h5" sx={{ mt: 1 }}>
                Total: ${calculateTotal().toFixed(2)}
              </Typography>
            </Box>
            
            <Button 
              variant="contained" 
              size="large"
              component={Link} 
              to="/checkout"
              disabled={cartItems.length === 0}
            >
              Proceed to Checkout
            </Button>
          </Box>
        </>
      )}
    </Container>
  );
};

export default Cart;