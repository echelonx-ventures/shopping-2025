// store/slices/paymentSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { paymentApi } from '../../services/api';

// Async thunks for payment operations
export const createPaymentIntent = createAsyncThunk(
  'payment/createPaymentIntent',
  async ({ amount, currency, orderId }, { rejectWithValue }) => {
    try {
      const response = await paymentApi.post('/payment-intent', { amount, currency, order_id: orderId });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create payment intent');
    }
  }
);

export const confirmPayment = createAsyncThunk(
  'payment/confirmPayment',
  async ({ paymentIntentId, paymentMethodId }, { rejectWithValue }) => {
    try {
      const response = await paymentApi.post('/confirm', { payment_intent_id: paymentIntentId, payment_method_id: paymentMethodId });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to confirm payment');
    }
  }
);

export const createRefund = createAsyncThunk(
  'payment/createRefund',
  async ({ paymentId, amount, reason }, { rejectWithValue }) => {
    try {
      const response = await paymentApi.post('/refund', { payment_id: paymentId, amount, reason });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create refund');
    }
  }
);

export const fetchPaymentMethods = createAsyncThunk(
  'payment/fetchPaymentMethods',
  async (_, { rejectWithValue }) => {
    try {
      const response = await paymentApi.get('/methods');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch payment methods');
    }
  }
);

export const addPaymentMethod = createAsyncThunk(
  'payment/addPaymentMethod',
  async (paymentMethodData, { rejectWithValue }) => {
    try {
      const response = await paymentApi.post('/methods', paymentMethodData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to add payment method');
    }
  }
);

export const removePaymentMethod = createAsyncThunk(
  'payment/removePaymentMethod',
  async (methodId, { rejectWithValue }) => {
    try {
      await paymentApi.delete(`/methods/${methodId}`);
      return methodId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to remove payment method');
    }
  }
);

export const fetchPaymentHistory = createAsyncThunk(
  'payment/fetchPaymentHistory',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await paymentApi.get('/history', { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch payment history');
    }
  }
);

const paymentSlice = createSlice({
  name: 'payment',
  initialState: {
    paymentIntent: null,
    paymentMethods: [],
    paymentHistory: [],
    loading: false,
    error: null,
    stripeClientSecret: null,
    pagination: {
      current_page: 1,
      total_pages: 1,
      total_items: 0,
      items_per_page: 20
    }
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearPaymentIntent: (state) => {
      state.paymentIntent = null;
      state.stripeClientSecret = null;
    },
    setStripeClientSecret: (state, action) => {
      state.stripeClientSecret = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Create payment intent
      .addCase(createPaymentIntent.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createPaymentIntent.fulfilled, (state, action) => {
        state.loading = false;
        state.paymentIntent = action.payload;
        state.stripeClientSecret = action.payload.client_secret;
      })
      .addCase(createPaymentIntent.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Confirm payment
      .addCase(confirmPayment.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(confirmPayment.fulfilled, (state, action) => {
        state.loading = false;
        state.paymentIntent = action.payload;
      })
      .addCase(confirmPayment.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create refund
      .addCase(createRefund.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createRefund.fulfilled, (state, action) => {
        state.loading = false;
        // Add refund to history
        state.paymentHistory.unshift(action.payload);
      })
      .addCase(createRefund.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch payment methods
      .addCase(fetchPaymentMethods.fulfilled, (state, action) => {
        state.paymentMethods = action.payload;
      })
      // Add payment method
      .addCase(addPaymentMethod.fulfilled, (state, action) => {
        state.paymentMethods.push(action.payload);
      })
      // Remove payment method
      .addCase(removePaymentMethod.fulfilled, (state, action) => {
        state.paymentMethods = state.paymentMethods.filter(m => m.id !== action.payload);
      })
      // Fetch payment history
      .addCase(fetchPaymentHistory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPaymentHistory.fulfilled, (state, action) => {
        state.loading = false;
        if (Array.isArray(action.payload)) {
          state.paymentHistory = action.payload;
        } else if (action.payload.payments) {
          state.paymentHistory = action.payload.payments;
          state.pagination = action.payload.pagination || state.pagination;
        }
      })
      .addCase(fetchPaymentHistory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearPaymentIntent, setStripeClientSecret } = paymentSlice.actions;
export default paymentSlice.reducer;