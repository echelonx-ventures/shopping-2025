// store/slices/currencySlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { currencyApi } from '../../services/api';

const loadCurrencyFromStorage = () => {
  try {
    const saved = localStorage.getItem('currency');
    return saved ? JSON.parse(saved) : 'USD';
  } catch (error) {
    return 'USD';
  }
};

const saveCurrencyToStorage = (currency) => {
  try {
    localStorage.setItem('currency', JSON.stringify(currency));
  } catch (error) {
    console.error('Error saving currency to storage:', error);
  }
};

// Async thunks for currency operations
export const fetchCurrencies = createAsyncThunk(
  'currency/fetchCurrencies',
  async (_, { rejectWithValue }) => {
    try {
      const response = await currencyApi.get('/currencies');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch currencies');
    }
  }
);

export const convertCurrency = createAsyncThunk(
  'currency/convertCurrency',
  async ({ from, to, amount }, { rejectWithValue }) => {
    try {
      const response = await currencyApi.post('/convert', { from, to, amount });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to convert currency');
    }
  }
);

export const fetchExchangeRates = createAsyncThunk(
  'currency/fetchExchangeRates',
  async (base = 'USD', { rejectWithValue }) => {
    try {
      const response = await currencyApi.get(`/rates/${base}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch exchange rates');
    }
  }
);

const currencySlice = createSlice({
  name: 'currency',
  initialState: {
    selectedCurrency: loadCurrencyFromStorage(),
    currencies: [],
    exchangeRates: {},
    loading: false,
    error: null,
  },
  reducers: {
    setCurrency: (state, action) => {
      state.selectedCurrency = action.payload;
      saveCurrencyToStorage(action.payload);
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch currencies
      .addCase(fetchCurrencies.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCurrencies.fulfilled, (state, action) => {
        state.loading = false;
        state.currencies = action.payload;
      })
      .addCase(fetchCurrencies.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Convert currency
      .addCase(convertCurrency.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(convertCurrency.fulfilled, (state, action) => {
        state.loading = false;
        state.exchangeRates = { ...state.exchangeRates, ...action.payload.rates };
      })
      .addCase(convertCurrency.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch exchange rates
      .addCase(fetchExchangeRates.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchExchangeRates.fulfilled, (state, action) => {
        state.loading = false;
        state.exchangeRates = action.payload.rates || action.payload;
      })
      .addCase(fetchExchangeRates.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setCurrency, clearError } = currencySlice.actions;
export default currencySlice.reducer;