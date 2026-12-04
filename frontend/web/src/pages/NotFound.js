import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Container, Paper, Typography, Button, Box } from '@mui/material';

const NotFound = () => (
  <Container maxWidth="sm" sx={{ py: 8 }}>
    <Paper sx={{ p: 5, textAlign: 'center' }}>
      <Typography variant="h3" component="h1" gutterBottom fontWeight="bold">404</Typography>
      <Typography variant="h6" gutterBottom>Page not found</Typography>
      <Typography color="text.secondary" paragraph>
        The page you are looking for does not exist or has moved.
      </Typography>
      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', mt: 3 }}>
        <Button variant="contained" component={RouterLink} to="/">Go to home</Button>
        <Button variant="outlined" component={RouterLink} to="/products">Browse products</Button>
      </Box>
    </Paper>
  </Container>
);

export default NotFound;
