// seller-portal/src/pages/seller/ProductManagement.js
import React, { useEffect, useState } from 'react';
import { 
  Container, 
  Typography, 
  Paper, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow, 
  Button, 
  Box, 
  TextField, 
  FormControl, 
  InputLabel, 
  Select, 
  MenuItem,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel
} from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchSellerProducts, createSellerProduct, updateSellerProduct, deleteSellerProduct } from '../../store/slices/productSlice';
import { Edit, Delete, Add } from '@mui/icons-material';

const ProductManagement = () => {
  const dispatch = useDispatch();
  const { products, loading, error } = useSelector(state => state.products);
  
  const [filter, setFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [editProduct, setEditProduct] = useState(null);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    description: '',
    price: 0,
    stock_quantity: 0,
    category_id: '',
    short_description: '',
    sale_price: null,
    cost_price: null,
    sku: '',
    min_stock_level: 0,
    weight: null,
    dimensions: '',
    brand: '',
    model: '',
    color: '',
    size: '',
    material: '',
    is_featured: false
  });

  useEffect(() => {
    dispatch(fetchSellerProducts());
  }, [dispatch]);

  const handleEditProduct = (product) => {
    setEditProduct({...product});
    setOpenEditDialog(true);
  };

  const handleSaveProduct = () => {
    if (editProduct) {
      dispatch(updateSellerProduct({ prodId: editProduct.prod_id, productData: editProduct }));
      setOpenEditDialog(false);
    }
  };

  const handleAddProduct = () => {
    dispatch(createSellerProduct(newProduct));
    setOpenAddDialog(false);
    setNewProduct({
      name: '',
      description: '',
      price: 0,
      stock_quantity: 0,
      category_id: '',
      short_description: '',
      sale_price: null,
      cost_price: null,
      sku: '',
      min_stock_level: 0,
      weight: null,
      dimensions: '',
      brand: '',
      model: '',
      color: '',
      size: '',
      material: '',
      is_featured: false
    });
  };

  const handleDeleteProduct = (prodId) => {
    if (window.confirm('Are you sure you want to delete this product? This action cannot be undone.')) {
      dispatch(deleteSellerProduct(prodId));
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(filter.toLowerCase()) ||
                         (product.description && product.description.toLowerCase().includes(filter.toLowerCase()));
    const matchesCategory = !categoryFilter || product.category_id == categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Product Management
        </Typography>
        <Button 
          variant="contained" 
          startIcon={<Add />}
          onClick={() => setOpenAddDialog(true)}
        >
          Add Product
        </Button>
      </Box>
      
      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          Error: {error}
        </Typography>
      )}
      
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search Products"
            variant="outlined"
            size="small"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            sx={{ flex: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Category</InputLabel>
            <Select
              value={categoryFilter}
              label="Category"
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <MenuItem value="">All Categories</MenuItem>
              <MenuItem value="1">Electronics</MenuItem>
              <MenuItem value="2">Computers & Tablets</MenuItem>
              <MenuItem value="3">Smartphones</MenuItem>
              <MenuItem value="4">Cameras</MenuItem>
              <MenuItem value="5">Home & Garden</MenuItem>
              <MenuItem value="6">Furniture</MenuItem>
              <MenuItem value="7">Kitchen & Dining</MenuItem>
            </Select>
          </FormControl>
          <Button variant="contained" onClick={() => dispatch(fetchSellerProducts())}>
            Refresh
          </Button>
        </Box>
        
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Image</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Price</TableCell>
                <TableCell>Stock</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Rating</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    Loading products...
                  </TableCell>
                </TableRow>
              ) : filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    No products found
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map(product => (
                  <TableRow key={product.prod_id}>
                    <TableCell>
                      <img 
                        src={product.primary_image || 'https://via.placeholder.com/50x50'} 
                        alt={product.name} 
                        style={{ width: 50, height: 50, objectFit: 'cover' }} 
                      />
                    </TableCell>
                    <TableCell>{product.name}</TableCell>
                    <TableCell>
                      ${product.price?.toFixed(2)}
                      {product.sale_price && product.sale_price < product.price && (
                        <Typography component="span" color="error" sx={{ ml: 1 }}>
                          Sale: ${product.sale_price.toFixed(2)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{product.stock_quantity}</TableCell>
                    <TableCell>{product.category_name}</TableCell>
                    <TableCell>{product.rating?.toFixed(1) || 'N/A'}</TableCell>
                    <TableCell>
                      {product.is_active ? 
                        <Typography color="success.main">Active</Typography> : 
                        <Typography color="error.main">Inactive</Typography>
                      }
                    </TableCell>
                    <TableCell>
                      <IconButton 
                        color="primary" 
                        onClick={() => handleEditProduct(product)}
                      >
                        <Edit />
                      </IconButton>
                      <IconButton 
                        color="error" 
                        onClick={() => handleDeleteProduct(product.prod_id)}
                      >
                        <Delete />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Edit Product Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Edit Product</DialogTitle>
        <DialogContent>
          {editProduct && (
            <Box sx={{ mt: 2 }}>
              <TextField
                label="Product Name"
                fullWidth
                margin="normal"
                value={editProduct.name || ''}
                onChange={(e) => setEditProduct({...editProduct, name: e.target.value})}
              />
              <TextField
                label="Short Description"
                fullWidth
                margin="normal"
                value={editProduct.short_description || ''}
                onChange={(e) => setEditProduct({...editProduct, short_description: e.target.value})}
              />
              <TextField
                label="Description"
                fullWidth
                margin="normal"
                multiline
                rows={4}
                value={editProduct.description || ''}
                onChange={(e) => setEditProduct({...editProduct, description: e.target.value})}
              />
              <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                <TextField
                  label="Price"
                  type="number"
                  fullWidth
                  margin="normal"
                  value={editProduct.price || 0}
                  onChange={(e) => setEditProduct({...editProduct, price: parseFloat(e.target.value)})}
                />
                <TextField
                  label="Sale Price"
                  type="number"
                  fullWidth
                  margin="normal"
                  value={editProduct.sale_price || ''}
                  onChange={(e) => setEditProduct({...editProduct, sale_price: e.target.value ? parseFloat(e.target.value) : null})}
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                <TextField
                  label="Stock Quantity"
                  type="number"
                  fullWidth
                  margin="normal"
                  value={editProduct.stock_quantity || 0}
                  onChange={(e) => setEditProduct({...editProduct, stock_quantity: parseInt(e.target.value)})}
                />
                <TextField
                  label="SKU"
                  fullWidth
                  margin="normal"
                  value={editProduct.sku || ''}
                  onChange={(e) => setEditProduct({...editProduct, sku: e.target.value})}
                />
              </Box>
              <TextField
                select
                label="Category"
                fullWidth
                margin="normal"
                value={editProduct.category_id || ''}
                onChange={(e) => setEditProduct({...editProduct, category_id: e.target.value})}
              >
                <MenuItem value="1">Electronics</MenuItem>
                <MenuItem value="2">Computers & Tablets</MenuItem>
                <MenuItem value="3">Smartphones</MenuItem>
                <MenuItem value="4">Cameras</MenuItem>
                <MenuItem value="5">Home & Garden</MenuItem>
                <MenuItem value="6">Furniture</MenuItem>
                <MenuItem value="7">Kitchen & Dining</MenuItem>
              </TextField>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={editProduct.is_featured || false}
                    onChange={(e) => setEditProduct({...editProduct, is_featured: e.target.checked})}
                  />
                }
                label="Featured Product"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={editProduct.is_active !== false} // Default to true if undefined
                    onChange={(e) => setEditProduct({...editProduct, is_active: e.target.checked})}
                  />
                }
                label="Active"
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEditDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveProduct} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Add Product Dialog */}
      <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add New Product</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <TextField
              label="Product Name"
              fullWidth
              margin="normal"
              value={newProduct.name}
              onChange={(e) => setNewProduct({...newProduct, name: e.target.value})}
            />
            <TextField
              label="Short Description"
              fullWidth
              margin="normal"
              value={newProduct.short_description}
              onChange={(e) => setNewProduct({...newProduct, short_description: e.target.value})}
            />
            <TextField
              label="Description"
              fullWidth
              margin="normal"
              multiline
              rows={4}
              value={newProduct.description}
              onChange={(e) => setNewProduct({...newProduct, description: e.target.value})}
            />
            <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
              <TextField
                label="Price"
                type="number"
                fullWidth
                margin="normal"
                value={newProduct.price}
                onChange={(e) => setNewProduct({...newProduct, price: parseFloat(e.target.value) || 0})}
              />
              <TextField
                label="Sale Price"
                type="number"
                fullWidth
                margin="normal"
                value={newProduct.sale_price || ''}
                onChange={(e) => setNewProduct({...newProduct, sale_price: e.target.value ? parseFloat(e.target.value) : null})}
              />
            </Box>
            <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
              <TextField
                label="Stock Quantity"
                type="number"
                fullWidth
                margin="normal"
                value={newProduct.stock_quantity}
                onChange={(e) => setNewProduct({...newProduct, stock_quantity: parseInt(e.target.value) || 0})}
              />
              <TextField
                label="SKU"
                fullWidth
                margin="normal"
                value={newProduct.sku}
                onChange={(e) => setNewProduct({...newProduct, sku: e.target.value})}
              />
            </Box>
            <TextField
              select
              label="Category"
              fullWidth
              margin="normal"
              value={newProduct.category_id}
              onChange={(e) => setNewProduct({...newProduct, category_id: e.target.value})}
            >
              <MenuItem value="1">Electronics</MenuItem>
              <MenuItem value="2">Computers & Tablets</MenuItem>
              <MenuItem value="3">Smartphones</MenuItem>
              <MenuItem value="4">Cameras</MenuItem>
              <MenuItem value="5">Home & Garden</MenuItem>
              <MenuItem value="6">Furniture</MenuItem>
              <MenuItem value="7">Kitchen & Dining</MenuItem>
            </TextField>
            <FormControlLabel
              control={
                <Checkbox
                  checked={newProduct.is_featured}
                  onChange={(e) => setNewProduct({...newProduct, is_featured: e.target.checked})}
                />
              }
              label="Featured Product"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={newProduct.is_active}
                  onChange={(e) => setNewProduct({...newProduct, is_active: e.target.checked})}
                />
              }
              label="Active"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAddDialog(false)}>Cancel</Button>
          <Button onClick={handleAddProduct} variant="contained">Add Product</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProductManagement;