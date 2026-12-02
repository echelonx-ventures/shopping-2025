// pages/admin/Dashboard.js
import React, { useEffect } from 'react';
import { Container, Grid, Typography, Paper, Box } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchDashboardStats } from '../../store/slices/analyticsSlice';
import { Card, CardContent, CardHeader } from '@mui/material';
import { MonetizationOn, ShoppingBag, People, Assignment } from '@mui/icons-material';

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
      color: '#4caf50'
    },
    {
      title: 'Total Orders',
      value: dashboardStats?.totalOrders || 0,
      icon: <ShoppingBag fontSize="large" color="secondary" />,
      color: '#2196f3'
    },
    {
      title: 'Total Users',
      value: dashboardStats?.totalUsers || 0,
      icon: <People fontSize="large" color="action" />,
      color: '#ff9800'
    },
    {
      title: 'Pending Tickets',
      value: dashboardStats?.pendingTickets || 0,
      icon: <Assignment fontSize="large" color="error" />,
      color: '#f44336'
    }
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Admin Dashboard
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
            <CardHeader title="Recent Orders" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display a chart of recent orders and sales trends.
              </Typography>
              <Box sx={{ height: 300, bgcolor: 'background.paper', mt: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography variant="h6">Sales Chart Visualization</Typography>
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
                <li><Typography component="span">View and manage products</Typography></li>
                <li><Typography component="span">Monitor order status</Typography></li>
                <li><Typography component="span">Manage user accounts</Typography></li>
                <li><Typography component="span">Review support tickets</Typography></li>
              </ul>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      
      <Grid container spacing={3} sx={{ mt: 3 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader title="Recent Users" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display a list of recently registered users.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader title="Top Products" />
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                This would display the most popular products based on sales.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Dashboard;