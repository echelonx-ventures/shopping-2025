import React, { useState } from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, MenuItem, Alert, Box } from '@mui/material';
import { adminSellerApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, formatDate } from './adminCommon';

// Must match admin-seller-service (PUT /sellers/:id/status)
const STATUSES = ['pending', 'verified', 'rejected'];

export default function Sellers() {
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const { data, loading, error, reload } = useAdminData(async () => (await adminSellerApi.get('/sellers')).data, []);
  const rows = Array.isArray(data) ? data : [];

  const setStatus = async (s, status) => {
    try {
      await adminSellerApi.put(`/sellers/${s.seller_id}/status`, { status });
      setNotice({
        type: 'success',
        text: status === 'verified' ? `${s.company_name} is verified and can now sell.` : `${s.company_name} is now ${status}.`,
      });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to update seller') });
    }
  };

  return (
    <>
      <PageHeader title="Sellers" subtitle="Verify businesses that apply to sell on your store" />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0} emptyText="No seller applications yet." />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Business</TableCell><TableCell>Contact</TableCell><TableCell>Location</TableCell><TableCell>Applied</TableCell><TableCell>Verification</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((s) => (
                  <TableRow key={s.seller_id} hover>
                    <TableCell>{s.company_name}<Box sx={{ color: 'text.secondary', fontSize: 12 }}>{s.website || ''}</Box></TableCell>
                    <TableCell>{[s.first_name, s.last_name].filter(Boolean).join(' ')}<Box sx={{ color: 'text.secondary', fontSize: 12 }}>{s.email}</Box></TableCell>
                    <TableCell>{[s.city, s.country].filter(Boolean).join(', ') || '—'}</TableCell>
                    <TableCell>{formatDate(s.created_at)}</TableCell>
                    <TableCell>
                      <TextField select size="small" value={s.verification_status || 'pending'} onChange={(e) => setStatus(s, e.target.value)}
                        inputProps={{ 'aria-label': `Verification of ${s.company_name}` }} sx={{ minWidth: 130 }}>
                        {STATUSES.map((v) => <MenuItem key={v} value={v} sx={{ textTransform: 'capitalize' }}>{v}</MenuItem>)}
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
