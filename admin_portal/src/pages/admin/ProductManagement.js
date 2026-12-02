// pages/admin/ProductManagement.js
import React, { useState, useEffect } from 'react';
import { Container, Typography, Paper, Table, TableBody, TableCell, TableHead, TableRow, Button, Box, TextField, Chip, IconButton, Tooltip } from '@mui/material';
import { Search, CheckCircle, Cancel, Refresh } from '@mui/icons-material';

const MOCK_PRODUCTS = [
  { prod_id: 1, name: 'MacBook Pro 16"', price: 2499.99, stock_quantity: 45, category_name: 'Computers & Tablets', status: 'Approved', seller: 'TechStore Inc' },
  { prod_id: 2, name: 'Sony WH-1000XM5', price: 349.99, stock_quantity: 120, category_name: 'Electronics', status: 'Approved', seller: 'AudioWorld' },
  { prod_id: 3, name: 'iPhone 15 Pro Max', price: 1199.00, stock_quantity: 200, category_name: 'Smartphones', status: 'Pending', seller: 'MobileHub' },
  { prod_id: 4, name: 'Dyson V15 Detect', price: 749.99, stock_quantity: 30, category_name: 'Home & Garden', status: 'Pending', seller: 'CleanHome' },
  { prod_id: 5, name: 'Canon EOS R6 Mark II', price: 2499.00, stock_quantity: 15, category_name: 'Cameras', status: 'Approved', seller: 'PhotoPro' },
  { prod_id: 6, name: 'KitchenAid Artisan Mixer', price: 449.99, stock_quantity: 60, category_name: 'Kitchen & Dining', status: 'Rejected', seller: 'CookMaster' },
  { prod_id: 7, name: 'Samsung 65" QLED TV', price: 1899.99, stock_quantity: 25, category_name: 'Electronics', status: 'Approved', seller: 'TechStore Inc' },
  { prod_id: 8, name: 'Herman Miller Aeron', price: 1395.00, stock_quantity: 10, category_name: 'Furniture', status: 'Pending', seller: 'OfficeElite' },
  { prod_id: 9, name: 'Nintendo Switch OLED', price: 349.99, stock_quantity: 150, category_name: 'Electronics', status: 'Approved', seller: 'GameZone' },
  { prod_id: 10, name: 'Nespresso Vertuo Next', price: 159.99, stock_quantity: 80, category_name: 'Kitchen & Dining', status: 'Pending', seller: 'BrewPoint' },
];

const statusColor = { Pending: 'warning', Approved: 'success', Rejected: 'error' };

const ProductManagement = () => {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => { setProducts(MOCK_PRODUCTS); setLoading(false); }, 600);
    return () => clearTimeout(timer);
  }, []);

  const handleApprove = (id) => setProducts((prev) => prev.map((p) => p.prod_id === id ? { ...p, status: 'Approved' } : p));
  const handleReject = (id) => setProducts((prev) => prev.map((p) => p.prod_id === id ? { ...p, status: 'Rejected' } : p));

  const filtered = products.filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.seller.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>Product Management</Typography>
        <Button variant="contained" startIcon={<Refresh />} onClick={() => { setLoading(true); setTimeout(() => { setProducts(MOCK_PRODUCTS); setLoading(false); }, 400); }}>
          Refresh
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search products by name or seller"
            variant="outlined"
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'action' }} /> }}
            sx={{ flex: 1 }}
          />
          <Button variant={statusFilter === 'All' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('All')} size="small">All</Button>
          <Button variant={statusFilter === 'Pending' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('Pending')} size="small" sx={statusFilter === 'Pending' ? { bgcolor: '#ff9800' } : {}}>Pending</Button>
          <Button variant={statusFilter === 'Approved' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('Approved')} size="small">Approved</Button>
          <Button variant={statusFilter === 'Rejected' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('Rejected')} size="small" sx={statusFilter === 'Rejected' ? { bgcolor: '#f44336' } : {}}>Rejected</Button>
        </Box>

        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Product</TableCell>
              <TableCell>Seller</TableCell>
              <TableCell>Category</TableCell>
              <TableCell align="right">Price</TableCell>
              <TableCell align="right">Stock</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? <TableRow><TableCell colSpan={7} align="center">Loading…</TableCell></TableRow>
              : filtered.length === 0
              ? <TableRow><TableCell colSpan={7} align="center">No products match your filters</TableCell></TableRow>
              : filtered.map((p) => (
                  <TableRow key={p.prod_id} hover>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 500 }}>{p.name}</Typography></TableCell>
                    <TableCell><Typography variant="body2" color="text.secondary">{p.seller}</Typography></TableCell>
                    <TableCell>{p.category_name}</TableCell>
                    <TableCell align="right">${p.price.toFixed(2)}</TableCell>
                    <TableCell align="right">{p.stock_quantity}</TableCell>
                    <TableCell><Chip label={p.status} color={statusColor[p.status]} size="small" sx={{ fontWeight: 600 }} /></TableCell>
                    <TableCell align="center">
                      {p.status === 'Pending' && (
                        <>
                          <Tooltip title="Approve"><IconButton color="success" size="small" onClick={() => handleApprove(p.prod_id)}><CheckCircle fontSize="small" /></IconButton></Tooltip>
                          <Tooltip title="Reject"><IconButton color="error" size="small" onClick={() => handleReject(p.prod_id)}><Cancel fontSize="small" /></IconButton></Tooltip>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </Paper>
    </Container>
  );
};

export default ProductManagement;
