// pages/support/TicketList.js
import React, { useEffect, useState } from 'react';
import {
  Container,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Button,
  Box,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
} from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchTickets, updateTicket } from '../../store/slices/ticketSlice';
import { Link } from 'react-router-dom';

const mockTickets = [
  { ticket_id: 'TK-1001', subject: 'Login issue with 2FA', email: 'john@example.com', status: 'open', priority: 'high', created_at: '2025-02-15T10:00:00Z', assigned_to: 'Sarah Chen' },
  { ticket_id: 'TK-1002', subject: 'Payment not processed', email: 'alice@example.com', status: 'in_progress', priority: 'critical', created_at: '2025-02-15T09:30:00Z', assigned_to: 'Mike Johnson' },
  { ticket_id: 'TK-1003', subject: 'Order tracking not updating', email: 'bob@example.com', status: 'open', priority: 'medium', created_at: '2025-02-14T15:00:00Z', assigned_to: 'Sarah Chen' },
  { ticket_id: 'TK-1004', subject: 'Refund request', email: 'carol@example.com', status: 'resolved', priority: 'low', created_at: '2025-02-14T12:00:00Z', assigned_to: 'Emily Davis' },
  { ticket_id: 'TK-1005', subject: 'Account deactivation', email: 'dave@example.com', status: 'open', priority: 'medium', created_at: '2025-02-13T08:00:00Z', assigned_to: 'Mike Johnson' },
  { ticket_id: 'TK-1006', subject: 'Shipping address update', email: 'eve@example.com', status: 'closed', priority: 'low', created_at: '2025-02-12T14:00:00Z', assigned_to: 'Emily Davis' },
  { ticket_id: 'TK-1007', subject: 'Product return issue', email: 'frank@example.com', status: 'in_progress', priority: 'high', created_at: '2025-02-12T10:00:00Z', assigned_to: 'Sarah Chen' },
  { ticket_id: 'TK-1008', subject: 'Subscription billing error', email: 'grace@example.com', status: 'open', priority: 'critical', created_at: '2025-02-11T16:00:00Z', assigned_to: 'Unassigned' },
];

const TicketList = () => {
  const dispatch = useDispatch();
  const { tickets, loading, error } = useSelector(state => state.tickets);

  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    dispatch(fetchTickets());
  }, [dispatch]);

  const handleStatusChange = (ticketId, newStatus) => {
    dispatch(updateTicket({
      ticketId,
      updateData: { status: newStatus }
    }));
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  };

  // Use mock data as fallback when Redux store is empty
  const dataSource = (tickets && tickets.length > 0) ? tickets : mockTickets;

  const filteredTickets = dataSource.filter(ticket => {
    const searchTerm = filter.toLowerCase();
    const matchesSearch = (ticket.subject || '').toLowerCase().includes(searchTerm) ||
                         (ticket.ticket_id || '').toLowerCase().includes(searchTerm) ||
                         (ticket.email || '').toLowerCase().includes(searchTerm);
    const matchesStatus = !statusFilter || ticket.status === statusFilter;
    const matchesPriority = !priorityFilter || ticket.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  const sortedTickets = [...filteredTickets].sort((a, b) => {
    let aVal = a[sortBy] || '';
    let bVal = b[sortBy] || '';
    if (sortBy === 'created_at') {
      aVal = new Date(aVal).getTime();
      bVal = new Date(bVal).getTime();
    } else if (sortBy === 'priority') {
      const order = { critical: 4, high: 3, medium: 2, low: 1 };
      aVal = order[a.priority] || 0;
      bVal = order[b.priority] || 0;
    } else {
      aVal = aVal.toString().toLowerCase();
      bVal = bVal.toString().toLowerCase();
    }
    if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'low': return 'default';
      case 'medium': return 'primary';
      case 'high': return 'warning';
      case 'critical': return 'error';
      default: return 'default';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'open': return 'primary';
      case 'in_progress': return 'warning';
      case 'resolved': return 'success';
      case 'closed': return 'info';
      default: return 'default';
    }
  };

  const sortableColumns = [
    { id: 'ticket_id', label: 'Ticket #' },
    { id: 'subject', label: 'Subject' },
    { id: 'email', label: 'Customer' },
    { id: 'priority', label: 'Priority' },
    { id: 'status', label: 'Status' },
    { id: 'assigned_to', label: 'Assigned To' },
    { id: 'created_at', label: 'Date' },
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Ticket Management
      </Typography>

      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          Error: {error}
        </Typography>
      )}

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search by ID or Subject"
            variant="outlined"
            size="small"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            sx={{ flex: 1, minWidth: 200 }}
          />
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter}
              label="Status"
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
              <MenuItem value="closed">Closed</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={priorityFilter}
              label="Priority"
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <MenuItem value="">All Priorities</MenuItem>
              <MenuItem value="low">Low</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="high">High</MenuItem>
              <MenuItem value="critical">Critical</MenuItem>
            </Select>
          </FormControl>
          <Button variant="contained" onClick={() => dispatch(fetchTickets())}>
            Refresh
          </Button>
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                {sortableColumns.map(col => (
                  <TableCell key={col.id}>
                    <TableSortLabel
                      active={sortBy === col.id}
                      direction={sortBy === col.id ? sortDir : 'asc'}
                      onClick={() => handleSort(col.id)}
                    >
                      {col.label}
                    </TableSortLabel>
                  </TableCell>
                ))}
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    Loading tickets...
                  </TableCell>
                </TableRow>
              ) : sortedTickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    No tickets found
                  </TableCell>
                </TableRow>
              ) : (
                sortedTickets.map(ticket => (
                  <TableRow key={ticket.ticket_id}>
                    <TableCell>#{ticket.ticket_id}</TableCell>
                    <TableCell>{ticket.subject}</TableCell>
                    <TableCell>{ticket.email}</TableCell>
                    <TableCell>
                      <Chip
                        label={ticket.priority}
                        color={getPriorityColor(ticket.priority)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={ticket.status.replace('_', ' ')}
                        color={getStatusColor(ticket.status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{ticket.assigned_to || 'Unassigned'}</TableCell>
                    <TableCell>
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        component={Link}
                        to={`/support/tickets/${ticket.ticket_id}`}
                        variant="outlined"
                        size="small"
                      >
                        View
                      </Button>
                      <Box sx={{ mt: 1 }}>
                        <Button
                          size="small"
                          onClick={() => handleStatusChange(ticket.ticket_id, 'in_progress')}
                          disabled={ticket.status === 'in_progress' || ticket.status === 'resolved' || ticket.status === 'closed'}
                        >
                          {ticket.status === 'in_progress' ? 'In Progress' : 'Start'}
                        </Button>
                        <Button
                          size="small"
                          onClick={() => handleStatusChange(ticket.ticket_id, 'resolved')}
                          disabled={ticket.status === 'resolved' || ticket.status === 'closed'}
                          sx={{ ml: 1 }}
                        >
                          Resolve
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
};

export default TicketList;