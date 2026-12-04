import React, { useState } from 'react';
import {
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination,
  Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions, Grid, MenuItem,
  FormControlLabel, Switch, IconButton, Tooltip, Alert, Avatar, Box, InputAdornment,
} from '@mui/material';
import { Add, Edit, Delete, Search } from '@mui/icons-material';
import { productApi } from '../../services/api';
import {
  PageHeader, LoadState, useAdminData, errorMessage, formatMoney, ConfirmDialog, StatusChip,
} from './adminCommon';

const EMPTY = {
  name: '', description: '', price: '', sale_price: '', sku: '', stock_quantity: '0',
  brand: '', category_id: '', image_url: '', is_featured: false, is_active: true,
};

function ProductDialog({ open, product, categories, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    setError('');
    setForm(product ? {
      name: product.name || '',
      description: product.description || '',
      price: product.price ?? '',
      sale_price: product.sale_price ?? '',
      sku: product.sku || '',
      stock_quantity: String(product.stock_quantity ?? 0),
      brand: product.brand || '',
      category_id: product.category_id || '',
      image_url: product.primary_image || '',
      is_featured: !!Number(product.is_featured),
      is_active: !!Number(product.is_active ?? 1),
    } : EMPTY);
  }, [open, product]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    if (!form.name.trim()) return setError('Name is required');
    if (!(Number(form.price) > 0)) return setError('Price must be greater than 0');
    if (form.sale_price !== '' && !(Number(form.sale_price) > 0)) return setError('Sale price must be greater than 0, or left empty');
    setSaving(true);
    setError('');
    const body = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      sale_price: form.sale_price === '' ? undefined : Number(form.sale_price),
      sku: form.sku.trim() || undefined,
      stock_quantity: parseInt(form.stock_quantity, 10) || 0,
      brand: form.brand.trim() || undefined,
      category_id: form.category_id || undefined,
      image_url: form.image_url.trim(),
      is_featured: form.is_featured,
    };
    try {
      if (product) {
        await productApi.put(`/${product.prod_id}`, { ...body, is_active: form.is_active });
      } else {
        await productApi.post('/', body);
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>{product ? 'Edit product' : 'Add product'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2}>
          <Grid item xs={12} md={8}><TextField label="Name" fullWidth required value={form.name} onChange={set('name')} /></Grid>
          <Grid item xs={12} md={4}><TextField label="SKU" fullWidth value={form.sku} onChange={set('sku')} /></Grid>
          <Grid item xs={12}><TextField label="Description" fullWidth multiline minRows={3} value={form.description} onChange={set('description')} /></Grid>
          <Grid item xs={6} md={3}>
            <TextField label="Price" type="number" fullWidth required value={form.price} onChange={set('price')}
              InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} inputProps={{ min: 0, step: '0.01' }} />
          </Grid>
          <Grid item xs={6} md={3}>
            <TextField label="Sale price" type="number" fullWidth value={form.sale_price} onChange={set('sale_price')}
              InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} inputProps={{ min: 0, step: '0.01' }} />
          </Grid>
          <Grid item xs={6} md={3}><TextField label="Stock" type="number" fullWidth value={form.stock_quantity} onChange={set('stock_quantity')} inputProps={{ min: 0 }} /></Grid>
          <Grid item xs={6} md={3}><TextField label="Brand" fullWidth value={form.brand} onChange={set('brand')} /></Grid>
          <Grid item xs={12} md={6}>
            <TextField select label="Category" fullWidth value={form.category_id} onChange={set('category_id')}
              helperText={categories.length === 0 ? 'No categories yet — add them under Categories' : ' '}>
              <MenuItem value="">No category</MenuItem>
              {categories.map((c) => <MenuItem key={c.cat_id} value={c.cat_id}>{c.name}{c.is_active ? '' : ' (inactive)'}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} md={6}>
            <TextField label="Image URL" fullWidth value={form.image_url} onChange={set('image_url')} placeholder="https://…/photo.jpg" helperText="Link to the product photo" />
          </Grid>
          <Grid item xs={12}>
            <FormControlLabel control={<Switch checked={form.is_featured} onChange={set('is_featured')} />} label="Featured on the home page" />
            {product && <FormControlLabel control={<Switch checked={form.is_active} onChange={set('is_active')} />} label="Visible in the store" />}
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving}>{product ? 'Save changes' : 'Add product'}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Products() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null closed, {} new, product edit
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState('');

  const products = useAdminData(async () => (await productApi.get('/', {
    params: { include_inactive: true, page: page + 1, limit: 20, search: query || undefined },
  })).data, [page, query]);
  const categories = useAdminData(async () => (await productApi.get('/categories', { params: { include_inactive: true } })).data.categories, []);

  const rows = products.data?.products || [];
  const total = Number(products.data?.pagination?.total_items || 0);

  const remove = async () => {
    try {
      await productApi.delete(`/${deleting.prod_id}`);
      setNotice(`Deleted "${deleting.name}".`);
      setDeleting(null);
      products.reload();
    } catch (err) {
      setNotice(errorMessage(err, 'Failed to delete product'));
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${total} product${total === 1 ? '' : 's'}`}
        action={<Button variant="contained" startIcon={<Add />} onClick={() => setEditing({})}>Add product</Button>}
      />
      {notice && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); setPage(0); setQuery(search.trim()); }} sx={{ mb: 2 }}>
        <TextField size="small" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
      </Box>
      <LoadState loading={products.loading} error={products.error} onRetry={products.reload}
        empty={!products.loading && rows.length === 0} emptyText={query ? 'No products match your search.' : 'No products yet. Use "Add product" to create your first one.'} />
      {rows.length > 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell><TableCell>Category</TableCell><TableCell align="right">Price</TableCell>
                  <TableCell align="right">Stock</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.prod_id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar variant="rounded" src={p.primary_image || '/placeholder-product.svg'} alt="" />
                        <Box>
                          {p.name}
                          {!!Number(p.is_featured) && <Box component="span" sx={{ ml: 1, color: 'warning.main', fontSize: 12 }}>★ Featured</Box>}
                          <Box sx={{ color: 'text.secondary', fontSize: 12 }}>{p.sku || '—'}</Box>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>{p.category_name || '—'}</TableCell>
                    <TableCell align="right">
                      {p.sale_price ? <><s>{formatMoney(p.price)}</s> {formatMoney(p.sale_price)}</> : formatMoney(p.price)}
                    </TableCell>
                    <TableCell align="right">{p.stock_quantity}</TableCell>
                    <TableCell><StatusChip status={Number(p.is_active) ? 'active' : 'inactive'} /></TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Edit fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Delete"><IconButton size="small" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}><Delete fontSize="small" /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={total} page={page} rowsPerPage={20} rowsPerPageOptions={[20]} onPageChange={(e, p) => setPage(p)} />
        </Paper>
      )}
      <ProductDialog
        open={editing !== null}
        product={editing && editing.prod_id ? editing : null}
        categories={categories.data || []}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); setNotice('Product saved.'); products.reload(); }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete product?"
        text={deleting ? `"${deleting.name}" will be removed from the store and the admin list.` : ''}
        confirmLabel="Delete" danger
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
