// seller-portal/src/store/slices/productSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// Async thunks for product operations
export const fetchSellerProducts = createAsyncThunk(
  'products/fetchSellerProducts',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await axios.get(`${process.env.REACT_APP_API_BASE_URL}/admin/seller/products`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch products');
    }
  }
);

export const createSellerProduct = createAsyncThunk(
  'products/createSellerProduct',
  async (productData, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await axios.post(
        `${process.env.REACT_APP_API_BASE_URL}/admin/seller/products`, 
        productData,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create product');
    }
  }
);

export const updateSellerProduct = createAsyncThunk(
  'products/updateSellerProduct',
  async ({ prodId, productData }, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await axios.put(
        `${process.env.REACT_APP_API_BASE_URL}/product/${prodId}`, 
        productData,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update product');
    }
  }
);

export const deleteSellerProduct = createAsyncThunk(
  'products/deleteSellerProduct',
  async (prodId, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await axios.delete(`${process.env.REACT_APP_API_BASE_URL}/product/${prodId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      return { prodId, ...response.data };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete product');
    }
  }
);

const productSlice = createSlice({
  name: 'products',
  initialState: {
    products: [],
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
      // Fetch seller products
      .addCase(fetchSellerProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSellerProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload;
      })
      .addCase(fetchSellerProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create product
      .addCase(createSellerProduct.fulfilled, (state, action) => {
        state.products.push(action.payload);
      })
      .addCase(createSellerProduct.rejected, (state, action) => {
        state.error = action.payload;
      })
      // Update product
      .addCase(updateSellerProduct.fulfilled, (state, action) => {
        const index = state.products.findIndex(product => product.prod_id === action.payload.prod_id);
        if (index !== -1) {
          state.products[index] = action.payload;
        }
      })
      .addCase(updateSellerProduct.rejected, (state, action) => {
        state.error = action.payload;
      })
      // Delete product
      .addCase(deleteSellerProduct.fulfilled, (state, action) => {
        state.products = state.products.filter(product => product.prod_id !== action.payload.prodId);
      })
      .addCase(deleteSellerProduct.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export const { clearError } = productSlice.actions;
export default productSlice.reducer;