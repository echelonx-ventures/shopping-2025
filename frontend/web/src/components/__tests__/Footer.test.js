import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BrowserRouter } from 'react-router-dom';
import Footer from '../Footer';

/* ── Categories (normally loaded from /api/product/categories) ── */
jest.mock('../../hooks/useCategories', () => ({
  __esModule: true,
  default: () => [{ cat_id: 7, name: 'Test Category' }],
}));

/* ── Store settings (normally loaded from /api/config/public-settings) ── */
jest.mock('../../hooks/useStoreSettings', () => ({
  __esModule: true,
  default: () => ({
    site: { contact_email: 'support@example.test', contact_phone: '', address: '1 Test Street' },
    social_media: { facebook_url: 'https://facebook.com/example', twitter_url: '', instagram_url: '', youtube_url: '' },
  }),
}));

/* ── MUI icon mocks ───────────────────────────────── */
jest.mock('@mui/icons-material', () => {
  const R = require('react');
  const names = [
    'Facebook','Twitter','Instagram','YouTube',
    'Email','Phone','LocationOn','AccessTime',
  ];
  const m = {};
  names.forEach((n) => {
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
      const { children, className, variant, ...rest } = props;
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
    TextField: wrap('input'),
    Button: wrap('button'),
    Chip: wrap('span'),
    List: wrap('ul'),
    ListItem: wrap('li'),
    ListItemIcon: wrap('span'),
    ListItemText: function({ primary, secondary, className }) {
      return R.createElement('span', { className }, primary || secondary || '');
    },
    Divider: wrap('hr'),
    InputAdornment: wrap('span'),
    IconButton: wrap('button'),
    Link: wrap('a'),
    Paper: wrap('div'),
    useScrollTrigger: () => false,
    AppBar: wrap('header'),
    Toolbar: wrap('div'),
  };
});

/* ── Wrapper ──────────────────────────────────────── */
const Wrapper = ({ children }) =>
  React.createElement(BrowserRouter, null, children);

/* ── Tests ────────────────────────────────────────── */
describe('Footer', () => {
  it('renders the EasyShop brand', () => {
    render(React.createElement(Footer), { wrapper: Wrapper });
    expect(screen.getByText('EasyShop')).toBeInTheDocument();
  });

  it('renders copyright text', () => {
    render(React.createElement(Footer), { wrapper: Wrapper });
    const year = new Date().getFullYear();
    expect(screen.getByText(new RegExp('\u00A9 ' + year + ' EasyShop\\. All rights reserved\\.','i'))).toBeInTheDocument();
  });

  it('renders newsletter subscribe form', () => {
    render(React.createElement(Footer), { wrapper: Wrapper });
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Subscribe/i })).toBeInTheDocument();
  });

  it('shows contact details and social links from store settings, hiding empty ones', () => {
    render(React.createElement(Footer), { wrapper: Wrapper });
    expect(screen.getByText('support@example.test')).toBeInTheDocument();
    expect(screen.getByText('1 Test Street')).toBeInTheDocument();
    expect(screen.queryByText('+1 (555) 123-4567')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Facebook')).toHaveAttribute('href', 'https://facebook.com/example');
    expect(screen.getByText('Test Category')).toBeInTheDocument();
    expect(screen.queryByLabelText('YouTube')).not.toBeInTheDocument();
  });

  it('has multiple link sections', () => {
    render(React.createElement(Footer), { wrapper: Wrapper });
    expect(screen.getByText('Quick Links')).toBeInTheDocument();
    expect(screen.getByText('Customer Service')).toBeInTheDocument();
    expect(screen.getByText('Categories')).toBeInTheDocument();
    const contacts = screen.getAllByText('Contact');
    expect(contacts.length).toBeGreaterThanOrEqual(1);
  });
});
