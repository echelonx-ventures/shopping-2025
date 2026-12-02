// analytics-portal/src/pages/analytics/UserAnalytics.js
import React from 'react';
import {
  Container, Typography, Box, Paper, Grid, Card, CardContent,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip, LinearProgress
} from '@mui/material';
import { People, PersonAdd, PersonRemove, Group } from '@mui/icons-material';

const userStats = {
  total: 2480,
  newThisMonth: 320,
  churned: 45,
  active: 2100,
};

const userSegments = [
  { segment: 'New', count: 520, pct: 21, color: 'info' },
  { segment: 'Active', count: 1240, pct: 50, color: 'success' },
  { segment: 'Dormant', count: 480, pct: 19, color: 'warning' },
  { segment: 'Churned', count: 240, pct: 10, color: 'error' },
];

const recentUsers = [
  { name: 'John Smith', email: 'john@example.com', joined: '2025-06-10', status: 'Active' },
  { name: 'Jane Doe', email: 'jane@example.com', joined: '2025-06-09', status: 'Active' },
  { name: 'Bob Wilson', email: 'bob@example.com', joined: '2025-06-08', status: 'Active' },
  { name: 'Alice Brown', email: 'alice@example.com', joined: '2025-06-07', status: 'Inactive' },
  { name: 'Charlie Davis', email: 'charlie@example.com', joined: '2025-06-06', status: 'Active' },
];

const UserAnalytics = () => {
  const kpiCards = [
    { icon: <People />, label: 'Total Users', value: userStats.total, color: 'primary.main' },
    { icon: <PersonAdd />, label: 'New This Month', value: userStats.newThisMonth, color: 'success.main' },
    { icon: <PersonRemove />, label: 'Churned', value: userStats.churned, color: 'error.main' },
    { icon: <Group />, label: 'Active Users', value: userStats.active, color: 'info.main' },
  ];

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>User Analytics</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        User behavior and demographics
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        {kpiCards.map((card, i) => (
          <Grid item xs={12} sm={6} md={3} key={i}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Box sx={{ color: card.color, mr: 2 }}>{card.icon}</Box>
                  <Box>
                    <Typography variant="body2" color="text.secondary">{card.label}</Typography>
                    <Typography variant="h5">{card.value.toLocaleString()}</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>User Segments</Typography>
            {userSegments.map((seg) => (
              <Box key={seg.segment} sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">{seg.segment}</Typography>
                  <Typography variant="body2" fontWeight="medium">{seg.count} ({seg.pct}%)</Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={seg.pct * 10}
                  color={seg.color}
                  sx={{ height: 8, borderRadius: 4 }}
                />
              </Box>
            ))}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
              <Typography variant="h6">Recent Registrations</Typography>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Joined</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentUsers.map((u, i) => (
                    <TableRow key={i} hover>
                      <TableCell>{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>{u.joined}</TableCell>
                      <TableCell>
                        <Chip label={u.status} color={u.status === 'Active' ? 'success' : 'default'} size="small" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default UserAnalytics;