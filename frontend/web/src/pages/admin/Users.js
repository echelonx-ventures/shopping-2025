import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination,
  TextField, MenuItem, Switch, Alert, Box, InputAdornment,
} from '@mui/material';
import { Search } from '@mui/icons-material';
import { userApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, formatDate } from './adminCommon';

const ROLES = ['customer', 'seller', 'support', 'admin'];

export default function Users() {
  const me = useSelector((state) => state.auth.user);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const { data, loading, error, reload } = useAdminData(async () => (await userApi.get('/admin/users', {
    params: { page: page + 1, limit: 20, search: query || undefined },
  })).data, [page, query]);

  const rows = data?.users || [];
  const total = Number(data?.pagination?.total || 0);

  const update = async (u, changes, message) => {
    try {
      await userApi.put(`/admin/users/${u.user_id}`, changes);
      setNotice({ type: 'success', text: message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to update user') });
    }
  };

  return (
    <>
      <PageHeader title="Users" subtitle="Change roles or deactivate accounts. Role changes apply the next time the person logs in." />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); setPage(0); setQuery(search.trim()); }} sx={{ mb: 2 }}>
        <TextField size="small" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
      </Box>
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0} emptyText="No users found." />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Joined</TableCell><TableCell>Role</TableCell><TableCell>Active</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((u) => {
                  const isMe = me && String(me.user_id) === String(u.user_id);
                  const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || '—';
                  return (
                    <TableRow key={u.user_id} hover>
                      <TableCell>{name}{isMe && <Box component="span" sx={{ ml: 1, color: 'text.secondary', fontSize: 12 }}>(you)</Box>}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>{formatDate(u.created_at)}</TableCell>
                      <TableCell>
                        <TextField select size="small" value={u.user_type} disabled={isMe} sx={{ minWidth: 130, textTransform: 'capitalize' }}
                          onChange={(e) => update(u, { user_type: e.target.value }, `${name} is now ${e.target.value}.`)}
                          inputProps={{ 'aria-label': `Role of ${u.email}` }}>
                          {ROLES.map((r) => <MenuItem key={r} value={r} sx={{ textTransform: 'capitalize' }}>{r}</MenuItem>)}
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <Switch checked={!!Number(u.is_active)} disabled={isMe}
                          onChange={(e) => update(u, { is_active: e.target.checked }, `${name} is now ${e.target.checked ? 'active' : 'deactivated'}.`)}
                          inputProps={{ 'aria-label': `${u.email} active` }} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={total} page={page} rowsPerPage={20} rowsPerPageOptions={[20]} onPageChange={(e, p) => setPage(p)} />
        </Paper>
      )}
    </>
  );
}
