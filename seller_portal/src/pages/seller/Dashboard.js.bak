// seller-portal/src/pages/seller/Dashboard.js
import React, { useEffect } from 'react';
import { Container, Grid, Typography, Paper, Box } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchSellerAnalytics } from '../../store/slices/analyticsSlice';
import { Card, CardContent, CardHeader } from '@mui/material';
import { MonetizationOn, ShoppingBag, Inventory, TrendingUp } from '@mui/icons-material';

const SellerDashboard = () => {
  const dispatch = useDispatch();
  const { data: analytics, loading, error } = useSelector(state => state.analytics);

  useEffect(() => {
    dispatch(fetchSellerAnalytics());
  }, [dispatch]);

  const stats = [
    {
      title: 'Total Sales',
      value: analytics?.totalSales ? `$${analytics.totalSales.toLocaleString()}` : '$0',
      icon: <MonetizationOn fontSize="large" color="primary" />,
      color: '#4caf50'
    },
    {
      title: 'Total Orders',
      value: analytics?.totalOrders || 0,
      icon: <ShoppingBag fontSize="large" color="secondary" />,
      color: '#2196f3'
    },
    {
      title: 'Total Products',
      value: analytics?.totalProducts || 0,
      icon: <Inventory fontSize="large" color="action" />,
      color: '#ff9800'
    },
    {
      title: 'Avg Order Value',
      value: analytics?.avgOrderValue ? `$${analytics.avgOrderValue.toFixed(2)}` : '$0.00',
      icon: <TrendingUp fontSize="large" color="error" />,
      color: '#f44336'
    }
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Seller Dashboard
      </Typography>
      
      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          Error: {error}
        </Typography>
      )}
      
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {stats.map((stat, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            <Paper 
              sx={{ 
                p: 2, 
                display: 'flex', 
                alignItems: 'center',
                backgroundColor: 'background.paper',
                borderLeft: `4px solid ${stat.color}`
              }}
            >
              <Box sx={{ mr: 2 }}>
                {stat.icon}
              </Box>
              <Box>
                <Typography variant="h6" color="textSecondary">
                  {stat.title}
                </Typography>
                <Typography variant="h4" component="div">
                  {stat.value}
                </Typography>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>
      
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardHeader title="Sales Overview" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display a chart of your sales performance over time.
              </Typography>
              <Box sx={{ height: 300, bgcolor: 'background.paper', mt: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography variant="h6">Sales Performance Chart</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardHeader title="Quick Actions" />
            <CardContent>
              <Typography variant="body1" sx={{ mb: 2 }}>
                Manage your store efficiently:
              </Typography>
              <ul>
                <li><Typography component="span">Add and manage products</Typography></li>
                <li><Typography component="span">Monitor order status</Typography></li>
                <li><Typography component="span">View sales analytics</Typography></li>
                <li><Typography component="span">Update your profile</Typography></li>
              </ul>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      
      <Grid container spacing={3} sx={{ mt: 3 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader title="Top Performing Products" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display your best-selling products.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader title="Customer Insights" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display customer behavior and preference insights.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default SellerDashboard;