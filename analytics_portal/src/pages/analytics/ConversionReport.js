// analytics-portal/src/pages/analytics/ConversionReport.js
import React from 'react';
import {
  Container, Typography, Box, Paper, Grid, Card, CardContent,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip
} from '@mui/material';
import { TrendingUp, TrendingDown, ShoppingCart, Visibility } from '@mui/icons-material';

const funnelData = [
  { stage: 'Visitors', value: 45000, rate: '100%' },
  { stage: 'Product Views', value: 22500, rate: '50%' },
  { stage: 'Add to Cart', value: 9000, rate: '20%' },
  { stage: 'Checkout', value: 5400, rate: '12%' },
  { stage: 'Purchase', value: 3600, rate: '8%' },
];

const channelData = [
  { channel: 'Organic Search', visitors: 18000, convRate: '3.2%', revenue: 57600, trend: '+12%' },
  { channel: 'Direct', visitors: 12000, convRate: '4.1%', revenue: 49200, trend: '+8%' },
  { channel: 'Social Media', visitors: 8000, convRate: '2.8%', revenue: 22400, trend: '+23%' },
  { channel: 'Email', visitors: 4000, convRate: '5.3%', revenue: 21200, trend: '+5%' },
  { channel: 'Referral', visitors: 3000, convRate: '3.9%', revenue: 11700, trend: '-2%' },
];

const ConversionReport = () => {
  const totalVisitors = funnelData[0].value;
  const totalPurchases = funnelData[4].value;
  const overallRate = ((totalPurchases / totalVisitors) * 100).toFixed(1);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>Conversion Report</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Conversion funnel and channel performance analysis
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Visibility sx={{ fontSize: 40, color: 'info.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Total Visitors</Typography>
                  <Typography variant="h5">{totalVisitors.toLocaleString()}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <ShoppingCart sx={{ fontSize: 40, color: 'success.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Total Purchases</Typography>
                  <Typography variant="h5">{totalPurchases.toLocaleString()}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUp sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">Overall Conversion Rate</Typography>
                  <Typography variant="h5">{overallRate}%</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Conversion Funnel</Typography>
            {funnelData.map((stage, i) => (
              <Box key={stage.stage} sx={{ mb: i < funnelData.length - 1 ? 2 : 0 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                  <Typography variant="body2">{stage.stage}</Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {stage.value.toLocaleString()} ({stage.rate})
                  </Typography>
                </Box>
                <Box
                  sx={{
                    height: 24,
                    width: `${100 - i * 15}%`,
                    bgcolor: i < 4 ? 'primary.light' : 'success.light',
                    borderRadius: 1,
                    display: 'flex',
                    alignItems: 'center',
                    px: 1,
                    transition: 'width 0.3s'
                  }}
                >
                  <Typography variant="caption" color="white" fontWeight="medium">
                    {stage.rate}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Paper>
        </Grid>
        <Grid item xs={12} md={7}>
          <Paper>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
              <Typography variant="h6">Channel Performance</Typography>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell>Channel</TableCell>
                    <TableCell align="right">Visitors</TableCell>
                    <TableCell align="right">Conv. Rate</TableCell>
                    <TableCell align="right">Revenue</TableCell>
                    <TableCell>Trend</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {channelData.map((ch, i) => (
                    <TableRow key={i} hover>
                      <TableCell fontWeight="medium">{ch.channel}</TableCell>
                      <TableCell align="right">{ch.visitors.toLocaleString()}</TableCell>
                      <TableCell align="right">{ch.convRate}</TableCell>
                      <TableCell align="right">${ch.revenue.toLocaleString()}</TableCell>
                      <TableCell>
                        <Chip
                          icon={ch.trend.startsWith('+') ? <TrendingUp /> : <TrendingDown />}
                          label={ch.trend}
                          color={ch.trend.startsWith('+') ? 'success' : 'error'}
                          size="small"
                        />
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

export default ConversionReport;