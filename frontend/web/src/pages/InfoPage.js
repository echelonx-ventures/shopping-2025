import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Container, Typography, Box, Paper, Button, Alert,
  Accordion, AccordionSummary, AccordionDetails, List, ListItem, ListItemIcon, ListItemText,
} from '@mui/material';
import { ExpandMore, Email, Phone, LocationOn, AccessTime } from '@mui/icons-material';

// Same details the footer shows. Replace both with the real support contacts.
export const CONTACT_DETAILS = [
  { icon: Email, label: 'Email', text: 'support@echelonxventures.org' },
  { icon: Phone, label: 'Phone', text: '+1 (555) 123-4567' },
  { icon: LocationOn, label: 'Address', text: '123 Commerce St, Digital City, DC 10001' },
  { icon: AccessTime, label: 'Hours', text: 'Mon–Fri: 9 AM – 6 PM' },
];

// Answers describe what the shop actually does today (see pages/Checkout.js).
const FAQ = [
  {
    q: 'How do I create an account?',
    a: 'Choose "Sign Up" at the top of any page, enter your name, email and a password, then log in with the same email and password.',
  },
  {
    q: 'How much is shipping?',
    a: 'Shipping is free on orders over $100. Smaller orders have a flat $9.99 shipping charge, shown at checkout before you pay.',
  },
  {
    q: 'Is tax included in prices?',
    a: 'No. Sales tax (8%) is added at checkout and shown in the order summary before you place the order.',
  },
  {
    q: 'Which payment methods can I use?',
    a: 'Credit or debit card, PayPal, and cash on delivery for orders under $500.',
  },
  {
    q: 'How do I track my order?',
    a: 'Log in and open "My Orders" to see every order you have placed and its current status.',
  },
  {
    q: 'How do I return an item?',
    a: 'Contact our support team with your order number and they will help you with the return.',
  },
];

const PAGES = {
  about: {
    title: 'About EasyShop',
    body: [
      'EasyShop is an online store for electronics, fashion, home goods and more, with personalised product recommendations and a shopping assistant to help you find what you need.',
      'Create an account to save items to your wishlist, earn loyalty points on purchases, and follow your orders from checkout to delivery.',
    ],
    actions: [{ to: '/products', label: 'Browse products' }],
  },
  shipping: {
    title: 'Shipping Policy',
    pending: true,
    body: [
      'Orders over $100 ship free; smaller orders have a flat $9.99 shipping charge, shown at checkout.',
    ],
  },
  returns: {
    title: 'Returns',
    pending: true,
    body: [
      'To return an item, contact our support team with your order number and they will help you with the return.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    pending: true,
    body: [],
  },
  terms: {
    title: 'Terms of Service',
    pending: true,
    body: [],
  },
};

function ContactList() {
  return (
    <List>
      {CONTACT_DETAILS.map(({ icon: Icon, label, text }) => (
        <ListItem key={label} disableGutters>
          <ListItemIcon sx={{ minWidth: 40 }}><Icon color="primary" /></ListItemIcon>
          <ListItemText primary={text} secondary={label} />
        </ListItem>
      ))}
    </List>
  );
}

export default function InfoPage({ page }) {
  let title;
  let content;

  if (page === 'contact') {
    title = 'Contact Us';
    content = (
      <>
        <Typography paragraph>
          Questions about an order, a product or your account? Our support team is here to help.
        </Typography>
        <ContactList />
      </>
    );
  } else if (page === 'faq') {
    title = 'Frequently Asked Questions';
    content = FAQ.map(({ q, a }) => (
      <Accordion key={q} disableGutters>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>{q}</Typography>
        </AccordionSummary>
        <AccordionDetails><Typography>{a}</Typography></AccordionDetails>
      </Accordion>
    ));
  } else {
    const info = PAGES[page];
    title = info.title;
    content = (
      <>
        {info.pending && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Our full {info.title.toLowerCase()} is being finalised. If you have a question in the
            meantime, please <RouterLink to="/contact">contact us</RouterLink>.
          </Alert>
        )}
        {info.body.map((p) => <Typography key={p} paragraph>{p}</Typography>)}
        {info.actions && (
          <Box sx={{ mt: 2 }}>
            {info.actions.map((a) => (
              <Button key={a.to} variant="contained" component={RouterLink} to={a.to}>{a.label}</Button>
            ))}
          </Box>
        )}
      </>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper sx={{ p: { xs: 3, md: 5 } }}>
        <Typography variant="h4" component="h1" gutterBottom fontWeight="bold">{title}</Typography>
        {content}
      </Paper>
    </Container>
  );
}
