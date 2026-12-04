// components/Navbar.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AppBar, Toolbar, Typography, Button, IconButton, Badge, Box, Menu, MenuItem,
  Avatar, TextField, InputAdornment, Paper, List, ListItem, ListItemText, ListItemAvatar,
  Chip, Select, FormControl, Drawer, ListItemButton, ListItemIcon, Divider,
  useMediaQuery, useTheme
} from '@mui/material';
import {
  ShoppingCart, AccountCircle, Search as SearchIcon, Favorite,
  Loyalty as LoyaltyIcon, Menu as MenuIcon, Home, Info,
  ShoppingBag, Person, ExitToApp, BorderColor, AdminPanelSettings,
} from '@mui/icons-material';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../store/slices/authSlice';
import { productApi, loyaltyApi } from '../services/api';
import { fixed, effectivePrice } from '../utils/format';

// Simple debounce utility (inline, since lodash is not installed)
const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

const currencies = [
  { code: 'USD', label: '$ USD', symbol: '$' },
  { code: 'EUR', label: '€ EUR', symbol: '€' },
  { code: 'GBP', label: '£ GBP', symbol: '£' },
  { code: 'INR', label: '₹ INR', symbol: '₹' },
  { code: 'JPY', label: '¥ JPY', symbol: '¥' },
  { code: 'AUD', label: 'A$ AUD', symbol: 'A$' },
  { code: 'CAD', label: 'C$ CAD', symbol: 'C$' },
];

const languages = [
  { code: 'en', label: '🇺🇸 English' },
  { code: 'es', label: '🇪🇸 Spanish' },
  { code: 'fr', label: '🇫🇷 French' },
  { code: 'de', label: '🇩🇪 German' },
  { code: 'zh', label: '🇨🇳 Chinese' },
  { code: 'ja', label: '🇯🇵 Japanese' },
];

