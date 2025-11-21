// store/slices/authSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Async thunks for auth operations
export const supportLogin = createAsyncThunk(
  'auth/supportLogin',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_API_BASE_URL}/user/login`, {
        email,
        password
      });
      
      // Check if user is support agent or admin
      if (!['admin', 'support'].includes(response.data.user.user_type)) {
        return rejectWithValue('Access denied. Support privileges required.');
      }
      
      // Store token in localStorage
      localStorage.setItem('supportToken', response.data.token);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Login failed');
    }
  }
);

export const supportLogout = createAsyncThunk(
  'auth/supportLogout',
  async () => {
    localStorage.removeItem('supportToken');
    return {};
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: localStorage.getItem('supportToken'),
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
      // Support login
      .addCase(supportLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(supportLogin.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(supportLogin.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Support logout
      .addCase(supportLogout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
      });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;