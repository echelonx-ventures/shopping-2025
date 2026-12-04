import React, { useState } from 'react';
import {
  Paper, Table, TableBody, TableCell, TableHead, TableRow, Button, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Alert, IconButton, Tooltip, Box,
} from '@mui/material';
import { Add, Edit, VisibilityOff, Visibility } from '@mui/icons-material';
import { productApi } from '../../services/api';
import { PageHeader, LoadState, useAdminData, errorMessage, StatusChip } from './adminCommon';

function CategoryDialog({ open, category, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    setName(category?.name || '');
    setDescription(category?.description || '');
    setError('');
  }, [open, category]);

  const save = async () => {
    if (!name.trim()) return setError('Name is required');
    setSaving(true);
    try {
      const body = { name: name.trim(), description: description.trim() };
      if (category) await productApi.put(`/categories/${category.cat_id}`, body);
      else await productApi.post('/categories', body);
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Failed to save category'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{category ? 'Edit category' : 'Add category'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField label="Name" fullWidth required autoFocus value={name} onChange={(e) => setName(e.target.value)} sx={{ mb: 2 }} />
        <TextField label="Description" fullWidth multiline minRows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving}>{category ? 'Save' : 'Add category'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Categories() {
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const { data, loading, error, reload } = useAdminData(
    async () => (await productApi.get('/categories', { params: { include_inactive: true } })).data.categories, []);
  const rows = data || [];

  const toggle = async (c) => {
    try {
      if (c.is_active) await productApi.delete(`/categories/${c.cat_id}`);
      else await productApi.put(`/categories/${c.cat_id}`, { is_active: true });
      setNotice(`${c.name} is now ${c.is_active ? 'hidden from' : 'shown in'} the store.`);
      reload();
    } catch (err) {
      setNotice(errorMessage(err, 'Failed to update category'));
    }
  };

  return (
    <>
      <PageHeader title="Categories" subtitle="Group products so shoppers can browse them"
        action={<Button variant="contained" startIcon={<Add />} onClick={() => setEditing({})}>Add category</Button>} />
      {notice && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <LoadState loading={loading} error={error} onRetry={reload} empty={!loading && rows.length === 0}
        emptyText='No categories yet. Use "Add category" to create one.' />
      {rows.length > 0 && (
        <Paper>
          <Table size="small">
            <TableHead><TableRow><TableCell>Name</TableCell><TableCell align="right">Products</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.cat_id} hover>
                  <TableCell>{c.name}<Box sx={{ color: 'text.secondary', fontSize: 12 }}>{c.description || ''}</Box></TableCell>
                  <TableCell align="right">{c.product_count}</TableCell>
                  <TableCell><StatusChip status={c.is_active ? 'active' : 'inactive'} /></TableCell>
                  <TableCell align="right">
                    <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Edit fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title={c.is_active ? 'Hide from store' : 'Show in store'}>
                      <IconButton size="small" onClick={() => toggle(c)} aria-label={c.is_active ? `Hide ${c.name}` : `Show ${c.name}`}>
                        {c.is_active ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
      <CategoryDialog open={editing !== null} category={editing && editing.cat_id ? editing : null}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setNotice('Category saved.'); reload(); }} />
    </>
  );
}
