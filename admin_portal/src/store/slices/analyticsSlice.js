// store/slices/analyticsSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Async thunks for analytics operations
export const fetchDashboardStats = createAsyncThunk(
  'analytics/fetchDashboardStats',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('adminToken');
      // In a real app, this would call an analytics endpoint
      // For now, we'll return mock data
      const mockData = {
        totalRevenue: 125430,
        totalOrders: 1242,
        totalUsers: 3421,
        pendingTickets: 5
      };
      return mockData;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch analytics');
    }
  }
);

export const fetchSalesData = createAsyncThunk(
  'analytics/fetchSalesData',
  async (params = {}, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('adminToken');
      // Mock sales data
      const mockSalesData = [
        { date: '2023-01', sales: 12500 },
        { date: '2023-02', sales: 18900 },
        { date: '2023-03', sales: 14200 },
        { date: '2023-04', sales: 17600 },
        { date: '2023-05', sales: 21000 },
        { date: '2023-06', sales: 19500 },
      ];
      return mockSalesData;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch sales data');
    }
  }
);

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState: {
    dashboardStats: {},
    salesData: [],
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
      // Fetch dashboard stats
      .addCase(fetchDashboardStats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        state.loading = false;
        state.dashboardStats = action.payload;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch sales data
      .addCase(fetchSalesData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSalesData.fulfilled, (state, action) => {
        state.loading = false;
        state.salesData = action.payload;
      })
      .addCase(fetchSalesData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError } = analyticsSlice.actions;
export default analyticsSlice.reducer;