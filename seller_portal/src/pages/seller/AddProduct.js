// seller-portal/src/pages/seller/AddProduct.js
import React, { useState } from 'react';
import {
  Container, Typography, TextField, Button, Box, Grid, Paper, FormControl,
  InputLabel, Select, MenuItem, FormHelperText, Alert, Table, TableBody,
  TableCell, TableRow, InputAdornment, Add, Delete
} from '@mui/material';
import { ArrowBack, Image as ImageIcon } from '@mui/icons-material';
import { Link, useNavigate } from 'react-router-dom';

const categories = [
  { id: '1', name: 'Electronics' },
  { id: '2', name: 'Computers & Tablets' },
  { id: '3', name: 'Smartphones' },
  { id: '4', name: 'Cameras' },
  { id: '5', name: 'Home & Garden' },
  { id: '6', name: 'Furniture' },
  { id: '7', name: 'Kitchen & Dining' }
];

const initialForm = {
  name: '',
  description: '',
  category: '',
  price: '',
  stock: '',
  sku: '',
  shortDescription: '',
  status: 'Draft',
  brand: '',
  images: []
};

const AddProduct = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [imagePreviews, setImagePreviews] = useState([]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: '' });
    }
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Product name is required';
    if (!form.description.trim()) errs.description = 'Description is required';
    if (!form.category) errs.category = 'Please select a category';
    if (!form.price || isNaN(form.price) || Number(form.price) <= 0) errs.price = 'Enter a valid price > 0';
    if (form.stock === '' || isNaN(form.stock) || Number(form.stock) < 0) errs.stock = 'Enter a valid stock count (>= 0)';
    if (!form.sku.trim()) errs.sku = 'SKU is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitted(true);
    setTimeout(() => navigate('/seller/products'), 2000);
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files).slice(0, 5 - form.images.length);
    setForm({ ...form, images: [...form.images, ...files] });
    setImagePreviews([...imagePreviews, ...files.map((f) => f.name)]);
  };

  const handleRemoveImage = (index) => {
    const updated = [...imagePreviews];
    updated.splice(index, 1);
    setImagePreviews(updated);
    const imgs = [...form.images];
    imgs.splice(index, 1);
    setForm({ ...form, images: imgs });
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 3 }}>
        <Link to="/seller/products" style={{ textDecoration: 'none' }}>
          <Button startIcon={<ArrowBack />} color="primary" sx={{ mb: 1 }}>
            Back to Products
          </Button>
        </Link>
        <Typography variant="h4" component="h1" gutterBottom>Add New Product</Typography>
        <Typography variant="body2" color="text.secondary">
          Fill in the details below to add a new product to your store.
        </Typography>
      </Box>

      {submitted && (
        <Alert severity="success" sx={{ mb: 3 }}>
          Product submitted successfully! It will be reviewed by admin before going live.
        </Alert>
      )}

      <Paper sx={{ p: 3 }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Grid container spacing={3}>
            {/* Name */}
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Product Name *"
                name="name"
                value={form.name}
                onChange={handleChange}
                error={!!errors.name}
                helperText={errors.name || 'e.g. Wireless Bluetooth Headphones'}
                required
              />
            </Grid>

            {/* SKU */}
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="SKU *"
                name="sku"
                value={form.sku}
                onChange={handleChange}
                error={!!errors.sku}
                helperText={errors.sku || 'Unique product identifier'}
                required
              />
            </Grid>

            {/* Category */}
            <Grid item xs={12} md={6}>
              <FormControl fullWidth error={!!errors.category} required>
                <InputLabel>Category *</InputLabel>
                <Select
                  name="category"
                  value={form.category}
                  label="Category *"
                  onChange={handleChange}
                >
                  <MenuItem value="">-- Select --</MenuItem>
                  {categories.map((cat) => (
                    <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>
                  ))}
                </Select>
                {errors.category && <FormHelperText>{errors.category}</FormHelperText>}
              </FormControl>
            </Grid>

            {/* Brand */}
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Brand"
                name="brand"
                value={form.brand}
                onChange={handleChange}
                helperText="Optional — brand or manufacturer name"
              />
            </Grid>

            {/* Short Description */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Short Description"
                name="shortDescription"
                value={form.shortDescription}
                onChange={handleChange}
                multiline
                rows={2}
                helperText="Brief summary shown on listing pages (optional)"
              />
            </Grid>

            {/* Full Description */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description *"
                name="description"
                value={form.description}
                onChange={handleChange}
                multiline
                rows={4}
                error={!!errors.description}
                helperText={errors.description || 'Detailed product description'}
                required
              />
            </Grid>

            {/* Price */}
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Price *"
                name="price"
                value={form.price}
                onChange={handleChange}
                error={!!errors.price}
                helperText={errors.price || 'Selling price in USD'}
                InputProps={{
                  startAdornment: <InputAdornment position="start">$</InputAdornment>
                }}
                required
              />
            </Grid>

            {/* Stock */}
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                label="Stock *"
                name="stock"
                type="number"
                value={form.stock}
                onChange={handleChange}
                error={!!errors.stock}
                helperText={errors.stock || 'Quantity available'}
                required
              />
            </Grid>

            {/* Status */}
            <Grid item xs={12} md={4}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={form.status}
                  label="Status"
                  onChange={handleChange}
                >
                  <MenuItem value="Draft">Draft</MenuItem>
                  <MenuItem value="Pending Review">Pending Review</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Image Upload */}
            <Grid item xs={12}>
              <Box>
                <Typography variant="subtitle2" gutterBottom>Product Images</Typography>
                <Button
                  variant="outlined"
                  component="label"
                  startIcon={<ImageIcon />}
                  sx={{ mb: 1 }}
                >
                  Upload Images (max 5)
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={handleImageChange}
                  />
                </Button>
                {imagePreviews.length > 0 && (
                  <Table size="small" sx={{ mt: 1 }}>
                    <TableBody>
                      {imagePreviews.map((name, i) => (
                        <TableRow key={i}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <ImageIcon color="disabled" fontSize="small" />
                              <Typography variant="body2">{name}</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Button size="small" color="error" startIcon={<Delete />} onClick={() => handleRemoveImage(i)}>
                              Remove
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Box>
            </Grid>

            {/* Buttons */}
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end', mt: 2 }}>
                <Button variant="outlined" component={Link} to="/seller/products">
                  Cancel
                </Button>
                <Button variant="contained" type="submit" startIcon={<Add />} disabled={submitted}>
                  {submitted ? 'Submitting...' : 'Submit Product'}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Paper>
    </Container>
  );
};

export default AddProduct;
