/**
 * AnalyticsManager.test.js
 *
 * Tests for AnalyticsManager and providers.
 */

import analyticsManager, { AnalyticsManager } from '../AnalyticsManager';
import AnalyticsProviderInterface from '../AnalyticsProviderInterface';
import GA4Provider from '../providers/GA4Provider';
import MatomoProvider from '../providers/MatomoProvider';
import MixpanelProvider from '../providers/MixpanelProvider';

let originalCreateElement;
let originalAppendChild;
let originalQuerySelector;

// Mock window.gtag
global.gtag = jest.fn();
global.dataLayer = [];

// Mock window._paq
global._paq = [];

// Mock window.mixpanel
global.mixpanel = {
  init: jest.fn(),
  track: jest.fn(),
  identify: jest.fn(),
  people: {
    set: jest.fn(),
    track_charge: jest.fn(),
    append: jest.fn(),
    remove: jest.fn()
  },
  alias: jest.fn(),
  reset: jest.fn(),
  opt_out_tracking: jest.fn(),
  opt_in_tracking: jest.fn(),
  set_group: jest.fn(),
  add_group: jest.fn(),
  remove_group: jest.fn(),
  __loaded: true
};

beforeEach(() => {
  // Mock document.createElement for script loading
  originalCreateElement = document.createElement.bind(document);
  document.createElement = jest.fn((tag) => {
    if (tag === 'script') {
      const script = originalCreateElement('script');
      script.async = true;
      script.src = '';
      script.onload = null;
      script.onerror = null;
      return script;
    }
    return originalCreateElement(tag);
  });

  // Mock document.head.appendChild
  originalAppendChild = document.head.appendChild.bind(document.head);
  document.head.appendChild = jest.fn();

  // Mock document.querySelector
  originalQuerySelector = document.querySelector.bind(document);
  document.querySelector = jest.fn(() => null);

  // Mock window.location
  delete global.window.location;
  global.window.location = { href: 'http://localhost:3000' };
});

afterEach(() => {
  // Restore original methods
  document.createElement = originalCreateElement;
  document.head.appendChild = originalAppendChild;
  document.querySelector = originalQuerySelector;
  jest.clearAllMocks();
});

describe('AnalyticsProviderInterface', () => {
  it('should throw error when async methods not implemented', async () => {
    const provider = new AnalyticsProviderInterface();

    await expect(provider.initialize()).rejects.toThrow('initialize() must be implemented by subclass');
    await expect(provider.trackPageView()).rejects.toThrow('trackPageView() must be implemented by subclass');
    await expect(provider.trackEvent()).rejects.toThrow('trackEvent() must be implemented by subclass');
    await expect(provider.identify()).rejects.toThrow('identify() must be implemented by subclass');
    await expect(provider.setUserProperties()).rejects.toThrow('setUserProperties() must be implemented by subclass');
    await expect(provider.trackEcommerceEvent()).rejects.toThrow('trackEcommerceEvent() must be implemented by subclass');
    await expect(provider.reset()).rejects.toThrow('reset() must be implemented by subclass');
  });

  it('should throw error when sync methods not implemented', () => {
    const provider = new AnalyticsProviderInterface();

    expect(() => provider.isInitialized()).toThrow('isInitialized() must be implemented by subclass');
    expect(() => provider.getName()).toThrow('getName() must be implemented by subclass');
    expect(() => provider.setEnabled()).toThrow('setEnabled() must be implemented by subclass');
    expect(() => provider.isEnabled()).toThrow('isEnabled() must be implemented by subclass');
  });
});

