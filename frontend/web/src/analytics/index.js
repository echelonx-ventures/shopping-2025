/**
 * Analytics Module Index
 *
 * Main entry point for analytics functionality.
 * Exports all providers, interfaces, and the manager.
 */

// Interface
export { AnalyticsProviderInterface } from './AnalyticsProviderInterface';

// Providers
export { default as GA4Provider } from './providers/GA4Provider';
export { default as MatomoProvider } from './providers/MatomoProvider';
export { default as MixpanelProvider } from './providers/MixpanelProvider';

// Manager
export { default as analyticsManager, AnalyticsManager } from './AnalyticsManager';

// Helper functions
export const ANALYTICS_EVENTS = {
  // Page views
  PAGE_VIEW: 'page_view',

  // User actions
  CLICK: 'click',
  FORM_SUBMIT: 'form_submit',
  SEARCH: 'search',
  SIGN_UP: 'sign_up',
  LOGIN: 'login',
  LOGOUT: 'logout',

  // E-commerce
  VIEW_ITEM: 'view_item',
  VIEW_ITEM_LIST: 'view_item_list',
  SELECT_ITEM: 'select_item',
  ADD_TO_CART: 'add_to_cart',
  REMOVE_FROM_CART: 'remove_from_cart',
  BEGIN_CHECKOUT: 'begin_checkout',
  ADD_PAYMENT_INFO: 'add_payment_info',
  ADD_SHIPPING_INFO: 'add_shipping_info',
  PURCHASE: 'purchase',
  REFUND: 'refund',

  // Promotions
  VIEW_PROMOTION: 'view_promotion',
  SELECT_PROMOTION: 'select_promotion',

  // Engagement
  SHARE: 'share',
  VIDEO_PLAY: 'video_play',
  VIDEO_COMPLETE: 'video_complete',
  FILE_DOWNLOAD: 'file_download',

  // Errors
  EXCEPTION: 'exception'
};

export const ECOMMERCE_EVENTS = {
  VIEW_ITEM: 'view_item',
  VIEW_ITEM_LIST: 'view_item_list',
  SELECT_ITEM: 'select_item',
  ADD_TO_CART: 'add_to_cart',
  REMOVE_FROM_CART: 'remove_from_cart',
  BEGIN_CHECKOUT: 'begin_checkout',
  ADD_PAYMENT_INFO: 'add_payment_info',
  ADD_SHIPPING_INFO: 'add_shipping_info',
  PURCHASE: 'purchase',
  REFUND: 'refund'
};

export const PROVIDER_NAMES = {
  GA4: 'ga4',
  MATOMO: 'matomo',
  MIXPANEL: 'mixpanel'
};

// Default configuration template
export const DEFAULT_CONFIG_TEMPLATE = {
  providers: {
    ga4: {
      enabled: false,
      measurementId: '', // G-XXXXXXXXXX
      apiSecret: '', // Optional, for server-side events
      debugMode: false,
      dataLayerName: 'dataLayer'
    },
    matomo: {
      enabled: false,
      matomoUrl: '', // https://matomo.example.com
      siteId: 1,
      trackerUrl: '', // Optional, defaults to matomoUrl/matomo.php
      debugMode: false,
      enableLinkTracking: true,
      enableHeartBeatTimer: false
    },
    mixpanel: {
      enabled: false,
      token: '', // Mixpanel project token
      apiHost: 'https://api.mixpanel.com',
      cdnHost: 'https://cdn.mxpnl.com',
      debugMode: false,
      options: {}
    }
  },
  consent: {
    analytics: true,
    marketing: false,
    preferences: true
  }
};

export default {
  AnalyticsProviderInterface,
  GA4Provider,
  MatomoProvider,
  MixpanelProvider,
  analyticsManager,
  AnalyticsManager,
  ANALYTICS_EVENTS,
  ECOMMERCE_EVENTS,
  PROVIDER_NAMES,
  DEFAULT_CONFIG_TEMPLATE
};