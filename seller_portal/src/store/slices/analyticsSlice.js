// seller-portal/src/store/slices/analyticsSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Async thunks for analytics operations
export const fetchSellerAnalytics = createAsyncThunk(
  'analytics/fetchSellerAnalytics',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('sellerToken');
      // In a real implementation, this would call an analytics endpoint for seller data
      // For now, we'll return mock data
      const mockData = {
        totalSales: 125430,
        totalOrders: 124,
        totalProducts: 25,
        avgOrderValue: 245.60,
        salesByMonth: [
          { month: 'Jan', sales: 12500 },
          { month: 'Feb', sales: 18900 },
          { month: 'Mar', sales: 14200 },
          { month: 'Apr', sales: 17600 },
          { month: 'May', sales: 21000 },
          { month: 'Jun', sales: 19500 },
        ]
      };
      return mockData;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch analytics');
    }
  }
);

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState: {
    data: {},
    loading: false,
    error: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch seller analytics
      .addCase(fetchSellerAnalytics.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerAnalytics.fulfilled, (state, action) => {
        state.loading = false;
        state.data = action.payload;
      })
      .addCase(fetchSellerAnalytics.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError } = analyticsSlice.actions;
export default analyticsSlice.reducer;