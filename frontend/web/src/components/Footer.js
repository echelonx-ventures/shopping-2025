// components/Footer.js
import React from 'react';
import { Container, Grid, Typography, Link, Box } from '@mui/material';

const Footer = () => {
  return (
    <Box
      component="footer"
      sx={{
        py: 6,
        px: 2,
        mt: 'auto',
        backgroundColor: (theme) =>
          theme.palette.mode === 'light'
            ? theme.palette.grey[200]
            : theme.palette.grey[800],
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={5}>
          <Grid item xs={12} sm={4}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              AI E-Commerce
            </Typography>
            <Typography variant="body2" color="text.secondary">
              The future of shopping with AI-powered recommendations and personalized experiences.
            </Typography>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Categories
            </Typography>
            <Link href="/products?category=electronics" color="inherit" underline="hover" display="block">Electronics</Link>
            <Link href="/products?category=fashion" color="inherit" underline="hover" display="block">Fashion</Link>
            <Link href="/products?category=home" color="inherit" underline="hover" display="block">Home & Garden</Link>
            <Link href="/products?category=books" color="inherit" underline="hover" display="block">Books</Link>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Contact
            </Typography>
            <Typography variant="body2" color="text.secondary">
              123 Commerce Street<br />
              Digital City, DC 10001<br />
              Email: support@ecommerce.com<br />
              Phone: (123) 456-7890
            </Typography>
          </Grid>
        </Grid>
        <Box mt={5}>
          <Typography variant="body2" color="text.secondary" align="center">
            {'Copyright © '}
            <Link color="inherit" href="/">
              AI E-Commerce
            </Link>{' '}
            {new Date().getFullYear()}
            {'.'}
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;