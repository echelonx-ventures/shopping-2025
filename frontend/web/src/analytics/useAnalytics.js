/**
 * useAnalytics.js
 *
 * React hook for easy analytics integration in components.
 */

import { useEffect, useCallback, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import analyticsManager, { ANALYTICS_EVENTS, ECOMMERCE_EVENTS } from './index';

/**
 * Hook for analytics tracking
 * @returns {Object} Analytics methods
 */
export const useAnalytics = () => {
  const dispatch = useDispatch();

  // Get user from Redux store (adjust selector based on your auth slice)
  const user = useSelector(state => state.auth?.user || null);
  const isAuthenticated = useSelector(state => state.auth?.isAuthenticated || false);

  // Initialize user tracking when auth state changes
  useEffect(() => {
    if (isAuthenticated && user) {
      analyticsManager.identify({
        user_id: user.user_id || user.id,
        user_properties: {
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
          user_type: user.user_type,
          created_at: user.created_at
        }
      });
    } else if (!isAuthenticated) {
      analyticsManager.reset();
    }
  }, [isAuthenticated, user]);

  // Track page view
  const trackPageView = useCallback(async (params) => {
    await analyticsManager.trackPageView(params);
  }, []);

  // Track current page automatically
  const trackCurrentPage = useCallback(async (customParams) => {
    await analyticsManager.trackCurrentPage(customParams);
  }, []);

  // Track custom event
  const trackEvent = useCallback(async (eventName, eventParams = {}, userProperties = {}) => {
    await analyticsManager.trackEvent({
      event_name: eventName,
      event_params: eventParams,
      user_properties: userProperties
    });
  }, []);

  // Track click
  const trackClick = useCallback(async (params) => {
    await analyticsManager.trackClick(params);
  }, []);

  // Track form submit
  const trackFormSubmit = useCallback(async (params) => {
    await analyticsManager.trackFormSubmit(params);
  }, []);

  // Track search
  const trackSearch = useCallback(async (params) => {
    await analyticsManager.trackSearch(params);
  }, []);

  // E-commerce tracking
  const trackAddToCart = useCallback(async (params) => {
    await analyticsManager.trackAddToCart(params);
  }, []);

  const trackPurchase = useCallback(async (params) => {
    await analyticsManager.trackPurchase(params);
  }, []);

  const trackBeginCheckout = useCallback(async (params) => {
    await analyticsManager.trackBeginCheckout(params);
  }, []);

  const trackViewItem = useCallback(async (params) => {
    await analyticsManager.trackViewItem(params);
  }, []);

  const trackEcommerceEvent = useCallback(async (params) => {
    await analyticsManager.trackEcommerceEvent(params);
  }, []);

  // User management
  const identify = useCallback(async (params) => {
    await analyticsManager.identify(params);
  }, []);

  const setUserProperties = useCallback(async (params) => {
    await analyticsManager.setUserProperties(params);
  }, []);

  const reset = useCallback(async () => {
    await analyticsManager.reset();
  }, []);

  // Consent management
  const setConsent = useCallback(async (consent) => {
    await analyticsManager.setConsent(consent);
  }, []);

  // Provider management
  const setProviderEnabled = useCallback((providerName, enabled) => {
    analyticsManager.setProviderEnabled(providerName, enabled);
  }, []);

  const isProviderEnabled = useCallback((providerName) => {
    return analyticsManager.isProviderEnabled(providerName);
  }, []);

  return useMemo(() => ({
    // Core tracking
    trackPageView,
    trackCurrentPage,
    trackEvent,
    trackClick,
    trackFormSubmit,
    trackSearch,

    // E-commerce
    trackAddToCart,
    trackPurchase,
    trackBeginCheckout,
    trackViewItem,
    trackEcommerceEvent,

    // User management
    identify,
    setUserProperties,
    reset,

    // Consent
    setConsent,

    // Provider management
    setProviderEnabled,
    isProviderEnabled,

    // Constants
    EVENTS: ANALYTICS_EVENTS,
    ECOMMERCE_EVENTS
  }), [
    trackPageView,
    trackCurrentPage,
    trackEvent,
    trackClick,
    trackFormSubmit,
    trackSearch,
    trackAddToCart,
    trackPurchase,
    trackBeginCheckout,
    trackViewItem,
    trackEcommerceEvent,
    identify,
    setUserProperties,
    reset,
    setConsent,
    setProviderEnabled,
    isProviderEnabled
  ]);
};

/**
 * Hook for tracking page views automatically on route change
 * @param {Object} params - Additional parameters to include with page view
 */
export const usePageTracking = (params = {}) => {
  const { trackCurrentPage } = useAnalytics();
  const location = useSelector(state => state.router?.location || window.location);

  useEffect(() => {
    trackCurrentPage(params);
  }, [location.pathname, trackCurrentPage, params]);
};

/**
 * Hook for tracking component mount/unmount as events
 * @param {string} componentName - Name of the component
 * @param {Object} [additionalParams] - Additional parameters
 */
export const useComponentTracking = (componentName, additionalParams = {}) => {
  const { trackEvent } = useAnalytics();

  useEffect(() => {
    trackEvent('component_mount', { component: componentName, ...additionalParams });

    return () => {
      trackEvent('component_unmount', { component: componentName, ...additionalParams });
    };
  }, [componentName, trackEvent, additionalParams]);
};

export default useAnalytics;