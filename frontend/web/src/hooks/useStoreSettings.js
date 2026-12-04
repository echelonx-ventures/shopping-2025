import { useEffect, useState } from 'react';
import { configApi } from '../services/api';

// Store settings an admin edits in Admin > Store settings, served without
// secrets by GET /api/config/public-settings. These defaults are used until
// the request returns (or if it fails), and match the server's defaults.
export const DEFAULT_STORE_SETTINGS = {
  site: {
    name: 'EasyShop',
    description: 'Your one-stop shop for quality products at unbeatable prices.',
    currency: 'USD',
    currency_symbol: '$',
    contact_email: 'support@echelonxventures.org',
    contact_phone: '',
    address: '',
    company_name: 'EasyShop',
  },
  shop: { enable_registration: true, enable_wishlist: true, enable_reviews: true, show_out_of_stock: true },
  tax: { enable_tax: true, tax_rate: 0.08, display_prices_including_tax: false },
  shipping: { enable_free_shipping: true, free_shipping_min_amount: 100, enable_flat_rate: true, flat_rate_cost: 9.99 },
  social_media: { facebook_url: '', twitter_url: '', instagram_url: '', linkedin_url: '', youtube_url: '' },
  // Active providers from Admin > Integrations, per category (public fields only).
  // Until loaded: cash on delivery, the store's built-in payment method.
  integrations: { payment: [{ provider: 'cod', name: 'Cash on delivery', isDefault: true, config: { max_order_amount: 500 } }] },
};

const merge = (data) => {
  const out = {};
  Object.keys(DEFAULT_STORE_SETTINGS).forEach((section) => {
    if (section === 'integrations') return;
    out[section] = { ...DEFAULT_STORE_SETTINGS[section], ...((data && data[section]) || {}) };
  });
  // Integrations are lists per category; the server's view replaces the default entirely
  out.integrations = (data && data.integrations) || DEFAULT_STORE_SETTINGS.integrations;
  return out;
};

let cached = null;
let inflight = null;
const listeners = new Set();

function load(force = false) {
  if (!force && (cached || inflight)) return inflight || Promise.resolve(cached);
  inflight = configApi.get('/public-settings')
    .then((res) => { cached = merge(res.data); })
    .catch(() => { cached = cached || merge(null); })
    .finally(() => {
      inflight = null;
      listeners.forEach((fn) => fn(cached));
    });
  return inflight;
}

// Call after an admin saves settings so open pages pick up the change
export function refreshStoreSettings() {
  return load(true);
}

// Order totals from the store's tax and shipping settings (used by checkout)
export function calculateOrderTotals(subtotal, settings) {
  const { tax, shipping } = settings;
  let shippingCost = 0;
  if (subtotal > 0) {
    const free = shipping.enable_free_shipping && subtotal >= Number(shipping.free_shipping_min_amount);
    shippingCost = free || !shipping.enable_flat_rate ? 0 : Number(shipping.flat_rate_cost) || 0;
  }
  const taxAmount = tax.enable_tax ? subtotal * (Number(tax.tax_rate) || 0) : 0;
  return { shippingCost, tax: taxAmount, total: subtotal + shippingCost + taxAmount };
}

export default function useStoreSettings() {
  const [settings, setSettings] = useState(cached || merge(null));
  useEffect(() => {
    listeners.add(setSettings);
    load();
    return () => listeners.delete(setSettings);
  }, []);
  return settings;
}
