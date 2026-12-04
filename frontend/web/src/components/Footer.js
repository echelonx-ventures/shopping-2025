import React, { useState } from 'react';
import {
  Container, Grid, Typography, Box, TextField, Button,
  Chip, List, ListItem, ListItemIcon, ListItemText,
  Divider, InputAdornment, IconButton,
} from '@mui/material';
import { Link } from 'react-router-dom';
import useStoreSettings from '../hooks/useStoreSettings';
import MUILink from '@mui/material/Link';
import {
  Facebook, Twitter, Instagram, YouTube,
  Email, Phone, LocationOn,
} from '@mui/icons-material';

/* ──────────────────────────────────────────────
 *  Category data — IDs match ProductList.js
 * ────────────────────────────────────────────── */
const categories = [
  { name: 'Electronics',   id: 1 },
  { name: 'Computers',     id: 2 },
  { name: 'Smartphones',   id: 3 },
  { name: 'Cameras',       id: 4 },
  { name: 'Home & Garden', id: 5 },
  { name: 'Furniture',     id: 6 },
  { name: 'Kitchen',       id: 7 },
];

const paymentMethods = [
  'Visa', 'Mastercard', 'PayPal', 'Stripe', 'Apple Pay', 'Google Pay',
];

/* ──────────────────────────────────────────────
 *  Reusable footer link — uses react-router Link
 * ────────────────────────────────────────────── */
function FooterLink({ to, children }) {
  return (
    <ListItem
      disablePadding
      component={Link}
      to={to}
      sx={{
        py: 0.4,
        color: 'rgba(255,255,255,0.75)',
        fontSize: '0.875rem',
        transition: 'all 0.2s',
        '&:hover': {
          color: '#ffffff',
          transform: 'translateX(4px)',
        },
      }}
    >
      {children}
    </ListItem>
  );
}

/* ──────────────────────────────────────────────
 *  Reusable section heading
 * ────────────────────────────────────────────── */
function SectionHeading({ children }) {
  return (
    <Typography
      variant="subtitle1"
      sx={{
        fontWeight: 700,
        mb: 2,
        color: '#ffffff',
        textTransform: 'uppercase',
        letterSpacing: 1,
        fontSize: '0.85rem',
      }}
    >
      {children}
    </Typography>
  );
}

/* ──────────────────────────────────────────────
 *  Social-icon button
 * ────────────────────────────────────────────── */
function SocialIcon({ icon: Icon, href, label }) {
  return (
    <IconButton
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      sx={{
        color: 'rgba(255,255,255,0.7)',
        bgcolor: 'rgba(255,255,255,0.08)',
        '&:hover': {
          color: '#ffffff',
          bgcolor: 'rgba(255,255,255,0.18)',
        },
      }}
    >
      <Icon />
    </IconButton>
  );
}

/* ──────────────────────────────────────────────
 *  Newsletter row
 * ────────────────────────────────────────────── */
