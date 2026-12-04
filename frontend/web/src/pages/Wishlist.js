import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Card, CardMedia, CardContent, Grid,
  Button, IconButton, CircularProgress, Alert, Avatar, Divider,
  Chip, Dialog, DialogActions, DialogContent, DialogTitle
} from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import DeleteIcon from '@mui/icons-material/Delete';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import { userApi, productApi } from '../services/api';
import { addToCart } from '../store/slices/cartSlice';

export default function Wishlist() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [removeDialog, setRemoveDialog] = useState(null);
  const [moveToCartDialog, setMoveToCartDialog] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    fetchWishlist();
  }, [isAuthenticated, navigate]);

  const fetchWishlist = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await userApi.get('/wishlist');
      const items = res.data || [];
      // Fetch product details for each wishlist item
      if (items.length > 0) {
        const productIds = items.map(i => i.prod_id);
        const productPromises = productIds.map(id =>
          productApi.get(`/product/${id}`).catch(() => null)
        );
        const products = await Promise.all(productPromises);
        const enriched = items
          .map((item, idx) => ({ ...item, product: products[idx]?.data || null }))
          .filter(i => i.product);
        setWishlistItems(enriched);
      } else {
        setWishlistItems([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load wishlist');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    try {
      await userApi.delete(`/wishlist/${removeDialog?.prod_id}`);
      setRemoveDialog(null);
      fetchWishlist();
    } catch {
      alert('Failed to remove from wishlist');
    }
  };

  const handleMoveToCart = async () => {
    try {
      const item = moveToCartDialog;
      dispatch(addToCart({
        product: {
          prod_id: item.prod_id,
          prod_name: item.product?.prod_name || 'Product',
          price: item.product?.price || 0,
          stock: item.product?.stock || 1,
          prod_desc: item.product?.prod_desc || '',
          prod_img: item.product?.prod_img || '',
          seller_id: item.product?.seller_id || null,
          category: item.product?.category || 'General',
        },
        quantity: 1
      }));
      await userApi.delete(`/wishlist/${item.prod_id}`);
      setMoveToCartDialog(null);
      fetchWishlist();
    } catch {
      alert('Failed to move to cart');
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
          <CircularProgress />
          <Typography>Loading wishlist...</Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={fetchWishlist}>Retry</Button>}>
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <FavoriteIcon color="error" sx={{ mr: 1, fontSize: 32 }} />
        <Typography variant="h4">My Wishlist</Typography>
        <Chip label={`${wishlistItems.length} items`} sx={{ ml: 2 }} />
      </Box>

      {wishlistItems.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <FavoriteIcon sx={{ fontSize: 80, color: 'action.disabled', mb: 2 }} />
          <Typography variant="h5" gutterBottom>Your wishlist is empty</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Add items you love to your wishlist and find them here.
          </Typography>
          <Button variant="contained" onClick={() => navigate('/products')}>
            Browse Products
          </Button>
        </Box>
      ) : (
        <Grid container spacing={3}>
          {wishlistItems.map((item) => {
            const product = item.product;
            const img = product.prod_img || '/placeholder-product.svg';
            const price = product.price;
            const name = product.prod_name || 'Product';
            const inStock = product.stock > 0;

            return (
              <Grid item xs={12} sm={6} md={4} key={item.prod_id}>
                <Card variant="outlined">
                  <Box position="relative">
                    <CardMedia
                      component="img"
                      height="200"
                      image={img}
                      alt={name}
                    />
                    <IconButton
                      sx={{ position: 'absolute', top: 8, right: 8 }}
                      onClick={() => setRemoveDialog(item)}
                    >
                      <DeleteIcon color="error" />
                    </IconButton>
                  </Box>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>{name}</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                      <Typography variant="h5" fontWeight="bold">${Number(price).toFixed(2)}</Typography>
                    </Box>
                    {product.category && (
                      <Chip label={product.category} size="small" color="primary" variant="outlined" sx={{ mb: 1 }} />
                    )}
                    <Divider sx={{ my: 1 }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                      <Button
                        fullWidth
                        variant="contained"
                        startIcon={<ShoppingBagIcon />}
                        onClick={() => setMoveToCartDialog(item)}
                        disabled={!inStock}
                      >
                        {inStock ? 'Move to Cart' : 'Out of Stock'}
                      </Button>
                      <Button
                        fullWidth
                        variant="outlined"
                        onClick={() => navigate(`/product/${item.prod_id}`)}
                      >
                        View
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      <Dialog open={!!removeDialog} onClose={() => setRemoveDialog(null)}>
        <DialogTitle>Remove from Wishlist?</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to remove this item from your wishlist?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoveDialog(null)}>Cancel</Button>
          <Button onClick={handleRemove} color="error" variant="contained">Remove</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!moveToCartDialog} onClose={() => setMoveToCartDialog(null)}>
        <DialogTitle>Move to Cart?</DialogTitle>
        <DialogContent>
          <Typography>Move this item from your wishlist to your cart?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMoveToCartDialog(null)}>Cancel</Button>
          <Button onClick={handleMoveToCart} color="primary" variant="contained">Move</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
