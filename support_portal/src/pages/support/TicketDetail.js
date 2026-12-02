// pages/support/TicketDetail.js
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Container,
  Typography,
  Paper,
  Grid,
  Box,
  Chip,
  Button,
  TextField,
  Card,
  CardContent,
  Avatar,
  Divider,
} from '@mui/material';

const mockTicket = {
  ticket_id: 'TK-1001',
  subject: 'Login issue with 2FA',
  description: 'User is unable to complete the two-factor authentication process. The OTP code is not being received on the registered mobile number.',
  status: 'open',
  priority: 'high',
  customer: 'john@example.com',
  assigned_to: 'Sarah Chen',
  created_at: '2025-02-15T10:00:00Z',
  messages: [
    {
      id: 1,
      author: 'john@example.com',
      role: 'customer',
      content: 'I am having trouble logging in with 2FA. I never receive the SMS code.',
      timestamp: '2025-02-15T10:05:00Z',
    },
    {
      id: 2,
      author: 'Sarah Chen',
      role: 'agent',
      content: 'Thank you for reporting this. Could you please confirm your phone number on file? I can check if there are any delivery failures on our end.',
      timestamp: '2025-02-15T10:30:00Z',
    },
    {
      id: 3,
      author: 'john@example.com',
      role: 'customer',
      content: 'My number is +1-555-123-4567. I have checked and I am able to receive SMS from other services.',
      timestamp: '2025-02-15T11:00:00Z',
    },
    {
      id: 4,
      author: 'Sarah Chen',
      role: 'agent',
      content: 'I have checked the SMS logs. There seems to be a carrier issue with your provider. Let me escalate this to our tech team. In the meantime, would you like to try using an authenticator app instead?',
      timestamp: '2025-02-15T11:45:00Z',
    },
  ],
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

const getPriorityColor = (priority) => {
  switch (priority) {
    case 'low': return 'default';
    case 'medium': return 'primary';
    case 'high': return 'warning';
    case 'critical': return 'error';
    default: return 'default';
  }
};

const TicketDetail = () => {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');

  useEffect(() => {
    // Simulate fetch with mock data, matching the route param
    const data = { ...mockTicket, ticket_id: id || mockTicket.ticket_id };
    setTicket(data);
  }, [id]);

  const handleReplySubmit = () => {
    if (!reply.trim()) return;
    const newMessage = {
      id: Date.now(),
      author: 'You',
      role: 'agent',
      content: reply,
      timestamp: new Date().toISOString(),
    };
    setTicket(prev => ({
      ...prev,
      messages: [...prev.messages, newMessage],
    }));
    setReply('');
  };

  if (!ticket) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Typography>Loading ticket...</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Button
        component={Link}
        to="/support/tickets"
        variant="outlined"
        size="small"
        sx={{ mb: 2 }}
      >
        &larr; Back to Tickets
      </Button>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Typography variant="h5" component="h1" gutterBottom>
              {ticket.subject}
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Ticket ID
            </Typography>
            <Typography variant="body1">#{ticket.ticket_id}</Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Status
            </Typography>
            <Chip
              label={ticket.status.replace('_', ' ')}
              color={getStatusColor(ticket.status)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Priority
            </Typography>
            <Chip
              label={ticket.priority}
              color={getPriorityColor(ticket.priority)}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Date Created
            </Typography>
            <Typography variant="body1">
              {new Date(ticket.created_at).toLocaleDateString()}
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="caption" color="text.secondary" display="block">
              Customer
            </Typography>
            <Typography variant="body1">{ticket.customer}</Typography>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="caption" color="text.secondary" display="block">
              Assigned Agent
            </Typography>
            <Typography variant="body1">{ticket.assigned_to}</Typography>
          </Grid>
          <Grid item xs={12}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="caption" color="text.secondary" display="block">
              Description
            </Typography>
            <Typography variant="body1" sx={{ mt: 1 }}>
              {ticket.description}
            </Typography>
          </Grid>
        </Grid>
      </Paper>

      {/* Conversation Thread */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Conversation
        </Typography>
        <Box sx={{ maxHeight: 400, overflowY: 'auto', mb: 2 }}>
          {ticket.messages.map((msg, index) => (
            <Box key={msg.id} sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <Avatar
                  sx={{
                    bgcolor: msg.role === 'agent' ? '#1976d2' : '#e57373',
                    width: 36,
                    height: 36,
                    fontSize: 14,
                  }}
                >
                  {msg.author.charAt(0).toUpperCase()}
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="subtitle2" component="span">
                      {msg.author}
                      {msg.role === 'agent' && (
                        <Chip label="Agent" size="small" sx={{ ml: 1, height: 20, fontSize: 11 }} />
                      )}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(msg.timestamp).toLocaleString()}
                    </Typography>
                  </Box>
                  <Typography variant="body2">{msg.content}</Typography>
                </Box>
              </Box>
              {index < ticket.messages.length - 1 && (
                <Divider sx={{ mt: 2 }} />
              )}
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Reply Form */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Add Reply
        </Typography>
        <TextField
          fullWidth
          multiline
          rows={4}
          variant="outlined"
          placeholder="Type your reply here..."
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          sx={{ mb: 2 }}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            onClick={handleReplySubmit}
            disabled={!reply.trim()}
          >
            Send Reply
          </Button>
        </Box>
      </Paper>
    </Container>
  );
};

export default TicketDetail;