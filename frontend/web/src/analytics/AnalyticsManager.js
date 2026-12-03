/**
 * AnalyticsManager.js
 *
 * Central manager for all analytics providers.
 * Handles initialization, event routing, and provider management.
 */

import AnalyticsProviderInterface from './AnalyticsProviderInterface';
import GA4Provider from './providers/GA4Provider';
import MatomoProvider from './providers/MatomoProvider';
import MixpanelProvider from './providers/MixpanelProvider';

class AnalyticsManager {
  constructor() {
    this.providers = new Map();
    this.initialized = false;
    this.config = null;
    this.consent = {
      analytics: true,
      marketing: true,
      preferences: true
    };
    this.userId = null;
    this.userProperties = {};
    this.pageViewQueue = [];
    this.eventQueue = [];
    this.processingQueue = false;
  }

  /**
   * Get singleton instance
   */
  static getInstance() {
    if (!AnalyticsManager._instance) {
      AnalyticsManager._instance = new AnalyticsManager();
    }
    return AnalyticsManager._instance;
  }

  /**
   * Initialize analytics with configuration
   * @param {Object} config - Configuration object
   * @param {Object} config.providers - Provider configurations
   * @param {Object} config.consent - Initial consent settings
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    if (this.initialized) {
      console.warn('[AnalyticsManager] Already initialized');
      return;
    }

    this.config = config;
    this.consent = { ...this.consent, ...config.consent };

    // Initialize providers
    const providerConfigs = config.providers || {};

    for (const [providerName, providerConfig] of Object.entries(providerConfigs)) {
      if (!providerConfig.enabled) continue;

      try {
        await this._initializeProvider(providerName, providerConfig);
      } catch (error) {
        console.error(`[AnalyticsManager] Failed to initialize ${providerName}:`, error);
      }
    }

    this.initialized = true;

    // Process queued events
    await this._processQueues();

    // Set initial consent
    await this.setConsent(this.consent);

    console.log('[AnalyticsManager] Initialized with providers:', Array.from(this.providers.keys()));
  }

  /**
   * Initialize a single provider
   * @private
   */
  async _initializeProvider(providerName, config) {
    let provider;

    switch (providerName.toLowerCase()) {
      case 'ga4':
      case 'google-analytics':
      case 'googleanalytics':
        provider = new GA4Provider();
        break;
      case 'matomo':
      case 'piwik':
        provider = new MatomoProvider();
        break;
      case 'mixpanel':
        provider = new MixpanelProvider();
        break;
      default:
        console.warn(`[AnalyticsManager] Unknown provider: ${providerName}`);
        return;
    }

    await provider.initialize(config);
    this.providers.set(providerName.toLowerCase(), provider);

    // Set consent for this provider
    await provider.setConsent(this.consent);
  }

  /**
   * Process queued events
   * @private
   */
  async _processQueues() {
    if (this.processingQueue) return;
    this.processingQueue = true;

    // Process page view queue
    for (const params of this.pageViewQueue) {
      await this.trackPageView(params);
    }
    this.pageViewQueue = [];

    // Process event queue
    for (const params of this.eventQueue) {
      await this.trackEvent(params);
    }
    this.eventQueue = [];

    this.processingQueue = false;
  }