const Navbar = () => {
  const [anchorEl, setAnchorEl] = useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const { user, isAuthenticated } = useSelector(state => state.auth);
  const { cartItems } = useSelector(state => state.cart);

  const totalItems = cartItems.reduce((total, item) => total + item.quantity, 0);

  // Wishlist count from localStorage
  const [wishlistCount, setWishlistCount] = useState(0);
  useEffect(() => {
    const updateWishlist = () => {
      try {
        const wishlists = JSON.parse(localStorage.getItem('wishlists') || '[]');
        setWishlistCount(Array.isArray(wishlists) ? wishlists.length : 0);
      } catch {
        setWishlistCount(0);
      }
    };
    updateWishlist();
    window.addEventListener('storage', updateWishlist);
    return () => window.removeEventListener('storage', updateWishlist);
  }, []);

  // Loyalty points
  const [loyaltyPoints, setLoyaltyPoints] = useState(null);
  useEffect(() => {
    if (isAuthenticated) {
      loyaltyApi.get('/user-points')
        .then(res => {
          if (res.data && res.data.points !== undefined) {
            setLoyaltyPoints(res.data.points);
          }
        })
        .catch(() => {
          // Gracefully fail — no points shown
        });
    }
  }, [isAuthenticated]);

  // Currency selector
  const [currency, setCurrency] = useState(() => {
    return localStorage.getItem('preferred_currency') || 'USD';
  });
  const handleCurrencyChange = (e) => {
    const val = e.target.value;
    setCurrency(val);
    localStorage.setItem('preferred_currency', val);
  };

  // Language selector
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('preferred_language') || 'en';
  });
  const handleLanguageChange = (e) => {
    const val = e.target.value;
    setLanguage(val);
    localStorage.setItem('preferred_language', val);
  };

  // Search dropdown
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const searchRef = useRef(null);
  const debouncedSearch = useCallback(
    debounce(async (value) => {
      if (!value.trim()) {
        setSearchResults([]);
        setSearchOpen(false);
        return;
      }
      try {
        const res = await productApi.get('/', { params: { search: value, page: 1, items_per_page: 5 } });
        const data = res.data.products || res.data?.products || [];
        setSearchResults(data);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 300),
    []
  );
  const handleSearchInput = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    debouncedSearch(value);
  };
  const handleSearchBlur = () => {
    // Delay to allow click on result
    setTimeout(() => setSearchOpen(false), 200);
  };

  // Mobile drawer
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const toggleDrawer = (open) => () => setMobileDrawerOpen(open);

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    dispatch(logoutUser());
    handleMenuClose();
    navigate('/');
  };

  const currentCurrency = currencies.find(c => c.code === currency) || currencies[0];
  const currentLang = languages.find(l => l.code === language) || languages[0];

  // Common nav links
  const navLinks = (
    <>
      <Button color="inherit" component={Link} to="/" startIcon={<Home />}>
        Home
      </Button>
      <Button color="inherit" component={Link} to="/products" startIcon={<ShoppingBag />}>
        Products
      </Button>
      <Button color="inherit" component={Link} to="/about" startIcon={<Info />}>
        About
      </Button>
      {/* Orders, Loyalty, Profile and Admin are in the account menu and the
          wishlist has its own icon; repeating them here overflowed the bar
          on screens narrower than ~1400px. */}
    </>
  );

  return (
    <AppBar position="sticky" sx={{ marginBottom: 2 }}>
      <Toolbar sx={{ gap: 1 }}>
        {/* Mobile hamburger */}
        {isMobile && (
          <IconButton color="inherit" edge="start" onClick={toggleDrawer(true)}>
            <MenuIcon />
          </IconButton>
        )}

        {/* Logo / Brand */}
        <Typography
          variant="h6"
          component={Link}
          to="/"
          sx={{
            textDecoration: 'none',
            color: 'inherit',
            whiteSpace: 'nowrap',
            mr: 2,
          }}
        >
          AI E-Commerce
        </Typography>

        {/* Desktop nav links */}
        {!isMobile && (
          <Box sx={{ display: 'flex', gap: 0.5, flex: 1 }}>
            {navLinks}
          </Box>
        )}

        {/* Search dropdown */}
        <Box sx={{ position: 'relative', display: { xs: 'none', sm: 'block' } }} ref={searchRef}>
          <TextField
            size="small"
            placeholder="Search products..."
            value={searchTerm}
            onChange={handleSearchInput}
            onFocus={() => { if (searchResults.length > 0) setSearchOpen(true); }}
            onBlur={handleSearchBlur}
            sx={{
              backgroundColor: 'rgba(255,255,255,0.15)',
              borderRadius: 1,
              '& .MuiOutlinedInput-root': { color: 'white' },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
              '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.3)' },
              minWidth: 180,
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'rgba(255,255,255,0.7)' }} />
                </InputAdornment>
              ),
            }}
          />
          {searchOpen && searchResults.length > 0 && (
            <Paper
              sx={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                mt: 0.5,
                zIndex: 1300,
                maxHeight: 400,
                overflow: 'auto',
              }}
              elevation={4}
            >
              <List dense>
                {searchResults.map(product => (
                  <ListItem
                    key={product.prod_id}
                    component={Link}
                    to={`/products/${product.prod_id}`}
                    onClick={() => { setSearchOpen(false); setSearchTerm(''); }}
                    sx={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <ListItemAvatar>
                      <Avatar
                        src={product.primary_image || '/placeholder-product.svg'}
                        variant="rounded"
                      />
                    </ListItemAvatar>
                    <ListItemText
                      primary={product.name}
                      secondary={`$${fixed(effectivePrice(product))}`}
                    />
                  </ListItem>
                ))}
                <Divider />
                <ListItem
                  component={Link}
                  to={`/products?search=${encodeURIComponent(searchTerm)}`}
                  onClick={() => { setSearchOpen(false); setSearchTerm(''); }}
                  sx={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <ListItemText
                    primary={<Typography variant="body2" fontWeight="bold">View all results</Typography>}
                    sx={{ textAlign: 'center' }}
                  />
                </ListItem>
              </List>
            </Paper>
          )}
        </Box>

        {/* Currency Selector */}
        <FormControl size="small" sx={{ minWidth: 70 }}>
          <Select
            value={currency}
            onChange={handleCurrencyChange}
            variant="standard"
            sx={{ color: 'white', '& .MuiSvgIcon-root': { color: 'white' } }}
            renderValue={() => currentCurrency.label}
          >
            {currencies.map(c => (
              <MenuItem key={c.code} value={c.code}>{c.label}</MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Language Selector */}
        <FormControl size="small" sx={{ minWidth: 80 }}>
          <Select
            value={language}
            onChange={handleLanguageChange}
            variant="standard"
            sx={{ color: 'white', '& .MuiSvgIcon-root': { color: 'white' } }}
            renderValue={() => currentLang.label}
          >
            {languages.map(l => (
              <MenuItem key={l.code} value={l.code}>{l.label}</MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Loyalty Badge */}
        {isAuthenticated && loyaltyPoints !== null && (
          <Chip
            icon={<LoyaltyIcon />}
            label={loyaltyPoints}
            size="small"
            color="warning"
            variant="outlined"
            sx={{ color: 'white', borderColor: 'rgba(255,255,255,0.5)' }}
          />
        )}

        {/* Wishlist */}
        <IconButton color="inherit" component={Link} to="/wishlist">
          <Badge badgeContent={wishlistCount} color="secondary">
            <Favorite />
          </Badge>
        </IconButton>

        {/* Cart */}
        <IconButton color="inherit" component={Link} to="/cart">
          <Badge badgeContent={totalItems} color="secondary">
            <ShoppingCart />
          </Badge>
        </IconButton>

        {/* User */}
        {isAuthenticated ? (
          <>
            {user?.name && (
              <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
                {user.name}
              </Typography>
            )}
            <IconButton color="inherit" onClick={handleMenuOpen}>
              <Avatar
                src={user?.avatar || ''}
                alt={user?.name || 'User'}
                sx={{ width: 32, height: 32, bgcolor: 'secondary.main' }}
              >
                {user?.name ? user.name[0].toUpperCase() : <AccountCircle />}
              </Avatar>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleMenuClose}
            >
              <MenuItem component={Link} to="/profile" onClick={handleMenuClose}>
                <ListItemIcon><Person fontSize="small" /></ListItemIcon>
                Profile
              </MenuItem>
              <MenuItem component={Link} to="/orders" onClick={handleMenuClose}>
                <ListItemIcon><BorderColor fontSize="small" /></ListItemIcon>
                Orders
              </MenuItem>
              <MenuItem component={Link} to="/loyalty" onClick={handleMenuClose}>
                <ListItemIcon><LoyaltyIcon fontSize="small" /></ListItemIcon>
                Loyalty
              </MenuItem>
              {user?.user_type === 'admin' && (
                <MenuItem component={Link} to="/admin" onClick={handleMenuClose}>
                  <ListItemIcon><AdminPanelSettings fontSize="small" /></ListItemIcon>
                  Admin portal
                </MenuItem>
              )}
              <Divider />
              <MenuItem onClick={handleLogout}>
                <ListItemIcon><ExitToApp fontSize="small" /></ListItemIcon>
                Logout
              </MenuItem>
            </Menu>
          </>
        ) : (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Button color="inherit" component={Link} to="/login">
              Login
            </Button>
            <Button color="inherit" variant="outlined" component={Link} to="/register" sx={{ borderColor: 'rgba(255,255,255,0.5)' }}>
              Sign Up
            </Button>
          </Box>
        )}
      </Toolbar>

      {/* Mobile Drawer */}
      <Drawer
        anchor="left"
        open={mobileDrawerOpen}
        onClose={toggleDrawer(false)}
      >
        <Box sx={{ width: 260, pt: 2 }} role="presentation" onClick={toggleDrawer(false)}>
          <Typography variant="h6" sx={{ px: 2, mb: 2, fontWeight: 'bold' }}>
            Menu
          </Typography>
          <Divider />
          <List>
            <ListItemButton component={Link} to="/">
              <ListItemIcon><Home /></ListItemIcon>
              <ListItemText primary="Home" />
            </ListItemButton>
            <ListItemButton component={Link} to="/products">
              <ListItemIcon><ShoppingBag /></ListItemIcon>
              <ListItemText primary="Products" />
            </ListItemButton>
            <ListItemButton component={Link} to="/about">
              <ListItemIcon><Info /></ListItemIcon>
              <ListItemText primary="About" />
            </ListItemButton>
            {isAuthenticated && (
              <>
                <Divider />
                <ListItemButton component={Link} to="/orders">
                  <ListItemIcon><BorderColor /></ListItemIcon>
                  <ListItemText primary="Orders" />
                </ListItemButton>
                <ListItemButton component={Link} to="/wishlist">
                  <ListItemIcon><Favorite /></ListItemIcon>
                  <ListItemText primary="Wishlist" />
                </ListItemButton>
                <ListItemButton component={Link} to="/loyalty">
                  <ListItemIcon><LoyaltyIcon /></ListItemIcon>
                  <ListItemText primary="Loyalty" />
                </ListItemButton>
                <ListItemButton component={Link} to="/profile">
                  <ListItemIcon><Person /></ListItemIcon>
                  <ListItemText primary="Profile" />
                </ListItemButton>
                {user?.user_type === 'admin' && (
                  <ListItemButton component={Link} to="/admin">
                    <ListItemIcon><AdminPanelSettings /></ListItemIcon>
                    <ListItemText primary="Admin portal" />
                  </ListItemButton>
                )}
              </>
            )}
          </List>
          <Divider />
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Currency: {currentCurrency.label}
            </Typography>
          </Box>
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Language: {currentLang.label}
            </Typography>
          </Box>
        </Box>
      </Drawer>
    </AppBar>
  );
};

export default Navbar;