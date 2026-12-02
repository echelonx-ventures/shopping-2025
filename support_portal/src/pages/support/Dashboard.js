// pages/support/Dashboard.js
import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Paper,
  Box,
  IconButton
} from '@mui/material';
import {
  LocalOffer,
  CheckCircle,
  Schedule,
  Timer,
  ArrowForward
} from '@mui/icons-material';
import { Link } from 'react-router-dom';

const kpiData = [
  { label: 'Open Tickets', value: 12, icon: <LocalOffer />, color: '#1976d2' },
  { label: 'Resolved Today', value: 3, icon: <CheckCircle />, color: '#388e3c' },
  { label: 'Pending Response', value: 8, icon: <Schedule />, color: '#f57c00' },
  { label: 'Avg Response Time', value: '2.4h', icon: <Timer />, color: '#7b1fa2' },
];

const mockRecentTickets = [
  { id: 'TK-1001', subject: 'Login issue with 2FA', status: 'open', priority: 'high', customer: 'john@example.com', date: '2025-02-15' },
  { id: 'TK-1002', subject: 'Payment not processed', status: 'in_progress', priority: 'critical', customer: 'alice@example.com', date: '2025-02-15' },
  { id: 'TK-1003', subject: 'Order tracking not updating', status: 'open', priority: 'medium', customer: 'bob@example.com', date: '2025-02-14' },
  { id: 'TK-1004', subject: 'Refund request', status: 'resolved', priority: 'low', customer: 'carol@example.com', date: '2025-02-14' },
  { id: 'TK-1005', subject: 'Account deactivation', status: 'open', priority: 'medium', customer: 'dave@example.com', date: '2025-02-13' },
];

const getStatusColor = (status) => {
  switch (status) {
    case 'open': return 'primary';
    case 'in_progress': return 'warning';
    case 'resolved': return 'success';
    case 'closed': return 'info';
    default: return 'default';
  }
};

const getPriorityColor = (priority) => {
  switch (priority) {
    case 'low': return 'default';
    case 'medium': return 'primary';
    case 'high': return 'warning';
    case 'critical': return 'error';
    default: return 'default';
  }
};

const Dashboard = () => {
  const [recentTickets, setRecentTickets] = useState([]);

  useEffect(() => {
    // Simulate API fetch
    setRecentTickets(mockRecentTickets);
  }, []);

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Support Dashboard
      </Typography>

      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {kpiData.map((kpi, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            <Card sx={{ borderTop: 4, borderColor: kpi.color }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ color: kpi.color, fontSize: 40, display: 'flex' }}>
                  {kpi.icon}
                </Box>
                <Box>
                  <Typography variant="h4" component="div" fontWeight={600}>
                    {kpi.value}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {kpi.label}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Recent Tickets */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" component="h2">
            Recent Tickets
          </Typography>
          <Button
            component={Link}
            to="/support/tickets"
            variant="outlined"
            size="small"
            endIcon={<ArrowForward />}
          >
            View All
          </Button>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Ticket ID</TableCell>
                <TableCell>Subject</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentTickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell>#{ticket.id}</TableCell>
                  <TableCell>{ticket.subject}</TableCell>
                  <TableCell>
                    <Chip
                      label={ticket.status.replace('_', ' ')}
                      color={getStatusColor(ticket.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={ticket.priority}
                      color={getPriorityColor(ticket.priority)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{ticket.customer}</TableCell>
                  <TableCell>{ticket.date}</TableCell>
                  <TableCell>
                    <Button
                      component={Link}
                      to={`/support/tickets/${ticket.id}`}
                      variant="outlined"
                      size="small"
                    >
                      View
                    </Button>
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

export default Dashboard;