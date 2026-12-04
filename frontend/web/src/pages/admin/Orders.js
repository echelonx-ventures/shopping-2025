import React, { useState } from 'react';
import {
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination,
  TextField, MenuItem, Alert, Box,
} from '@mui/material';
import { orderApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, formatMoney, formatDate, StatusChip } from './adminCommon';

// Must match order-service's valid statuses (PUT /:order_id/status)
const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];

export default function Orders() {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const { data, loading, error, reload } = useAdminData(async () => (await orderApi.get('/', {
    params: { page: page + 1, limit: 20, status: status || undefined },
  })).data, [page, status]);

  const rows = data?.orders || [];
  const total = Number(data?.pagination?.total_items || 0);

  const changeStatus = async (order, next) => {
    try {
      await orderApi.put(`/${order.order_id}/status`, { order_status: next });
      setNotice({ type: 'success', text: `Order ${order.order_number || order.order_id} is now ${next}.` });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to update order') });
    }
  };

  return (
    <>
      <PageHeader title="Orders" subtitle={`${total} order${total === 1 ? '' : 's'}`} />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <Box sx={{ mb: 2 }}>
        <TextField select size="small" label="Status" value={status} onChange={(e) => { setPage(0); setStatus(e.target.value); }} sx={{ minWidth: 180 }}>
          <MenuItem value="">All statuses</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
        </TextField>
      </Box>
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0}
        emptyText={status ? `No ${status} orders.` : 'No orders yet.'} />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Order</TableCell><TableCell>Customer</TableCell><TableCell>Placed</TableCell>
                  <TableCell align="right">Total</TableCell><TableCell>Payment</TableCell><TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((o) => (
                  <TableRow key={o.order_id} hover>
                    <TableCell>{o.order_number || `#${o.order_id}`}</TableCell>
                    <TableCell>{[o.first_name, o.last_name].filter(Boolean).join(' ') || '—'}<Box sx={{ color: 'text.secondary', fontSize: 12 }}>{o.email}</Box></TableCell>
                    <TableCell>{formatDate(o.created_at)}</TableCell>
                    <TableCell align="right">{formatMoney(o.total_amount)}</TableCell>
                    <TableCell><StatusChip status={o.payment_status} /></TableCell>
                    <TableCell>
                      <TextField select size="small" value={o.order_status} onChange={(e) => changeStatus(o, e.target.value)}
                        inputProps={{ 'aria-label': `Status of order ${o.order_number || o.order_id}` }} sx={{ minWidth: 140 }}>
                        {STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s}</MenuItem>)}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={total} page={page} rowsPerPage={20} rowsPerPageOptions={[20]} onPageChange={(e, p) => setPage(p)} />
        </Paper>
      )}
    </>
  );
}
