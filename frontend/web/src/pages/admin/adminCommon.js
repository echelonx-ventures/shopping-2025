import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Alert, CircularProgress, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Button, Chip,
} from '@mui/material';

export const errorMessage = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message || err?.message || fallback;

export const formatMoney = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : '—';
};

export const formatDate = (value) => (value ? new Date(value).toLocaleString() : '—');

// Loads data with `load()` and re-runs it when deps change or reload() is called.
export function useAdminData(load, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await run();
      setState({ data, loading: false, error: '' });
    } catch (err) {
      setState({ data: null, loading: false, error: errorMessage(err, 'Failed to load data') });
    }
  }, [run]);

  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 3, flexWrap: 'wrap' }}>
      <Box>
        <Typography variant="h5" component="h1" fontWeight="bold">{title}</Typography>
        {subtitle && <Typography color="text.secondary">{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
  );
}

export function LoadState({ loading, error, onRetry, empty, emptyText = 'Nothing here yet.' }) {
  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>;
  }
  if (error) {
    return (
      <Alert severity="error" action={onRetry && <Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>
        {error}
      </Alert>
    );
  }
  if (empty) {
    return <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>{emptyText}</Typography>;
  }
  return null;
}

export function ConfirmDialog({ open, title, text, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent><DialogContentText>{text}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button onClick={confirm} variant="contained" color={danger ? 'error' : 'primary'} disabled={busy}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const STATUS_COLORS = {
  pending: 'warning', confirmed: 'info', processing: 'info', shipped: 'primary', delivered: 'success',
  cancelled: 'default', refunded: 'default', verified: 'success', rejected: 'error',
  open: 'warning', in_progress: 'info', resolved: 'success', closed: 'default',
  active: 'success', inactive: 'default', approved: 'success', hidden: 'default',
};

export function StatusChip({ status }) {
  const label = String(status || 'unknown').replace(/_/g, ' ');
  return <Chip size="small" label={label} color={STATUS_COLORS[status] || 'default'} sx={{ textTransform: 'capitalize' }} />;
}
