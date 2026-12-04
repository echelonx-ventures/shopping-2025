import React, { useState } from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, MenuItem, Alert, Box } from '@mui/material';
import { adminSellerApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, formatDate, StatusChip } from './adminCommon';

// Must match admin-seller-service (PUT /support-tickets/:id/status)
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

export default function SupportTickets() {
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const { data, loading, error, reload } = useAdminData(async () => (await adminSellerApi.get('/support-tickets')).data, []);
  const rows = Array.isArray(data) ? data : [];

  const setStatus = async (t, status) => {
    try {
      await adminSellerApi.put(`/support-tickets/${t.ticket_id}/status`, { status });
      setNotice({ type: 'success', text: `Ticket #${t.ticket_id} is now ${status.replace('_', ' ')}.` });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to update ticket') });
    }
  };

  return (
    <>
      <PageHeader title="Support tickets" subtitle="Customer questions and problems" />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0} emptyText="No support tickets." />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Ticket</TableCell><TableCell>Customer</TableCell><TableCell>Priority</TableCell><TableCell>Opened</TableCell><TableCell>Status</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.ticket_id} hover>
                    <TableCell sx={{ maxWidth: 380 }}>
                      <Box sx={{ fontWeight: 600 }}>#{t.ticket_id} {t.subject}</Box>
                      <Box sx={{ color: 'text.secondary', fontSize: 13 }}>{t.description}</Box>
                      {t.order_id && <Box sx={{ color: 'text.secondary', fontSize: 12 }}>Order #{t.order_id}</Box>}
                    </TableCell>
                    <TableCell>{[t.first_name, t.last_name].filter(Boolean).join(' ')}<Box sx={{ color: 'text.secondary', fontSize: 12 }}>{t.email}</Box></TableCell>
                    <TableCell><StatusChip status={t.priority} /></TableCell>
                    <TableCell>{formatDate(t.created_at)}</TableCell>
                    <TableCell>
                      <TextField select size="small" value={t.status} onChange={(e) => setStatus(t, e.target.value)}
                        inputProps={{ 'aria-label': `Status of ticket ${t.ticket_id}` }} sx={{ minWidth: 140 }}>
                        {STATUSES.map((v) => <MenuItem key={v} value={v} sx={{ textTransform: 'capitalize' }}>{v.replace('_', ' ')}</MenuItem>)}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </>
  );
}
