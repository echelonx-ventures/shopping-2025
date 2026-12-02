import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import Home from '../Home';

/* ── MUI icon mocks ───────────────────────────────── */
jest.mock('@mui/icons-material', () => {
  const R = require('react');
  const icons = [
    'AutoAwesomeIcon','ShoppingCart','AccountCircle','Search',
    'Favorite','Loyalty','Menu','Home','Info','ShoppingBag',
    'Person','ExitToApp','BorderColor',
  ];
  const m = {};
  icons.forEach((n) => {
    m[n] = ({ className }) => R.createElement('span', { className, 'data-icon': n });
  });
  return m;
});

/* ── MUI component mocks ──────────────────────────── */
jest.mock('@mui/material', () => {
  const real = jest.requireActual('@mui/material');
  const R = require('react');

  const wrap = (tag) => {
    return function MuiMock(props) {
      const { children, className, variant, component, to, ...rest } = props;
      if (component && to) {
        return R.createElement('a', {
          className,
          'data-variant': variant,
          href: to,
          ...rest,
        }, children);
      }
      return R.createElement(tag, {
        className,
        'data-variant': variant,
        ...rest,
      }, children);
    };
  };

  const textWrap = (tag) => {
    return function MuiText(props) {
      const { children, className, variant, component, to, ...rest } = props;
      if (component && to) {
        return R.createElement('a', {
          className,
          'data-variant': variant,
          href: to,
          ...rest,
        }, children);
      }
      return R.createElement(tag, {
        className,
        'data-variant': variant,
        ...rest,
      }, children);
    };
  };

  return {
    ...real,
    Container: wrap('div'),
    Grid: wrap('div'),
    Typography: textWrap('span'),
    Box: wrap('div'),
    Card: wrap('div'),
    CardMedia: wrap('img'),
    CardContent: wrap('div'),
    CardActions: wrap('div'),
    Button: wrap('button'),
    useScrollTrigger: () => false,
    AppBar: wrap('header'),
    Toolbar: wrap('div'),
  };
});

/* ── API mocks ────────────────────────────────────── */
jest.mock('../../services/api', () => {
  const getMock = () => Promise.resolve({ data: { recommendations: [] } });
  return {
    productApi: { get: getMock },
    loyaltyApi: { get: () => Promise.resolve({ data: { points: 100 } }) },
    aiApi: { get: getMock },
  };
});

jest.mock('../../store/slices/productSlice', () => ({
  fetchFeaturedProducts: jest.fn(),
}));

/* ── Mock store (react-redux v8 compatible) ───────── */
const mockStore = (() => {
  const state = {
    products: { featuredProducts: [], loading: false, error: null },
    auth: { user: null, isAuthenticated: false },
    cart: { cartItems: [] },
  };
  return {
    getState: () => state,
    subscribe: (listener) => {
      // react-redux v8 uses useSyncExternalStore which needs listener callback
      listener();
      return () => {};
    },
    dispatch: jest.fn(),
    replaceReducer: jest.fn(),
  };
})();

const Wrapper = ({ children }) =>
  React.createElement(Provider, { store: mockStore },
    React.createElement(BrowserRouter, null, children)
  );

/* ── Tests ────────────────────────────────────────── */
describe('Home page', () => {
  it('renders the hero section', () => {
    render(React.createElement(Home), { wrapper: Wrapper });
    expect(screen.getByText('Shop Smarter with AI')).toBeInTheDocument();
    expect(screen.getByText(/Discover personalized recommendations/i)).toBeInTheDocument();
  });

  it('renders a Shop Now button linking to /products', () => {
    render(React.createElement(Home), { wrapper: Wrapper });
    const btn = screen.getByRole('link', { name: /Shop Now/i });
    expect(btn).toHaveAttribute('href', '/products');
  });

  it('renders Featured Products heading', () => {
    render(React.createElement(Home), { wrapper: Wrapper });
    expect(screen.getByText('Featured Products')).toBeInTheDocument();
  });

  it('renders value proposition sections', () => {
    render(React.createElement(Home), { wrapper: Wrapper });
    expect(screen.getByText(/AI-Powered Recommendations/i)).toBeInTheDocument();
    expect(screen.getByText(/Fast & Secure Delivery/i)).toBeInTheDocument();
    expect(screen.getByText(/Secure Transactions/i)).toBeInTheDocument();
  });
});
