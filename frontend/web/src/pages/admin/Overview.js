import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Grid, Paper, Typography, Box, Button, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { adminSellerApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, formatMoney, StatusChip } from './adminCommon';

function Stat({ label, value, to }) {
  return (
    <Paper sx={{ p: 2.5, height: '100%' }}>
      <Typography color="text.secondary" variant="body2">{label}</Typography>
      <Typography variant="h4" fontWeight="bold" sx={{ my: 0.5 }}>{value}</Typography>
      {to && <Button size="small" component={RouterLink} to={to} sx={{ px: 0 }}>Manage</Button>}
    </Paper>
  );
}

export default function Overview() {
  const { data, loading, error, reload } = useAdminData(async () => (await adminSellerApi.get('/dashboard')).data);

  const users = (data?.userCounts || []).reduce((sum, r) => sum + Number(r.count || 0), 0);
  const ordersByStatus = data?.orderCounts || [];
  const monthly = data?.monthlyRevenue || [];

  return (
    <>
      <PageHeader title="Overview" subtitle="Your store at a glance" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && (
        <>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={6} md={3}><Stat label="Revenue (confirmed orders)" value={formatMoney(data.totalRevenue)} /></Grid>
            <Grid item xs={6} md={3}><Stat label="Orders" value={data.totalOrders ?? 0} to="/admin/orders" /></Grid>
            <Grid item xs={6} md={3}><Stat label="Active products" value={data.totalProducts ?? 0} to="/admin/products" /></Grid>
            <Grid item xs={6} md={3}><Stat label="Accounts" value={users} to="/admin/users" /></Grid>
          </Grid>

          {Number(data.totalProducts) === 0 && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" gutterBottom>Get your store ready</Typography>
              <Typography color="text.secondary" paragraph>
                Your catalogue is empty. Add a category, then your first products, and set your contact details, tax and shipping.
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button variant="contained" component={RouterLink} to="/admin/categories">Add categories</Button>
                <Button variant="outlined" component={RouterLink} to="/admin/products">Add products</Button>
                <Button variant="outlined" component={RouterLink} to="/admin/settings">Store settings</Button>
              </Box>
            </Paper>
          )}

          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Orders by status</Typography>
                {ordersByStatus.length === 0 ? (
                  <Typography color="text.secondary">No orders yet.</Typography>
                ) : (
                  <Table size="small">
                    <TableBody>
                      {ordersByStatus.map((r) => (
                        <TableRow key={r.order_status}>
                          <TableCell><StatusChip status={r.order_status} /></TableCell>
                          <TableCell align="right">{r.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Paper>
            </Grid>
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Revenue by month</Typography>
                {monthly.length === 0 ? (
                  <Typography color="text.secondary">No revenue yet.</Typography>
                ) : (
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Month</TableCell><TableCell align="right">Revenue</TableCell></TableRow></TableHead>
                    <TableBody>
                      {monthly.map((r) => (
                        <TableRow key={r.month}>
                          <TableCell>{r.month}</TableCell>
                          <TableCell align="right">{formatMoney(r.revenue ?? r.total_revenue ?? r.monthly_revenue)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Paper>
            </Grid>
          </Grid>
        </>
      )}
    </>
  );
}
