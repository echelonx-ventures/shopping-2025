/**
 * AnalyticsInitializer.jsx
 *
 * Component to initialize analytics on app startup.
 * Reads configuration from environment variables or config service.
 */

import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import analyticsManager, { DEFAULT_CONFIG_TEMPLATE } from './index';

const AnalyticsInitializer = ({ children, config: propsConfig }) => {
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState(null);

  // Get config from Redux (admin config service) or use props/environment
  const adminConfig = useSelector(state => state.admin?.config || {});
  const user = useSelector(state => state.auth?.user || null);
  const isAuthenticated = useSelector(state => state.auth?.isAuthenticated || false);

  useEffect(() => {
    const initializeAnalytics = async () => {
      try {
        // Build configuration from multiple sources
        const config = buildConfig(propsConfig, adminConfig);

        if (config && Object.keys(config.providers || {}).length > 0) {
          await analyticsManager.initialize(config);
        }

        setInitialized(true);
      } catch (err) {
        console.error('[AnalyticsInitializer] Initialization failed:', err);
        setError(err.message);
        setInitialized(true); // Still render children even if analytics fails
      }
    };

    initializeAnalytics();
  }, [propsConfig, adminConfig]);

  // Sync user identification with auth state
  useEffect(() => {
    if (initialized && isAuthenticated && user) {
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
    } else if (initialized && !isAuthenticated) {
      analyticsManager.reset();
    }
  }, [initialized, isAuthenticated, user]);

  // Track page views on route change (if not using withAnalytics HOC)
  useEffect(() => {
    if (!initialized) return;

    const handleRouteChange = () => {
      analyticsManager.trackCurrentPage();
    };

    // Listen for route changes (works with react-router v6)
    window.addEventListener('popstate', handleRouteChange);

    // Also track initial page view
    analyticsManager.trackCurrentPage();

    return () => {
      window.removeEventListener('popstate', handleRouteChange);
    };
  }, [initialized]);

  if (error) {
    console.warn('[AnalyticsInitializer] Analytics disabled due to error:', error);
  }

  return children;
};

/**
 * Build analytics configuration from multiple sources
 * Priority: props > admin config > environment variables
 */
function buildConfig(propsConfig, adminConfig) {
  // Start with defaults
  const config = {
    providers: { ...DEFAULT_CONFIG_TEMPLATE.providers },
    consent: { ...DEFAULT_CONFIG_TEMPLATE.consent }
  };

  // Apply props config
  if (propsConfig) {
    if (propsConfig.providers) {
      config.providers = { ...config.providers, ...propsConfig.providers };
    }
    if (propsConfig.consent) {
      config.consent = { ...config.consent, ...propsConfig.consent };
    }
  }

  // Apply admin config (from backend)
  if (adminConfig?.seo) {
    const seo = adminConfig.seo;

    // GA4
    if (seo.google_analytics_id) {
      config.providers.ga4 = {
        ...config.providers.ga4,
        enabled: true,
        measurementId: seo.google_analytics_id
      };
    }

    // Add other provider configs from admin config if available
    if (adminConfig.analytics) {
      const analyticsConfig = adminConfig.analytics;

      if (analyticsConfig.matomo_url && analyticsConfig.matomo_site_id) {
        config.providers.matomo = {
          ...config.providers.matomo,
          enabled: true,
          matomoUrl: analyticsConfig.matomo_url,
          siteId: analyticsConfig.matomo_site_id
        };
      }

      if (analyticsConfig.mixpanel_token) {
        config.providers.mixpanel = {
          ...config.providers.mixpanel,
          enabled: true,
          token: analyticsConfig.mixpanel_token
        };
      }
    }
  }

  // Apply environment variables (highest priority for secrets)
  if (process.env.REACT_APP_GA4_MEASUREMENT_ID) {
    config.providers.ga4 = {
      ...config.providers.ga4,
      enabled: true,
      measurementId: process.env.REACT_APP_GA4_MEASUREMENT_ID
    };
  }

  if (process.env.REACT_APP_MATOMO_URL && process.env.REACT_APP_MATOMO_SITE_ID) {
    config.providers.matomo = {
      ...config.providers.matomo,
      enabled: true,
      matomoUrl: process.env.REACT_APP_MATOMO_URL,
      siteId: parseInt(process.env.REACT_APP_MATOMO_SITE_ID, 10)
    };
  }

  if (process.env.REACT_APP_MIXPANEL_TOKEN) {
    config.providers.mixpanel = {
      ...config.providers.mixpanel,
      enabled: true,
      token: process.env.REACT_APP_MIXPANEL_TOKEN
    };
  }

  // Filter out disabled providers
  const enabledProviders = {};
  for (const [key, providerConfig] of Object.entries(config.providers)) {
    if (providerConfig.enabled && providerConfig.measurementId ||
        providerConfig.enabled && providerConfig.matomoUrl ||
        providerConfig.enabled && providerConfig.token) {
      enabledProviders[key] = providerConfig;
    }
  }

  config.providers = enabledProviders;

  return config;
}

export default AnalyticsInitializer;