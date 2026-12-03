/**
 * AnalyticsProviderInterface.js
 *
 * Abstract interface for analytics providers.
 * All analytics providers (GA4, Matomo, Mixpanel) must implement this interface.
 */

export class AnalyticsProviderInterface {
  /**
   * Initialize the analytics provider
   * @param {Object} config - Configuration object for the provider
   * @returns {Promise<void>}
   */
  async initialize(config) {
    throw new Error('initialize() must be implemented by subclass');
  }

  /**
   * Track a page view
   * @param {Object} params - Page view parameters
   * @param {string} params.page_path - The path of the page
   * @param {string} params.page_title - The title of the page
   * @param {string} [params.page_location] - Full URL of the page
   * @param {Object} [params.custom_params] - Custom parameters
   * @returns {Promise<void>}
   */
  async trackPageView(params) {
    throw new Error('trackPageView() must be implemented by subclass');
  }

  /**
   * Track a custom event
   * @param {Object} params - Event parameters
   * @param {string} params.event_name - Name of the event
   * @param {Object} [params.event_params] - Event parameters
   * @param {Object} [params.user_properties] - User properties to associate with event
   * @returns {Promise<void>}
   */
  async trackEvent(params) {
    throw new Error('trackEvent() must be implemented by subclass');
  }

  /**
   * Track user identification
   * @param {Object} params - User identification parameters
   * @param {string} params.user_id - Unique user identifier
   * @param {Object} [params.user_properties] - User properties
   * @returns {Promise<void>}
   */
  async identify(params) {
    throw new Error('identify() must be implemented by subclass');
  }

  /**
   * Set user properties
   * @param {Object} params - User properties
   * @param {string} params.user_id - Unique user identifier
   * @param {Object} params.properties - User properties to set
   * @returns {Promise<void>}
   */
  async setUserProperties(params) {
    throw new Error('setUserProperties() must be implemented by subclass');
  }

  /**
   * Track e-commerce events (purchase, add_to_cart, etc.)
   * @param {Object} params - E-commerce event parameters
   * @param {string} params.event_name - E-commerce event name (purchase, add_to_cart, remove_from_cart, begin_checkout, view_item, etc.)
   * @param {Object} params.items - Array of items
   * @param {Object} [params.value] - Transaction value
   * @param {string} [params.currency] - Currency code
   * @param {string} [params.transaction_id] - Transaction ID
   * @returns {Promise<void>}
   */
  async trackEcommerceEvent(params) {
    throw new Error('trackEcommerceEvent() must be implemented by subclass');
  }

  /**
   * Reset/clear user data (for logout)
   * @returns {Promise<void>}
   */
  async reset() {
    throw new Error('reset() must be implemented by subclass');
  }

  /**
   * Check if provider is initialized
   * @returns {boolean}
   */
  isInitialized() {
    throw new Error('isInitialized() must be implemented by subclass');
  }

  /**
   * Get provider name
   * @returns {string}
   */
  getName() {
    throw new Error('getName() must be implemented by subclass');
  }

  /**
   * Enable/disable provider
   * @param {boolean} enabled - Whether to enable the provider
   */
  setEnabled(enabled) {
    throw new Error('setEnabled() must be implemented by subclass');
  }

  /**
   * Check if provider is enabled
   * @returns {boolean}
   */
  isEnabled() {
    throw new Error('isEnabled() must be implemented by subclass');
  }
}

export default AnalyticsProviderInterface;