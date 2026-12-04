import React, { useEffect, useState } from 'react';
import {
  Paper, Typography, Grid, TextField, Switch, FormControlLabel, Button, Alert, Box, InputAdornment, Divider,
} from '@mui/material';
import { configApi } from '../../services/api';
import { DEFAULT_STORE_SETTINGS, refreshStoreSettings } from '../../hooks/useStoreSettings';
import { PageHeader, LoadState, useAdminData, errorMessage } from './adminCommon';

// Only settings the storefront actually uses are editable here (see
// GET /api/config/public-settings and hooks/useStoreSettings.js).
const FIELDS = {
  site: [
    { key: 'name', label: 'Store name' },
    { key: 'company_name', label: 'Company name' },
    { key: 'description', label: 'Short description', multiline: true, full: true },
    { key: 'contact_email', label: 'Support email' },
    { key: 'contact_phone', label: 'Support phone', help: 'Leave empty to hide it' },
    { key: 'address', label: 'Address', full: true, help: 'Leave empty to hide it' },
  ],
  tax: [
    { key: 'enable_tax', label: 'Charge sales tax', type: 'bool' },
    { key: 'tax_rate', label: 'Tax rate', type: 'percent' },
  ],
  shipping: [
    { key: 'enable_free_shipping', label: 'Free shipping over a minimum order', type: 'bool' },
    { key: 'free_shipping_min_amount', label: 'Free shipping from', type: 'money' },
    { key: 'enable_flat_rate', label: 'Flat-rate shipping for other orders', type: 'bool' },
    { key: 'flat_rate_cost', label: 'Flat shipping cost', type: 'money' },
  ],
  payment: [
    { key: 'enable_cod', label: 'Offer cash on delivery', type: 'bool' },
    { key: 'cod_maximum_amount', label: 'Cash on delivery up to', type: 'money', help: '0 means no limit' },
  ],
  social_media: [
    { key: 'facebook_url', label: 'Facebook page' },
    { key: 'instagram_url', label: 'Instagram' },
    { key: 'twitter_url', label: 'X (Twitter)' },
    { key: 'youtube_url', label: 'YouTube' },
    { key: 'linkedin_url', label: 'LinkedIn' },
  ],
};

const SECTION_TITLES = {
  site: ['Store details', 'Shown in the footer and on the Contact page'],
  tax: ['Tax', 'Applied at checkout'],
  shipping: ['Shipping', 'Applied at checkout and described in the FAQ'],
  payment: ['Cash on delivery', 'Card and PayPal keys are set as server secrets, not here'],
  social_media: ['Social links', 'Icons in the footer; empty links are hidden'],
};

// GET /settings returns saved values as strings; convert using the default's type
const coerce = (value, fallback) => {
  if (value === undefined || value === null) return fallback;
  if (typeof fallback === 'boolean') return value === true || value === 'true' || value === '1';
  if (typeof fallback === 'number') {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return String(value);
};

function toForm(all) {
  const form = {};
  Object.entries(FIELDS).forEach(([section, fields]) => {
    form[section] = {};
    fields.forEach(({ key, type }) => {
      const v = coerce(all?.[section]?.[key], DEFAULT_STORE_SETTINGS[section][key]);
      form[section][key] = type === 'percent' ? String(+(Number(v) * 100).toFixed(4)) : (typeof v === 'number' ? String(v) : v);
    });
  });
  return form;
}

export default function StoreSettings() {
  const { data, loading, error, reload } = useAdminData(async () => (await configApi.get('/settings')).data, []);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  useEffect(() => { if (data) setForm(toForm(data)); }, [data]);

  const set = (section, key, value) => setForm((f) => ({ ...f, [section]: { ...f[section], [key]: value } }));

  const save = async () => {
    const settings = {};
    for (const [section, fields] of Object.entries(FIELDS)) {
      settings[section] = {};
      for (const { key, type, label } of fields) {
        const raw = form[section][key];
        if (type === 'bool') {
          settings[section][key] = !!raw;
        } else if (type === 'money' || type === 'percent') {
          const n = Number(raw);
          if (raw === '' || !Number.isFinite(n) || n < 0) {
            setNotice({ type: 'error', text: `${label} must be a number of 0 or more.` });
            return;
          }
          settings[section][key] = type === 'percent' ? n / 100 : n;
        } else {
          settings[section][key] = String(raw).trim();
        }
      }
    }
    if (settings.site.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.site.contact_email)) {
      setNotice({ type: 'error', text: 'Support email is not a valid email address.' });
      return;
    }
    setSaving(true);
    try {
      await configApi.put('/settings', { settings });
      await refreshStoreSettings();
      setNotice({ type: 'success', text: 'Settings saved. The store now uses them.' });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Failed to save settings') });
    } finally {
      setSaving(false);
    }
  };

  const field = (section, f) => {
    const value = form[section][f.key];
    if (f.type === 'bool') {
      return (
        <Grid item xs={12} key={f.key}>
          <FormControlLabel control={<Switch checked={!!value} onChange={(e) => set(section, f.key, e.target.checked)} />} label={f.label} />
        </Grid>
      );
    }
    const adornment = f.type === 'money'
      ? { startAdornment: <InputAdornment position="start">$</InputAdornment> }
      : f.type === 'percent' ? { endAdornment: <InputAdornment position="end">%</InputAdornment> } : undefined;
    return (
      <Grid item xs={12} md={f.full ? 12 : 6} key={f.key}>
        <TextField
          label={f.label} fullWidth value={value} helperText={f.help}
          multiline={!!f.multiline} minRows={f.multiline ? 2 : undefined}
          type={f.type === 'money' || f.type === 'percent' ? 'number' : 'text'}
          inputProps={f.type === 'money' || f.type === 'percent' ? { min: 0, step: '0.01' } : undefined}
          InputProps={adornment}
          onChange={(e) => set(section, f.key, e.target.value)}
        />
      </Grid>
    );
  };

  return (
    <>
      <PageHeader title="Store settings" subtitle="These settings take effect on the store as soon as you save" />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <LoadState loading={loading && !form} error={error} onRetry={reload} />
      {form && (
        <>
          {Object.entries(FIELDS).map(([section, fields]) => (
            <Paper key={section} sx={{ p: 3, mb: 2 }}>
              <Typography variant="h6">{SECTION_TITLES[section][0]}</Typography>
              <Typography variant="body2" color="text.secondary">{SECTION_TITLES[section][1]}</Typography>
              <Divider sx={{ my: 2 }} />
              <Grid container spacing={2}>{fields.map((f) => field(section, f))}</Grid>
            </Paper>
          ))}
          <Box sx={{ position: 'sticky', bottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="contained" size="large" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
          </Box>
        </>
      )}
    </>
  );
}
