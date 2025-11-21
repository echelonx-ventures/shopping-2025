// store/store.js
import { configureStore } from '@reduxjs/toolkit';
import { combineReducers } from 'redux';
import authReducer from './slices/authSlice';
import analyticsReducer from './slices/analyticsSlice';
import salesReducer from './slices/salesSlice';

const rootReducer = combineReducers({
  auth: authReducer,
  analytics: analyticsReducer,
  sales: salesReducer,
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST'],
      },
    }),
});

export default store;