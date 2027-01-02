import { fireEvent, render, screen, within } from '@testing-library/react';
import { jest } from '@jest/globals';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import jestAxe from 'jest-axe';
import { AuthModal, CartDrawer, Catalog, Footer, InfoPage, ProductModal } from './App.jsx';

const { axe } = jestAxe;

const products = [
  {
    id: 'sofa',
    name: 'Sofa',
    category: 'Furniture',
    type: 'Living room',
    price: 1200,
    deposit: 1000,
    rating: 4.5,
    stock: 2,
    availableUnits: 1,
    serviceCities: ['Bengaluru'],
    image: 'https://example.com/sofa.jpg',
  },
  {
    id: 'washer',
    name: 'Washer',
    category: 'Appliances',
    type: 'Laundry',
    price: 1800,
    deposit: 1200,
    rating: 4.7,
    stock: 0,
    availableUnits: 0,
    serviceCities: ['Mumbai'],
    image: 'https://example.com/washer.jpg',
  },
  {
    id: 'desk',
    name: 'Desk',
    category: 'Furniture',
    type: 'Office',
    price: 1500,
    deposit: 800,
    rating: 4.2,
    stock: 2,
    availableUnits: 2,
    serviceCities: ['Bengaluru', 'Mumbai'],
    image: 'https://example.com/desk.jpg',
  },
];

describe('footer information pages', () => {
  test('footer links navigate to complete company, support, and policy pages', async () => {
    const pages = [
      { path: '/about', label: 'About us', heading: 'A more flexible way to furnish your home.' },
      { path: '/careers', label: 'Careers', heading: 'Build a more flexible way to live.' },
      { path: '/support', label: 'Support', heading: 'Help with your rental.' },
      { path: '/privacy', label: 'Privacy', heading: 'How RentEase uses your information.' },
      { path: '/terms', label: 'Terms', heading: 'Using the RentEase application.' },
    ];
    const { container } = render(
      <MemoryRouter initialEntries={['/about']}>
        <Routes>{pages.map(page => <Route key={page.path} path={page.path} element={<InfoPage />} />)}</Routes>
        <Footer />
      </MemoryRouter>,
    );

    for (const page of pages) {
      fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: page.label }));
      expect(screen.getByRole('heading', { name: page.heading, level: 1 })).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    }
  });
});

describe('catalog', () => {
  test('combines city, price, and availability filters', () => {
    render(<Catalog onAdd={jest.fn()} products={products} loading={false} error="" />);
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Minimum monthly rent' }), { target: { value: '1300' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Available now' }));

    expect(screen.getByRole('button', { name: 'View Desk details' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Sofa details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Washer details' })).not.toBeInTheDocument();
    expect(screen.getByText('1 item available')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Delivery city' }), { target: { value: 'Delhi' } });
    expect(screen.getByText('No items match this search. Try a different keyword or category.')).toBeInTheDocument();
  });

  test('sorts matching products by monthly price', () => {
    render(<Catalog onAdd={jest.fn()} products={products} loading={false} error="" />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Delivery city' }), { target: { value: 'Mumbai' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'Price: Low' } });

    const productButtons = screen.getAllByRole('button', { name: /^View (?!image details).+ details$/ });
    expect(productButtons.map(button => button.textContent)).toEqual(['Desk', 'Washer']);
  });

  test('product dialog traps keyboard focus, closes on Escape, and restores focus', () => {
    render(<Catalog onAdd={jest.fn()} products={products} loading={false} error="" />);
    const trigger = screen.getByRole('button', { name: 'View Sofa details' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Sofa' });
    const closeButton = screen.getByRole('button', { name: 'Close product details' });
    const addButton = screen.getByRole('button', { name: 'Add to cart' });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(addButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Sofa' })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(dialog).not.toBeInTheDocument();
  });

  test('reopens the auth dialog in sign-in mode after closing registration', async () => {
    const onClose = jest.fn();
    const onLogin = jest.fn();
    const { container, rerender } = render(<MemoryRouter><AuthModal open onClose={onClose} onLogin={onLogin} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Create account/ }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    rerender(<MemoryRouter><AuthModal open={false} onClose={onClose} onLogin={onLogin} /></MemoryRouter>);
    rerender(<MemoryRouter><AuthModal open onClose={onClose} onLogin={onLogin} /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  test('catalog filters and empty/error states have no automated accessibility violations', async () => {
    const view = (catalogProducts, error = '') => (
      <Catalog onAdd={jest.fn()} products={catalogProducts} loading={false} error={error} />
    );
    const { container, rerender } = render(view(products));
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(await axe(container)).toHaveNoViolations();

    rerender(view([]));
    expect(await axe(container)).toHaveNoViolations();

    rerender(view([], 'The collection could not be loaded.'));
    expect(await axe(container)).toHaveNoViolations();
  });

  test('catalog has no automated accessibility violations', async () => {
    const { container } = render(<Catalog onAdd={jest.fn()} products={products} loading={false} error="" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('product dialog has no automated accessibility violations', async () => {
    const onClose = jest.fn();
    const { container } = render(<ProductModal product={products[0]} onClose={onClose} onAdd={jest.fn()} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('auth dialog has no automated accessibility violations', async () => {
    const { container } = render(<MemoryRouter><AuthModal open onClose={jest.fn()} onLogin={jest.fn()} /></MemoryRouter>);
    expect(await axe(container)).toHaveNoViolations();
  });

  test('empty cart drawer has no automated accessibility violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <CartDrawer open onClose={jest.fn()} cart={[]} setCart={jest.fn()} />
      </MemoryRouter>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('cart drawer is inert when closed, accessible, and traps keyboard focus when open', async () => {
    const onClose = jest.fn();
    const setCart = jest.fn();
    const cart = [{ id: 'sofa', name: 'Sofa', image: '/sofa.jpg', price: 1200, deposit: 1000, qty: 1, tenureMonths: 6 }];
    const view = open => (
      <MemoryRouter>
        <button type="button">Open cart trigger</button>
        <CartDrawer open={open} onClose={onClose} cart={cart} setCart={setCart} />
      </MemoryRouter>
    );
    const { container, rerender } = render(view(false));
    const trigger = screen.getByRole('button', { name: 'Open cart trigger' });
    const drawer = container.querySelector('.cart-drawer');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert');

    trigger.focus();
    rerender(view(true));
    expect(await axe(container)).toHaveNoViolations();
    const dialog = screen.getByRole('dialog', { name: 'Shopping cart' });
    const closeButton = screen.getByRole('button', { name: 'Close shopping cart' });
    const lastButton = screen.getByRole('button', { name: 'Continue to checkout' });
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(lastButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(view(false));
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('dialog', { name: 'Shopping cart' })).not.toBeInTheDocument();
    expect(drawer).toHaveAttribute('inert');
  });
});
