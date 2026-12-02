// seller-portal/src/pages/seller/ProductList.js
import React, { useState } from 'react';
import {
  Container, Typography, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Button, Box, TextField, FormControl, InputLabel,
  Select, MenuItem, IconButton, Chip, Tooltip
} from '@mui/material';
import { Add, Edit, Visibility, Search, FilterList, Refresh } from '@mui/icons-material';
import { Link } from 'react-router-dom';

const statusColors = {
  'Draft': 'default',
  'Pending Review': 'warning',
  'Approved': 'success',
  'Rejected': 'error'
};

const categories = [
  { id: '1', name: 'Electronics' },
  { id: '2', name: 'Computers & Tablets' },
  { id: '3', name: 'Smartphones' },
  { id: '4', name: 'Cameras' },
  { id: '5', name: 'Home & Garden' },
  { id: '6', name: 'Furniture' },
  { id: '7', name: 'Kitchen & Dining' }
];

const mockProducts = [
  { id: 1, name: 'Wireless Bluetooth Headphones', price: 89.99, stock: 45, category: 'Electronics', status: 'Approved', rating: 4.5, sku: 'WBH-001', sales: 123 },
  { id: 2, name: 'USB-C Multiport Hub', price: 45.50, stock: 78, category: 'Electronics', status: 'Approved', rating: 4.2, sku: 'UCH-002', sales: 89 },
  { id: 3, name: 'Mechanical Gaming Keyboard', price: 129.00, stock: 32, category: 'Computers & Tablets', status: 'Approved', rating: 4.8, sku: 'MGK-003', sales: 67 },
  { id: 4, name: 'HD Webcam 1080p', price: 67.25, stock: 56, category: 'Computers & Tablets', status: 'Pending Review', rating: 0, sku: 'HWC-004', sales: 0 },
  { id: 5, name: 'Ergonomic Monitor Stand', price: 54.00, stock: 23, category: 'Furniture', status: 'Draft', rating: 0, sku: 'EMS-005', sales: 0 },
  { id: 6, name: 'Portable SSD 1TB', price: 119.99, stock: 0, category: 'Electronics', status: 'Rejected', rating: 0, sku: 'PSS-006', sales: 0 },
  { id: 7, name: 'Smart LED Desk Lamp', price: 39.99, stock: 100, category: 'Home & Garden', status: 'Approved', rating: 4.0, sku: 'SLD-007', sales: 156 },
  { id: 8, name: 'Wireless Charging Pad', price: 29.99, stock: 65, category: 'Electronics', status: 'Pending Review', rating: 0, sku: 'WCP-008', sales: 0 },
  { id: 9, name: 'Stainless Steel Water Bottle', price: 24.99, stock: 200, category: 'Kitchen & Dining', status: 'Approved', rating: 4.3, sku: 'SSW-009', sales: 210 },
  { id: 10, name: 'Noise Cancelling Earbuds', price: 79.99, stock: 15, category: 'Electronics', status: 'Draft', rating: 0, sku: 'NCE-010', sales: 0 }
];

const ProductList = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const filteredProducts = mockProducts.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = !statusFilter || product.status === statusFilter;
    const matchesCategory = !categoryFilter || product.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">Product Management</Typography>
        <Button
          variant="contained"
          color="primary"
          component={Link}
          to="/seller/products/add"
          startIcon={<Add />}
        >
          Add Product
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search Products"
            variant="outlined"
            size="small"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ flex: 1, minWidth: 200 }}
            InputProps={{
              startAdornment: <Search sx={{ mr: 1, color: 'action', fontSize: 20 }} />
            }}
          />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter}
              label="Status"
              onChange={(e) => setStatusFilter(e.target.value)}
              startAdornment={<FilterList sx={{ mr: 1, color: 'action', fontSize: 18 }} />}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="Draft">Draft</MenuItem>
              <MenuItem value="Pending Review">Pending Review</MenuItem>
              <MenuItem value="Approved">Approved</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Category</InputLabel>
            <Select
              value={categoryFilter}
              label="Category"
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <MenuItem value="">All Categories</MenuItem>
              {categories.map((cat) => (
                <MenuItem key={cat.id} value={cat.name}>{cat.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button variant="outlined" size="small" startIcon={<Refresh />}>
            Refresh
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Showing {filteredProducts.length} of {mockProducts.length} products
        </Typography>
      </Paper>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell><strong>SKU</strong></TableCell>
                <TableCell><strong>Product Name</strong></TableCell>
                <TableCell><strong>Category</strong></TableCell>
                <TableCell><strong>Price</strong></TableCell>
                <TableCell><strong>Stock</strong></TableCell>
                <TableCell><strong>Sales</strong></TableCell>
                <TableCell><strong>Status</strong></TableCell>
                <TableCell align="right"><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No products found matching your filters.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => (
                  <TableRow key={product.id} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{product.sku}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">{product.name}</Typography>
                      {product.rating > 0 && (
                        <Typography variant="caption" color="text.secondary">Rating: {product.rating}/5</Typography>
                      )}
                    </TableCell>
                    <TableCell>{product.category}</TableCell>
                    <TableCell>${Number(product.price).toFixed(2)}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <span>{product.stock}</span>
                        {product.stock === 0 && <Chip label="Out of Stock" size="small" color="error" sx={{ ml: 0.5, height: 20 }} />}
                      </Box>
                    </TableCell>
                    <TableCell>{product.sales}</TableCell>
                    <TableCell>
                      <Chip
                        label={product.status}
                        color={statusColors[product.status] || 'default'}
                        size="small"
                        variant="outlined"
                        sx={{ minWidth: 90, justifyContent: 'center' }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="View">
                        <IconButton size="small" color="primary"><Visibility /></IconButton>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" color="info"><Edit /></IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
};

export default ProductList;
