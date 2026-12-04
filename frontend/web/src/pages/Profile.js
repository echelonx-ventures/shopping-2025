import React, { useState, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Navigate } from 'react-router-dom';
import {
  Box, Container, Typography, Tabs, Tab, TextField, Button, Avatar,
  Paper, Grid, Card, CardContent, List, ListItem, ListItemText, Divider,
  Alert, CircularProgress, IconButton, Chip, LinearProgress, Badge,
  Switch, FormControlLabel, InputAdornment
} from '@mui/material';
import {
  AccountCircle as AccountIcon,
  ShoppingBag as ShoppingBagIcon,
  Star as StarIcon,
  Save as SaveIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Visibility,
  VisibilityOff
} from '@mui/icons-material';
import { orderApi, loyaltyApi, userApi, notificationApi } from '../services/api';
import { loadUser } from '../store/slices/authSlice';
import { fixed } from '../utils/format';

const STATUS_COLORS = {
  pending: 'warning',
  processing: 'primary',
  shipped: 'secondary',
  delivered: 'success',
  cancelled: 'error'
};

const LOYALTY_LEVELS = [
  { name: 'Bronze', minPoints: 0, color: '#cd7f32' },
  { name: 'Silver', minPoints: 500, color: '#c0c0c0' },
  { name: 'Gold', minPoints: 1500, color: '#ffd700' },
  { name: 'Platinum', minPoints: 3000, color: '#e5e4e2' },
  { name: 'Diamond', minPoints: 5000, color: '#b9f2ff' }
];

function PasswordToggle({ show, setShow }) {
  return (
    <InputAdornment position="end">
      <IconButton onClick={() => setShow(!show)} edge="end">
        {show ? <VisibilityOff /> : <Visibility />}
      </IconButton>
    </InputAdornment>
  );
}

