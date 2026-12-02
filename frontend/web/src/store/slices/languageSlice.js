// store/slices/languageSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { languageApi } from '../../services/api';

const loadLanguageFromStorage = () => {
  try {
    const saved = localStorage.getItem('language');
    return saved ? JSON.parse(saved) : 'en';
  } catch (error) {
    return 'en';
  }
};

const saveLanguageToStorage = (language) => {
  try {
    localStorage.setItem('language', JSON.stringify(language));
  } catch (error) {
    console.error('Error saving language to storage:', error);
  }
};

// Async thunks for language operations
export const fetchLanguages = createAsyncThunk(
  'language/fetchLanguages',
  async (_, { rejectWithValue }) => {
    try {
      const response = await languageApi.get('/languages');
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch languages');
    }
  }
);

export const fetchTranslations = createAsyncThunk(
  'language/fetchTranslations',
  async (langCode, { rejectWithValue }) => {
    try {
      const response = await languageApi.get(`/translations/${langCode}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch translations');
    }
  }
);

export const fetchUITranslations = createAsyncThunk(
  'language/fetchUITranslations',
  async (langCode, { rejectWithValue }) => {
    try {
      const response = await languageApi.get(`/ui/${langCode}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch UI translations');
    }
  }
);

export const updateUserLanguage = createAsyncThunk(
  'language/updateUserLanguage',
  async (langCode, { rejectWithValue }) => {
    try {
      const response = await languageApi.put('/user-settings', { preferred_language: langCode });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update language preference');
    }
  }
);

const languageSlice = createSlice({
  name: 'language',
  initialState: {
    selectedLanguage: loadLanguageFromStorage(),
    languages: [],
    translations: {},
    uiTranslations: {},
    loading: false,
    error: null,
  },
  reducers: {
    setLanguage: (state, action) => {
      state.selectedLanguage = action.payload;
      saveLanguageToStorage(action.payload);
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch languages
      .addCase(fetchLanguages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLanguages.fulfilled, (state, action) => {
        state.loading = false;
        state.languages = action.payload;
      })
      .addCase(fetchLanguages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch translations
      .addCase(fetchTranslations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTranslations.fulfilled, (state, action) => {
        state.loading = false;
        state.translations = action.payload.translations || {};
      })
      .addCase(fetchTranslations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch UI translations
      .addCase(fetchUITranslations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUITranslations.fulfilled, (state, action) => {
        state.loading = false;
        state.uiTranslations = action.payload.component_translations || {};
      })
      .addCase(fetchUITranslations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update user language
      .addCase(updateUserLanguage.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUserLanguage.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedLanguage = action.payload.preferred_language;
        saveLanguageToStorage(action.payload.preferred_language);
      })
      .addCase(updateUserLanguage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setLanguage, clearError } = languageSlice.actions;
export default languageSlice.reducer;