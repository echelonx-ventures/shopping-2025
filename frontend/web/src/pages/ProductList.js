// pages/ProductList.js
import React, { useEffect, useState, useCallback } from 'react';
import { Container, Grid, Typography, Card, CardMedia, CardContent, CardActions, Button, Box, Pagination, TextField, FormControl, InputLabel, Select, MenuItem, Chip, InputAdornment, Slider, Checkbox, Rating, ToggleButtonGroup, ToggleButton, List, ListItem, ListItemText, ListItemAvatar, Avatar, Divider, IconButton } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchProducts } from '../store/slices/productSlice';
import SearchIcon from '@mui/icons-material/Search';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import ViewListIcon from '@mui/icons-material/ViewList';
import { fixed } from '../utils/format';
// Simple debounce utility (inline, since lodash is not installed)
const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

const ProductList = () => {
  const dispatch = useDispatch();
  const { products, loading, error, pagination } = useSelector(state => state.products);

  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [order, setOrder] = useState('DESC');
  const [priceRange, setPriceRange] = useState([0, 10000]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [viewMode, setViewMode] = useState('grid');

  // Debounce search input
  const debouncedSearch = useCallback(
    debounce((value) => setSearch(value), 300),
    []
  );

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    debouncedSearch(value);
  };

  useEffect(() => {
    dispatch(fetchProducts({
      page,
      search,
      category_id: category,
      sort_by: sortBy,
      order,
      min_price: priceRange[0],
      max_price: priceRange[1],
      in_stock: inStockOnly,
    }));
  }, [dispatch, page, search, category, sortBy, order, priceRange, inStockOnly]);

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [search, category, sortBy, order, priceRange, inStockOnly]);

  const handleViewModeChange = (event, newViewMode) => {
    if (newViewMode !== null) {
      setViewMode(newViewMode);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Products
      </Typography>

      {/* Search & Filters */}
      <Box sx={{ mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          label="Search products..."
          value={searchTerm}
          onChange={handleSearchChange}
          variant="outlined"
          size="small"
          sx={{ flex: 1, minWidth: 200 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Category</InputLabel>
          <Select
            value={category}
            label="Category"
            onChange={(e) => setCategory(e.target.value)}
          >
            <MenuItem value="">All</MenuItem>
            <MenuItem value="1">Electronics</MenuItem>
            <MenuItem value="2">Computers</MenuItem>
            <MenuItem value="3">Smartphones</MenuItem>
            <MenuItem value="4">Cameras</MenuItem>
            <MenuItem value="5">Home &amp; Garden</MenuItem>
            <MenuItem value="6">Furniture</MenuItem>
            <MenuItem value="7">Kitchen</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Sort By</InputLabel>
          <Select
            value={sortBy}
            label="Sort By"
            onChange={(e) => setSortBy(e.target.value)}
          >
            <MenuItem value="created_at">Newest</MenuItem>
            <MenuItem value="price">Price</MenuItem>
            <MenuItem value="name">Name</MenuItem>
            <MenuItem value="rating">Rating</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>Order</InputLabel>
          <Select
            value={order}
            label="Order"
            onChange={(e) => setOrder(e.target.value)}
          >
            <MenuItem value="ASC">Ascending</MenuItem>
            <MenuItem value="DESC">Descending</MenuItem>
          </Select>
        </FormControl>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Checkbox
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            size="small"
          />
          <Typography variant="body2">In Stock Only</Typography>
        </Box>

        {/* Grid/List View Toggle */}
        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={handleViewModeChange}
          size="small"
          sx={{ ml: 'auto' }}
        >
          <ToggleButton value="grid" aria-label="grid view">
            <ViewModuleIcon />
          </ToggleButton>
          <ToggleButton value="list" aria-label="list view">
            <ViewListIcon />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Price Range Slider */}
      <Box sx={{ mb: 3, px: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="body2" fontWeight="bold">Price Range</Typography>
          <Typography variant="body2" color="text.secondary">
            ${priceRange[0]} - ${priceRange[1]}
          </Typography>
        </Box>
        <Slider
          value={priceRange}
          onChange={(_, val) => setPriceRange(val)}
          valueLabelDisplay="auto"
          valueLabelFormat={(val) => `$${val}`}
          min={0}
          max={10000}
          step={10}
          getAriaLabel={() => 'Price range'}
        />
      </Box>

      {/* Active Filters */}
      {(search || category || inStockOnly || priceRange[0] > 0 || priceRange[1] < 10000) && (
        <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {search && (
            <Chip label={`Search: "${search}"`} onDelete={() => { setSearch(''); setSearchTerm(''); }} size="small" />
          )}
          {category && (
            <Chip label="Category" onDelete={() => setCategory('')} size="small" />
          )}
          {inStockOnly && (
            <Chip label="In Stock Only" onDelete={() => setInStockOnly(false)} size="small" />
          )}
          {(priceRange[0] > 0 || priceRange[1] < 10000) && (
            <Chip label={`$${priceRange[0]} - $${priceRange[1]}`} onDelete={() => setPriceRange([0, 10000])} size="small" />
          )}
        </Box>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <Typography>Loading products...</Typography>
        </Box>
      ) : error ? (
        <Typography color="error">Error: {error}</Typography>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {products.length} product{products.length !== 1 ? 's' : ''} found
            {pagination && pagination.total_pages > 1 && ` — Page ${pagination.current_page} of ${pagination.total_pages}`}
          </Typography>

          {viewMode === 'grid' ? (
            /* Grid View */
            <Grid container spacing={3}>
              {products.map(product => (
                <Grid item xs={12} sm={6} md={4} lg={3} key={product.prod_id}>
                  <Card>
                    <CardMedia
                      component="img"
                      height="200"
                      image={product.primary_image || '/placeholder-product.svg'}
                      alt={product.name}
                    />
                    <CardContent>
                      <Typography gutterBottom variant="h6" component="div">
                        {product.name}
                      </Typography>
                      {product.rating > 0 && (
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                          <Rating value={product.rating} size="small" readOnly precision={0.5} />
                          <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                            ({product.review_count || 0})
                          </Typography>
                        </Box>
                      )}
                      <Typography variant="body2" color="text.secondary">
                        ${fixed(product.price)}
                        {product.sale_price && product.sale_price < product.price && (
                          <Typography component="span" color="error" sx={{ ml: 1, fontWeight: 'bold' }}>
                            Sale: ${fixed(product.sale_price)}
                          </Typography>
                        )}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {product.short_description?.substring(0, 60)}...
                      </Typography>
                    </CardContent>
                    <CardActions>
                      <Button
                        size="small"
                        component={Link}
                        to={`/products/${product.prod_id}`}
                      >
                        View Details
                      </Button>
                    </CardActions>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            /* List View */
            <List sx={{ width: '100%' }}>
              {products.map((product, index) => (
                <React.Fragment key={product.prod_id}>
                  {index > 0 && <Divider component="li" />}
                  <ListItem
                    alignItems="flex-start"
                    component={Link}
                    to={`/products/${product.prod_id}`}
                    sx={{
                      textDecoration: 'none',
                      color: 'inherit',
                      '&:hover': { backgroundColor: 'action.hover' },
                      py: 2,
                    }}
                  >
                    <ListItemAvatar sx={{ mr: 2 }}>
                      <Avatar
                        variant="rounded"
                        src={product.primary_image || '/placeholder-product.svg'}
                        alt={product.name}
                        sx={{ width: 120, height: 120 }}
                      />
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Typography variant="h6" component="div">
                          {product.name}
                        </Typography>
                      }
                      secondary={
                        <Box component="span">
                          {product.rating > 0 && (
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                              <Rating value={product.rating} size="small" readOnly precision={0.5} />
                              <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }} component="span">
                                ({product.review_count || 0})
                              </Typography>
                            </Box>
                          )}
                          <Typography variant="body2" color="text.secondary" component="span">
                            ${fixed(product.price)}
                            {product.sale_price && product.sale_price < product.price && (
                              <Typography component="span" color="error" sx={{ ml: 1, fontWeight: 'bold' }}>
                                Sale: ${fixed(product.sale_price)}
                              </Typography>
                            )}
                          </Typography>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            component="span"
                            sx={{ display: 'block', mt: 0.5 }}
                          >
                            {product.short_description?.substring(0, 120)}...
                          </Typography>
                          <Button
                            size="small"
                            variant="outlined"
                            sx={{ mt: 1 }}
                            onClick={(e) => {
                              e.preventDefault();
                              window.location.href = `/products/${product.prod_id}`;
                            }}
                          >
                            View Details
                          </Button>
                        </Box>
                      }
                    />
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          )}

          {/* Pagination */}
          {pagination && pagination.total_pages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
              <Pagination
                count={pagination.total_pages}
                page={pagination.current_page}
                onChange={handlePageChange}
                color="primary"
                showFirst
                showLast
              />
            </Box>
          )}

          {products.length === 0 && !loading && (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography variant="h6" color="text.secondary">
                No products found matching your filters
              </Typography>
              <Button
                onClick={() => { setSearch(''); setSearchTerm(''); setCategory(''); setPriceRange([0, 10000]); setInStockOnly(false); }}
                sx={{ mt: 2 }}
              >
                Clear All Filters
              </Button>
            </Box>
          )}
        </>
      )}
    </Container>
  );
};

export default ProductList;