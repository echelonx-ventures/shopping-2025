import React, { useMemo, useState } from 'react';
import {
  Box, Paper, Typography, List, ListItemButton, ListItemText, Chip, Button, Grid, Card, CardContent,
  CardActions, Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem, Switch,
  FormControlLabel, Alert, Link, InputAdornment, IconButton, Tooltip,
} from '@mui/material';
import { Add, ContentCopy, Visibility, VisibilityOff } from '@mui/icons-material';
import { configApi } from '../../services/api';
import { refreshStoreSettings } from '../../hooks/useStoreSettings';
import { PageHeader, LoadState, useAdminData, errorMessage, ConfirmDialog } from './adminCommon';

const isSecret = (field) => field.type === 'secret' || field.type === 'secret_textarea';

function SecretInput({ field, value, onChange, saved, onClear, cleared }) {
  const [show, setShow] = useState(false);
  const savedText = saved?.set
    ? (saved.unreadable ? 'Saved, but unreadable (encryption key changed); enter it again' : `Saved${saved.hint ? `, ending in …${saved.hint}` : ''}. Leave blank to keep it.`)
    : field.help;
  return (
    <TextField
      label={field.label} fullWidth required={field.required && !saved?.set}
      type={show || field.type === 'secret_textarea' ? 'text' : 'password'}
      multiline={field.type === 'secret_textarea'} minRows={field.type === 'secret_textarea' ? 4 : undefined}
      value={value} onChange={(e) => onChange(e.target.value)} autoComplete="new-password"
      placeholder={saved?.set && !cleared ? '••••••••' : field.placeholder}
      helperText={cleared ? 'Will be removed when you save' : savedText}
      InputProps={field.type === 'secret' ? {
        endAdornment: (
          <InputAdornment position="end">
            <IconButton size="small" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide value' : 'Show value'}>
              {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
            </IconButton>
            {saved?.set && !field.required && !cleared && (
              <Button size="small" onClick={onClear}>Remove</Button>
            )}
          </InputAdornment>
        ),
      } : undefined}
    />
  );
}

function ProviderDialog({ open, category, provider, current, onClose, onSaved }) {
  const [values, setValues] = useState({});
  const [cleared, setCleared] = useState({});
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!open || !provider) return;
    const initial = {};
    provider.fields.forEach((f) => {
      if (isSecret(f)) initial[f.key] = '';
      else initial[f.key] = current?.values?.[f.key] ?? f.default ?? (f.type === 'boolean' ? false : '');
    });
    setValues(initial);
    setCleared({});
    setEnabled(current ? current.enabled : true);
    setError('');
  }, [open, provider, current]);

  if (!provider) return null;
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
  const callbackUrl = provider.callbackPath ? `${window.location.origin}${provider.callbackPath}` : null;

  const save = async () => {
    setSaving(true);
    setError('');
    const body = {};
    provider.fields.forEach((f) => {
      if (isSecret(f)) {
        if (cleared[f.key]) body[f.key] = null;
        else if (values[f.key]) body[f.key] = values[f.key];
      } else {
        body[f.key] = values[f.key];
      }
    });
    try {
      await configApi.put(`/integrations/${category.id}/${provider.id}`, { values: body, enabled });
      await refreshStoreSettings();
      onSaved(`${provider.name} saved${enabled ? ' and turned on' : ''}.`);
    } catch (err) {
      setError(errorMessage(err, 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{provider.name}</DialogTitle>
      <DialogContent dividers>
        {provider.description && <Typography color="text.secondary" paragraph>{provider.description}</Typography>}
        {!provider.ready && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            You can save {provider.name}’s settings now, but the store doesn’t use {provider.name} yet.
          </Alert>
        )}
        {provider.docs && (
          <Typography variant="body2" paragraph>
            Get these values from <Link href={provider.docs} target="_blank" rel="noopener noreferrer">{new URL(provider.docs).hostname}</Link>.
          </Typography>
        )}
        {callbackUrl && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Register this redirect (callback) URL with {provider.name}:
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, wordBreak: 'break-all' }}>
              <code>{callbackUrl}</code>
              <Tooltip title="Copy"><IconButton size="small" onClick={() => navigator.clipboard?.writeText(callbackUrl)} aria-label="Copy callback URL"><ContentCopy fontSize="inherit" /></IconButton></Tooltip>
            </Box>
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {provider.fields.length === 0 && <Typography color="text.secondary">No settings needed.</Typography>}
        <Grid container spacing={2}>
          {provider.fields.map((f) => (
            <Grid item xs={12} key={f.key}>
              {isSecret(f) ? (
                <SecretInput field={f} value={values[f.key] || ''} onChange={(v) => { set(f.key, v); setCleared((c) => ({ ...c, [f.key]: false })); }}
                  saved={current?.secrets?.[f.key]} cleared={!!cleared[f.key]} onClear={() => setCleared((c) => ({ ...c, [f.key]: true }))} />
              ) : f.type === 'boolean' ? (
                <FormControlLabel control={<Switch checked={!!values[f.key]} onChange={(e) => set(f.key, e.target.checked)} />} label={f.label} />
              ) : f.type === 'select' ? (
                <TextField select label={f.label} fullWidth required={f.required} value={values[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} helperText={f.help}>
                  {f.options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </TextField>
              ) : (
                <TextField label={f.label} fullWidth required={f.required} value={values[f.key] ?? ''}
                  onChange={(e) => set(f.key, e.target.value)} helperText={f.help} placeholder={f.placeholder}
                  type={f.type === 'number' ? 'number' : f.type === 'email' ? 'email' : 'text'}
                  multiline={f.type === 'textarea'} minRows={f.type === 'textarea' ? 3 : undefined} />
              )}
            </Grid>
          ))}
        </Grid>
        <FormControlLabel sx={{ mt: 2 }} control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />}
          label={category.mode === 'single' ? `Use ${provider.name} (replaces the current ${category.name.toLowerCase()} provider)` : `Turn on ${provider.name}`} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Integrations() {
  const catalog = useAdminData(async () => (await configApi.get('/integrations/catalog')).data.categories, []);
  const configured = useAdminData(async () => (await configApi.get('/integrations')).data.integrations, []);
  const [categoryId, setCategoryId] = useState('payment');
  const [editing, setEditing] = useState(null); // provider definition
  const [adding, setAdding] = useState('');
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const categories = catalog.data || [];
  const category = categories.find((c) => c.id === categoryId) || categories[0];
  const rows = useMemo(() => (configured.data || []).filter((r) => category && r.category === category.id), [configured.data, category]);
  const activeCount = (id) => (configured.data || []).filter((r) => r.category === id && r.enabled).length;

  const act = async (fn, success) => {
    try {
      await fn();
      await refreshStoreSettings();
      setNotice({ type: 'success', text: success });
      configured.reload();
    } catch (err) {
      setNotice({ type: 'error', text: errorMessage(err, 'Something went wrong') });
    }
  };

  if (catalog.loading || catalog.error) {
    return (<><PageHeader title="Integrations" /><LoadState loading={catalog.loading} error={catalog.error} onRetry={catalog.reload} /></>);
  }

  const providerDef = (id) => category.providers.find((p) => p.id === id);
  const unconfigured = category.providers.filter((p) => !rows.some((r) => r.provider === p.id));

  return (
    <>
      <PageHeader title="Integrations" subtitle="Connect payment, login, email, SMS, shipping, AI, storage and search providers. Keys are encrypted and never shown again after saving." />
      {notice.text && <Alert severity={notice.type} sx={{ mb: 2 }} onClose={() => setNotice({ type: 'info', text: '' })}>{notice.text}</Alert>}
      <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>
        <Paper sx={{ width: { md: 220 }, flexShrink: 0, alignSelf: 'flex-start' }}>
          <List dense aria-label="Integration categories">
            {categories.map((c) => (
              <ListItemButton key={c.id} selected={c.id === category.id} onClick={() => { setCategoryId(c.id); setAdding(''); }}>
                <ListItemText primary={c.name} />
                {activeCount(c.id) > 0 && <Chip size="small" color="success" label={activeCount(c.id)} />}
              </ListItemButton>
            ))}
          </List>
        </Paper>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6">{category.name}</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {category.description} {category.mode === 'single' ? 'One provider is used at a time.' : 'You can turn on several.'}
          </Typography>

          <LoadState loading={configured.loading && !configured.data} error={configured.error} onRetry={configured.reload}
            empty={!configured.loading && rows.length === 0} emptyText={`No ${category.name.toLowerCase()} provider set up yet.`} />

          <Grid container spacing={2} sx={{ mb: 2 }}>
            {rows.map((r) => {
              const def = providerDef(r.provider);
              if (!def) return null;
              return (
                <Grid item xs={12} sm={6} key={r.provider}>
                  <Card variant="outlined">
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                        <Typography fontWeight={600}>{def.name}</Typography>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          {r.is_default && category.mode === 'multiple' && <Chip size="small" label="Default" color="primary" variant="outlined" />}
                          <Chip size="small" label={r.enabled ? 'On' : 'Off'} color={r.enabled ? 'success' : 'default'} />
                        </Box>
                      </Box>
                      {r.missing.length > 0 && <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>Needs: {r.missing.join(', ')}</Typography>}
                      {!def.ready && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Saved, but the store doesn’t use {def.name} yet. It will once support for it is added.
                        </Typography>
                      )}
                    </CardContent>
                    <CardActions>
                      <Button size="small" onClick={() => setEditing(def)}>Settings</Button>
                      <Button size="small" onClick={() => act(
                        () => configApi.put(`/integrations/${category.id}/${r.provider}`, { enabled: !r.enabled }),
                        `${def.name} turned ${r.enabled ? 'off' : 'on'}.`,
                      )}>{r.enabled ? 'Turn off' : 'Turn on'}</Button>
                      {category.mode === 'multiple' && r.enabled && !r.is_default && (
                        <Button size="small" onClick={() => act(() => configApi.post(`/integrations/${category.id}/${r.provider}/default`), `${def.name} is now the default.`)}>Make default</Button>
                      )}
                      <Button size="small" color="error" onClick={() => setRemoving(def)}>Remove</Button>
                    </CardActions>
                  </Card>
                </Grid>
              );
            })}
          </Grid>

          {unconfigured.length > 0 && (
            <Paper variant="outlined" sx={{ p: 2, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <TextField select size="small" label="Add a provider" value={adding} onChange={(e) => setAdding(e.target.value)} sx={{ minWidth: 260 }}>
                {unconfigured.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}{p.ready ? '' : ' (coming soon)'}</MenuItem>)}
              </TextField>
              <Button variant="contained" startIcon={<Add />} disabled={!adding} onClick={() => setEditing(providerDef(adding))}>Set up</Button>
            </Paper>
          )}
        </Box>
      </Box>

      <ProviderDialog
        open={!!editing} category={category} provider={editing}
        current={editing ? rows.find((r) => r.provider === editing.id) : null}
        onClose={() => setEditing(null)}
        onSaved={(text) => { setEditing(null); setAdding(''); setNotice({ type: 'success', text }); configured.reload(); }}
      />
      <ConfirmDialog
        open={!!removing} title={removing ? `Remove ${removing.name}?` : ''} danger confirmLabel="Remove"
        text="Its saved settings and keys are deleted. You can set it up again later."
        onConfirm={() => act(() => configApi.delete(`/integrations/${category.id}/${removing.id}`), `${removing.name} removed.`).then(() => setRemoving(null))}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
