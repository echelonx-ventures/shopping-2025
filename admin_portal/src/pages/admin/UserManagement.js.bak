// pages/admin/UserManagement.js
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
  Button, 
  Box, 
  TextField, 
  FormControl, 
  InputLabel, 
  Select, 
  MenuItem,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel
} from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { fetchUsers, updateUser, deleteUser } from '../../store/slices/userSlice';
import { Edit, Delete } from '@mui/icons-material';

const UserManagement = () => {
  const dispatch = useDispatch();
  const { users, loading, error } = useSelector(state => state.users);
  
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filter, setFilter] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState('');
  const [editUser, setEditUser] = useState(null);
  const [openEditDialog, setOpenEditDialog] = useState(false);

  useEffect(() => {
    dispatch(fetchUsers());
  }, [dispatch]);

  const handleEditUser = (user) => {
    setEditUser({...user});
    setOpenEditDialog(true);
  };

  const handleSaveUser = () => {
    if (editUser) {
      dispatch(updateUser(editUser));
      setOpenEditDialog(false);
    }
  };

  const handleDeleteUser = (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      dispatch(deleteUser(userId));
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.email.toLowerCase().includes(filter.toLowerCase()) ||
                         user.first_name.toLowerCase().includes(filter.toLowerCase()) ||
                         user.last_name.toLowerCase().includes(filter.toLowerCase());
    const matchesType = !userTypeFilter || user.user_type === userTypeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        User Management
      </Typography>
      
      {error && (
        <Typography color="error" sx={{ mb: 2 }}>
          Error: {error}
        </Typography>
      )}
      
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            label="Search Users"
            variant="outlined"
            size="small"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            sx={{ flex: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>User Type</InputLabel>
            <Select
              value={userTypeFilter}
              label="User Type"
              onChange={(e) => setUserTypeFilter(e.target.value)}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="customer">Customer</MenuItem>
              <MenuItem value="seller">Seller</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
              <MenuItem value="support">Support</MenuItem>
            </Select>
          </FormControl>
          <Button variant="contained" onClick={() => dispatch(fetchUsers())}>
            Refresh
          </Button>
        </Box>
        
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Email</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>User Type</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    Loading users...
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map(user => (
                  <TableRow key={user.user_id}>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.first_name} {user.last_name}</TableCell>
                    <TableCell>
                      <TextField
                        select
                        size="small"
                        value={user.user_type}
                        onChange={(e) => {
                          const updatedUsers = users.map(u => 
                            u.user_id === user.user_id 
                              ? { ...u, user_type: e.target.value } 
                              : u
                          );
                          // In a real app, we would update the state
                        }}
                      >
                        <MenuItem value="customer">Customer</MenuItem>
                        <MenuItem value="seller">Seller</MenuItem>
                        <MenuItem value="admin">Admin</MenuItem>
                        <MenuItem value="support">Support</MenuItem>
                      </TextField>
                    </TableCell>
                    <TableCell>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={user.is_active}
                            onChange={(e) => {
                              const updatedUsers = users.map(u => 
                                u.user_id === user.user_id 
                                  ? { ...u, is_active: e.target.checked } 
                                  : u
                              );
                              // In a real app, we would update the state
                            }}
                          />
                        }
                        label={user.is_active ? 'Active' : 'Inactive'}
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <IconButton 
                        color="primary" 
                        onClick={() => handleEditUser(user)}
                      >
                        <Edit />
                      </IconButton>
                      <IconButton 
                        color="error" 
                        onClick={() => handleDeleteUser(user.user_id)}
                      >
                        <Delete />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Edit User Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)}>
        <DialogTitle>Edit User</DialogTitle>
        <DialogContent>
          {editUser && (
            <Box sx={{ mt: 2 }}>
              <TextField
                label="Email"
                fullWidth
                margin="normal"
                value={editUser.email || ''}
                onChange={(e) => setEditUser({...editUser, email: e.target.value})}
              />
              <TextField
                label="First Name"
                fullWidth
                margin="normal"
                value={editUser.first_name || ''}
                onChange={(e) => setEditUser({...editUser, first_name: e.target.value})}
              />
              <TextField
                label="Last Name"
                fullWidth
                margin="normal"
                value={editUser.last_name || ''}
                onChange={(e) => setEditUser({...editUser, last_name: e.target.value})}
              />
              <TextField
                select
                label="User Type"
                fullWidth
                margin="normal"
                value={editUser.user_type || 'customer'}
                onChange={(e) => setEditUser({...editUser, user_type: e.target.value})}
              >
                <MenuItem value="customer">Customer</MenuItem>
                <MenuItem value="seller">Seller</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="support">Support</MenuItem>
              </TextField>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={editUser.is_active}
                    onChange={(e) => setEditUser({...editUser, is_active: e.target.checked})}
                  />
                }
                label="Active"
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEditDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveUser} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default UserManagement;