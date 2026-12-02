// analytics-portal/src/pages/analytics/SalesReport.js
import React from 'react';
import {
  Container, Typography, Box, Paper, Grid, Card, CardContent,
  TextField, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip
} from '@mui/material';
import { TrendingUp, TrendingDown, AttachMoney, CalendarToday } from '@mui/icons-material';

const salesData = [
  { month: 'Jan', revenue: 45000, orders: 320, avgOrder: 140.63, growth: '+8%' },
  { month: 'Feb', revenue: 52000, orders: 380, avgOrder: 136.84, growth: '+15.6%' },
  { month: 'Mar', revenue: 48000, orders: 350, avgOrder: 137.14, growth: '-7.7%' },
  { month: 'Apr', revenue: 61000, orders: 420, avgOrder: 145.24, growth: '+27.1%' },
  { month: 'May', revenue: 55000, orders: 390, avgOrder: 141.03, growth: '-9.8%' },
  { month: 'Jun', revenue: 72000, orders: 480, avgOrder: 150.00, growth: '+30.9%' },
];

const SalesReport = () => {
  const totalRevenue = salesData.reduce((s, r) => s + r.revenue, 0);
  const totalOrders = salesData.reduce((s, r) => s + r.orders, 0);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>Sales Report</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Monthly sales performance overview
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <AttachMoney sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Total Revenue</Typography>
                  <Typography variant="h5">${totalRevenue.toLocaleString()}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUp sx={{ fontSize: 40, color: 'success.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Total Orders</Typography>
                  <Typography variant="h5">{totalOrders.toLocaleString()}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <CalendarToday sx={{ fontSize: 40, color: 'info.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Avg Order Value</Typography>
                  <Typography variant="h5">
                    ${(totalOrders > 0 ? totalRevenue / totalOrders : 0).toFixed(2)}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell><strong>Month</strong></TableCell>
                <TableCell align="right"><strong>Revenue</strong></TableCell>
                <TableCell align="right"><strong>Orders</strong></TableCell>
                <TableCell align="right"><strong>Avg Order</strong></TableCell>
                <TableCell><strong>Growth</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {salesData.map((row) => (
                <TableRow key={row.month} hover>
                  <TableCell fontWeight="medium">{row.month}</TableCell>
                  <TableCell align="right">${row.revenue.toLocaleString()}</TableCell>
                  <TableCell align="right">{row.orders}</TableCell>
                  <TableCell align="right">${row.avgOrder.toFixed(2)}</TableCell>
                  <TableCell>
                    <Chip
                      icon={row.growth.startsWith('+') ? <TrendingUp /> : <TrendingDown />}
                      label={row.growth}
                      color={row.growth.startsWith('+') ? 'success' : 'error'}
                      size="small"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
};

export default SalesReport;