describe('GA4Provider', () => {
  let provider;

  beforeEach(() => {
    provider = new GA4Provider();
    jest.clearAllMocks();
    // Mock _loadGtagScript to resolve immediately
    jest.spyOn(GA4Provider.prototype, '_loadGtagScript').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should have correct name', () => {
    expect(provider.getName()).toBe('GA4');
  });

  it('should not be initialized initially', () => {
    expect(provider.isInitialized()).toBe(false);
  });

  it('should be enabled by default', () => {
    expect(provider.isEnabled()).toBe(true);
  });

  it('should throw error if measurementId not provided', async () => {
    await expect(provider.initialize({})).rejects.toThrow('GA4 Measurement ID is required');
  });

  it('should initialize with valid config', async () => {
    await provider.initialize({
      measurementId: 'G-TEST123',
      debugMode: true
    });

    expect(provider.isInitialized()).toBe(true);
    expect(global.gtag).toHaveBeenCalledWith('js', expect.any(Date));
    expect(global.gtag).toHaveBeenCalledWith('config', 'G-TEST123', expect.objectContaining({
      debug_mode: true
    }));
  });

  it('should track page view', async () => {
    await provider.initialize({ measurementId: 'G-TEST123' });

    await provider.trackPageView({
      page_path: '/test',
      page_title: 'Test Page',
      page_location: 'https://example.com/test'
    });

    expect(global.gtag).toHaveBeenCalledWith('event', 'page_view', expect.objectContaining({
      page_path: '/test',
      page_title: 'Test Page'
    }));
  });

  it('should track event', async () => {
    await provider.initialize({ measurementId: 'G-TEST123' });

    await provider.trackEvent({
      event_name: 'test_event',
      event_params: { param1: 'value1' }
    });

    expect(global.gtag).toHaveBeenCalledWith('event', 'test_event', { param1: 'value1' });
  });

  it('should identify user', async () => {
    await provider.initialize({ measurementId: 'G-TEST123' });

    await provider.identify({
      user_id: 'user123',
      user_properties: { email: 'test@example.com' }
    });

    expect(global.gtag).toHaveBeenCalledWith('set', 'user_id', 'user123');
    expect(global.gtag).toHaveBeenCalledWith('set', 'user_properties', { email: 'test@example.com' });
  });

  it('should track ecommerce event', async () => {
    await provider.initialize({ measurementId: 'G-TEST123' });

    await provider.trackEcommerceEvent({
      event_name: 'purchase',
      items: [{ id: 'item1', name: 'Item 1', price: 10, quantity: 2 }],
      value: 20,
      currency: 'USD',
      transaction_id: 'trans123'
    });

    expect(global.gtag).toHaveBeenCalledWith('event', 'purchase', expect.objectContaining({
      currency: 'USD',
      value: 20,
      transaction_id: 'trans123'
    }));
  });

  it('should reset user data', async () => {
    await provider.initialize({ measurementId: 'G-TEST123' });

    await provider.reset();

    expect(global.gtag).toHaveBeenCalledWith('set', 'user_id', null);
    expect(global.gtag).toHaveBeenCalledWith('set', 'user_properties', null);
  });

  it('should set enabled/disabled', () => {
    provider.setEnabled(false);
    expect(provider.isEnabled()).toBe(false);

    provider.setEnabled(true);
    expect(provider.isEnabled()).toBe(true);
  });
});

describe('MatomoProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new MatomoProvider();
    global._paq = [];
    jest.clearAllMocks();
    // Mock _loadMatomoScript to resolve immediately
    jest.spyOn(MatomoProvider.prototype, '_loadMatomoScript').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should have correct name', () => {
    expect(provider.getName()).toBe('Matomo');
  });

  it('should not be initialized initially', () => {
    expect(provider.isInitialized()).toBe(false);
  });

  it('should throw error if matomoUrl or siteId not provided', async () => {
    await expect(provider.initialize({})).rejects.toThrow('Matomo URL and Site ID are required');
    await expect(provider.initialize({ matomoUrl: 'https://matomo.example.com' })).rejects.toThrow('Matomo URL and Site ID are required');
  });

  it('should initialize with valid config', async () => {
    await provider.initialize({
      matomoUrl: 'https://matomo.example.com',
      siteId: 1,
      debugMode: true
    });

    expect(provider.isInitialized()).toBe(true);
    expect(global._paq).toContainEqual(['setTrackerUrl', 'https://matomo.example.com/matomo.php']);
    expect(global._paq).toContainEqual(['setSiteId', 1]);
    expect(global._paq).toContainEqual(['enableLinkTracking']);
  });

  it('should track page view', async () => {
    await provider.initialize({ matomoUrl: 'https://matomo.example.com', siteId: 1 });

    await provider.trackPageView({
      page_path: '/test',
      page_title: 'Test Page',
      page_location: 'https://example.com/test'
    });

    expect(global._paq).toContainEqual(['setDocumentTitle', 'Test Page']);
    expect(global._paq).toContainEqual(['setCustomUrl', 'https://example.com/test']);
    expect(global._paq).toContainEqual(['trackPageView']);
  });

  it('should track event', async () => {
    await provider.initialize({ matomoUrl: 'https://matomo.example.com', siteId: 1 });

    await provider.trackEvent({
      event_name: 'test_action',
      event_params: { category: 'Test', label: 'Test Label', value: 10 }
    });

    expect(global._paq).toContainEqual(['trackEvent', 'Test', 'test_action', 'Test Label', 10]);
  });

  it('should identify user', async () => {
    await provider.initialize({ matomoUrl: 'https://matomo.example.com', siteId: 1 });

    await provider.identify({
      user_id: 'user123',
      user_properties: { email: 'test@example.com' }
    });

    expect(global._paq).toContainEqual(['setUserId', 'user123']);
  });

  it('should track ecommerce order', async () => {
    await provider.initialize({ matomoUrl: 'https://matomo.example.com', siteId: 1 });

    await provider.trackEcommerceEvent({
      event_name: 'purchase',
      items: [{ id: 'item1', name: 'Item 1', price: 10, quantity: 2, category: 'Test' }],
      value: 20,
      transaction_id: 'trans123'
    });

    expect(global._paq).toContainEqual(['addEcommerceItem', 'item1', 'Item 1', 'Test', 10, 2]);
    expect(global._paq).toContainEqual(['trackEcommerceOrder', 'trans123', 20, 0, 0, 0, 0]);
  });

  it('should reset user data', async () => {
    await provider.initialize({ matomoUrl: 'https://matomo.example.com', siteId: 1 });

    await provider.reset();

    expect(global._paq).toContainEqual(['setUserId', '']);
    expect(global._paq).toContainEqual(['deleteCustomVariables', 'visit']);
  });
});

