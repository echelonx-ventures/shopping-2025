// pages/ProductDetail.js
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Grid, Typography, Button, Card, CardMedia, CardContent, Box, Rating, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchProductById } from '../store/slices/productSlice';
import { addToCart } from '../store/slices/cartSlice';
import Reviews from './Reviews';

const ProductDetail = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { product, loading, error } = useSelector(state => state.products);
  
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    if (id) {
      dispatch(fetchProductById(id));
    }
  }, [dispatch, id]);

  const handleAddToCart = () => {
    if (product) {
      dispatch(addToCart({
        prod_id: product.prod_id,
        name: product.name,
        price: product.sale_price || product.price,
        image: product.primary_image || '/placeholder-product.jpg',
        quantity: parseInt(quantity)
      }));
    }
  };

  if (loading) return <Container><Typography>Loading product...</Typography></Container>;
  if (error) return <Container><Typography color="error">Error: {error}</Typography></Container>;
  if (!product) return <Container><Typography>Product not found</Typography></Container>;

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Grid container spacing={4}>
        {/* Product Images */}
        <Grid item xs={12} md={6}>
          <Box sx={{ mb: 2 }}>
            <Card>
              <CardMedia
                component="img"
                image={product.images && product.images.length > 0 
                  ? product.images[selectedImage]?.image_url 
                  : product.primary_image || '/placeholder-product.jpg'}
                alt={product.name}
                sx={{ objectFit: 'contain', height: 400 }}
              />
            </Card>
          </Box>
          
          {product.images && product.images.length > 1 && (
            <Grid container spacing={1}>
              {product.images.map((img, index) => (
                <Grid item xs={2.4} key={index}>
                  <Card 
                    sx={{ 
                      cursor: 'pointer',
                      border: selectedImage === index ? '2px solid #1976d2' : 'none'
                    }}
                    onClick={() => setSelectedImage(index)}
                  >
                    <CardMedia
                      component="img"
                      image={img.image_url}
                      alt={img.alt_text || product.name}
                      sx={{ height: 100, objectFit: 'cover' }}
                    />
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </Grid>
        
        {/* Product Info */}
        <Grid item xs={12} md={6}>
          <Typography variant="h4" component="h1" gutterBottom>
            {product.name}
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <Rating value={product.rating} readOnly precision={0.5} />
            <Typography sx={{ ml: 1 }}>({product.num_reviews} reviews)</Typography>
          </Box>
          
          <Typography variant="h5" color="error" gutterBottom>
            ${product.sale_price || product.price}
            {product.sale_price && product.sale_price < product.price && (
              <Typography component="span" color="text.secondary" sx={{ ml: 1, textDecoration: 'line-through' }}>
                ${product.price}
              </Typography>
            )}
          </Typography>
          
          <Typography variant="body1" sx={{ mt: 2 }}>
            {product.description}
          </Typography>
          
          <Box sx={{ mt: 3 }}>
            <FormControl sx={{ minWidth: 120, mr: 2 }}>
              <InputLabel>Quantity</InputLabel>
              <Select
                value={quantity}
                label="Quantity"
                onChange={(e) => setQuantity(e.target.value)}
              >
                {[...Array(Math.min(10, product.stock_quantity || 10)).keys()].map(num => (
                  <MenuItem key={num + 1} value={num + 1}>{num + 1}</MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <Button 
              variant="contained" 
              size="large"
              onClick={handleAddToCart}
              disabled={product.stock_quantity <= 0}
              sx={{ height: '100%' }}
            >
              {product.stock_quantity <= 0 ? 'Out of Stock' : 'Add to Cart'}
            </Button>
          </Box>
          
          <Box sx={{ mt: 3 }}>
            <Typography variant="h6">Product Details</Typography>
            <Grid container spacing={1} sx={{ mt: 1 }}>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Category</Typography>
                <Typography>{product.category_name}</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Brand</Typography>
                <Typography>{product.brand || 'N/A'}</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Stock</Typography>
                <Typography>{product.stock_quantity > 0 ? product.stock_quantity : 'Out of Stock'}</Typography>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>
      
      {/* Reviews */}
      <Box sx={{ mt: 6 }}>
        <Reviews productId={product.prod_id} />
      </Box>
    </Container>
  );
};

export default ProductDetail;