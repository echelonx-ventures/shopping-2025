// Payment providers with a working checkout flow in the storefront.
// A provider turned on in Admin > Integrations is offered to customers only once
// its flow is listed here, so nobody can place an order with a method that
// doesn't actually collect payment.
export const CHECKOUT_FLOWS = {
  cod: { label: 'Cash on Delivery' },
};

// Active, checkout-ready payment providers, default first. Pass an order total
// to also apply per-provider limits (e.g. the cash-on-delivery maximum).
export function availablePaymentMethods(storeSettings, total) {
  return (storeSettings?.integrations?.payment || [])
    .filter((p) => CHECKOUT_FLOWS[p.provider])
    .filter((p) => {
      if (total === undefined || p.provider !== 'cod') return true;
      const limit = Number(p.config?.max_order_amount) || 0;
      return !limit || total <= limit;
    })
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}