describe('MixpanelProvider', () => {
  let provider;

  beforeEach(() => {
    provider = new MixpanelProvider();
    jest.clearAllMocks();
  });

  it('should have correct name', () => {
    expect(provider.getName()).toBe('Mixpanel');
  });

  it('should not be initialized initially', () => {
    expect(provider.isInitialized()).toBe(false);
  });

  it('should throw error if token not provided', async () => {
    await expect(provider.initialize({})).rejects.toThrow('Mixpanel token is required');
  });

  it('should initialize with valid config', async () => {
    await provider.initialize({
      token: 'test_token',
      debugMode: true
    });

    expect(provider.isInitialized()).toBe(true);
    expect(global.mixpanel.init).toHaveBeenCalledWith('test_token', expect.objectContaining({
      debug: true
    }));
  });

  it('should track page view', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.trackPageView({
      page_path: '/test',
      page_title: 'Test Page',
      page_location: 'https://example.com/test'
    });

    expect(global.mixpanel.track).toHaveBeenCalledWith('$pageview', expect.objectContaining({
      '$current_url': 'https://example.com/test',
      '$pathname': '/test',
      '$title': 'Test Page'
    }));
  });

  it('should track event', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.trackEvent({
      event_name: 'test_event',
      event_params: { param1: 'value1' }
    });

    expect(global.mixpanel.track).toHaveBeenCalledWith('test_event', { param1: 'value1' });
  });

  it('should identify user', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.identify({
      user_id: 'user123',
      user_properties: { email: 'test@example.com' }
    });

    expect(global.mixpanel.identify).toHaveBeenCalledWith('user123');
    expect(global.mixpanel.people.set).toHaveBeenCalledWith({ email: 'test@example.com' });
  });

  it('should track ecommerce purchase', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.trackEcommerceEvent({
      event_name: 'purchase',
      items: [{ id: 'item1', name: 'Item 1', price: 10, quantity: 2 }],
      value: 20,
      currency: 'USD',
      transaction_id: 'trans123'
    });

    expect(global.mixpanel.track).toHaveBeenCalledWith('Purchase', expect.objectContaining({
      '$amount': 20,
      '$currency': 'USD',
      '$transaction_id': 'trans123'
    }));
    expect(global.mixpanel.people.track_charge).toHaveBeenCalledWith(20, expect.any(Object));
  });

  it('should reset user data', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.reset();

    expect(global.mixpanel.reset).toHaveBeenCalled();
  });

  it('should alias user', async () => {
    await provider.initialize({ token: 'test_token' });

    await provider.alias('alias123');

    expect(global.mixpanel.alias).toHaveBeenCalledWith('alias123');
  });
});

