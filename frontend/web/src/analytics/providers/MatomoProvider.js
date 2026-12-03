/**
 * MatomoProvider.js
 *
 * Matomo (formerly Piwik) analytics provider implementation.
 * Uses Matomo's JavaScript tracker.
 */

import AnalyticsProviderInterface from '../AnalyticsProviderInterface';

class MatomoProvider extends AnalyticsProviderInterface {
  constructor() {
    super();
    this.siteId = null;
    this.matomoUrl = null;
    this.trackerUrl = null;
    this.initialized = false;
    this.enabled = true;
    this.debugMode = false;
    this.userId = null;
    this.customVariables = {};
    this._paq = null;
  }

  getName() {
    return 'Matomo';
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
   * Initialize Matomo tracker
   * @param {Object} config - Configuration object
   * @param {string} config.matomoUrl - Matomo server URL (e.g., 'https://matomo.example.com')
   * @param {number|string} config.siteId - Site ID in Matomo
   * @param {string} [config.trackerUrl] - Custom tracker URL (defaults to matomoUrl + '/matomo.php')
   * @param {boolean} [config.debugMode=false] - Enable debug mode
   * @param {boolean} [config.enableLinkTracking=true] - Enable link tracking
   * @param {boolean} [config.enableHeartBeatTimer=false] - Enable heart beat timer
   * @returns {Promise<void>}
   */
  async initialize(config) {
    if (!config || !config.matomoUrl || !config.siteId) {
      throw new Error('Matomo URL and Site ID are required');
    }

    this.matomoUrl = config.matomoUrl.replace(/\/$/, '');
    this.siteId = config.siteId;
    this.trackerUrl = config.trackerUrl || `${this.matomoUrl}/matomo.php`;
    this.debugMode = config.debugMode || false;
    this.enableLinkTracking = config.enableLinkTracking !== false;
    this.enableHeartBeatTimer = config.enableHeartBeatTimer || false;

    // Initialize _paq array
    window._paq = window._paq || [];
    this._paq = window._paq;

    // Set tracker URL and site ID
    this._paq.push(['setTrackerUrl', this.trackerUrl]);
    this._paq.push(['setSiteId', this.siteId]);

    // Enable/disable features
    if (this.enableLinkTracking) {
      this._paq.push(['enableLinkTracking']);
    }

    if (this.enableHeartBeatTimer) {
      this._paq.push(['enableHeartBeatTimer']);
    }

    // Load Matomo script
    await this._loadMatomoScript();

    this.initialized = true;

    if (this.debugMode) {
      console.log('[MatomoProvider] Initialized with site ID:', this.siteId, 'URL:', this.matomoUrl);
    }
  }

  /**
   * Load Matomo script dynamically
   * @returns {Promise<void>}
   */
  _loadMatomoScript() {
    return new Promise((resolve, reject) => {
      // Check if already loaded
      const existingScript = document.querySelector(`script[src*="${this.matomoUrl}/matomo.js"]`);
      if (existingScript) {
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.src = `${this.matomoUrl}/matomo.js`;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Matomo script'));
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

    // Set custom title if provided
    if (page_title) {
      this._paq.push(['setDocumentTitle', page_title]);
    }

    // Set custom URL if provided
    if (page_location) {
      this._paq.push(['setCustomUrl', page_location]);
    }

    // Set custom variables
    Object.entries(custom_params).forEach(([key, value]) => {
      this._paq.push(['setCustomVariable', this._getNextCustomVariableSlot(), key, value, 'page']);
    });

    // Track page view
    this._paq.push(['trackPageView']);

    if (this.debugMode) {
      console.log('[MatomoProvider] Page view tracked:', { page_path, page_title, page_location, custom_params });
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

    // Set user properties as custom variables
    Object.entries(user_properties).forEach(([key, value]) => {
      this._paq.push(['setCustomVariable', this._getNextCustomVariableSlot(), key, value, 'visit']);
    });

    // Track event using Matomo's trackEvent
    // Matomo expects: category, action, name, value
    this._paq.push([
      'trackEvent',
      event_params.category || 'Custom Event',
      event_name,
      event_params.label || '',
      event_params.value || 0
    ]);

    if (this.debugMode) {
      console.log('[MatomoProvider] Event tracked:', event_name, event_params);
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
      this.userId = user_id;
      this._paq.push(['setUserId', user_id]);
    }

    // Set user properties as custom variables (visit scope)
    Object.entries(user_properties).forEach(([key, value]) => {
      this._paq.push(['setCustomVariable', this._getNextCustomVariableSlot(), key, value, 'visit']);
      this.customVariables[key] = { value, scope: 'visit' };
    });

    if (this.debugMode) {
      console.log('[MatomoProvider] User identified:', user_id, user_properties);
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
      this.userId = user_id;
      this._paq.push(['setUserId', user_id]);
    }

    if (properties && Object.keys(properties).length > 0) {
      Object.entries(properties).forEach(([key, value]) => {
        this._paq.push(['setCustomVariable', this._getNextCustomVariableSlot(), key, value, 'visit']);
        this.customVariables[key] = { value, scope: 'visit' };
      });
    }

    if (this.debugMode) {
      console.log('[MatomoProvider] User properties set:', properties);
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

    // Matomo e-commerce tracking
    if (event_name === 'purchase' || event_name === 'order') {
      // Add e-commerce items
      items.forEach((item, index) => {
        this._paq.push([
          'addEcommerceItem',
          item.id || item.item_id,
          item.name || item.item_name,
          item.category || item.item_category,
          item.price || 0,
          item.quantity || 1
        ]);
      });

      // Track order
      this._paq.push([
        'trackEcommerceOrder',
        transaction_id,
        value,
        0, // subTotal (optional)
        0, // tax (optional)
        0, // shipping (optional)
        0  // discount (optional)
      ]);
    } else if (event_name === 'add_to_cart') {
      items.forEach(item => {
        this._paq.push([
          'addEcommerceItem',
          item.id || item.item_id,
          item.name || item.item_name,
          item.category || item.item_category,
          item.price || 0,
          item.quantity || 1
        ]);
      });
      this._paq.push(['trackEcommerceCartUpdate', value]);
    } else if (event_name === 'view_item') {
      items.forEach(item => {
        this._paq.push([
          'setEcommerceView',
          item.id || item.item_id,
          item.name || item.item_name,
          item.category || item.item_category,
          item.price || 0
        ]);
      });
    }

    if (this.debugMode) {
      console.log('[MatomoProvider] E-commerce event tracked:', event_name, { items, value, currency, transaction_id });
    }
  }

  /**
   * Reset user data (for logout)
   * @returns {Promise<void>}
   */
  async reset() {
    if (!this.initialized) return;

    this.userId = null;
    this._paq.push(['setUserId', '']);
    this._paq.push(['deleteCustomVariables', 'visit']);
    this.customVariables = {};

    if (this.debugMode) {
      console.log('[MatomoProvider] User data reset');
    }
  }

  /**
   * Get next available custom variable slot
   * @returns {number}
   */
  _getNextCustomVariableSlot() {
    // Matomo has 5 custom variable slots per scope
    // We'll cycle through them for page scope
    const usedSlots = Object.values(this.customVariables).filter(v => v.scope === 'page').length;
    return (usedSlots % 5) + 1;
  }

  /**
   * Track site search
   * @param {Object} params - Search parameters
   * @returns {Promise<void>}
   */
  async trackSiteSearch(params) {
    if (!this.enabled || !this.initialized) return;

    const { keyword, category, resultsCount } = params;

    this._paq.push(['trackSiteSearch', keyword, category, resultsCount]);

    if (this.debugMode) {
      console.log('[MatomoProvider] Site search tracked:', { keyword, category, resultsCount });
    }
  }

  /**
   * Track content impression/interaction
   * @param {Object} params - Content tracking parameters
   * @returns {Promise<void>}
   */
  async trackContentImpression(params) {
    if (!this.enabled || !this.initialized) return;

    const { contentName, contentPiece, contentTarget } = params;

    this._paq.push(['trackContentImpression', contentName, contentPiece, contentTarget]);

    if (this.debugMode) {
      console.log('[MatomoProvider] Content impression tracked:', { contentName, contentPiece, contentTarget });
    }
  }

  async trackContentInteraction(params) {
    if (!this.enabled || !this.initialized) return;

    const { contentName, contentPiece, contentTarget, interaction } = params;

    this._paq.push(['trackContentInteraction', contentName, contentPiece, contentTarget, interaction]);

    if (this.debugMode) {
      console.log('[MatomoProvider] Content interaction tracked:', { contentName, contentPiece, contentTarget, interaction });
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
      this._paq.push(['optUserOut']);
    } else {
      this._paq.push(['forgetUserOptOut']);
    }

    if (this.debugMode) {
      console.log('[MatomoProvider] Consent updated:', consent);
    }
  }
}

export default MatomoProvider;