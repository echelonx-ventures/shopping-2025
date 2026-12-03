/**
 * GA4Provider.js
 *
 * Google Analytics 4 (GA4) provider implementation.
 * Uses gtag.js for tracking.
 */

import AnalyticsProviderInterface from '../AnalyticsProviderInterface';

class GA4Provider extends AnalyticsProviderInterface {
  constructor() {
    super();
    this.measurementId = null;
    this.apiSecret = null;
    this.initialized = false;
    this.enabled = true;
    this.debugMode = false;
    this.dataLayerName = 'dataLayer';
  }

  getName() {
    return 'GA4';
  }

  isInitialized() {
    return this.initialized;
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  /**
   * Initialize GA4 with measurement ID and optional API secret
   * @param {Object} config - Configuration object
   * @param {string} config.measurementId - GA4 Measurement ID (G-XXXXXXXXXX)
   * @param {string} [config.apiSecret] - GA4 API Secret for server-side events
   * @param {boolean} [config.debugMode=false] - Enable debug mode
   * @param {string} [config.dataLayerName='dataLayer'] - Custom dataLayer name
   * @returns {Promise<void>}
   */
  async initialize(config) {
    if (!config || !config.measurementId) {
      throw new Error('GA4 Measurement ID is required');
    }

    this.measurementId = config.measurementId;
    this.apiSecret = config.apiSecret || null;
    this.debugMode = config.debugMode || false;
    this.dataLayerName = config.dataLayerName || 'dataLayer';

    // Initialize dataLayer
    window[this.dataLayerName] = window[this.dataLayerName] || [];

    // Load gtag script
    await this._loadGtagScript();

    // Initialize gtag
    window.gtag = window.gtag || function() {
      window[this.dataLayerName].push(arguments);
    };

    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, {
      debug_mode: this.debugMode,
      send_page_view: true
    });

    this.initialized = true;

    if (this.debugMode) {
      console.log('[GA4Provider] Initialized with measurement ID:', this.measurementId);
    }
  }

  /**
   * Load gtag.js script dynamically
   * @returns {Promise<void>}
   */
  _loadGtagScript() {
    return new Promise((resolve, reject) => {
      // Check if already loaded
      if (document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${this.measurementId}"]`)) {
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load GA4 gtag script'));
      document.head.appendChild(script);
    });
  }

  /**
   * Track a page view
   * @param {Object} params - Page view parameters
   * @returns {Promise<void>}
   */
  async trackPageView(params) {
    if (!this.enabled || !this.initialized) return;

    const { page_path, page_title, page_location, custom_params = {} } = params;

    const gtagParams = {
      page_path,
      page_title,
      page_location: page_location || window.location.href,
      ...custom_params
    };

    window.gtag('event', 'page_view', gtagParams);

    if (this.debugMode) {
      console.log('[GA4Provider] Page view tracked:', gtagParams);
    }
  }

  /**
   * Track a custom event
   * @param {Object} params - Event parameters
   * @returns {Promise<void>}
   */
  async trackEvent(params) {
    if (!this.enabled || !this.initialized) return;

    const { event_name, event_params = {}, user_properties = {} } = params;

    // Set user properties if provided
    if (Object.keys(user_properties).length > 0) {
      window.gtag('set', 'user_properties', user_properties);
    }

    window.gtag('event', event_name, event_params);

    if (this.debugMode) {
      console.log('[GA4Provider] Event tracked:', event_name, event_params);
    }
  }

  /**
   * Identify user
   * @param {Object} params - User identification parameters
   * @returns {Promise<void>}
   */
  async identify(params) {
    if (!this.enabled || !this.initialized) return;

    const { user_id, user_properties = {} } = params;

    // Set user ID
    if (user_id) {
      window.gtag('set', 'user_id', user_id);
    }

    // Set user properties
    if (Object.keys(user_properties).length > 0) {
      window.gtag('set', 'user_properties', user_properties);
    }

    if (this.debugMode) {
      console.log('[GA4Provider] User identified:', user_id, user_properties);
    }
  }

  /**
   * Set user properties
   * @param {Object} params - User properties
   * @returns {Promise<void>}
   */
  async setUserProperties(params) {
    if (!this.enabled || !this.initialized) return;

    const { user_id, properties } = params;

    if (user_id) {
      window.gtag('set', 'user_id', user_id);
    }

    if (properties && Object.keys(properties).length > 0) {
      window.gtag('set', 'user_properties', properties);
    }

    if (this.debugMode) {
      console.log('[GA4Provider] User properties set:', properties);
    }
  }

  /**
   * Track e-commerce events
   * @param {Object} params - E-commerce event parameters
   * @returns {Promise<void>}
   */
  async trackEcommerceEvent(params) {
    if (!this.enabled || !this.initialized) return;

    const { event_name, items, value, currency = 'USD', transaction_id } = params;

    const ecommerceParams = {
      currency,
      value,
      items: items.map(item => ({
        item_id: item.id || item.item_id,
        item_name: item.name || item.item_name,
        affiliation: item.affiliation,
        coupon: item.coupon,
        discount: item.discount,
        index: item.index,
        item_brand: item.brand || item.item_brand,
        item_category: item.category || item.item_category,
        item_category2: item.item_category2,
        item_category3: item.item_category3,
        item_category4: item.item_category4,
        item_category5: item.item_category5,
        item_list_id: item.list_id || item.item_list_id,
        item_list_name: item.list_name || item.item_list_name,
        item_variant: item.variant || item.item_variant,
        location_id: item.location_id,
        price: item.price,
        quantity: item.quantity
      }))
    };

    if (transaction_id) {
      ecommerceParams.transaction_id = transaction_id;
    }

    window.gtag('event', event_name, ecommerceParams);

    if (this.debugMode) {
      console.log('[GA4Provider] E-commerce event tracked:', event_name, ecommerceParams);
    }
  }

  /**
   * Reset user data (for logout)
   * @returns {Promise<void>}
   */
  async reset() {
    if (!this.initialized) return;

    window.gtag('set', 'user_id', null);
    window.gtag('set', 'user_properties', null);

    if (this.debugMode) {
      console.log('[GA4Provider] User data reset');
    }
  }

  /**
   * Set consent mode (for GDPR/CCPA compliance)
   * @param {Object} consent - Consent settings
   * @returns {Promise<void>}
   */
  async setConsent(consent) {
    if (!this.initialized) return;

    window.gtag('consent', 'update', consent);

    if (this.debugMode) {
      console.log('[GA4Provider] Consent updated:', consent);
    }
  }
}

export default GA4Provider;