describe('AnalyticsManager', () => {
  let manager;

  beforeEach(() => {
    // Reset singleton for testing
    AnalyticsManager.resetForTesting();
    manager = AnalyticsManager.getInstance(); // Get fresh instance
    jest.clearAllMocks();

    // Mock _loadGtagScript to resolve immediately for GA4Provider
    jest.spyOn(GA4Provider.prototype, '_loadGtagScript').mockResolvedValue(undefined);
    // Mock _loadMatomoScript to resolve immediately for MatomoProvider
    jest.spyOn(MatomoProvider.prototype, '_loadMatomoScript').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be singleton', () => {
    const manager2 = AnalyticsManager.getInstance();
    expect(manager).toBe(manager2);
  });

  it('should not be initialized initially', () => {
    expect(manager.isInitialized()).toBe(false);
  });

  it('should initialize providers', async () => {
    const config = {
      providers: {
        ga4: {
          enabled: true,
          measurementId: 'G-TEST123',
          debugMode: true
        }
      },
      consent: {
        analytics: true
      }
    };

    await manager.initialize(config);

    expect(manager.isInitialized()).toBe(true);
    expect(manager.getProviderNames()).toContain('ga4');
    expect(manager.getProvider('ga4')).toBeDefined();
  });

  it('should track page view across providers', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' },
        matomo: { enabled: true, matomoUrl: 'https://matomo.example.com', siteId: 1 },
        mixpanel: { enabled: true, token: 'test_token' }
      }
    };

    await manager.initialize(config);

    await manager.trackPageView({
      page_path: '/test',
      page_title: 'Test Page'
    });

    expect(global.gtag).toHaveBeenCalled();
    expect(global._paq).toContainEqual(['trackPageView']);
    expect(global.mixpanel.track).toHaveBeenCalled();
  });

  it('should track event across providers', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' }
      }
    };

    await manager.initialize(config);

    await manager.trackEvent({
      event_name: 'test_event',
      event_params: { param1: 'value1' }
    });

    expect(global.gtag).toHaveBeenCalledWith('event', 'test_event', expect.objectContaining({
      param1: 'value1'
    }));
  });

  it('should identify user across providers', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' },
        mixpanel: { enabled: true, token: 'test_token' }
      }
    };

    await manager.initialize(config);

    await manager.identify({
      user_id: 'user123',
      user_properties: { email: 'test@example.com' }
    });

    expect(global.gtag).toHaveBeenCalledWith('set', 'user_id', 'user123');
    expect(global.mixpanel.identify).toHaveBeenCalledWith('user123');
  });

  it('should set consent across providers', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' },
        matomo: { enabled: true, matomoUrl: 'https://matomo.example.com', siteId: 1 },
        mixpanel: { enabled: true, token: 'test_token' }
      }
    };

    await manager.initialize(config);

    await manager.setConsent({ analytics: false });

    // Consent is merged with existing, so expect full object
    expect(global.gtag).toHaveBeenCalledWith('consent', 'update', { analytics: false, marketing: true, preferences: true });
    expect(global._paq).toContainEqual(['optUserOut']);
    expect(global.mixpanel.opt_out_tracking).toHaveBeenCalled();
  });

  it('should enable/disable provider', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' }
      }
    };

    await manager.initialize(config);

    expect(manager.isProviderEnabled('ga4')).toBe(true);

    manager.setProviderEnabled('ga4', false);
    expect(manager.isProviderEnabled('ga4')).toBe(false);
  });

  it('should reset user data', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' },
        mixpanel: { enabled: true, token: 'test_token' }
      }
    };

    await manager.initialize(config);
    await manager.identify({ user_id: 'user123' });

    await manager.reset();

    expect(global.gtag).toHaveBeenCalledWith('set', 'user_id', null);
    expect(global.mixpanel.reset).toHaveBeenCalled();
  });

  it('should track ecommerce events', async () => {
    const config = {
      providers: {
        ga4: { enabled: true, measurementId: 'G-TEST123' },
        mixpanel: { enabled: true, token: 'test_token' }
      }
    };

    await manager.initialize(config);

    await manager.trackPurchase({
      items: [{ id: 'item1', name: 'Item 1', price: 10, quantity: 2 }],
      value: 20,
      currency: 'USD',
      transaction_id: 'trans123'
    });

    expect(global.gtag).toHaveBeenCalledWith('event', 'purchase', expect.any(Object));
    expect(global.mixpanel.track).toHaveBeenCalledWith('Purchase', expect.any(Object));
  });
});