function Newsletter() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email.trim()) {
      /* TODO: wire to backend newsletter endpoint */
      setSubmitted(true);
      setEmail('');
    }
  };

  return (
    <Box
      sx={{
        bgcolor: 'rgba(255,255,255,0.04)',
        py: 4,
        px: 2,
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={5}>
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700 }}>
              {submitted ? '✓ Subscribed!' : 'Subscribe to our newsletter'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.6)' }}>
              Get the latest deals and new arrivals delivered to your inbox.
            </Typography>
          </Grid>
          <Grid item xs={12} sm={7}>
            <Box
              component="form"
              onSubmit={handleSubmit}
              sx={{ display: 'flex', gap: 1 }}
            >
              <TextField
                fullWidth
                size="small"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitted}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <Email fontSize="small" sx={{ color: 'rgba(255,255,255,0.5)' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    color: '#fff',
                    '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.5)' },
                    '&.Mui-focused fieldset': { borderColor: '#6c63ff' },
                  },
                  '& .MuiOutlinedInput-input::placeholder': {
                    color: 'rgba(255,255,255,0.45)',
                  },
                }}
              />
              <Button
                variant="contained"
                size="small"
                disabled={submitted}
                type="submit"
                sx={{
                  minWidth: 110,
                  bgcolor: '#6c63ff',
                  '&:hover': { bgcolor: '#5a52d5' },
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                Subscribe
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}

/* ──────────────────────────────────────────────
 *  Contact-info row with icon + text
 * ────────────────────────────────────────────── */
function ContactInfo({ icon: Icon, text }) {
  return (
    <ListItem disablePadding sx={{ py: 0.6 }}>
      <ListItemIcon sx={{ minWidth: 28, color: '#6c63ff' }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText
        primary={text}
        primaryTypographyProps={{
          variant: 'body2',
          // Long values (e.g. the support email) wrap instead of widening the page
          sx: { color: 'rgba(255,255,255,0.75)', fontSize: '0.875rem', overflowWrap: 'anywhere' },
        }}
        sx={{ minWidth: 0 }}
      />
    </ListItem>
  );
}

/* ═════════════════════════════════════════════
 *  Main Footer component
 * ═════════════════════════════════════════════ */
const Footer = () => {
  const { site, social_media: social } = useStoreSettings();
  const currentYear = new Date().getFullYear();

  return (
    <Box
      component="footer"
      sx={{
        bgcolor: '#1a1a2e',
        mt: 'auto',
        fontSize: '0.875rem',
      }}
    >
      {/* ── 5-column main section ── */}
      <Container maxWidth="lg">
        <Box sx={{ py: 5 }}>
          <Grid container spacing={4}>

            {/* Column 1 — About */}
            <Grid item xs={12} sm={6} md={2.4}>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  color: '#ffffff',
                  mb: 1.5,
                  fontSize: '1.1rem',
                }}
              >
                EasyShop
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: 'rgba(255,255,255,0.6)',
                  lineHeight: 1.6,
                  mb: 2,
                }}
              >
                Your one-stop shop for quality products at unbeatable prices. Shop with
                confidence and enjoy a seamless experience.
              </Typography>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {/* Links from Admin > Store settings; unset ones are hidden */}
                {social.facebook_url && <SocialIcon icon={Facebook} label="Facebook" href={social.facebook_url} />}
                {social.twitter_url && <SocialIcon icon={Twitter} label="X (Twitter)" href={social.twitter_url} />}
                {social.instagram_url && <SocialIcon icon={Instagram} label="Instagram" href={social.instagram_url} />}
                {social.youtube_url && <SocialIcon icon={YouTube} label="YouTube" href={social.youtube_url} />}
              </Box>
            </Grid>

            {/* Column 2 — Quick Links */}
            <Grid item xs={12} sm={6} md={2.4}>
              <SectionHeading>Quick Links</SectionHeading>
              <List disablePadding>
                <FooterLink to="/">Home</FooterLink>
                <FooterLink to="/products">Products</FooterLink>
                <FooterLink to="/about">About</FooterLink>
                <FooterLink to="/contact">Contact</FooterLink>
              </List>
            </Grid>

            {/* Column 3 — Customer Service */}
            <Grid item xs={12} sm={6} md={2.4}>
              <SectionHeading>Customer Service</SectionHeading>
              <List disablePadding>
                <FooterLink to="/faq">FAQ</FooterLink>
                <FooterLink to="/shipping">Shipping Policy</FooterLink>
                <FooterLink to="/returns">Returns</FooterLink>
                <FooterLink to="/track-order">Track Order</FooterLink>
              </List>
            </Grid>

            {/* Column 4 — Categories */}
            <Grid item xs={12} sm={6} md={2.4}>
              <SectionHeading>Categories</SectionHeading>
              <List disablePadding>
                {categories.map((cat) => (
                  <FooterLink key={cat.id} to={`/products?category_id=${cat.id}`}>
                    {cat.name}
                  </FooterLink>
                ))}
              </List>
            </Grid>

            {/* Column 5 — Contact */}
            <Grid item xs={12} sm={6} md={2.4}>
              <SectionHeading>Contact</SectionHeading>
              <List disablePadding>
                {/* From Admin > Store settings; empty values are hidden */}
                {site.contact_email && <ContactInfo icon={Email} text={site.contact_email} />}
                {site.contact_phone && <ContactInfo icon={Phone} text={site.contact_phone} />}
                {site.address && <ContactInfo icon={LocationOn} text={site.address} />}
              </List>
            </Grid>

          </Grid>
        </Box>

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

        {/* ── Bottom bar ── */}
        <Box
          sx={{
            py: 3,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          {/* Copyright */}
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', order: { xs: 2, sm: 0 } }}>
            © {currentYear} EasyShop. All rights reserved.
          </Typography>

          {/* Payment methods */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 0.75,
              order: { xs: 1, sm: 1 },
            }}
          >
            {paymentMethods.map((pm) => (
              <Chip
                key={pm}
                label={pm}
                size="small"
                sx={{
                  height: 26,
                  bgcolor: 'rgba(255,255,255,0.08)',
                  color: 'rgba(255,255,255,0.65)',
                  fontWeight: 500,
                  fontSize: '0.7rem',
                }}
              />
            ))}
          </Box>

          {/* Legal links */}
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              order: { xs: 3, sm: 2 },
            }}
          >
            <MUILink
              component={Link}
              to="/privacy"
              underline="hover"
              sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}
            >
              Privacy Policy
            </MUILink>
            <MUILink
              component={Link}
              to="/terms"
              underline="hover"
              sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}
            >
              Terms of Service
            </MUILink>
          </Box>
        </Box>
      </Container>

      {/* ── Newsletter (full-width, above the very bottom edge) ── */}
      <Newsletter />
    </Box>
  );
};

export default Footer;
