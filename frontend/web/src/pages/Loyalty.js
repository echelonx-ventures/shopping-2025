import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Container, Typography, Box, Card, CardContent, Grid,
  Avatar, Chip, Divider, LinearProgress, Button, List,
  ListItem, ListItemText, ListItemIcon, Paper, Table,
  TableBody, TableCell, TableHead, TableRow, Stepper, Step,
  StepLabel, CircularProgress, Alert
} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import LoyaltyIcon from '@mui/icons-material/Loyalty';
import DiscountIcon from '@mui/icons-material/Discount';
import RewardIcon from '@mui/icons-material/EmojiEvents';
import HistoryIcon from '@mui/icons-material/History';
import { loyaltyApi } from '../services/api';

const levelConfig = [
  { name: 'Bronze', color: '#cd7f32', points: 0, discount: '2%' },
  { name: 'Silver', color: '#c0c0c0', points: 500, discount: '5%' },
  { name: 'Gold', color: '#ffd700', points: 1000, discount: '10%' },
  { name: 'Platinum', color: '#e5e4e2', points: 2000, discount: '15%' },
];

export default function Loyalty() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const [userPoints, setUserPoints] = useState(0);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    fetchLoyaltyData();
  }, [isAuthenticated, navigate]);

  const fetchLoyaltyData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pointsRes, historyRes] = await Promise.all([
        loyaltyApi.get('/user-points'),
        loyaltyApi.get('/history').catch(() => ({ data: { history: [] } })),
      ]);
      setUserPoints(pointsRes.data?.points || 0);
      setHistory(historyRes.data?.history || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load loyalty data');
    } finally {
      setLoading(false);
    }
  };

  const currentLevel = [...levelConfig].reverse().find(l => userPoints >= l.points) || levelConfig[0];
  const nextLevel = levelConfig.find(l => l.points > userPoints) || null;

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
          <CircularProgress />
          <Typography>Loading loyalty programme...</Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={fetchLoyaltyData}>Retry</Button>}>
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Loyalty Programme
      </Typography>

      {/* Current Level */}
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item>
              <Avatar
                sx={{ width: 64, height: 64, bgcolor: currentLevel.color, fontSize: 24 }}
              >
                <LoyaltyIcon fontSize="large" />
              </Avatar>
            </Grid>
            <Grid item xs>
              <Typography variant="h5" fontWeight="bold">{currentLevel.name} Member</Typography>
              <Typography variant="body1" color="text.secondary">
                {userPoints} points earned
              </Typography>
              {nextLevel && (
                <Box sx={{ mt: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    {nextLevel.points - userPoints} points until {nextLevel.name}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={((userPoints - currentLevel.points) / (nextLevel.points - currentLevel.points)) * 100}
                    sx={{ height: 8, borderRadius: 4, bgcolor: 'grey.200' }}
                    color="success"
                  />
                </Box>
              )}
            </Grid>
            <Grid item>
              <Chip label={`Discount: ${currentLevel.discount}`} color="primary" variant="outlined" />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Benefits */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {[
          { icon: <DiscountIcon />, title: 'Discounts', desc: currentLevel.discount },
          { icon: <LocalShippingIcon />, title: 'Free Shipping', desc: userPoints >= 500 ? 'Enabled' : 'From 500 pts' },
          { icon: <RewardIcon />, title: 'Priority Support', desc: userPoints >= 1000 ? 'Enabled' : 'From 1000 pts' },
          { icon: <StarIcon />, title: 'Exclusive Access', desc: userPoints >= 2000 ? 'Enabled' : 'From 2000 pts' },
        ].map((benefit, idx) => (
          <Grid item xs={12} sm={6} md={3} key={idx}>
            <Card variant="outlined">
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  {benefit.icon}
                  <Typography variant="subtitle1" fontWeight="bold" sx={{ ml: 1 }}>{benefit.title}</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">{benefit.desc}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* How to Earn */}
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>How to Earn Points</Typography>
          <Stepper orientation="vertical">
            {[
              { title: 'Shop Online', desc: 'Earn 1 point per $1 spent', points: 1 },
              { title: 'Write Reviews', desc: 'Earn 10 points per review', points: 10 },
              { title: 'Referrals', desc: 'Earn 50 points per friend referred', points: 50 },
              { title: 'Birthday Bonus', desc: 'Earn 25 bonus points each birthday', points: 25 },
            ].map((step, idx) => (
              <Step key={idx}>
                <StepLabel>
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="subtitle1">{step.title}</Typography>
                      <Chip label={`+${step.points} pts`} size="small" color="primary" />
                    </Box>
                    <Typography variant="body2" color="text.secondary">{step.desc}</Typography>
                  </Box>
                </StepLabel>
              </Step>
            ))}
          </Stepper>
        </CardContent>
      </Card>

      {/* Points History */}
      <Card variant="outlined">
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <HistoryIcon sx={{ mr: 1 }} />
            <Typography variant="h6">Points History</Typography>
          </Box>
          {history.length === 0 ? (
            <Typography color="text.secondary">No points history yet.</Typography>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Activity</TableCell>
                  <TableCell align="right">Points</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.slice(0, 20).map((entry, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{new Date(entry.created_at || entry.date || entry.timestamp).toLocaleDateString()}</TableCell>
                    <TableCell>{entry.activity || entry.description || 'Transaction'}</TableCell>
                    <TableCell align="right" sx={{ color: entry.points >= 0 ? 'success.main' : 'error.main', fontWeight: 'bold' }}>
                      {entry.points > 0 ? '+' : ''}{entry.points}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </Container>
  );
}
