// seller-portal/src/pages/seller/Dashboard.js
import React from 'react';
import {
  Container, Grid, Typography, Paper, Box, Card, CardContent, CardHeader,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, Button
} from '@mui/material';
import { MonetizationOn, Inventory, ShoppingCart, Pending, TrendingUp, WarningAmber } from '@mui/icons-material';
import { Link } from 'react-router-dom';

const kpiData = [
  { title: 'My Sales', value: '$125,430', color: '#4caf50', change: '+12.5%' },
  { title: 'My Products', value: '25', color: '#2196f3', change: '+3' },
  { title: 'Orders', value: '124', color: '#ff9800', change: '+8.2%' },
  { title: 'Pending Approvals', value: '5', color: '#f44336', change: '' }
];

const kpiIcons = [MonetizationOn, Inventory, ShoppingCart, Pending];

const orderRows = [
  { id: '#ORD-1001', customer: 'John Smith', product: 'Wireless Headphones', amount: '$89.99', status: 'Delivered', date: '2025-06-10' },
  { id: '#ORD-1002', customer: 'Jane Doe', product: 'USB-C Hub', amount: '$45.50', status: 'Shipped', date: '2025-06-09' },
  { id: '#ORD-1003', customer: 'Bob Wilson', product: 'Mechanical Keyboard', amount: '$129.00', status: 'Processing', date: '2025-06-09' },
  { id: '#ORD-1004', customer: 'Alice Brown', product: 'Webcam HD', amount: '$67.25', status: 'Pending', date: '2025-06-08' },
  { id: '#ORD-1005', customer: 'Charlie Davis', product: 'Monitor Stand', amount: '$54.00', status: 'Cancelled', date: '2025-06-08' }
];

const statusColorMap = {
  Delivered: 'success',
  Shipped: 'info',
  Processing: 'warning',
  Pending: 'default',
  Cancelled: 'error'
};

const perfMetrics = [
  { label: 'Conversion Rate', value: '3.2%', trend: '+0.4%', up: true },
  { label: 'Avg. Response Time', value: '2.4 hrs', trend: '-0.3 hrs', up: true },
  { label: 'Return Rate', value: '4.1%', trend: '-0.5%', up: true },
  { label: 'Customer Satisfaction', value: '4.7/5', trend: '+0.1', up: true }
];

const SellerDashboard = () => {
  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">Seller Dashboard</Typography>
        <Button variant="contained" component={Link} to="/seller/products" startIcon={<Inventory />}>
          Manage Products
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {kpiData.map((kpi, i) => {
          const IconComp = kpiIcons[i];
          return (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Paper
                sx={{
                  p: 2,
                  display: 'flex',
                  alignItems: 'center',
                  borderLeft: `4px solid ${kpi.color}`,
                  transition: 'box-shadow 0.2s',
                  '&:hover': { boxShadow: 4 }
                }}
              >
                <Box sx={{ mr: 2, color: kpi.color }}>
                  <IconComp fontSize="large" />
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">{kpi.title}</Typography>
                  <Typography variant="h5" component="div">{kpi.value}</Typography>
                  {kpi.change && (
                    <Typography
                      variant="caption"
                      color={kpi.change.startsWith('+') ? 'success.main' : 'error.main'}
                    >
                      {kpi.change} vs last month
                    </Typography>
                  )}
                </Box>
              </Paper>
            </Grid>
          );
        })}
      </Grid>

      <Grid container spacing={3}>
        {/* Recent Orders Table */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardHeader
              title="Recent Orders"
              action={
                <Button size="small" component={Link} to="/seller/orders">
                  View All
                </Button>
              }
            />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell>Order ID</TableCell>
                    <TableCell>Customer</TableCell>
                    <TableCell>Product</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orderRows.map((order) => (
                    <TableRow key={order.id} hover>
                      <TableCell sx={{ fontWeight: 'bold' }}>{order.id}</TableCell>
                      <TableCell>{order.customer}</TableCell>
                      <TableCell>{order.product}</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>{order.amount}</TableCell>
                      <TableCell>
                        <Chip
                          label={order.status}
                          color={statusColorMap[order.status] || 'default'}
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>{order.date}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        {/* Store Performance Summary */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardHeader title="Store Performance" />
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {perfMetrics.map((metric, i) => (
                  <Paper key={i} sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" color="text.secondary">{metric.label}</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="h6" sx={{ minWidth: 60, textAlign: 'right' }}>
                          {metric.value}
                        </Typography>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            color: metric.up ? 'success.main' : 'error.main',
                            fontSize: '0.75rem'
                          }}
                        >
                          {metric.up
                            ? <TrendingUp fontSize="small" />
                            : <WarningAmber fontSize="small" />
                          }
                          <Typography variant="caption" sx={{ ml: 0.5 }}>
                            {metric.trend}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default SellerDashboard;
