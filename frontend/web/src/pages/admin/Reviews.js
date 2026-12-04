import React, { useState } from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button, Alert, Rating, Box } from '@mui/material';
import { adminSellerApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, formatDate, StatusChip } from './adminCommon';

export default function Reviews() {
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const { data, loading, error, reload } = useAdminData(async () => (await adminSellerApi.get('/reviews')).data, []);
  const rows = Array.isArray(data) ? data : [];

  const setApproved = async (r, isApproved) => {
    try {
      await adminSellerApi.put(`/reviews/${r.review_id}/status`, { is_approved: isApproved });
      setNotice({ type: 'success', text: isApproved ? 'Review approved and shown on the product page.' : 'Review hidden from the product page.' });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to update review') });
    }
  };

  return (
    <>
      <PageHeader title="Reviews" subtitle="Approve or hide customer reviews" />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0} emptyText="No reviews yet." />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Product</TableCell><TableCell>Review</TableCell><TableCell>By</TableCell><TableCell>Date</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => {
                  const approved = !!Number(r.is_approved);
                  return (
                    <TableRow key={r.review_id} hover>
                      <TableCell>{r.product_name || `#${r.prod_id}`}</TableCell>
                      <TableCell sx={{ maxWidth: 380 }}>
                        <Rating value={Number(r.rating) || 0} readOnly size="small" />
                        {r.title && <Box sx={{ fontWeight: 600 }}>{r.title}</Box>}
                        <Box sx={{ color: 'text.secondary', fontSize: 13 }}>{r.review_text || r.comment || ''}</Box>
                      </TableCell>
                      <TableCell>{[r.first_name, r.last_name].filter(Boolean).join(' ') || r.email}</TableCell>
                      <TableCell>{formatDate(r.created_at)}</TableCell>
                      <TableCell><StatusChip status={approved ? 'approved' : 'hidden'} /></TableCell>
                      <TableCell align="right">
                        {approved
                          ? <Button size="small" onClick={() => setApproved(r, false)}>Hide</Button>
                          : <Button size="small" variant="contained" onClick={() => setApproved(r, true)}>Approve</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </>
  );
}
