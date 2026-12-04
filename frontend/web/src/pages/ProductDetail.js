// pages/ProductDetail.js
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Container, Grid, Typography, Button, Card, CardMedia, CardContent, Box, Rating, FormControl, InputLabel, Select, MenuItem, Chip, Divider, IconButton, Stack } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchProductById, fetchProducts } from '../store/slices/productSlice';
import { addToCart } from '../store/slices/cartSlice';
import Reviews from './Reviews';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import ReturnsIcon from '@mui/icons-material/AssignmentReturn';
import { fixed, effectivePrice } from '../utils/format';
import useStoreSettings from '../hooks/useStoreSettings';

const ProductDetail = () => {
  const { shipping } = useStoreSettings();
  const { id } = useParams();
  const dispatch = useDispatch();
  const { product, loading, error } = useSelector(state => state.products);
  
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [isWishlisted, setIsWishlisted] = useState(false);

  useEffect(() => {
    if (id) {
      dispatch(fetchProductById(id));
    }
  }, [dispatch, id]);

  // Load related products from same category
  useEffect(() => {
    if (product?.category_id) {
      dispatch(fetchProducts({ page: 1, category_id: product.category_id, limit: 4 }))
        .then((res) => {
          if (res.payload?.products) {
            setRelatedProducts(res.payload.products.filter(p => p.prod_id !== product.prod_id));
          }
        });
    }
  }, [dispatch, product]);

  // Check wishlist status
  useEffect(() => {
    const wishlists = JSON.parse(localStorage.getItem('wishlists') || '[]');
    if (product) {
      setIsWishlisted(wishlists.some(p => p.prod_id === product.prod_id));
    }
  }, [product]);

  const toggleWishlist = () => {
    if (!product) return;
    const wishlists = JSON.parse(localStorage.getItem('wishlists') || '[]');
    let newWishlists;
    if (isWishlisted) {
      newWishlists = wishlists.filter(p => p.prod_id !== product.prod_id);
    } else {
      newWishlists = [...wishlists, {
        prod_id: product.prod_id,
        name: product.name,
        price: product.sale_price || product.price,
        image: product.primary_image || '/placeholder-product.svg',
      }];
    }
    localStorage.setItem('wishlists', JSON.stringify(newWishlists));
    setIsWishlisted(!isWishlisted);
  };

  const navigateImage = (direction) => {
    if (!product?.images || product.images.length <= 1) return;
    setSelectedImage(prev => {
      if (direction === 'next') {
        return (prev + 1) % product.images.length;
      } else {
        return (prev - 1 + product.images.length) % product.images.length;
      }
    });
  };

  const handleAddToCart = () => {
    if (product) {
      dispatch(addToCart({
        prod_id: product.prod_id,
        name: product.name,
        price: product.sale_price || product.price,
        image: product.primary_image || '/placeholder-product.svg',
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
          <Box sx={{ mb: 2, position: 'relative' }}>
            <IconButton
              disabled={!product?.images || product.images.length <= 1}
              onClick={() => navigateImage('prev')}
              sx={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', zIndex: 1 }}
            >
              <ArrowBackIcon />
            </IconButton>
            <IconButton
              disabled={!product?.images || product.images.length <= 1}
              onClick={() => navigateImage('next')}
              sx={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', zIndex: 1 }}
            >
              <ArrowForwardIcon />
            </IconButton>
            <Card>
              <CardMedia
                component="img"
                image={product.images && product.images.length > 0 
                  ? product.images[selectedImage]?.image_url 
                  : product.primary_image || '/placeholder-product.svg'}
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
            <Rating value={product.rating || 0} readOnly precision={0.5} />
            <Typography sx={{ ml: 1 }}>({product.num_reviews || 0} reviews)</Typography>
            <IconButton onClick={toggleWishlist} sx={{ ml: 2 }}>
              {isWishlisted ? (
                <FavoriteIcon color="error" fontSize="large" />
              ) : (
                <FavoriteBorderIcon fontSize="large" />
              )}
            </IconButton>
          </Box>
          
          <Typography variant="h5" color="error" gutterBottom>
            ${fixed(effectivePrice(product))}
            {product.sale_price && product.sale_price < product.price && (
              <Typography component="span" color="text.secondary" sx={{ ml: 1, textDecoration: 'line-through' }}>
                ${fixed(product.price)}
              </Typography>
            )}
          </Typography>
          
          {product.description && (
            <Typography variant="body1" sx={{ mt: 2 }}>
              {product.description}
            </Typography>
          )}
          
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

          {/* Shipping & Return Info */}
          <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LocalShippingIcon color="primary" />
              <Typography variant="body2">
                {/* From Admin > Store settings */}
                {shipping.enable_free_shipping
                  ? `Free shipping on orders of $${fixed(shipping.free_shipping_min_amount).replace(/\.00$/, '')} or more`
                  : 'Shipping cost shown at checkout'}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ReturnsIcon color="primary" />
              <Typography variant="body2">
                <Link to="/returns">Returns and refunds</Link>
              </Typography>
            </Box>
          </Box>
          
          <Box sx={{ mt: 3 }}>
            <Typography variant="h6">Product Details</Typography>
            <Grid container spacing={1} sx={{ mt: 1 }}>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Category</Typography>
                <Typography>{product.category_name || 'N/A'}</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Brand</Typography>
                <Typography>{product.brand || 'N/A'}</Typography>
              </Grid>
              <Grid item xs={4}>
                <Typography variant="body2" color="text.secondary">Stock</Typography>
                <Typography>{product.stock_quantity > 0 ? `${product.stock_quantity} available` : 'Out of Stock'}</Typography>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>
      
      {/* Reviews */}
      <Box sx={{ mt: 6 }}>
        <Reviews productId={product.prod_id} />
      </Box>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <Box sx={{ mt: 6 }}>
          <Typography variant="h5" gutterBottom>
            Related Products
          </Typography>
          <Grid container spacing={3}>
            {relatedProducts.slice(0, 4).map(rp => (
              <Grid item xs={12} sm={6} md={3} key={rp.prod_id}>
                <Card>
                  <CardMedia
                    component="img"
                    height="200"
                    image={rp.primary_image || '/placeholder-product.svg'}
                    alt={rp.name}
                    sx={{ objectFit: 'cover' }}
                  />
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      {rp.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      ${fixed(effectivePrice(rp))}
                    </Typography>
                    <Button
                      size="small"
                      component={Link}
                      to={`/products/${rp.prod_id}`}
                      fullWidth
                    >
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}
    </Container>
  );
};

export default ProductDetail;