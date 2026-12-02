import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Paper, Accordion, AccordionSummary,
  AccordionDetails, Chip, Button, CircularProgress, Alert, Grid,
  Divider, IconButton, TextField, Dialog, DialogTitle, DialogContent,
  DialogActions
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CancelIcon from '@mui/icons-material/Cancel';
import DeleteIcon from '@mui/icons-material/Delete';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBag';
import { fetchMyOrders, clearError } from '../store/slices/orderSlice';
import { orderApi } from '../services/api';

const statusColorMap = {
  pending: 'warning',
  processing: 'info',
  shipped: 'secondary',
  delivered: 'success',
  cancelled: 'error',
};

function StatusChip({ status }) {
  return (
    <Chip
      label={status}
      color={statusColorMap[status?.toLowerCase()] || 'default'}
      variant="filled"
      size="small"
    />
  );
}

export default function OrderHistory() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { orders, loading, error } = useSelector((state) => state.orders);

  const [cancelDialog, setCancelDialog] = React.useState({ open: false, orderId: null });
  const [cancelError, setCancelError] = React.useState(null);

  React.useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    dispatch(fetchMyOrders());
  }, [isAuthenticated, navigate, dispatch]);

  const handleCancelOrder = async () => {
    try {
      setCancelError(null);
      await orderApi.put(`/order/${cancelDialog.orderId}/status`, { status: 'cancelled' });
      setCancelDialog({ open: false, orderId: null });
      dispatch(fetchMyOrders());
    } catch (err) {
      setCancelError(err.response?.data?.message || 'Failed to cancel order');
    }
  };

  if (loading && !orders.length) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
          <CircularProgress />
          <Typography>Loading your orders...</Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => dispatch(fetchMyOrders())}>Retry</Button>}>
          {typeof error === 'string' ? error : 'Failed to load orders'}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Order History
      </Typography>

      {!orders || orders.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <ShoppingBagIcon sx={{ fontSize: 64, color: 'action.disabled', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            No orders yet
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Start shopping to place your first order.
          </Typography>
          <Button variant="contained" onClick={() => navigate('/products')}>
            Start Shopping
          </Button>
        </Paper>
      ) : (
        <Box sx={{ mt: 2 }}>
          {orders.map((order) => (
            <Accordion key={order.order_id} sx={{ mb: 1 }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Grid container alignItems="center" spacing={2}>
                  <Grid item>
                    <Typography variant="subtitle1" fontWeight="bold">
                      #{order.order_id?.toString().slice(-6) || order.id?.toString().slice(-6) || 'N/A'}
                    </Typography>
                  </Grid>
                  <Grid item>
                    <Typography variant="body2" color="text.secondary">
                      {new Date(order.created_at || order.order_date || order.created).toLocaleDateString()}
                    </Typography>
                  </Grid>
                  <Grid item>
                    <Typography variant="body2" fontWeight="bold">
                      ${Number(order.total_amount || order.total || 0).toFixed(2)}
                    </Typography>
                  </Grid>
                  <Grid item>
                    <StatusChip status={order.status} />
                  </Grid>
                  {order.status === 'pending' && (
                    <Grid item>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCancelDialog({ open: true, orderId: order.order_id || order.id });
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Grid>
                  )}
                </Grid>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>Shipping Address</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {order.shipping_address
                        ? `${order.shipping_address.street}, ${order.shipping_address.city}, ${order.shipping_address.state} ${order.shipping_address.zip}`
                        : 'No shipping address'}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>Payment Method</Typography>
                    <Typography variant="body2" color="text.secondary">{order.payment_method || 'N/A'}</Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Divider sx={{ my: 1 }} />
                    <Typography variant="subtitle2" gutterBottom>Items</Typography>
                    {(order.items || order.order_items || []).map((item, idx) => (
                      <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                        <Typography variant="body2">
                          {item.quantity}x {item.product_name || item.name || 'Product'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          ${(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}
                        </Typography>
                      </Box>
                    ))}
                  </Grid>
                </Grid>
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}

      <Dialog open={cancelDialog.open} onClose={() => setCancelDialog({ open: false, orderId: null })}>
        <DialogTitle>Cancel Order</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to cancel this order?</Typography>
          {cancelError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {cancelError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelDialog({ open: false, orderId: null })}>No, Keep Order</Button>
          <Button onClick={handleCancelOrder} color="error" variant="contained">
            Yes, Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
