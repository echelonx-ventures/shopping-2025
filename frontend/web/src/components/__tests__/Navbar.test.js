import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import Navbar from '../Navbar';

/* ── MUI icon mocks ───────────────────────────────── */
jest.mock('@mui/icons-material', () => {
  const R = require('react');
  const names = [
    'ShoppingCart','AccountCircle','Search','Favorite',
    'Loyalty','Menu','Home','Info','ShoppingBag',
    'Person','ExitToApp','BorderColor',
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

  // Build an anchor (<a>) when component={Link} and a to= is provided
  const adaptive = (defaultTag) => {
    return function AdaptiveMui(props) {
      const {
        children, className, variant, component, to, startIcon, endIcon,
        edge, badgeContent, color, size, sx, elevation, position,
        ...rest
      } = props;
      const cls = [className, variant ? `variant-${variant}` : ''].filter(Boolean).join(' ');
      if (component && to !== undefined) {
        return R.createElement('a', { className: cls, href: to, ...rest }, children);
      }
      return R.createElement(defaultTag, { className: cls, ...rest }, children);
    };
  };

  return {
    ...real,
    AppBar: adaptive('header'),
    Toolbar: adaptive('div'),
    Typography: adaptive('span'),
    Button: adaptive('button'),
    IconButton: adaptive('button'),
    TextField: adaptive('input'),
    InputBase: adaptive('input'),
    FormControl: adaptive('div'),
    Badge: adaptive('span'),
    Drawer: adaptive('div'),
    Box: adaptive('div'),
    List: adaptive('ul'),
    ListItem: adaptive('li'),
    ListItemButton: adaptive('button'),
    ListItemText: function({ primary, secondary, className }) {
      return R.createElement('span', { className }, primary || secondary || '');
    },
    ListItemIcon: adaptive('span'),
    ListItemAvatar: adaptive('div'),
    Avatar: adaptive('img'),
    Divider: adaptive('hr'),
    Chip: adaptive('span'),
    Link: adaptive('a'),
    Paper: adaptive('div'),
    Menu: adaptive('div'),
    MenuItem: adaptive('li'),
    MenuList: adaptive('ul'),
    Popover: adaptive('div'),
    Dialog: adaptive('div'),
    DialogTitle: adaptive('div'),
    DialogContent: adaptive('div'),
    DialogActions: adaptive('div'),
    Fade: adaptive('div'),
    Collapse: adaptive('div'),
    InputAdornment: adaptive('span'),
    Card: adaptive('div'),
    CardMedia: adaptive('img'),
    CardContent: adaptive('div'),
    CardActions: adaptive('div'),
    Container: adaptive('div'),
    Grid: adaptive('div'),
    Select: adaptive('select'),
    useScrollTrigger: () => false,
    useMediaQuery: () => false,
    useTheme: () => ({ breakpoints: { down: () => false } }),
  };
});

/* ── API mocks ────────────────────────────────────── */
jest.mock('../../services/api', () => ({
  productApi: { get: jest.fn() },
  loyaltyApi: { get: jest.fn().mockResolvedValue({ data: { points: 100 } }) },
  aiApi: { get: jest.fn() },
}));

jest.mock('../../store/slices/authSlice', () => ({
  logoutUser: jest.fn(),
}));

/* ── Mock store ───────────────────────────────────── */
const makeStore = () => {
  const state = {
    auth: { user: null, isAuthenticated: false },
    cart: { cartItems: [] },
  };
  return {
    getState: () => state,
    subscribe: () => () => {},
    dispatch: () => {},
    replaceReducer: () => {},
  };
};

const Wrapper = ({ children }) => {
  const store = makeStore();
  return React.createElement(Provider, { store },
    React.createElement(BrowserRouter, null, children)
  );
};

/* ── Tests ────────────────────────────────────────── */
describe('Navbar', () => {
  it('renders the brand link to "/"', () => {
    render(React.createElement(Navbar), { wrapper: Wrapper });
    const brands = screen.getAllByText('AI E-Commerce');
    expect(brands.length).toBeGreaterThanOrEqual(1);
    const anchor = brands[0].closest('a') || brands[0];
    expect(anchor).toHaveAttribute('href', '/');
  });

  it('renders Home and Products nav links', () => {
    render(React.createElement(Navbar), { wrapper: Wrapper });
    const links = screen.getAllByRole('link');
    const hrefs = links.map(l => l.getAttribute('href'));
    expect(hrefs).toContain('/');
    expect(hrefs).toContain('/products');
  });

  it('renders a cart link to /cart', () => {
    render(React.createElement(Navbar), { wrapper: Wrapper });
    const cartLinks = screen.getAllByRole('link')
      .filter(l => l.getAttribute('href') === '/cart');
    expect(cartLinks.length).toBeGreaterThanOrEqual(1);
  });

  it('shows Login when not authenticated', () => {
    render(React.createElement(Navbar), { wrapper: Wrapper });
    const loginItems = screen.getAllByText('Login');
    expect(loginItems.length).toBeGreaterThanOrEqual(1);
  });

  it('shows Sign Up when not authenticated', () => {
    render(React.createElement(Navbar), { wrapper: Wrapper });
    const signupItems = screen.getAllByText('Sign Up');
    expect(signupItems.length).toBeGreaterThanOrEqual(1);
  });
});