// pages/admin/UserManagement.js
import React, { useState, useEffect } from 'react';
import { Container, Typography, Paper, Table, TableBody, TableCell, TableHead, TableRow, Button, Box, TextField, Chip, IconButton, Tooltip, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { Search, Refresh, Block, CheckCircle } from '@mui/icons-material';

const MOCK_USERS = [
  { user_id: 1, email: 'admin@shop.com', first_name: 'Alice', last_name: 'Admin', user_type: 'admin', is_active: true, banned: false, created_at: '2024-01-15' },
  { user_id: 2, email: 'bob@seller.com', first_name: 'Bob', last_name: 'Smith', user_type: 'seller', is_active: true, banned: false, created_at: '2024-02-20' },
  { user_id: 3, email: 'carol@shop.com', first_name: 'Carol', last_name: 'Jones', user_type: 'customer', is_active: true, banned: false, created_at: '2024-03-10' },
  { user_id: 4, email: 'spam1@trash.com', first_name: 'Spam', last_name: 'User', user_type: 'customer', is_active: false, banned: true, created_at: '2024-04-05' },
  { user_id: 5, email: 'dave@tech.com', first_name: 'Dave', last_name: 'Chen', user_type: 'seller', is_active: true, banned: false, created_at: '2024-01-28' },
  { user_id: 6, email: 'eve@mail.com', first_name: 'Eve', last_name: 'Wilson', user_type: 'customer', is_active: true, banned: false, created_at: '2024-05-12' },
  { user_id: 7, email: 'frank@support.com', first_name: 'Frank', last_name: 'Lee', user_type: 'support', is_active: true, banned: false, created_at: '2024-02-14' },
  { user_id: 8, email: 'grace@shop.com', first_name: 'Grace', last_name: 'Taylor', user_type: 'customer', is_active: false, banned: true, created_at: '2024-06-01' },
  { user_id: 9, email: 'hank@store.com', first_name: 'Hank', last_name: 'Brown', user_type: 'seller', is_active: true, banned: false, created_at: '2024-03-22' },
  { user_id: 10, email: 'ivy@shop.com', first_name: 'Ivy', last_name: 'Davis', user_type: 'customer', is_active: true, banned: false, created_at: '2024-07-08' },
];

const roleColor = { admin: 'error', seller: 'primary', customer: 'info', support: 'success' };

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => { setUsers(MOCK_USERS); setLoading(false); }, 500);
    return () => clearTimeout(timer);
  }, []);

  const handleBan = (id) => setUsers((prev) => prev.map((u) => u.user_id === id ? { ...u, banned: true, is_active: false } : u));
  const handleUnban = (id) => setUsers((prev) => prev.map((u) => u.user_id === id ? { ...u, banned: false, is_active: true } : u));
  const handleRoleChange = (id, role) => setUsers((prev) => prev.map((u) => u.user_id === id ? { ...u, user_type: role } : u));

  const filtered = users.filter((u) => {
    const matchSearch = u.email.toLowerCase().includes(search.toLowerCase()) || `${u.first_name} ${u.last_name}`.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'All' || u.user_type === roleFilter;
    return matchSearch && matchRole;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>User Management</Typography>
        <Button variant="contained" startIcon={<Refresh />} onClick={() => { setLoading(true); setTimeout(() => { setUsers(MOCK_USERS); setLoading(false); }, 400); }}>
          Refresh
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search by name or email"
            variant="outlined"
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'action' }} /> }}
            sx={{ flex: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Filter by Role</InputLabel>
            <Select value={roleFilter} label="Filter by Role" onChange={(e) => setRoleFilter(e.target.value)}>
              <MenuItem value="All">All Roles</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
              <MenuItem value="seller">Seller</MenuItem>
              <MenuItem value="customer">Customer</MenuItem>
              <MenuItem value="support">Support</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Email</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Joined</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? <TableRow><TableCell colSpan={6} align="center">Loading…</TableCell></TableRow>
              : filtered.length === 0
              ? <TableRow><TableCell colSpan={6} align="center">No users match your filters</TableCell></TableRow>
              : filtered.map((u) => (
                  <TableRow key={u.user_id} hover>
                    <TableCell><Typography variant="body2" color="text.secondary">{u.email}</Typography></TableCell>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 500 }}>{u.first_name} {u.last_name}</Typography></TableCell>
                    <TableCell>
                      <FormControl size="small" sx={{ minWidth: 100 }}>
                        <Select
                          value={u.user_type}
                          onChange={(e) => handleRoleChange(u.user_id, e.target.value)}
                          sx={{ fontWeight: 600 }}
                          MenuProps={{ paper: { sx: { maxHeight: 200 } } }}
                        >
                          <MenuItem value="admin">Admin</MenuItem>
                          <MenuItem value="seller">Seller</MenuItem>
                          <MenuItem value="customer">Customer</MenuItem>
                          <MenuItem value="support">Support</MenuItem>
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip label={u.banned ? 'Banned' : 'Active'} color={u.banned ? 'error' : 'success'} size="small" />
                        <Chip label={u.user_type} color={roleColor[u.user_type]} size="small" variant="outlined" />
                      </Box>
                    </TableCell>
                    <TableCell><Typography variant="caption">{new Date(u.created_at).toLocaleDateString()}</Typography></TableCell>
                    <TableCell align="center">
                      {u.user_type !== 'admin' && (
                        u.banned
                          ? <Tooltip title="Unban user"><IconButton color="success" size="small" onClick={() => handleUnban(u.user_id)}><CheckCircle fontSize="small" /></IconButton></Tooltip>
                          : <Tooltip title="Ban user"><IconButton color="error" size="small" onClick={() => handleBan(u.user_id)}><Block fontSize="small" /></IconButton></Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </Paper>
    </Container>
  );
};

export default UserManagement;