  /**
   * Track page view across all enabled providers
   * @param {Object} params - Page view parameters
   * @returns {Promise<void>}
   */
  async trackPageView(params) {
    if (!this.initialized) {
      this.pageViewQueue.push(params);
      return;
    }

    const enhancedParams = {
      ...params,
      timestamp: Date.now(),
      user_id: this.userId
    };

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.trackPageView(enhancedParams).catch(err => {
          console.error(`[AnalyticsManager] ${name} page view error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Track event across all enabled providers
   * @param {Object} params - Event parameters
   * @returns {Promise<void>}
   */
  async trackEvent(params) {
    if (!this.initialized) {
      this.eventQueue.push(params);
      return;
    }

    const enhancedParams = {
      ...params,
      timestamp: Date.now(),
      user_id: this.userId,
      user_properties: { ...this.userProperties, ...params.user_properties }
    };

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.trackEvent(enhancedParams).catch(err => {
          console.error(`[AnalyticsManager] ${name} event error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Identify user across all providers
   * @param {Object} params - User identification parameters
   * @returns {Promise<void>}
   */
  async identify(params) {
    const { user_id, user_properties = {} } = params;

    this.userId = user_id;
    this.userProperties = { ...this.userProperties, ...user_properties };

    if (!this.initialized) return;

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.identify({ user_id, user_properties }).catch(err => {
          console.error(`[AnalyticsManager] ${name} identify error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Set user properties across all providers
   * @param {Object} params - User properties
   * @returns {Promise<void>}
   */
  async setUserProperties(params) {
    const { user_id, properties } = params;

    if (user_id) {
      this.userId = user_id;
    }

    this.userProperties = { ...this.userProperties, ...properties };

    if (!this.initialized) return;

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.setUserProperties({ user_id: this.userId, properties }).catch(err => {
          console.error(`[AnalyticsManager] ${name} setUserProperties error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Track e-commerce event across all providers
   * @param {Object} params - E-commerce event parameters
   * @returns {Promise<void>}
   */
  async trackEcommerceEvent(params) {
    if (!this.initialized) return;

    const enhancedParams = {
      ...params,
      timestamp: Date.now(),
      user_id: this.userId
    };

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.trackEcommerceEvent(enhancedParams).catch(err => {
          console.error(`[AnalyticsManager] ${name} ecommerce error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Reset user data across all providers (for logout)
   * @returns {Promise<void>}
   */
  async reset() {
    this.userId = null;
    this.userProperties = {};

    if (!this.initialized) return;

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isEnabled() && provider.isInitialized()) {
        promises.push(provider.reset().catch(err => {
          console.error(`[AnalyticsManager] ${name} reset error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Set consent across all providers
   * @param {Object} consent - Consent settings
   * @returns {Promise<void>}
   */
  async setConsent(consent) {
    this.consent = { ...this.consent, ...consent };

    if (!this.initialized) return;

    const promises = [];
    for (const [name, provider] of this.providers) {
      if (provider.isInitialized() && typeof provider.setConsent === 'function') {
        promises.push(provider.setConsent(this.consent).catch(err => {
          console.error(`[AnalyticsManager] ${name} consent error:`, err);
        }));
      }
    }

    await Promise.all(promises);
  }

  /**
   * Enable/disable a specific provider
   * @param {string} providerName - Provider name
   * @param {boolean} enabled - Whether to enable
   */
  setProviderEnabled(providerName, enabled) {
    const provider = this.providers.get(providerName.toLowerCase());
    if (provider) {
      provider.setEnabled(enabled);
    }
  }

  /**
   * Check if a provider is enabled
   * @param {string} providerName - Provider name
   * @returns {boolean}
   */
  isProviderEnabled(providerName) {
    const provider = this.providers.get(providerName.toLowerCase());
    return provider ? provider.isEnabled() : false;
  }

  /**
   * Get all provider names
   * @returns {string[]}
   */
  getProviderNames() {
    return Array.from(this.providers.keys());
  }

  /**
   * Get a specific provider instance
   * @param {string} providerName - Provider name
   * @returns {AnalyticsProviderInterface|null}
   */
  getProvider(providerName) {
    return this.providers.get(providerName.toLowerCase()) || null;
  }

  /**
   * Add a custom provider
   * @param {string} name - Provider name
   * @param {AnalyticsProviderInterface} provider - Provider instance
   */
  addProvider(name, provider) {
    if (!(provider instanceof AnalyticsProviderInterface)) {
      throw new Error('Provider must implement AnalyticsProviderInterface');
    }
    this.providers.set(name.toLowerCase(), provider);
  }

  /**
   * Remove a provider
   * @param {string} providerName - Provider name
   */
  removeProvider(providerName) {
    this.providers.delete(providerName.toLowerCase());
  }

  /**
   * Get current user ID
   * @returns {string|null}
   */
  getUserId() {
    return this.userId;
  }

  /**
   * Get current user properties
   * @returns {Object}
   */
  getUserProperties() {
    return { ...this.userProperties };
  }

  /**
   * Get consent status
   * @returns {Object}
   */
  getConsent() {
    return { ...this.consent };
  }

  /**
   * Check if initialized
   * @returns {boolean}
   */
  isInitialized() {
    return this.initialized;
  }

  /**
   * Reset the singleton instance for testing purposes
   * @returns {void}
   */
  static resetForTesting() {
    if (AnalyticsManager._instance) {
      // Clear providers
      AnalyticsManager._instance.providers.clear();
      AnalyticsManager._instance.initialized = false;
      AnalyticsManager._instance.config = null;
      AnalyticsManager._instance.consent = {
        analytics: true,
        marketing: true,
        preferences: true
      };
      AnalyticsManager._instance.userId = null;
      AnalyticsManager._instance.userProperties = {};
      AnalyticsManager._instance.pageViewQueue = [];
      AnalyticsManager._instance.eventQueue = [];
      AnalyticsManager._instance.processingQueue = false;
    }
    AnalyticsManager._instance = null;
  }

  /**
   * Track page view with automatic page detection
   * @param {Object} [customParams] - Custom parameters
   * @returns {Promise<void>}
   */
  async trackCurrentPage(customParams = {}) {
    return this.trackPageView({
      page_path: window.location.pathname,
      page_title: document.title,
      page_location: window.location.href,
      custom_params: customParams
    });
  }

  /**
   * Track click event
   * @param {Object} params - Click parameters
   * @returns {Promise<void>}
   */
  async trackClick(params) {
    return this.trackEvent({
      event_name: 'click',
      event_params: {
        element_id: params.element_id,
        element_class: params.element_class,
        element_text: params.element_text,
        element_tag: params.element_tag,
        href: params.href,
        ...params.custom_params
      }
    });
  }

  /**
   * Track form submission
   * @param {Object} params - Form parameters
   * @returns {Promise<void>}
   */
  async trackFormSubmit(params) {
    return this.trackEvent({
      event_name: 'form_submit',
      event_params: {
        form_id: params.form_id,
        form_name: params.form_name,
        form_action: params.form_action,
        ...params.custom_params
      }
    });
  }

  /**
   * Track search
   * @param {Object} params - Search parameters
   * @returns {Promise<void>}
   */
  async trackSearch(params) {
    return this.trackEvent({
      event_name: 'search',
      event_params: {
        search_term: params.search_term,
        results_count: params.results_count,
        category: params.category,
        ...params.custom_params
      }
    });
  }

  /**
   * Track add to cart
   * @param {Object} params - Cart parameters
   * @returns {Promise<void>}
   */
  async trackAddToCart(params) {
    return this.trackEcommerceEvent({
      event_name: 'add_to_cart',
      items: params.items,
      value: params.value,
      currency: params.currency,
      transaction_id: params.transaction_id
    });
  }

  /**
   * Track purchase
   * @param {Object} params - Purchase parameters
   * @returns {Promise<void>}
   */
  async trackPurchase(params) {
    return this.trackEcommerceEvent({
      event_name: 'purchase',
      items: params.items,
      value: params.value,
      currency: params.currency,
      transaction_id: params.transaction_id
    });
  }

  /**
   * Track begin checkout
   * @param {Object} params - Checkout parameters
   * @returns {Promise<void>}
   */
  async trackBeginCheckout(params) {
    return this.trackEcommerceEvent({
      event_name: 'begin_checkout',
      items: params.items,
      value: params.value,
      currency: params.currency
    });
  }

  /**
   * Track view item
   * @param {Object} params - View item parameters
   * @returns {Promise<void>}
   */
  async trackViewItem(params) {
    return this.trackEcommerceEvent({
      event_name: 'view_item',
      items: params.items,
      value: params.value,
      currency: params.currency
    });
  }
}

// Export singleton instance
const analyticsManager = AnalyticsManager.getInstance();

export default analyticsManager;
export { AnalyticsManager };