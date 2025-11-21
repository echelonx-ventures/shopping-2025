// pages/Home.js
import React, { useEffect } from 'react';
import { Container, Grid, Typography, Box, Card, CardMedia, CardContent, CardActions, Button } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchFeaturedProducts } from '../store/slices/productSlice';

const Home = () => {
  const dispatch = useDispatch();
  const { featuredProducts, loading, error } = useSelector(state => state.products);

  useEffect(() => {
    dispatch(fetchFeaturedProducts());
  }, [dispatch]);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Hero Section */}
      <Box sx={{ 
        backgroundColor: '#1976d2', 
        color: 'white', 
        py: 8, 
        px: 4, 
        borderRadius: 2, 
        mb: 6,
        textAlign: 'center'
      }}>
        <Typography variant="h2" component="h1" gutterBottom>
          Shop Smarter with AI
        </Typography>
        <Typography variant="h5" gutterBottom>
          Discover personalized recommendations and seamless shopping experience
        </Typography>
        <Button 
          variant="contained" 
          size="large" 
          component={Link} 
          to="/products"
          sx={{ mt: 2, backgroundColor: 'white', color: '#1976d2' }}
        >
          Shop Now
        </Button>
      </Box>

      {/* Featured Products */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Featured Products
        </Typography>
        
        {loading ? (
          <Typography>Loading featured products...</Typography>
        ) : error ? (
          <Typography color="error">Error: {error}</Typography>
        ) : (
          <Grid container spacing={3}>
            {featuredProducts.map(product => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={product.prod_id}>
                <Card>
                  <CardMedia
                    component="img"
                    height="200"
                    image={product.primary_image || '/placeholder-product.jpg'}
                    alt={product.name}
                  />
                  <CardContent>
                    <Typography gutterBottom variant="h6" component="div">
                      {product.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      ${product.price?.toFixed(2)}
                    </Typography>
                  </CardContent>
                  <CardActions>
                    <Button 
                      size="small" 
                      component={Link} 
                      to={`/products/${product.prod_id}`}
                    >
                      View Details
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Box>

      {/* Value Propositions */}
      <Grid container spacing={4} sx={{ mt: 2 }}>
        <Grid item xs={12} md={4}>
          <Typography variant="h6" gutterBottom>
            🤖 AI-Powered Recommendations
          </Typography>
          <Typography>
            Our advanced algorithms learn your preferences to suggest products you'll love.
          </Typography>
        </Grid>
        <Grid item xs={12} md={4}>
          <Typography variant="h6" gutterBottom>
            🚚 Fast & Secure Delivery
          </Typography>
          <Typography>
            Get your products quickly with our reliable and secure shipping options.
          </Typography>
        </Grid>
        <Grid item xs={12} md={4}>
          <Typography variant="h6" gutterBottom>
            🔐 Secure Transactions
          </Typography>
          <Typography>
            All payments are processed securely with industry-leading encryption.
          </Typography>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Home;