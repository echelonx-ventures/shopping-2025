import React from 'react';
import { useParams, Link as RouterLink } from 'react-router-dom';
import { Container, Paper, Typography, Button, Box } from '@mui/material';
import { CheckCircle } from '@mui/icons-material';

// Checkout navigates here after an order is placed: /order-success/:orderId
export default function OrderSuccess() {
  const { orderId } = useParams();
  const hasId = orderId && orderId !== 'undefined';

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper sx={{ p: 5, textAlign: 'center' }}>
        <CheckCircle color="success" sx={{ fontSize: 72, mb: 2 }} />
        <Typography variant="h4" component="h1" gutterBottom fontWeight="bold">
          Thank you for your order!
        </Typography>
        {hasId && (
          <Typography variant="h6" color="text.secondary" gutterBottom>
            Order number: {orderId}
          </Typography>
        )}
        <Typography paragraph color="text.secondary">
          Your order has been placed. You can follow its status in My Orders.
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap', mt: 3 }}>
          <Button variant="contained" component={RouterLink} to="/orders">View my orders</Button>
          <Button variant="outlined" component={RouterLink} to="/products">Continue shopping</Button>
        </Box>
      </Paper>
    </Container>
  );
}
