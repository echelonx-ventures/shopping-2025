// seller-portal/src/store/slices/authSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Async thunks for auth operations
export const sellerLogin = createAsyncThunk(
  'auth/sellerLogin',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_API_BASE_URL}/user/login`, {
        email,
        password
      });
      
      // Check if user has seller status
      if (response.data.user.user_type !== 'seller' && response.data.user.user_type !== 'admin') {
        return rejectWithValue('Access denied. Seller account required.');
      }
      
      // Also need to check if seller is verified
      // This requires an additional API call to check seller status
      const token = response.data.token;
      const sellerResponse = await axios.get(`${process.env.REACT_APP_API_BASE_URL}/admin/seller/profile`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!sellerResponse.data.verification_status || sellerResponse.data.verification_status !== 'verified') {
        return rejectWithValue('Seller account not verified. Contact admin for approval.');
      }
      
      // Store token in localStorage
      localStorage.setItem('sellerToken', response.data.token);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Login failed');
    }
  }
);

export const sellerLogout = createAsyncThunk(
  'auth/sellerLogout',
  async () => {
    localStorage.removeItem('sellerToken');
    return {};
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: localStorage.getItem('sellerToken'),
    isAuthenticated: false,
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
      // Seller login
      .addCase(sellerLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sellerLogin.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(sellerLogin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Seller logout
      .addCase(sellerLogout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
      });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;