/**
 * withAnalytics.js
 *
 * Higher-Order Component for automatic page view tracking.
 */

import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import analyticsManager from './index';

/**
 * HOC that tracks page views when the wrapped component mounts or location changes
 * @param {React.ComponentType} WrappedComponent - Component to wrap
 * @param {Object} [options] - Options
 * @param {Function} [options.getPageTitle] - Function to get custom page title
 * @param {Function} [options.getCustomParams] - Function to get custom parameters
 * @returns {React.ComponentType}
 */
export const withAnalytics = (WrappedComponent, options = {}) => {
  const { getPageTitle, getCustomParams } = options;

  const WithAnalytics = (props) => {
    const location = useLocation();

    useEffect(() => {
      const pagePath = location.pathname;
      const pageTitle = getPageTitle ? getPageTitle(location, props) : document.title;
      const customParams = getCustomParams ? getCustomParams(location, props) : {};

      analyticsManager.trackPageView({
        page_path: pagePath,
        page_title: pageTitle,
        page_location: window.location.href,
        custom_params: customParams
      });
    }, [location.pathname, props]);

    return <WrappedComponent {...props} />;
  };

  WithAnalytics.displayName = `withAnalytics(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;

  return WithAnalytics;
};

/**
 * Component that tracks page views for its children
 * Useful for tracking page views in specific sections of the app
 */
export const AnalyticsPageTracker = ({ children, getPageTitle, getCustomParams }) => {
  const location = useLocation();

  useEffect(() => {
    const pagePath = location.pathname;
    const pageTitle = getPageTitle ? getPageTitle(location) : document.title;
    const customParams = getCustomParams ? getCustomParams(location) : {};

    analyticsManager.trackPageView({
      page_path: pagePath,
      page_title: pageTitle,
      page_location: window.location.href,
      custom_params: customParams
    });
  }, [location.pathname, getPageTitle, getCustomParams]);

  return children;
};

export default withAnalytics;