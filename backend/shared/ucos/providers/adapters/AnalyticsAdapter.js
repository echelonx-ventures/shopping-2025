/**
 * Analytics Provider Adapters
 *
 * Unified interface for analytics providers: GA4, Matomo, Mixpanel, etc.
 */

const crypto = require('crypto');

/**
 * Base Analytics Adapter Interface
 */
class AnalyticsAdapter {
  constructor() {
    this.config = null;
    this.initialized = false;
  }

  async initialize(config) {
    this.config = config;
    this.initialized = true;
  }

  /**
   * Track an event
   * @param {Object} params - Event parameters
   * @returns {Promise<Object>} Track result
   */
  async trackEvent(params) {
    throw new Error('trackEvent not implemented');
  }

  /**
   * Track page view
   * @param {Object} params - Page view parameters
   * @returns {Promise<Object>} Track result
   */
  async trackPageView(params) {
    throw new Error('trackPageView not implemented');
  }

  /**
   * Identify a user
   * @param {Object} params - User identification parameters
   * @returns {Promise<Object>} Identify result
   */
  async identify(params) {
    throw new Error('identify not implemented');
  }

  /**
   * Track user properties
   * @param {Object} params - User properties parameters
   * @returns {Promise<Object>} Track result
   */
  async trackUserProperties(params) {
    throw new Error('trackUserProperties not implemented');
  }

  /**
   * Track revenue/ecommerce
   * @param {Object} params - Revenue parameters
   * @returns {Promise<Object>} Track result
   */
  async trackRevenue(params) {
    throw new Error('trackRevenue not implemented');
  }

  /**
   * Alias user identities
   * @param {Object} params - Alias parameters
   * @returns {Promise<Object>} Alias result
   */
  async alias(params) {
    throw new Error('alias not implemented');
  }

  /**
   * Reset user identity
   * @param {Object} params - Reset parameters
   * @returns {Promise<Object>} Reset result
   */
  async reset(params) {
    throw new Error('reset not implemented');
  }

  /**
   * Get user profile
   * @param {Object} params - Profile parameters
   * @returns {Promise<Object>} User profile
   */
  async getUserProfile(params) {
    throw new Error('getUserProfile not implemented');
  }

  /**
   * Health check
   * @returns {Promise<Object>} Health status
   */
  async healthCheck() {
    return { status: 'healthy', provider: this.constructor.name };
  }

  async shutdown() {
    this.initialized = false;
  }

  _validateParams(params, required) {
    const missing = required.filter(field => !(field in params));
    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }

  _generateEventId() {
    return crypto.randomUUID();
  }
}

/**
 * Google Analytics 4 (GA4) Adapter
 */