function AccountTab({ user, dispatch }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (user) {
      // user-service returns first_name / last_name (GET /profile, login, register)
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const validate = useCallback(() => {
    const errs = {};
    if (!firstName.trim()) errs.firstName = 'First name is required';
    if (!lastName.trim()) errs.lastName = 'Last name is required';
    const changingPassword = currentPassword || newPassword || confirmPassword;
    if (changingPassword) {
      if (!currentPassword) errs.currentPassword = 'Current password is required';
      if (!newPassword) errs.newPassword = 'New password is required';
      else if (newPassword.length < 8) errs.newPassword = 'Password must be at least 8 characters';
      if (newPassword !== confirmPassword) errs.confirmPassword = 'Passwords do not match';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [firstName, lastName, currentPassword, newPassword, confirmPassword]);

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const token = localStorage.getItem('token');
      const headers = { headers: { Authorization: `Bearer ${token}` } };
      await userApi.put('/profile', {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim(),
      }, headers);
      if (currentPassword || newPassword || confirmPassword) {
        await userApi.post('/change-password', {
          current_password: currentPassword,
          new_password: newPassword,
        }, headers);
      }
      await dispatch(loadUser()).unwrap();
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');
  const getInitial = () => (user?.first_name || user?.email || '?').charAt(0).toUpperCase();

  const avatarContent = user?.avatarUrl
    ? <img src={user.avatarUrl} alt={fullName} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
    : getInitial();

  const saveIcon = saving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', gap: 3, mb: 4 }}>
        <Avatar sx={{ width: 96, height: 96, fontSize: 40, bgcolor: 'primary.main' }}>
          {avatarContent}
        </Avatar>
        <Box>
          <Typography variant="h5" fontWeight="bold">{fullName || user?.email || 'My account'}</Typography>
          <Typography color="text.secondary">{user?.email}</Typography>
          <Chip label={user?.user_type || 'Customer'} color="primary" variant="outlined" size="small" sx={{ mt: 1 }} />
        </Box>
      </Box>
      {message.text && (
        <Alert severity={message.type} sx={{ mb: 3 }} onClose={() => setMessage({ type: '', text: '' })}>
          {message.text}
        </Alert>
      )}
      <Grid container spacing={4}>
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Personal Information</Typography>
            <Divider sx={{ mb: 3 }} />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} error={!!errors.firstName} helperText={errors.firstName} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} error={!!errors.lastName} helperText={errors.lastName} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Email" type="email" value={user?.email || ''} disabled helperText="Your email address can't be changed here" />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Grid>
            </Grid>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Change Password</Typography>
            <Divider sx={{ mb: 3 }} />
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField fullWidth label="Current Password" type={showCurrentPass ? 'text' : 'password'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} error={!!errors.currentPassword} helperText={errors.currentPassword} InputProps={{ endAdornment: <PasswordToggle show={showCurrentPass} setShow={setShowCurrentPass} /> }} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="New Password" type={showNewPass ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} error={!!errors.newPassword} helperText={errors.newPassword} InputProps={{ endAdornment: <PasswordToggle show={showNewPass} setShow={setShowNewPass} /> }} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth label="Confirm New Password" type={showConfirmPass ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} error={!!errors.confirmPassword} helperText={errors.confirmPassword} InputProps={{ endAdornment: <PasswordToggle show={showConfirmPass} setShow={setShowConfirmPass} /> }} />
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>
      <Box sx={{ mt: 4, textAlign: 'right' }}>
        <Button variant="contained" color="primary" startIcon={saveIcon} onClick={handleSave} disabled={saving} size="large">
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </Box>
    </Box>
  );
}
function OrdersTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedOrder, setExpandedOrder] = useState(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await orderApi.get('/my-orders');
      setOrders(response.data.orders || response.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (!orders.length) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <ShoppingBagIcon sx={{ fontSize: 60, color: 'text.disabled', mb: 2 }} />
        <Typography color="text.secondary">No orders found</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {orders.map((order) => {
        const orderId = order._id || order.id;
        const isExpanded = expandedOrder === orderId;
        return (
          <Card key={orderId} variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={6} md={3}>
                  <Typography variant="subtitle2" color="text.secondary">Order ID</Typography>
                  <Typography fontWeight="bold">{orderId}</Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="subtitle2" color="text.secondary">Date</Typography>
                  <Typography fontWeight="medium">
                    {new Date(order.createdAt || order.date).toLocaleDateString()}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Typography variant="subtitle2" color="text.secondary">Total</Typography>
                  <Typography fontWeight="bold">
                    ${fixed(order.total_amount ?? order.total)}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3} md={2}>
                  <Chip
                    label={(order.status || 'unknown').toUpperCase()}
                    color={STATUS_COLORS[order.status?.toLowerCase()] || 'default'}
                    variant="filled"
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={12} md={3}>
                  <Box sx={{ textAlign: { xs: 'left', md: 'right' } }}>
                    <Button
                      size="small"
                      onClick={() => setExpandedOrder(isExpanded ? null : orderId)}
                      endIcon={isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                    >
                      {isExpanded ? 'Hide Details' : 'View Details'}
                    </Button>
                  </Box>
                </Grid>
              </Grid>
              {isExpanded && (
                <Box sx={{ mt: 2 }}>
                  <Divider sx={{ mb: 2 }} />
                  <Typography variant="subtitle1" gutterBottom>Items</Typography>
                  <List dense>
                    {(order.items || []).map((item, idx) => (
                      <ListItem key={idx} divider={idx < (order.items || []).length - 1}>
                        <ListItemText
                          primary={item.productName || item.name || 'Product'}
                          secondary={`Qty: ${item.quantity || 1} x $${(item.price || 0).toFixed(2)}`}
                        />
                        <Typography fontWeight="medium">
                          ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
                        </Typography>
                      </ListItem>
                    ))}
                  </List>
                  {order.shippingAddress && (
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="subtitle2" color="text.secondary">Shipping Address</Typography>
                      <Typography variant="body2">
                        {typeof order.shippingAddress === 'object'
                          ? `${order.shippingAddress.street || ''}, ${order.shippingAddress.city || ''}, ${order.shippingAddress.state || ''} ${order.shippingAddress.zip || ''}`
                          : order.shippingAddress}
                      </Typography>
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
function LoyaltySettingsTab() {
  const [loyaltyData, setLoyaltyData] = useState(null);
  const [loyaltyLoading, setLoyaltyLoading] = useState(true);
  const [loyaltyError, setLoyaltyError] = useState(null);
  const [notifications, setNotifications] = useState({ email: true, push: true, sms: false });
  const [prefMessage, setPrefMessage] = useState({ type: '', text: '' });

  const fetchLoyalty = useCallback(async () => {
    setLoyaltyLoading(true);
    setLoyaltyError(null);
    try {
      const response = await loyaltyApi.get('/my-loyalty');
      setLoyaltyData(response.data);
    } catch (err) {
      setLoyaltyError(err.response?.data?.message || 'Failed to load loyalty data');
    } finally {
      setLoyaltyLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLoyalty();
  }, [fetchLoyalty]);

  const fetchNotificationPrefs = useCallback(async () => {
    try {
      const response = await notificationApi.get('/preferences');
      if (response.data) {
        setNotifications({
          email: response.data.email !== undefined ? response.data.email : true,
          push: response.data.push !== undefined ? response.data.push : true,
          sms: response.data.sms !== undefined ? response.data.sms : false
        });
      }
    } catch (e) {
      // Use defaults
    }
  }, []);

  useEffect(() => {
    fetchNotificationPrefs();
  }, [fetchNotificationPrefs]);

  const handleTogglePref = async (channel) => {
    const updated = { ...notifications, [channel]: !notifications[channel] };
    setNotifications(updated);
    try {
      await notificationApi.put('/preferences', updated);
      setPrefMessage({ type: 'success', text: 'Notification preferences updated' });
    } catch (err) {
      setNotifications(notifications);
      setPrefMessage({ type: 'error', text: 'Failed to update preferences' });
    }
  };

  const getCurrentLevel = () => {
    if (!loyaltyData) return LOYALTY_LEVELS[0];
    const points = loyaltyData.points || loyaltyData.balance || 0;
    let current = LOYALTY_LEVELS[0];
    for (const level of LOYALTY_LEVELS) {
      if (points >= level.minPoints) current = level;
    }
    return current;
  };

  const getNextLevel = () => {
    const current = getCurrentLevel();
    const idx = LOYALTY_LEVELS.indexOf(current);
    return idx < LOYALTY_LEVELS.length - 1 ? LOYALTY_LEVELS[idx + 1] : null;
  };

  const getProgress = () => {
    if (!loyaltyData) return 0;
    const points = loyaltyData.points || loyaltyData.balance || 0;
    const current = getCurrentLevel();
    const next = getNextLevel();
    if (!next) return 100;
    const range = next.minPoints - current.minPoints;
    if (range === 0) return 100;
    return Math.min(100, Math.round(((points - current.minPoints) / range) * 100));
  };

  const currentLevel = getCurrentLevel();
  const nextLevel = getNextLevel();
  const pointsBalance = loyaltyData?.points || loyaltyData?.balance || 0;
  const pointsToNext = nextLevel
    ? Math.max(0, nextLevel.minPoints - pointsBalance)
    : 0;

  if (loyaltyLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {prefMessage.text && (
        <Alert severity={prefMessage.type} sx={{ mb: 3 }} onClose={() => setPrefMessage({ type: '', text: '' })}>
          {prefMessage.text}
        </Alert>
      )}
      <Grid container spacing={4}>
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
              <StarIcon sx={{ color: currentLevel.color }} />
              <Typography variant="h6">Loyalty Program</Typography>
            </Box>
            {loyaltyError ? (
              <Alert severity="warning">{loyaltyError}</Alert>
            ) : (
              <>
                <Box sx={{ textAlign: 'center', py: 2 }}>
                  <Badge badgeContent={pointsBalance} color="primary" sx={{ '& .MuiBadge-badge': { fontSize: 16, padding: '8px 12px' } }}>
                    <Avatar sx={{ width: 72, height: 72, bgcolor: currentLevel.color, fontSize: 24, fontWeight: 'bold' }}>
                      {currentLevel.name.charAt(0)}
                    </Avatar>
                  </Badge>
                  <Typography variant="h6" sx={{ mt: 2, color: currentLevel.color }} fontWeight="bold">
                    {currentLevel.name}
                  </Typography>
                  <Typography color="text.secondary">{pointsBalance} points</Typography>
                </Box>
                {nextLevel && (
                  <Box sx={{ mt: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Progress to {nextLevel.name}</Typography>
                      <Typography variant="body2" fontWeight="medium">{getProgress()}%</Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={getProgress()}
                      sx={{ height: 10, borderRadius: 5, '& .MuiLinearProgress-bar': { borderRadius: 5, bgcolor: currentLevel.color } }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      {pointsToNext} points to go
                    </Typography>
                  </Box>
                )}
              </>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Notification Preferences</Typography>
            <Divider sx={{ mb: 3 }} />
            <FormControlLabel
              control={<Switch checked={notifications.email} onChange={() => handleTogglePref('email')} color="primary" />}
              label="Email Notifications"
            />
            <Divider sx={{ my: 1 }} />
            <FormControlLabel
              control={<Switch checked={notifications.push} onChange={() => handleTogglePref('push')} color="primary" />}
              label="Push Notifications"
            />
            <Divider sx={{ my: 1 }} />
            <FormControlLabel
              control={<Switch checked={notifications.sms} onChange={() => handleTogglePref('sms')} color="primary" />}
              label="SMS Notifications"
            />
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

const Profile = () => {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState(0);

  // The stored user comes from the login/sign-up response, which omits fields
  // such as phone; fetch the full profile when the page opens.
  useEffect(() => {
    if (isAuthenticated) {
      dispatch(loadUser());
    }
  }, [isAuthenticated, dispatch]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        My Profile
      </Typography>
      <Divider sx={{ mb: 3 }} />
      <Paper elevation={2}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          textColor="primary"
          indicatorColor="primary"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab icon={<AccountIcon />} label="Account Details" iconPosition="start" />
          <Tab icon={<ShoppingBagIcon />} label="Order History" iconPosition="start" />
          <Tab icon={<StarIcon />} label="Loyalty & Settings" iconPosition="start" />
        </Tabs>
        {activeTab === 0 && <AccountTab user={user} dispatch={dispatch} />}
        {activeTab === 1 && <OrdersTab />}
        {activeTab === 2 && <LoyaltySettingsTab />}
      </Paper>
    </Container>
  );
};

export default Profile;