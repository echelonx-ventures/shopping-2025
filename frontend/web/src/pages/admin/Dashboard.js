import React from 'react';
import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Box, Paper, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import {
  Dashboard as DashboardIcon, Inventory2, Category, ReceiptLong, People, RateReview,
  Storefront, SupportAgent, Settings, Extension,
} from '@mui/icons-material';
import Overview from './Overview';
import Products from './Products';
import Categories from './Categories';
import Orders from './Orders';
import Users from './Users';
import Reviews from './Reviews';
import Sellers from './Sellers';
import SupportTickets from './SupportTickets';
import StoreSettings from './StoreSettings';
import Integrations from './Integrations';

// Admin portal shell: /admin/* (App.js protects it to admin accounts)
const SECTIONS = [
  { path: '', label: 'Overview', icon: DashboardIcon, element: <Overview /> },
  { path: 'products', label: 'Products', icon: Inventory2, element: <Products /> },
  { path: 'categories', label: 'Categories', icon: Category, element: <Categories /> },
  { path: 'orders', label: 'Orders', icon: ReceiptLong, element: <Orders /> },
  { path: 'users', label: 'Users', icon: People, element: <Users /> },
  { path: 'reviews', label: 'Reviews', icon: RateReview, element: <Reviews /> },
  { path: 'sellers', label: 'Sellers', icon: Storefront, element: <Sellers /> },
  { path: 'support', label: 'Support tickets', icon: SupportAgent, element: <SupportTickets /> },
  { path: 'settings', label: 'Store settings', icon: Settings, element: <StoreSettings /> },
  { path: 'integrations', label: 'Integrations', icon: Extension, element: <Integrations /> },
];

const AdminDashboard = () => (
  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
    <Paper component="nav" aria-label="Admin sections" sx={{ width: { md: 240 }, flexShrink: 0, alignSelf: 'flex-start', py: 1 }}>
      <Typography variant="overline" sx={{ px: 2, color: 'text.secondary' }}>Admin portal</Typography>
      <List dense>
        {SECTIONS.map(({ path, label, icon: Icon }) => (
          <ListItemButton
            key={label}
            component={NavLink}
            to={path ? `/admin/${path}` : '/admin'}
            end={!path}
            sx={{ '&.active': { bgcolor: 'action.selected', fontWeight: 600 } }}
          >
            <ListItemIcon sx={{ minWidth: 36 }}><Icon fontSize="small" /></ListItemIcon>
            <ListItemText primary={label} />
          </ListItemButton>
        ))}
      </List>
    </Paper>
    <Box component="section" sx={{ flex: 1, minWidth: 0 }}>
      <Routes>
        {SECTIONS.map(({ path, label, element }) => (
          <Route key={label} index={!path} path={path || undefined} element={element} />
        ))}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Box>
  </Box>
);

export default AdminDashboard;
