import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { createOrder } from '../store/slices/orderSlice';
import { clearCart } from '../store/slices/cartSlice';
import {
  Box, Container, Typography, TextField, Button, Stepper, Step, StepLabel,
  Paper, Grid, Divider, Alert, CircularProgress, RadioGroup, FormControlLabel,
  Radio, Card, CardContent, List, ListItem, ListItemText
} from '@mui/material';

const STEPS = ['Shipping Address', 'Payment Method', 'Order Summary'];

const Checkout = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const { cartItems } = useSelector((state) => state.cart);
  // eslint-disable-next-line no-unused-vars
  const { loading: orderLoading } = useSelector((state) => state.orders);

  // Authentication guard
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!isAuthenticated && !token) {
      navigate('/login', { state: { message: 'Please log in to complete your purchase.' } });
    }
  }, [isAuthenticated, navigate]);

  // State
  const [activeStep, setActiveStep] = useState(0);
  const [shipping, setShipping] = useState({
    fullName: '', address: '', city: '', state: '', zip: '', country: ''
  });
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [cardDetails, setCardDetails] = useState({
    number: '', expiry: '', cvv: '', name: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derived totals from localStorage cart (mirrors Redux state)
  const cart = cartItems.length > 0 ? cartItems : (JSON.parse(localStorage.getItem('cart')) || []);
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shippingCost = subtotal > 0 ? (subtotal > 100 ? 0 : 9.99) : 0;
  const tax = subtotal * 0.08;
  const total = subtotal + shippingCost + tax;

  // Validation
  const validateShipping = () => {
    const errors = {};
    if (!shipping.fullName.trim()) errors.fullName = 'Full name is required';
    if (!shipping.address.trim()) errors.address = 'Address is required';
    if (!shipping.city.trim()) errors.city = 'City is required';
    if (!shipping.state.trim()) errors.state = 'State is required';
    if (!shipping.zip.trim()) errors.zip = 'ZIP code is required';
    if (!shipping.country.trim()) errors.country = 'Country is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validatePayment = () => {
    const errors = {};
    if (paymentMethod === 'credit_card') {
      if (!cardDetails.number.trim()) errors.number = 'Card number is required';
      if (!cardDetails.expiry.trim()) errors.expiry = 'Expiry date is required';
      if (!cardDetails.cvv.trim()) errors.cvv = 'CVV is required';
      if (!cardDetails.name.trim()) errors.name = 'Cardholder name is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (cart.length === 0) {
      setSubmitError('Your cart is empty. Add items before checking out.');
      return;
    }
    if (activeStep === 0 && !validateShipping()) return;
    if (activeStep === 1 && !validatePayment()) return;
    setActiveStep((prev) => prev + 1);
    setSubmitError(null);
  };

  const handleBack = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
    setSubmitError(null);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const orderData = {
        items: cart.map((item) => ({
          productId: item.prod_id,
          name: item.name,
          quantity: item.quantity,
          price: item.price
        })),
        shippingAddress: { ...shipping },
        paymentMethod,
        subtotal: subtotal.toFixed(2),
        shipping: shippingCost.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2)
      };

      const result = await dispatch(createOrder(orderData));
      if (createOrder.rejected.match(result)) {
        setSubmitError(result.payload || 'Order creation failed. Please try again.');
        setIsSubmitting(false);
        return;
      }

      const orderId = result.payload?.id || result.payload?.orderId || result.payload?._id;
      dispatch(clearCart());
      localStorage.removeItem('cart');
      navigate(`/order-success/${orderId}`);
    } catch (err) {
      setSubmitError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShippingChange = (field, value) => {
    setShipping((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleCardChange = (field, value) => {
    setCardDetails((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  if (cart.length === 0 && activeStep === 0) {
    return (
      <Container maxWidth="md" sx={{ py: 6 }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Your cart is empty. Add items before checking out.
        </Alert>
        <Button component="button" variant="contained" onClick={() => navigate('/products')}>
          Browse Products
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 'bold' }}>
        Checkout
      </Typography>

      <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
        {STEPS.map((label) => (
          <Step key={label}><StepLabel>{label}</StepLabel></Step>
        ))}
      </Stepper>

      {submitError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSubmitError(null)}>{submitError}</Alert>}

      <Grid container spacing={4}>
        {/* Main content */}
        <Grid item xs={12} md={7}>
          <Paper elevation={2} sx={{ p: 3 }}>
            {/* Step 0: Shipping */}
            {activeStep === 0 && (
              <Box>
                <Typography variant="h6" gutterBottom>Shipping Address</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Full Name" value={shipping.fullName}
                      error={!!formErrors.fullName} helperText={formErrors.fullName}
                      onChange={(e) => handleShippingChange('fullName', e.target.value)} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Street Address" value={shipping.address}
                      error={!!formErrors.address} helperText={formErrors.address}
                      onChange={(e) => handleShippingChange('address', e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="City" value={shipping.city}
                      error={!!formErrors.city} helperText={formErrors.city}
                      onChange={(e) => handleShippingChange('city', e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="State" value={shipping.state}
                      error={!!formErrors.state} helperText={formErrors.state}
                      onChange={(e) => handleShippingChange('state', e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="ZIP Code" value={shipping.zip}
                      error={!!formErrors.zip} helperText={formErrors.zip}
                      onChange={(e) => handleShippingChange('zip', e.target.value)} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Country" value={shipping.country}
                      error={!!formErrors.country} helperText={formErrors.country}
                      onChange={(e) => handleShippingChange('country', e.target.value)} />
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Step 1: Payment */}
            {activeStep === 1 && (
              <Box>
                <Typography variant="h6" gutterBottom>Payment Method</Typography>
                <RadioGroup value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <FormControlLabel value="credit_card" control={<Radio />} label="Credit / Debit Card" />
                  <FormControlLabel value="paypal" control={<Radio />} label="PayPal" />
                </RadioGroup>
                {paymentMethod === 'credit_card' && (
                  <Card variant="outlined" sx={{ mt: 1 }}>
                    <CardContent>
                      <Grid container spacing={2}>
                        <Grid item xs={12}>
                          <TextField fullWidth label="Cardholder Name" value={cardDetails.name}
                            error={!!formErrors.name} helperText={formErrors.name}
                            onChange={(e) => handleCardChange('name', e.target.value)} />
                        </Grid>
                        <Grid item xs={12}>
                          <TextField fullWidth label="Card Number" value={cardDetails.number}
                            error={!!formErrors.number} helperText={formErrors.number}
                            onChange={(e) => handleCardChange('number', e.target.value)} />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField fullWidth label="Expiry (MM/YY)" value={cardDetails.expiry}
                            error={!!formErrors.expiry} helperText={formErrors.expiry}
                            onChange={(e) => handleCardChange('expiry', e.target.value)} />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField fullWidth label="CVV" value={cardDetails.cvv} type="password"
                            error={!!formErrors.cvv} helperText={formErrors.cvv}
                            onChange={(e) => handleCardChange('cvv', e.target.value)} />
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                )}
                {paymentMethod === 'paypal' && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    You will be redirected to PayPal to complete payment securely.
                  </Alert>
                )}
              </Box>
            )}

            {/* Step 2: Order Summary */}
            {activeStep === 2 && (
              <Box>
                <Typography variant="h6" gutterBottom>Review Your Order</Typography>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Shipping to: {shipping.fullName}, {shipping.address}, {shipping.city}, {shipping.state} {shipping.zip}, {shipping.country}
                </Typography>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Payment: {paymentMethod === 'credit_card' ? 'Credit / Debit Card' : 'PayPal'}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" gutterBottom>Order Total: <strong>${total.toFixed(2)}</strong></Typography>
                <Button variant="contained" color="primary" fullWidth size="large" onClick={handleSubmit}
                  disabled={isSubmitting} sx={{ mt: 2 }}>
                  {isSubmitting ? <CircularProgress size={24} color="inherit" /> : 'Place Order'}
                </Button>
              </Box>
            )}
          </Paper>

          {/* Navigation buttons */}
          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
            {activeStep > 0 ? (
              <Button variant="outlined" onClick={handleBack}>Back</Button>
            ) : <Box />}
            {activeStep < 2 ? (
              <Button variant="contained" onClick={handleNext}>Next</Button>
            ) : <Box />}
          </Box>
        </Grid>

        {/* Order summary sidebar */}
        <Grid item xs={12} md={5}>
          <Paper elevation={2} sx={{ p: 3, position: 'sticky', top: 8 }}>
            <Typography variant="h6" gutterBottom>Order Summary</Typography>
            <List dense>
              {cart.map((item) => (
                <ListItem key={item.prod_id} divider>
                  <ListItemText
                    primary={`${item.name} × ${item.quantity}`}
                    secondary={`$${(item.price * item.quantity).toFixed(2)}`}
                  />
                </ListItem>
              ))}
            </List>
            <Divider sx={{ my: 1 }} />
            <List dense>
              <ListItem><ListItemText primary="Subtotal" secondary={`$${subtotal.toFixed(2)}`} /></ListItem>
              <ListItem><ListItemText primary="Shipping" secondary={shippingCost === 0 ? 'Free' : `$${shippingCost.toFixed(2)}`} /></ListItem>
              <ListItem><ListItemText primary="Tax" secondary={`$${tax.toFixed(2)}`} /></ListItem>
            </List>
            <Divider sx={{ my: 1 }} />
            <Typography variant="h6">Total: ${total.toFixed(2)}</Typography>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Checkout;