class GA4AnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.measurementId = null;
    this.apiSecret = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.measurementId = config.measurementId;
    this.apiSecret = config.apiSecret;
    this.defaultParams = config.defaultParams || {};
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    const fetch = require('node-fetch');
    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${this.measurementId}&api_secret=${this.apiSecret}`;

    const event = {
      client_id: params.clientId || this._generateClientId(),
      user_id: params.userId,
      timestamp_micros: Math.floor((params.timestamp || Date.now()) * 1000),
      events: [{
        name: params.eventName,
        params: {
          ...this.defaultParams,
          ...params.params,
          currency: params.currency,
          value: params.value,
          transaction_id: params.transactionId,
          items: params.items
        }
      }]
    };

    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event)
    });

    return { eventId: this._generateEventId(), provider: 'ga4' };
  }

  async trackPageView(params) {
    return this.trackEvent({
      eventName: 'page_view',
      clientId: params.clientId,
      userId: params.userId,
      params: {
        page_title: params.title,
        page_location: params.url,
        page_path: params.path,
        page_referrer: params.referrer
      }
    });
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    // GA4 uses user_id in events
    return { userId: params.userId, provider: 'ga4' };
  }

  async trackUserProperties(params) {
    this._validateParams(params, ['userId', 'properties']);

    // GA4 sets user properties via setUserProperties
    // This is typically done client-side, but can be sent via measurement protocol
    return { userId: params.userId, properties: params.properties, provider: 'ga4' };
  }

  async trackRevenue(params) {
    this._validateParams(params, ['transactionId', 'value', 'currency']);

    return this.trackEvent({
      eventName: 'purchase',
      clientId: params.clientId,
      userId: params.userId,
      transactionId: params.transactionId,
      value: params.value,
      currency: params.currency,
      items: params.items || [],
      params: {
        transaction_id: params.transactionId,
        value: params.value,
        currency: params.currency,
        items: params.items || [],
        coupon: params.coupon,
        shipping: params.shipping,
        tax: params.tax
      }
    });
  }

  async alias(params) {
    // GA4 doesn't support aliasing
    return { provider: 'ga4', note: 'Aliasing not supported' };
  }

  _generateClientId() {
    return `${crypto.randomBytes(8).toString('hex')}.${Date.now()}`;
  }
}

/**
 * Matomo Analytics Adapter
 */
class MatomoAnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.trackerUrl = null;
    this.siteId = null;
    this.tokenAuth = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.trackerUrl = config.trackerUrl || config.url;
    this.siteId = config.siteId;
    this.tokenAuth = config.tokenAuth;
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    const fetch = require('node-fetch');
    const url = `${this.trackerUrl}/matomo.php`;

    const queryParams = new URLSearchParams({
      idsite: this.siteId,
      rec: 1,
      action_name: params.eventName,
      url: params.url || '',
      rand: crypto.randomBytes(8).toString('hex'),
      apiv: 1,
      token_auth: this.tokenAuth,
      _id: params.userId || this._generateVisitorId(),
      e_c: params.category || 'Event',
      e_a: params.action || params.eventName,
      e_n: params.name,
      e_v: params.value,
      ...params.dimensions
    });

    await fetch(`${url}?${queryParams.toString()}`);

    return { eventId: this._generateEventId(), provider: 'matomo' };
  }

  async trackPageView(params) {
    const fetch = require('node-fetch');
    const url = `${this.trackerUrl}/matomo.php`;

    const queryParams = new URLSearchParams({
      idsite: this.siteId,
      rec: 1,
      action_name: params.title || 'Page View',
      url: params.url,
      urlref: params.referrer,
      rand: crypto.randomBytes(8).toString('hex'),
      apiv: 1,
      token_auth: this.tokenAuth,
      _id: params.userId || this._generateVisitorId()
    });

    await fetch(`${url}?${queryParams.toString()}`);

    return { eventId: this._generateEventId(), provider: 'matomo' };
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    return { userId: params.userId, provider: 'matomo' };
  }

  async trackUserProperties(params) {
    // Matomo uses custom dimensions for user properties
    return { userId: params.userId, provider: 'matomo' };
  }

  async trackRevenue(params) {
    this._validateParams(params, ['transactionId', 'value']);

    const fetch = require('node-fetch');
    const url = `${this.trackerUrl}/matomo.php`;

    const queryParams = new URLSearchParams({
      idsite: this.siteId,
      rec: 1,
      action_name: 'Purchase',
      url: params.url || '',
      rand: crypto.randomBytes(8).toString('hex'),
      apiv: 1,
      token_auth: this.tokenAuth,
      _id: params.userId || this._generateVisitorId(),
      ec_id: params.transactionId,
      ec_items: params.items?.map(item => `${item.sku}|${item.name}|${item.category}|${item.price}|${item.quantity}`).join(',') || '',
      ec_sh: params.shipping || 0,
      ec_tx: params.tax || 0,
      ec_dt: params.discount || 0,
      ec_st: params.value,
      ec_cu: params.currency || 'USD'
    });

    await fetch(`${url}?${queryParams.toString()}`);

    return { eventId: this._generateEventId(), provider: 'matomo' };
  }

  _generateVisitorId() {
    return crypto.randomBytes(16).toString('hex');
  }
}

/**
 * Mixpanel Analytics Adapter
 */
class MixpanelAnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const mixpanel = require('mixpanel');
    this.client = mixpanel.init(config.token, {
      protocol: config.protocol || 'https',
      host: config.host || 'api.mixpanel.com',
      verbose: config.verbose || false
    });
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    return new Promise((resolve, reject) => {
      this.client.track(
        params.eventName,
        {
          distinct_id: params.userId || params.distinctId,
          $insert_id: this._generateEventId(),
          time: params.timestamp || Math.floor(Date.now() / 1000),
          ...params.properties
        },
        (err) => {
          if (err) reject(err);
          else resolve({ eventId: this._generateEventId(), provider: 'mixpanel' });
        }
      );
    });
  }

  async trackPageView(params) {
    return this.trackEvent({
      eventName: 'Page View',
      userId: params.userId,
      properties: {
        $page_title: params.title,
        $page_url: params.url,
        $page_path: params.path,
        $referrer: params.referrer,
        ...params.properties
      }
    });
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    return new Promise((resolve, reject) => {
      this.client.people.set(params.userId, {
        $distinct_id: params.userId,
        $email: params.email,
        $name: params.name,
        $created: params.createdAt,
        ...params.properties
      }, (err) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, provider: 'mixpanel' });
      });
    });
  }

  async trackUserProperties(params) {
    this._validateParams(params, ['userId', 'properties']);

    return new Promise((resolve, reject) => {
      this.client.people.set(params.userId, params.properties, (err) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, provider: 'mixpanel' });
      });
    });
  }

  async trackRevenue(params) {
    this._validateParams(params, ['userId', 'amount']);

    return new Promise((resolve, reject) => {
      this.client.people.track_charge(params.userId, params.amount, {
        $time: params.timestamp || Math.floor(Date.now() / 1000),
        $transaction_id: params.transactionId,
        ...params.properties
      }, (err) => {
        if (err) reject(err);
        else resolve({ eventId: this._generateEventId(), provider: 'mixpanel' });
      });
    });
  }

  async alias(params) {
    this._validateParams(params, ['originalId', 'newId']);

    return new Promise((resolve, reject) => {
      this.client.alias(params.newId, params.originalId, (err) => {
        if (err) reject(err);
        else resolve({ originalId: params.originalId, newId: params.newId, provider: 'mixpanel' });
      });
    });
  }

  async reset(params) {
    this._validateParams(params, ['userId']);

    return new Promise((resolve, reject) => {
      this.client.people.delete_user(params.userId, (err) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, provider: 'mixpanel' });
      });
    });
  }

  async getUserProfile(params) {
    this._validateParams(params, ['userId']);

    return new Promise((resolve, reject) => {
      this.client.people.get(params.userId, (err, profile) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, profile, provider: 'mixpanel' });
      });
    });
  }
}

/**
 * Amplitude Analytics Adapter
 */
class AmplitudeAnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.apiKey = null;
  }

  async initialize(config) {
    await super.initialize(config);
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl || 'https://api.amplitude.com/2/httpapi';
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    const fetch = require('node-fetch');
    const event = {
      user_id: params.userId,
      device_id: params.deviceId,
      event_type: params.eventName,
      time: params.timestamp || Date.now(),
      event_properties: params.properties || {},
      user_properties: params.userProperties || {},
      groups: params.groups || {},
      app_version: params.appVersion,
      platform: params.platform,
      os_name: params.osName,
      os_version: params.osVersion,
      device_model: params.deviceModel,
      carrier: params.carrier,
      country: params.country,
      region: params.region,
      city: params.city,
      dma: params.dma,
      language: params.language,
      ip: params.ip,
      insert_id: this._generateEventId()
    };

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': '*/*'
      },
      body: JSON.stringify({
        api_key: this.apiKey,
        events: [event]
      })
    });

    const result = await response.json();
    if (result.code !== 200) {
      throw new Error(`Amplitude error: ${result.error}`);
    }

    return { eventId: event.insert_id, provider: 'amplitude' };
  }

  async trackPageView(params) {
    return this.trackEvent({
      eventName: '[Amplitude] Page Viewed',
      userId: params.userId,
      deviceId: params.deviceId,
      properties: {
        page_title: params.title,
        page_url: params.url,
        page_path: params.path,
        referrer: params.referrer
      }
    });
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    return this.trackEvent({
      eventName: '[Amplitude] Identify',
      userId: params.userId,
      deviceId: params.deviceId,
      userProperties: {
        $set: {
          email: params.email,
          name: params.name,
          ...params.properties
        }
      }
    });
  }

  async trackUserProperties(params) {
    this._validateParams(params, ['userId', 'properties']);

    return this.trackEvent({
      eventName: '[Amplitude] User Properties',
      userId: params.userId,
      userProperties: { $set: params.properties }
    });
  }

  async trackRevenue(params) {
    this._validateParams(params, ['userId', 'revenue']);

    return this.trackEvent({
      eventName: '[Amplitude] Revenue',
      userId: params.userId,
      deviceId: params.deviceId,
      eventProperties: {
        revenue: params.revenue,
        revenueType: params.revenueType || 'purchase',
        productId: params.productId,
        quantity: params.quantity || 1,
        price: params.price,
        transactionId: params.transactionId,
        ...params.properties
      }
    });
  }
}

/**
 * Segment Analytics Adapter (Customer Data Platform)
 */
class SegmentAnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const Analytics = require('analytics-node');
    this.client = new Analytics(config.writeKey, {
      flushAt: config.flushAt || 20,
      flushInterval: config.flushInterval || 10000,
      host: config.host || 'api.segment.io',
      timeout: config.timeout || 10000
    });
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    return new Promise((resolve, reject) => {
      this.client.track({
        userId: params.userId,
        anonymousId: params.anonymousId,
        event: params.eventName,
        properties: params.properties,
        context: params.context,
        timestamp: params.timestamp ? new Date(params.timestamp) : new Date(),
        integrations: params.integrations
      }, (err) => {
        if (err) reject(err);
        else resolve({ eventId: this._generateEventId(), provider: 'segment' });
      });
    });
  }

  async trackPageView(params) {
    return new Promise((resolve, reject) => {
      this.client.page({
        userId: params.userId,
        anonymousId: params.anonymousId,
        name: params.name,
        category: params.category,
        properties: {
          title: params.title,
          url: params.url,
          path: params.path,
          referrer: params.referrer,
          ...params.properties
        },
        context: params.context,
        timestamp: params.timestamp ? new Date(params.timestamp) : new Date()
      }, (err) => {
        if (err) reject(err);
        else resolve({ eventId: this._generateEventId(), provider: 'segment' });
      });
    });
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    return new Promise((resolve, reject) => {
      this.client.identify({
        userId: params.userId,
        anonymousId: params.anonymousId,
        traits: {
          email: params.email,
          name: params.name,
          createdAt: params.createdAt,
          ...params.traits
        },
        context: params.context,
        timestamp: params.timestamp ? new Date(params.timestamp) : new Date()
      }, (err) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, provider: 'segment' });
      });
    });
  }

  async trackUserProperties(params) {
    // Segment uses identify for user properties
    return this.identify(params);
  }

  async trackRevenue(params) {
    this._validateParams(params, ['userId', 'eventName']);

    return new Promise((resolve, reject) => {
      this.client.track({
        userId: params.userId,
        event: params.eventName || 'Order Completed',
        properties: {
          revenue: params.revenue,
          total: params.total,
          currency: params.currency || 'USD',
          orderId: params.transactionId,
          products: params.items,
          ...params.properties
        },
        context: params.context,
        timestamp: params.timestamp ? new Date(params.timestamp) : new Date()
      }, (err) => {
        if (err) reject(err);
        else resolve({ eventId: this._generateEventId(), provider: 'segment' });
      });
    });
  }

  async alias(params) {
    this._validateParams(params, ['previousId', 'userId']);

    return new Promise((resolve, reject) => {
      this.client.alias({
        previousId: params.previousId,
        userId: params.userId,
        context: params.context
      }, (err) => {
        if (err) reject(err);
        else resolve({ previousId: params.previousId, userId: params.userId, provider: 'segment' });
      });
    });
  }

  async reset(params) {
    this._validateParams(params, ['userId']);

    return new Promise((resolve, reject) => {
      this.client.reset({
        userId: params.userId
      }, (err) => {
        if (err) reject(err);
        else resolve({ userId: params.userId, provider: 'segment' });
      });
    });
  }

  async shutdown() {
    if (this.client) {
      await new Promise(resolve => this.client.flush(resolve));
    }
    this.initialized = false;
  }
}

/**
 * PostHog Analytics Adapter
 */
class PostHogAnalyticsAdapter extends AnalyticsAdapter {
  constructor() {
    super();
    this.client = null;
  }

  async initialize(config) {
    await super.initialize(config);
    const { PostHog } = require('posthog-node');
    this.client = new PostHog(config.apiKey, {
      host: config.host || 'https://app.posthog.com',
      flushAt: config.flushAt || 20,
      flushInterval: config.flushInterval || 10000,
      timeout: config.timeout || 10000
    });
  }

  async trackEvent(params) {
    this._validateParams(params, ['eventName']);

    this.client.capture({
      distinctId: params.userId || params.distinctId,
      event: params.eventName,
      properties: {
        $insert_id: this._generateEventId(),
        ...params.properties
      },
      timestamp: params.timestamp ? new Date(params.timestamp) : new Date(),
      groups: params.groups
    });

    return { eventId: this._generateEventId(), provider: 'posthog' };
  }

  async trackPageView(params) {
    return this.trackEvent({
      eventName: '$pageview',
      userId: params.userId,
      properties: {
        $current_url: params.url,
        $pathname: params.path,
        $title: params.title,
        $referrer: params.referrer,
        ...params.properties
      }
    });
  }

  async identify(params) {
    this._validateParams(params, ['userId']);

    this.client.identify({
      distinctId: params.userId,
      properties: {
        email: params.email,
        name: params.name,
        $set: params.properties
      }
    });

    return { userId: params.userId, provider: 'posthog' };
  }

  async trackUserProperties(params) {
    this._validateParams(params, ['userId', 'properties']);

    this.client.identify({
      distinctId: params.userId,
      properties: { $set: params.properties }
    });

    return { userId: params.userId, provider: 'posthog' };
  }

  async trackRevenue(params) {
    this._validateParams(params, ['userId', 'amount']);

    return this.trackEvent({
      eventName: '$purchase',
      userId: params.userId,
      properties: {
        $amount: params.amount,
        $currency: params.currency || 'USD',
        $transaction_id: params.transactionId,
        items: params.items
      }
    });
  }

  async alias(params) {
    this._validateParams(params, ['alias', 'distinctId']);

    this.client.alias({
      alias: params.alias,
      distinctId: params.distinctId
    });

    return { alias: params.alias, distinctId: params.distinctId, provider: 'posthog' };
  }

  async reset(params) {
    this._validateParams(params, ['userId']);

    this.client.reset({ distinctId: params.userId });

    return { userId: params.userId, provider: 'posthog' };
  }

  async shutdown() {
    if (this.client) {
      await this.client.shutdown();
    }
    this.initialized = false;
  }
}

// Export all adapters
module.exports = {
  AnalyticsAdapter,
  GA4AnalyticsAdapter,
  MatomoAnalyticsAdapter,
  MixpanelAnalyticsAdapter,
  AmplitudeAnalyticsAdapter,
  SegmentAnalyticsAdapter,
  PostHogAnalyticsAdapter
};