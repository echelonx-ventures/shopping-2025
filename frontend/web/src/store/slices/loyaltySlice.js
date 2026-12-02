// store/slices/loyaltySlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { loyaltyApi } from '../../services/api';

// Async thunks for loyalty operations
export const fetchLoyaltyStatus = createAsyncThunk(
  'loyalty/fetchLoyaltyStatus',
  async (_, { rejectWithValue }) => {
    try {
      const response = await loyaltyApi.get('/status/me');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch loyalty status');
    }
  }
);

export const fetchRewards = createAsyncThunk(
  'loyalty/fetchRewards',
  async (_, { rejectWithValue }) => {
    try {
      const response = await loyaltyApi.get('/rewards');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch rewards');
    }
  }
);

export const redeemReward = createAsyncThunk(
  'loyalty/redeemReward',
  async (rewardId, { rejectWithValue }) => {
    try {
      const response = await loyaltyApi.post(`/rewards/${rewardId}/redeem`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to redeem reward');
    }
  }
);

export const fetchTransactions = createAsyncThunk(
  'loyalty/fetchTransactions',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await loyaltyApi.get('/transactions', { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch transactions');
    }
  }
);

const loyaltySlice = createSlice({
  name: 'loyalty',
  initialState: {
    status: {
      tier: 'Bronze',
      points: 0,
      points_to_next_tier: 0,
      lifetime_points: 0
    },
    rewards: [],
    transactions: [],
    loading: false,
    error: null,
    pagination: {
      current_page: 1,
      total_pages: 1,
      total_items: 0,
      items_per_page: 10
    }
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch loyalty status
      .addCase(fetchLoyaltyStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLoyaltyStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.status = action.payload;
      })
      .addCase(fetchLoyaltyStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch rewards
      .addCase(fetchRewards.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRewards.fulfilled, (state, action) => {
        state.loading = false;
        state.rewards = action.payload;
      })
      .addCase(fetchRewards.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Redeem reward
      .addCase(redeemReward.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(redeemReward.fulfilled, (state, action) => {
        state.loading = false;
        state.status.points = action.payload.points_remaining;
        state.status.tier = action.payload.tier;
        const reward = state.rewards.find(r => r.reward_id === action.payload.redeemed_reward_id);
        if (reward) {
          reward.redeemed = true;
        }
      })
      .addCase(redeemReward.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch transactions
      .addCase(fetchTransactions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTransactions.fulfilled, (state, action) => {
        state.loading = false;
        state.transactions = action.payload.transactions || action.payload;
        state.pagination = action.payload.pagination || state.pagination;
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError } = loyaltySlice.actions;
export default loyaltySlice.reducer;