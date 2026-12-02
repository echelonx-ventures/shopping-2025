// store/slices/sellerSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { adminSellerApi } from '../../services/api';

// Async thunks for seller operations
export const fetchSellerDashboard = createAsyncThunk(
  'seller/fetchSellerDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.get('/seller/dashboard');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch seller dashboard');
    }
  }
);

export const fetchSellerProducts = createAsyncThunk(
  'seller/fetchSellerProducts',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.get('/seller/products', { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch seller products');
    }
  }
);

export const createSellerProduct = createAsyncThunk(
  'seller/createSellerProduct',
  async (productData, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.post('/seller/products', productData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create product');
    }
  }
);

export const updateSellerProduct = createAsyncThunk(
  'seller/updateSellerProduct',
  async ({ productId, productData }, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.put(`/seller/products/${productId}`, productData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update product');
    }
  }
);

export const deleteSellerProduct = createAsyncThunk(
  'seller/deleteSellerProduct',
  async (productId, { rejectWithValue }) => {
    try {
      await adminSellerApi.delete(`/seller/products/${productId}`);
      return productId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete product');
    }
  }
);

export const fetchSellerOrders = createAsyncThunk(
  'seller/fetchSellerOrders',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.get('/seller/orders', { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch seller orders');
    }
  }
);

export const updateSellerOrderStatus = createAsyncThunk(
  'seller/updateSellerOrderStatus',
  async ({ orderId, status }, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.put(`/seller/orders/${orderId}/status`, { order_status: status });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update order status');
    }
  }
);

export const fetchSellerPayouts = createAsyncThunk(
  'seller/fetchSellerPayouts',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await adminSellerApi.get('/seller/payouts', { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch payouts');
    }
  }
);

const sellerSlice = createSlice({
  name: 'seller',
  initialState: {
    dashboard: {
      totalProducts: 0,
      totalOrders: 0,
      totalRevenue: 0,
      pendingPayouts: 0,
      lowStockCount: 0
    },
    products: [],
    orders: [],
    payouts: [],
    loading: false,
    error: null,
    pagination: {
      products: { current_page: 1, total_pages: 1, total_items: 0, items_per_page: 20 },
      orders: { current_page: 1, total_pages: 1, total_items: 0, items_per_page: 20 },
      payouts: { current_page: 1, total_pages: 1, total_items: 0, items_per_page: 20 }
    }
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch seller dashboard
      .addCase(fetchSellerDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.dashboard = { ...state.dashboard, ...action.payload };
      })
      .addCase(fetchSellerDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch seller products
      .addCase(fetchSellerProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerProducts.fulfilled, (state, action) => {
        state.loading = false;
        if (Array.isArray(action.payload)) {
          state.products = action.payload;
        } else if (action.payload.products) {
          state.products = action.payload.products;
          state.pagination.products = action.payload.pagination || state.pagination.products;
        }
      })
      .addCase(fetchSellerProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create seller product
      .addCase(createSellerProduct.fulfilled, (state, action) => {
        state.products.unshift(action.payload);
        state.pagination.products.total_items += 1;
        state.dashboard.totalProducts += 1;
      })
      // Update seller product
      .addCase(updateSellerProduct.fulfilled, (state, action) => {
        const index = state.products.findIndex(p => p.prod_id === action.payload.prod_id);
        if (index !== -1) {
          state.products[index] = action.payload;
        }
      })
      // Delete seller product
      .addCase(deleteSellerProduct.fulfilled, (state, action) => {
        state.products = state.products.filter(p => p.prod_id !== action.payload);
        state.pagination.products.total_items = Math.max(0, state.pagination.products.total_items - 1);
        state.dashboard.totalProducts = Math.max(0, state.dashboard.totalProducts - 1);
      })
      // Fetch seller orders
      .addCase(fetchSellerOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerOrders.fulfilled, (state, action) => {
        state.loading = false;
        if (Array.isArray(action.payload)) {
          state.orders = action.payload;
        } else if (action.payload.orders) {
          state.orders = action.payload.orders;
          state.pagination.orders = action.payload.pagination || state.pagination.orders;
        }
      })
      .addCase(fetchSellerOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update seller order status
      .addCase(updateSellerOrderStatus.fulfilled, (state, action) => {
        const index = state.orders.findIndex(o => o.order_id === action.payload.order_id);
        if (index !== -1) {
          state.orders[index].order_status = action.payload.order_status;
        }
      })
      // Fetch seller payouts
      .addCase(fetchSellerPayouts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerPayouts.fulfilled, (state, action) => {
        state.loading = false;
        if (Array.isArray(action.payload)) {
          state.payouts = action.payload;
        } else if (action.payload.payouts) {
          state.payouts = action.payload.payouts;
          state.pagination.payouts = action.payload.pagination || state.pagination.payouts;
        }
      })
      .addCase(fetchSellerPayouts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError } = sellerSlice.actions;
export default sellerSlice.reducer;