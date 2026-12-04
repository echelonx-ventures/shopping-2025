import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Container, Typography, Box, Paper, Button, Alert,
  Accordion, AccordionSummary, AccordionDetails, List, ListItem, ListItemIcon, ListItemText,
} from '@mui/material';
import { ExpandMore, Email, Phone, LocationOn } from '@mui/icons-material';
import useStoreSettings from '../hooks/useStoreSettings';
import { CHECKOUT_FLOWS, availablePaymentMethods } from '../utils/paymentMethods';

// Contact details come from Admin > Store settings (same as the footer)
const contactDetails = (site) => [
  { icon: Email, label: 'Email', text: site.contact_email },
  { icon: Phone, label: 'Phone', text: site.contact_phone },
  { icon: LocationOn, label: 'Address', text: site.address },
].filter((d) => d.text);

// Answers describe what checkout actually does, using the store settings
const money = (n) => `$${Number(n).toFixed(2).replace(/[.]00$/, '')}`;
const faq = (settings) => {
  const { tax, shipping } = settings;
  const methods = availablePaymentMethods(settings).map((p) => {
    const limit = p.provider === 'cod' && Number(p.config?.max_order_amount);
    return CHECKOUT_FLOWS[p.provider].label.toLowerCase() + (limit ? ` (orders up to ${money(limit)})` : '');
  });
  return [
  {
    q: 'How do I create an account?',
    a: 'Choose "Sign Up" at the top of any page, enter your name, email and a password, then log in with the same email and password.',
  },
  {
    q: 'How much is shipping?',
    a: [
      shipping.enable_free_shipping ? `Shipping is free on orders of ${money(shipping.free_shipping_min_amount)} or more.` : '',
      shipping.enable_flat_rate ? `Other orders have a flat ${money(shipping.flat_rate_cost)} shipping charge, shown at checkout before you pay.` : '',
    ].filter(Boolean).join(' ') || 'Shipping charges are shown at checkout before you pay.',
  },
  {
    q: 'Is tax included in prices?',
    a: tax.enable_tax
      ? `No. Sales tax (${+(Number(tax.tax_rate) * 100).toFixed(2)}%) is added at checkout and shown in the order summary before you place the order.`
      : 'No sales tax is added at checkout.',
  },
  {
    q: 'Which payment methods can I use?',
    a: methods.length ? `We accept ${methods.join(', ')}.` : 'Please contact us to arrange payment.',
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
};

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
    body: [], // filled from the store's shipping settings (same text as the FAQ)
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

function ContactList({ site }) {
  return (
    <List>
      {contactDetails(site).map(({ icon: Icon, label, text }) => (
        <ListItem key={label} disableGutters>
          <ListItemIcon sx={{ minWidth: 40 }}><Icon color="primary" /></ListItemIcon>
          <ListItemText primary={text} secondary={label} />
        </ListItem>
      ))}
    </List>
  );
}

export default function InfoPage({ page }) {
  const settings = useStoreSettings();
  let title;
  let content;

  if (page === 'contact') {
    title = 'Contact Us';
    content = (
      <>
        <Typography paragraph>
          Questions about an order, a product or your account? Our support team is here to help.
        </Typography>
        <ContactList site={settings.site} />
      </>
    );
  } else if (page === 'faq') {
    title = 'Frequently Asked Questions';
    content = faq(settings).map(({ q, a }) => (
      <Accordion key={q} disableGutters>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>{q}</Typography>
        </AccordionSummary>
        <AccordionDetails><Typography>{a}</Typography></AccordionDetails>
      </Accordion>
    ));
  } else {
    const base = PAGES[page];
    const info = page === 'shipping'
      ? { ...base, body: [faq(settings).find((f) => f.q === 'How much is shipping?').a] }
      : base;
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
