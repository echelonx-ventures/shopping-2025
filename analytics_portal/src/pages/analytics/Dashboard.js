// pages/analytics/Dashboard.js
import React, { useEffect } from 'react';
import { Container, Grid, Typography, Paper, Box } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchDashboardStats } from '../../store/slices/analyticsSlice';
import { Card, CardContent } from '@mui/material';
import { 
  MonetizationOn, 
  ShoppingBag, 
  People, 
  TrendingUp,
  ShowChart,
  BarChart
} from '@mui/icons-material';

const Dashboard = () => {
  const dispatch = useDispatch();
  const { dashboardStats, loading, error } = useSelector(state => state.analytics);

  useEffect(() => {
    dispatch(fetchDashboardStats());
  }, [dispatch]);

  const stats = [
    {
      title: 'Total Revenue',
      value: dashboardStats?.totalRevenue ? `$${dashboardStats.totalRevenue.toLocaleString()}` : '$0',
      icon: <MonetizationOn fontSize="large" color="primary" />,
      color: '#4caf50',
      change: '+12.5%'
    },
    {
      title: 'Total Orders',
      value: dashboardStats?.totalOrders || 0,
      icon: <ShoppingBag fontSize="large" color="secondary" />,
      color: '#2196f3',
      change: '+8.2%'
    },
    {
      title: 'Total Users',
      value: dashboardStats?.totalUsers || 0,
      icon: <People fontSize="large" color="action" />,
      color: '#ff9800',
      change: '+5.7%'
    },
    {
      title: 'Conversion Rate',
      value: dashboardStats?.conversionRate ? `${dashboardStats.conversionRate}%` : '0%',
      icon: <TrendingUp fontSize="large" color="error" />,
      color: '#f44336',
      change: '+2.3%'
    }
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Analytics Dashboard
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
                borderLeft: `4px solid ${stat.color}`,
                height: '100%'
              }}
            >
              <Box sx={{ mr: 2 }}>
                {stat.icon}
              </Box>
              <Box flex={1}>
                <Typography variant="h6" color="textSecondary">
                  {stat.title}
                </Typography>
                <Typography variant="h4" component="div" sx={{ mb: 1 }}>
                  {stat.value}
                </Typography>
                <Typography variant="body2" color="success.main">
                  {stat.change} from last month
                </Typography>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>
      
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Sales Overview
              </Typography>
              <Box sx={{ height: 300, bgcolor: 'background.paper', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShowChart fontSize="large" color="action" />
                <Typography variant="h6" sx={{ ml: 2 }}>Sales Chart Visualization</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Key Metrics
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Active Users:</strong> {dashboardStats?.activeUsers || 0}
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Average Order Value:</strong> {dashboardStats?.averageOrderValue ? `$${dashboardStats.averageOrderValue.toFixed(2)}` : '$0.00'}
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                <strong>Cart Abandonment:</strong> {dashboardStats?.cartAbandonmentRate ? `${dashboardStats.cartAbandonmentRate}%` : '0%'}
              </Typography>
              <Typography variant="body2">
                <strong>Customer Satisfaction:</strong> {dashboardStats?.satisfactionScore || 0}/5
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      
      <Grid container spacing={3} sx={{ mt: 3 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Top Selling Products
              </Typography>
              <Box sx={{ height: 200, bgcolor: 'background.paper', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart fontSize="large" color="action" />
                <Typography variant="h6" sx={{ ml: 2 }}>Top Products Chart</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Customer Demographics
              </Typography>
              <Box sx={{ height: 200, bgcolor: 'background.paper', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <People fontSize="large" color="action" />
                <Typography variant="h6" sx={{ ml: 2 }}>Demographics Chart</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Dashboard;