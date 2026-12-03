/**
 * MixpanelProvider.js
 *
 * Mixpanel analytics provider implementation.
 * Uses Mixpanel's JavaScript SDK.
 */

import AnalyticsProviderInterface from '../AnalyticsProviderInterface';

class MixpanelProvider extends AnalyticsProviderInterface {
  constructor() {
    super();
    this.token = null;
    this.initialized = false;
    this.enabled = true;
    this.debugMode = false;
    this.mixpanel = null;
    this.apiHost = 'https://api.mixpanel.com';
    this.cdnHost = 'https://cdn.mxpnl.com';
  }

  getName() {
    return 'Mixpanel';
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
   * Initialize Mixpanel
   * @param {Object} config - Configuration object
   * @param {string} config.token - Mixpanel project token
   * @param {string} [config.apiHost] - Custom API host
   * @param {string} [config.cdnHost] - Custom CDN host
   * @param {boolean} [config.debugMode=false] - Enable debug mode
   * @param {Object} [config.options] - Additional Mixpanel init options
   * @returns {Promise<void>}
   */
  async initialize(config) {
    if (!config || !config.token) {
      throw new Error('Mixpanel token is required');
    }

    this.token = config.token;
    this.apiHost = config.apiHost || this.apiHost;
    this.cdnHost = config.cdnHost || this.cdnHost;
    this.debugMode = config.debugMode || false;

    // Load Mixpanel script
    await this._loadMixpanelScript();

    // Initialize Mixpanel
    this.mixpanel = window.mixpanel;

    if (!this.mixpanel) {
      throw new Error('Mixpanel failed to initialize');
    }

    this.mixpanel.init(this.token, {
      debug: this.debugMode,
      track_pageview: true,
      persistence: 'localStorage',
      api_host: this.apiHost,
      cdn: this.cdnHost,
      ...config.options
    });

    this.initialized = true;

    if (this.debugMode) {
      console.log('[MixpanelProvider] Initialized with token:', this.token);
    }
  }

  /**
   * Load Mixpanel script dynamically
   * @returns {Promise<void>}
   */
  _loadMixpanelScript() {
    return new Promise((resolve, reject) => {
      // Check if already loaded
      if (window.mixpanel && window.mixpanel.__loaded) {
        resolve();
        return;
      }

      // Check if script already exists
      const existingScript = document.querySelector('script[src*="cdn.mxpnl.com/libs/mixpanel-2-latest.min.js"]');
      if (existingScript) {
        // Wait for it to load
        const checkLoaded = setInterval(() => {
          if (window.mixpanel && window.mixpanel.__loaded) {
            clearInterval(checkLoaded);
            resolve();
          }
        }, 50);
        return;
      }

      // Create script tag
      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.async = true;
      script.src = `${this.cdnHost}/libs/mixpanel-2-latest.min.js`;
      script.onload = () => {
        // Mixpanel loads asynchronously, wait for it to be ready
        const checkLoaded = setInterval(() => {
          if (window.mixpanel && window.mixpanel.__loaded) {
            clearInterval(checkLoaded);
            resolve();
          }
        }, 50);
      };
      script.onerror = () => reject(new Error('Failed to load Mixpanel script'));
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

    this.mixpanel.track('$pageview', {
      '$current_url': page_location || window.location.href,
      '$pathname': page_path,
      '$title': page_title,
      ...custom_params
    });

    if (this.debugMode) {
      console.log('[MixpanelProvider] Page view tracked:', { page_path, page_title, page_location, custom_params });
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
      this.mixpanel.people.set(user_properties);
    }

    // Track event
    this.mixpanel.track(event_name, event_params);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Event tracked:', event_name, event_params);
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

    if (user_id) {
      this.mixpanel.identify(user_id);
    }

    // Set user properties
    if (Object.keys(user_properties).length > 0) {
      this.mixpanel.people.set(user_properties);
    }

    if (this.debugMode) {
      console.log('[MixpanelProvider] User identified:', user_id, user_properties);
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
      this.mixpanel.identify(user_id);
    }

    if (properties && Object.keys(properties).length > 0) {
      this.mixpanel.people.set(properties);
    }

    if (this.debugMode) {
      console.log('[MixpanelProvider] User properties set:', properties);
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

    // Map event names to Mixpanel e-commerce events
    const eventMap = {
      purchase: 'Purchase',
      add_to_cart: 'Add to Cart',
      remove_from_cart: 'Remove from Cart',
      begin_checkout: 'Begin Checkout',
      view_item: 'View Product',
      view_item_list: 'View Product List',
      select_item: 'Select Product',
      view_promotion: 'View Promotion',
      select_promotion: 'Select Promotion',
      refund: 'Refund'
    };

    const mpEventName = eventMap[event_name] || event_name;

    // Prepare properties
    const properties = {
      '$amount': value,
      '$currency': currency,
      'items': items.map(item => ({
        'product_id': item.id || item.item_id,
        'name': item.name || item.item_name,
        'brand': item.brand || item.item_brand,
        'category': item.category || item.item_category,
        'variant': item.variant || item.item_variant,
        'price': item.price,
        'quantity': item.quantity,
        'coupon': item.coupon
      }))
    };

    if (transaction_id) {
      properties['$transaction_id'] = transaction_id;
    }

    this.mixpanel.track(mpEventName, properties);

    // For purchase, also track revenue in people analytics
    if (event_name === 'purchase') {
      this.mixpanel.people.track_charge(value, {
        '$transaction_id': transaction_id,
        '$currency': currency,
        'items': items.length
      });
    }

    if (this.debugMode) {
      console.log('[MixpanelProvider] E-commerce event tracked:', mpEventName, properties);
    }
  }

  /**
   * Reset user data (for logout)
   * @returns {Promise<void>}
   */
  async reset() {
    if (!this.initialized) return;

    this.mixpanel.reset();

    if (this.debugMode) {
      console.log('[MixpanelProvider] User data reset');
    }
  }

  /**
   * Alias user (for funnel tracking across anonymous/authenticated)
   * @param {string} alias - Alias to set
   * @returns {Promise<void>}
   */
  async alias(alias) {
    if (!this.enabled || !this.initialized) return;

    this.mixpanel.alias(alias);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Alias set:', alias);
    }
  }

  /**
   * Track revenue (for LTV calculation)
   * @param {Object} params - Revenue parameters
   * @returns {Promise<void>}
   */
  async trackCharge(params) {
    if (!this.enabled || !this.initialized) return;

    const { amount, properties = {} } = params;

    this.mixpanel.people.track_charge(amount, properties);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Charge tracked:', amount, properties);
    }
  }

  /**
   * Append to list property
   * @param {Object} params - List append parameters
   * @returns {Promise<void>}
   */
  async appendUserProperties(params) {
    if (!this.enabled || !this.initialized) return;

    const { properties } = params;

    this.mixpanel.people.append(properties);

    if (this.debugMode) {
      console.log('[MixpanelProvider] User properties appended:', properties);
    }
  }

  /**
   * Remove from list property
   * @param {Object} params - List remove parameters
   * @returns {Promise<void>}
   */
  async removeUserProperties(params) {
    if (!this.enabled || !this.initialized) return;

    const { properties } = params;

    this.mixpanel.people.remove(properties);

    if (this.debugMode) {
      console.log('[MixpanelProvider] User properties removed:', properties);
    }
  }

  /**
   * Set group (for group analytics)
   * @param {Object} params - Group parameters
   * @returns {Promise<void>}
   */
  async setGroup(params) {
    if (!this.enabled || !this.initialized) return;

    const { group_key, group_id } = params;

    this.mixpanel.set_group(group_key, group_id);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Group set:', group_key, group_id);
    }
  }

  /**
   * Add group (for group analytics)
   * @param {Object} params - Group parameters
   * @returns {Promise<void>}
   */
  async addGroup(params) {
    if (!this.enabled || !this.initialized) return;

    const { group_key, group_id } = params;

    this.mixpanel.add_group(group_key, group_id);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Group added:', group_key, group_id);
    }
  }

  /**
   * Remove group (for group analytics)
   * @param {Object} params - Group parameters
   * @returns {Promise<void>}
   */
  async removeGroup(params) {
    if (!this.enabled || !this.initialized) return;

    const { group_key, group_id } = params;

    this.mixpanel.remove_group(group_key, group_id);

    if (this.debugMode) {
      console.log('[MixpanelProvider] Group removed:', group_key, group_id);
    }
  }

  /**
   * Set consent (for GDPR compliance)
   * @param {Object} consent - Consent settings
   * @returns {Promise<void>}
   */
  async setConsent(consent) {
    if (!this.initialized) return;

    if (consent.analytics === false) {
      this.mixpanel.opt_out_tracking();
    } else {
      this.mixpanel.opt_in_tracking();
    }

    if (this.debugMode) {
      console.log('[MixpanelProvider] Consent updated:', consent);
    }
  }
}

export default MixpanelProvider;