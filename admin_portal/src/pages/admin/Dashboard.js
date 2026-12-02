// pages/admin/Dashboard.js
import React, { useState, useEffect } from 'react';
import { Container, Grid, Typography, Paper, Box, Card, CardContent, Table, TableBody, TableCell, TableHead, TableRow, Chip, Avatar } from '@mui/material';
import { MonetizationOn, ShoppingBag, People, Inventory } from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchDashboardStats } from '../../store/slices/analyticsSlice';

const MOCK_STATS = { totalRevenue: 125000, totalOrders: 3400, totalUsers: 1240, totalProducts: 850 };

const MOCK_ACTIVITY = [
  { id: 1, type: 'order', text: 'Order #4892 placed by Sarah Chen', time: '2 min ago', color: '#4caf50' },
  { id: 2, type: 'user', text: 'New seller: Mike Johnson registered', time: '15 min ago', color: '#2196f3' },
  { id: 3, type: 'order', text: 'Order #4891 delivered to John Doe', time: '1 hr ago', color: '#4caf50' },
  { id: 4, type: 'product', text: 'Product "Wireless Mouse" approved', time: '2 hrs ago', color: '#ff9800' },
  { id: 5, type: 'user', text: 'User account banned: spam_acct@mail.com', time: '3 hrs ago', color: '#f44336' },
];

const kpiCards = [
  { title: 'Total Revenue', value: '$0', icon: <MonetizationOn fontSize="large" color="primary" />, color: '#4caf50', key: 'totalRevenue', format: (v) => `$${v.toLocaleString()}` },
  { title: 'Total Orders', value: '0', icon: <ShoppingBag fontSize="large" color="secondary" />, color: '#2196f3', key: 'totalOrders', format: (v) => v.toLocaleString() },
  { title: 'Total Users', value: '0', icon: <People fontSize="large" color="action" />, color: '#ff9800', key: 'totalUsers', format: (v) => v.toLocaleString() },
  { title: 'Total Products', value: '0', icon: <Inventory fontSize="large" color="error" />, color: '#9c27b0', key: 'totalProducts', format: (v) => v.toLocaleString() },
];

const Dashboard = () => {
  const dispatch = useDispatch();
  const { dashboardStats, loading } = useSelector((state) => state.analytics);
  const [activity, setActivity] = useState([]);

  useEffect(() => {
    dispatch(fetchDashboardStats());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => setActivity(MOCK_ACTIVITY), 800);
    return () => clearTimeout(timer);
  }, []);

  const stats = dashboardStats && Object.keys(dashboardStats).length > 0 ? dashboardStats : MOCK_STATS;

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
        Dashboard Overview
      </Typography>

      {loading && <Typography sx={{ mb: 2 }}>Loading stats…</Typography>}

      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {kpiCards.map((stat) => (
          <Grid item xs={12} sm={6} md={3} key={stat.key}>
            <Paper
              sx={{
                p: 3,
                display: 'flex',
                alignItems: 'center',
                borderLeft: `5px solid ${stat.color}`,
                transition: 'box-shadow 0.2s',
                '&:hover': { boxShadow: 4 },
              }}
            >
              <Box sx={{ mr: 2 }}>{stat.icon}</Box>
              <Box>
                <Typography variant="body2" color="text.secondary">
                  {stat.title}
                </Typography>
                <Typography variant="h4" component="div" sx={{ fontWeight: 700 }}>
                  {stat.format(stats[stat.key] || 0)}
                </Typography>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Recent Activity & Quick Summary */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                Recent Activity
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Activity</TableCell>
                    <TableCell align="right">Time</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {activity.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ width: 28, height: 28, bgcolor: a.color }}>
                            <Typography variant="caption" sx={{ color: '#fff', fontWeight: 700 }}>
                              {a.type[0].toUpperCase()}
                            </Typography>
                          </Avatar>
                          <Box>
                            <Chip label={a.type} size="small" sx={{ mr: 1, fontSize: '0.7rem' }} />
                            <Typography variant="body2">{a.text}</Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="caption" color="text.secondary">
                          {a.time}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                  {activity.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={2} align="center">
                        <Typography variant="body2" color="text.secondary">
                          Loading activity…
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                Quick Stats
              </Typography>
              <Box sx={{ mt: 1 }}>
                {[
                  { label: 'Pending Products', value: '23', color: '#ff9800' },
                  { label: 'Active Sellers', value: '145', color: '#2196f3' },
                  { label: 'Banned Users', value: '8', color: '#f44336' },
                  { label: 'Avg. Order Value', value: '$36.76', color: '#4caf50' },
                ].map((item) => (
                  <Box key={item.label} sx={{ display: 'flex', justifyContent: 'space-between', py: 1.5, borderBottom: '1px solid #eee' }}>
                    <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: item.color }}>{item.value}</Typography>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Dashboard;
