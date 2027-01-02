import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Truck,
  UserRound,
  X,
  ShieldCheck,
  Wrench,
  CalendarDays,
  PackageCheck,
  CircleUserRound,
  LayoutDashboard,
  Boxes,
  ClipboardList,
  Settings,
  Plus,
  Minus,
  Check,
  MapPin,
  Bell,
  BellRing,
} from 'lucide-react';

function Logo({ inverse = false }) {
  return (
    <Link to="/" className={`logo ${inverse ? 'inverse' : ''}`} aria-label="RentEase home">
      <span className="logo-mark"><span /></span>
      <span>RentEase</span>
    </Link>
  );
}

function useDialogAccessibility(open, onClose, dialogRef) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return undefined;
    const previousFocus = document.activeElement;
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableElements = () => [...dialog.querySelectorAll(focusableSelector)];
    (focusableElements()[0] || dialog).focus();
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = focusableElements();
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open, dialogRef]);
}

function Header({ cartCount, onCart, onAuth, user, token }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const nav = [
    ['/', 'Home'],
    ['/catalog', 'Browse'],
    ['/rentals', 'My rentals'],
  ];
  return (
    <header className="header">
      <div className="container header-inner">
        <Logo />
        <nav id="primary-navigation" className={menuOpen ? 'nav open' : 'nav'} aria-label="Primary navigation">
          {nav.map(([to, label]) => (
            <Link key={to} className={location.pathname === to ? 'active' : ''} to={to} onClick={() => setMenuOpen(false)}>{label}</Link>
          ))}
          {user && ['VENDOR_ADMIN', 'PLATFORM_ADMIN'].includes(user.role) && (
            <Link to="/admin" onClick={() => setMenuOpen(false)}>For vendors</Link>
          )}
        </nav>
        <div className="header-actions">
          <button className="icon-btn cart-btn" aria-label={`Open cart${cartCount ? `, ${cartCount} items` : ''}`} onClick={onCart}>
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          {user && <Link className="profile-header-link" to="/profile" aria-label={`View profile for ${user.name}`}>
            <CircleUserRound size={18} />
            <span>{user.name}</span>
          </Link>}
          {user && <NotificationBell token={token} />}
          {!user && <button className="auth-btn" onClick={onAuth} aria-label="Sign in">
            <CircleUserRound size={18} /><span>Sign in</span>
          </button>}
          <button className="icon-btn menu-btn" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
    </header>
  );
}

function NotificationBell({ token }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const dialogRef = useRef(null);
  const navigate = useNavigate();
  useDialogAccessibility(open, () => setOpen(false), dialogRef);
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await axios.get('/api/v1/notifications', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) {
          setItems(data.data.items);
          setUnreadCount(data.data.unreadCount);
          setError('');
          setLoaded(true);
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.error || 'Could not load notifications.');
          setLoaded(true);
        }
      }
    };
    load();
    const interval = window.setInterval(load, 60000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token]);
  const markAllRead = async () => {
    try {
      await axios.patch('/api/v1/notifications/read-all', {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadCount(0);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update notifications.');
    }
  };
  const openNotification = async (item) => {
    if (!item.readAt) {
      try {
        await axios.patch(`/api/v1/notifications/${item.id}/read`, {}, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUnreadCount(count => Math.max(0, count - 1));
        setItems(current => current.map(currentItem => currentItem.id === item.id
          ? { ...currentItem, readAt: new Date().toISOString() }
          : currentItem));
      } catch (requestError) {
        setError(requestError.response?.data?.error || 'Could not mark this notification read.');
        return;
      }
    }
    setOpen(false);
    navigate(item.link || '/rentals');
  };
  return (
    <div className="notification-menu">
      <button className="icon-btn notification-trigger" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={open} onClick={() => setOpen(value => !value)}>
        {unreadCount ? <BellRing size={19} /> : <Bell size={19} />}
        {unreadCount > 0 && <span className="cart-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && createPortal(<>
        <button type="button" className="notification-backdrop" aria-label="Close notifications" onClick={() => setOpen(false)} />
        <section ref={dialogRef} id="notification-dialog" className="notification-popover" role="dialog" aria-modal="true" aria-label="Notifications" tabIndex={-1}>
        <div className="notification-popover-head">
          <div className="notification-title">
            <strong>Notifications</strong>
            <span>{unreadCount ? `${unreadCount} unread` : `${items.length} notifications`}</span>
          </div>
          {unreadCount > 0 && <button onClick={markAllRead}>Mark all read</button>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="notification-items" aria-live="polite">
          {items.map(item => <button className={item.readAt ? 'notification-item' : 'notification-item unread'} key={item.id} onClick={() => openNotification(item)}>
            <span className="notification-item-indicator" aria-hidden="true" />
            <span className="notification-item-content">
              <span className="notification-item-title"><strong>{item.title}</strong><small>{formatDate(item.createdAt)}</small></span>
              <span className="notification-item-message">{item.message}</span>
            </span>
          </button>)}
          {!items.length && !error && <div className="notification-empty">
            <strong>{loaded ? 'You’re all caught up.' : 'Loading notifications…'}</strong>
            {loaded && <span>New updates will appear here.</span>}
          </div>}
        </div>
        </section>
      </>, document.body)}
    </div>
  );
}

function Home({ onAdd, products, loading, error, onRetry }) {
  const navigate = useNavigate();
  return (
    <main>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span /> Flexible living, made simple</div>
            <h1>Make yourself at home.<br /><em>Anywhere.</em></h1>
            <p>Beautiful furniture and appliances, delivered to your door. Rent monthly. Move on your terms.</p>
            <div className="hero-actions">
              <button className="primary-btn" onClick={() => navigate('/catalog')}>Explore collection <ArrowRight size={18} /></button>
              <button className="text-btn" onClick={() => document.querySelector('#how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>How it works</button>
            </div>
            <div className="hero-proof">
              <span className="floating-icon"><ShieldCheck size={18} /></span>
              <span>Transparent pricing. Flexible plans.</span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-image-wrap">
              <img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=88" alt="Warm modern living room" />
              <div className="floating-card">
                <span className="floating-icon"><PackageCheck size={20} /></span>
                <div><strong>Free doorstep delivery</strong><small>Across Bengaluru</small></div>
              </div>
            </div>
            <div className="hero-stat"><strong>₹0</strong><span>down payment</span></div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="container trust-grid">
          <div><Truck size={22} /><span><strong>Free delivery</strong><small>At your doorstep</small></span></div>
          <div><Wrench size={22} /><span><strong>Free maintenance</strong><small>Every rental</small></span></div>
          <div><ShieldCheck size={22} /><span><strong>Hassle-free returns</strong><small>Move without worry</small></span></div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-heading">
            <div><span className="overline">How it works</span><h2>Your home, ready in three steps</h2></div>
            <button className="text-link" onClick={() => navigate('/catalog')}>View all products <ArrowRight size={16} /></button>
          </div>
          <div className="steps">
            <div className="step"><span>01</span><div className="step-icon"><Search size={21} /></div><h3>Choose your essentials</h3><p>Find furniture and appliances that fit your space and style.</p></div>
            <div className="step"><span>02</span><div className="step-icon"><CalendarDays size={21} /></div><h3>Pick a plan</h3><p>Select tenure and delivery date with no hidden charges.</p></div>
            <div className="step"><span>03</span><div className="step-icon"><Truck size={21} /></div><h3>We bring it home</h3><p>Get free delivery, setup and maintenance throughout your rental.</p></div>
          </div>
        </div>
      </section>

      <section className="section featured">
        <div className="container">
          <div className="section-heading">
            <div><span className="overline">Most loved</span><h2>Made for everyday living</h2></div>
            <button className="text-link" onClick={() => navigate('/catalog')}>Browse collection <ArrowRight size={16} /></button>
          </div>
          <div className="product-grid">
            {loading ? <p className="catalog-state">Loading the collection…</p> : error ? <div className="catalog-state"><p>{error}</p><button className="text-link" onClick={onRetry}>Try again</button></div> : products.slice(0, 4).map(product => <ProductCard key={product.id} product={product} onAdd={onAdd} />)}
            {!loading && !error && products.length === 0 && <p className="catalog-state">Our collection is being prepared. Please check back soon.</p>}
          </div>
        </div>
      </section>
    </main>
  );
}

function ProductCard({ product, onAdd, onOpen }) {
  const [liked, setLiked] = useState(false);
  return (
    <article className="product-card">
      <div className="product-image">
        {onOpen
          ? <button type="button" className="product-image-trigger" aria-label={`View image details for ${product.name}`} onClick={() => onOpen(product)}><img src={product.image} alt="" /></button>
          : <img src={product.image} alt={product.name} />}
        <span className={product.availableUnits > 0 ? 'availability' : 'availability unavailable'}>{product.availableUnits > 0 ? 'Available now' : 'Currently rented'}</span>
        {product.isDemo && <span className="sample-listing">Sample listing</span>}
        <button type="button" className={liked ? 'heart liked' : 'heart'} aria-label={liked ? `Remove ${product.name} from saved items` : `Save ${product.name}`} aria-pressed={liked} onClick={() => setLiked(!liked)}><Heart size={18} fill={liked ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="product-info">
        <span className="category">{product.category} · {product.type}</span>
        <h3>{onOpen
          ? <button type="button" className="product-title" onClick={() => onOpen(product)} aria-label={`View ${product.name} details`}>{product.name}</button>
          : product.name}</h3>
        <div className="rating"><Star size={13} fill="currentColor" /> {product.rating}</div>
        <div className="product-footer">
          <div className="price"><strong>₹{product.price.toLocaleString('en-IN')}</strong><span>/mo</span></div>
          <button className="add-btn" onClick={() => onAdd(product)} aria-label={`Add ${product.name} to cart`}><Plus size={19} /></button>
        </div>
        <div className="deposit">₹{product.deposit.toLocaleString('en-IN')} refundable deposit</div>
      </div>
    </article>
  );
}

export function Catalog({ onAdd, products, loading, error, onRetry }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Popular');
  const [selected, setSelected] = useState(null);
  const [city, setCity] = useState('Bengaluru');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const filtered = useMemo(() => {
    let list = products.filter(p => (
      (category === 'All' || p.category === category) &&
      p.name.toLowerCase().includes(query.toLowerCase()) &&
      (!p.serviceCities?.length || p.serviceCities.includes(city)) &&
      (!availableOnly || p.availableUnits > 0) &&
      (minPrice === '' || p.price >= Number(minPrice)) &&
      (maxPrice === '' || p.price <= Number(maxPrice))
    ));
    if (sort === 'Price: Low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'Price: High') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'Newest') list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (sort === 'Availability') list = [...list].sort((a, b) => b.availableUnits - a.availableUnits);
    return list;
  }, [products, category, query, sort, city, availableOnly, minPrice, maxPrice]);
  return (
    <main className="catalog-page">
      <div className="container">
        <div className="catalog-head">
          <div><span className="overline">The collection</span><h1>Everything you need, already at home</h1></div>
          <label className="city-picker"><MapPin size={17} /><span>Delivering to</span><select aria-label="Delivery city" value={city} onChange={event => setCity(event.target.value)}><option>Bengaluru</option><option>Delhi</option><option>Mumbai</option><option>Hyderabad</option></select><ChevronDown size={16} /></label>
        </div>
        <div className="catalog-toolbar">
          <div className="search-field"><Search size={18} /><input id="catalog-search" aria-label="Search products" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search furniture or appliances" /></div>
          <div className="category-tabs" role="group" aria-label="Product categories">
            {['All', 'Furniture', 'Appliances'].map(item => <button type="button" key={item} className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <button type="button" className={filtersOpen ? 'filter-btn active' : 'filter-btn'} aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(value => !value)}><SlidersHorizontal size={17} /> Filters</button>
          <label className="sort-select">Sort by
            <select value={sort} onChange={e => setSort(e.target.value)}><option>Popular</option><option>Price: Low</option><option>Price: High</option><option>Newest</option><option>Availability</option></select>
          </label>
        </div>
        {filtersOpen && <div id="catalog-filters" className="filters-panel"><label>Minimum monthly rent<input aria-label="Minimum monthly rent" type="number" min="0" value={minPrice} onChange={event => setMinPrice(event.target.value)} placeholder="₹ Min" /></label><label>Maximum monthly rent<input aria-label="Maximum monthly rent" type="number" min="0" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} placeholder="₹ Max" /></label><label className="available-filter"><input type="checkbox" checked={availableOnly} onChange={event => setAvailableOnly(event.target.checked)} /> Available now</label><button type="button" onClick={() => { setMinPrice(''); setMaxPrice(''); setAvailableOnly(false); }}>Clear filters</button></div>}
        <div className="catalog-count">{loading ? 'Loading collection…' : `${filtered.length} ${filtered.length === 1 ? 'item' : 'items'} available`}</div>
        <h2 className="visually-hidden">Rental products</h2>
        {error ? <div className="catalog-state"><p>{error}</p><button className="text-link" onClick={onRetry}>Try again</button></div> :
          <div className="product-grid catalog-grid">
            {filtered.map(product => <ProductCard key={product.id} product={product} onAdd={onAdd} onOpen={setSelected} />)}
            {!loading && filtered.length === 0 && <p className="catalog-state">No items match this search. Try a different keyword or category.</p>}
          </div>}
      </div>
      {selected && <ProductModal product={selected} onClose={() => setSelected(null)} onAdd={onAdd} />}
    </main>
  );
}

export function ProductModal({ product, onClose, onAdd }) {
  const [tenure, setTenure] = useState(6);
  const dialogRef = useRef(null);
  useDialogAccessibility(true, onClose, dialogRef);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={dialogRef} className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-dialog-title" tabIndex={-1} onMouseDown={e => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close product details"><X size={20} /></button>
        <div className="modal-image"><img src={product.image} alt={product.name} /></div>
        <div className="modal-details">
          <span className="overline">{product.category}</span>
          <h2 id="product-dialog-title">{product.name}</h2>
          <div className="rating modal-rating"><Star size={14} fill="currentColor" /> {product.rating} {product.isDemo && <span>· sample rating</span>}</div>
          <div className="modal-price"><strong>₹{product.price.toLocaleString('en-IN')}</strong><span>/month</span></div>
          <p className="deposit-detail">Refundable deposit <strong>₹{product.deposit.toLocaleString('en-IN')}</strong></p>
          <fieldset className="tenure-options">
            <legend className="tenure-label">Choose your tenure</legend>
            {[3, 6, 12].map(months => <button type="button" key={months} className={tenure === months ? 'active' : ''} aria-pressed={tenure === months} onClick={() => setTenure(months)}>{months} months</button>)}
          </fieldset>
          <button className="primary-btn full" onClick={() => { onAdd(product, tenure); onClose(); }}>Add to cart <ShoppingBag size={18} /></button>
          <div className="modal-benefits"><span><Truck size={16} /> Free delivery</span><span><Wrench size={16} /> Free maintenance</span></div>
        </div>
      </div>
    </div>
  );
}

export function CartDrawer({ open, onClose, cart, setCart }) {
  const drawerRef = useRef(null);
  useEffect(() => {
    if (!drawerRef.current) return;
    if (open) drawerRef.current.removeAttribute('inert');
    else drawerRef.current.setAttribute('inert', '');
  }, [open]);
  useDialogAccessibility(open, onClose, drawerRef);
  const navigate = useNavigate();
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deposit = cart.reduce((sum, item) => sum + item.deposit * item.qty, 0);
  const setQty = (id, delta) => setCart(items => items.map(item => item.id === id ? { ...item, qty: Math.max(1, item.qty + delta) } : item));
  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} />}
      <div ref={drawerRef} className={open ? 'cart-drawer open' : 'cart-drawer'} role="dialog" aria-modal={open ? 'true' : undefined} aria-hidden={!open} aria-label="Shopping cart" tabIndex={-1}>
        <div className="drawer-head"><div><span className="overline">Your cart</span><h2>{cart.length} {cart.length === 1 ? 'item' : 'items'}</h2></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close shopping cart"><X size={20} /></button></div>
        <div className="drawer-items">
          {cart.length === 0 ? <div className="empty-cart"><ShoppingBag size={34} /><h3>Your cart is empty</h3><p>Add something comfortable to get started.</p><button className="primary-btn" onClick={() => { onClose(); navigate('/catalog'); }}>Browse products</button></div> :
            cart.map(item => (
              <div className="cart-item" key={item.id}>
                <img src={item.image} alt={item.name} />
                <div className="cart-item-info"><h3>{item.name}</h3><span>{item.tenureMonths || 6} months tenure</span><div className="cart-item-bottom"><div className="qty-control"><button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => setQty(item.id, -1)}><Minus size={13} /></button><span>{item.qty}</span><button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => setQty(item.id, 1)}><Plus size={13} /></button></div><strong>₹{item.price.toLocaleString('en-IN')}/mo</strong></div></div>
                <button type="button" className="remove-item" aria-label={`Remove ${item.name} from cart`} onClick={() => setCart(items => items.filter(i => i.id !== item.id))}><X size={15} /></button>
              </div>
            ))}
        </div>
        {cart.length > 0 && <div className="drawer-summary"><div><span>Monthly rent</span><strong>₹{subtotal.toLocaleString('en-IN')}</strong></div><div><span>Refundable deposit</span><strong>₹{deposit.toLocaleString('en-IN')}</strong></div><button className="primary-btn full" onClick={() => { onClose(); navigate('/checkout'); }}>Continue to checkout <ArrowRight size={18} /></button></div>}
      </div>
    </>
  );
}

function Checkout({ cart, setCart, user, token, onRequireAuth, onProfileUpdated }) {
  const navigate = useNavigate();
  const [placed, setPlaced] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [deliveryIndex, setDeliveryIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState(user?.city || 'Bengaluru');
  const [phone, setPhone] = useState(user?.phone || '');
  const [serviceAreas, setServiceAreas] = useState([]);
  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      axios.get('/api/v1/users/me', { headers }),
      axios.get('/api/v1/service-areas'),
    ]).then(([profileResponse, areaResponse]) => {
      const profile = profileResponse.data.data;
      const addresses = profile.savedAddresses || [];
      setSavedAddresses(addresses);
      setPhone(profile.phone || '');
      setServiceAreas(areaResponse.data.data.map(area => area.city));
      const defaultAddress = addresses.find(address => address.isDefault);
      if (defaultAddress) {
        setSelectedAddressId(defaultAddress._id);
        setDeliveryAddress(defaultAddress.address);
        setDeliveryCity(defaultAddress.city);
      } else {
        setDeliveryCity(profile.city || user?.city || 'Bengaluru');
      }
    }).catch(() => {
      setError('Could not load saved delivery details. You can still enter an address manually.');
    });
  }, [token, user?.city]);
  const deliverySlots = useMemo(() => [1, 2, 3].map((days, index) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(index === 1 ? 15 : 10, 0, 0, 0);
    return {
      date,
      label: `${date.toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric' })}, ${index === 1 ? '3 PM – 6 PM' : '10 AM – 1 PM'}`,
    };
  }), []);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deposit = cart.reduce((sum, item) => sum + item.deposit * item.qty, 0);
  const submitOrder = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const { data } = await axios.post('/api/v1/orders', {
        items: cart.map(item => ({
          productId: item.id,
          quantity: item.qty,
          tenureMonths: item.tenureMonths || 6,
        })),
        delivery: {
          address: form.get('address'),
          city: deliveryCity,
          phone: phone.trim(),
          scheduledAt: deliverySlots[deliveryIndex].date.toISOString(),
        },
      }, { headers: { Authorization: `Bearer ${token}` } });
      onProfileUpdated({ phone: phone.trim() });
      setOrderId(data.data.orderId);
      setPlaced(true);
      setCart([]);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not place your rental. Your cart is saved; please try again.');
    } finally {
      setSubmitting(false);
    }
  };
  if (placed) return <main className="success-page"><div className="success-card"><div className="success-icon"><Check size={30} /></div><span className="overline">Order confirmed</span><h1>Welcome home.</h1><p>Rental reference {orderId}. Your order and delivery schedule are saved to your account.</p><button className="primary-btn" onClick={() => navigate('/rentals')}>View my rentals</button></div></main>;
  if (!user) return <main className="success-page"><div className="success-card"><span className="overline">Secure checkout</span><h1>Sign in to continue</h1><p>Your cart is saved. Sign in or create an account to choose delivery and place the rental.</p><button className="primary-btn" onClick={onRequireAuth}>Sign in or create account</button></div></main>;
  return (
    <main className="checkout-page">
      <div className="container">
        <button className="back-link" onClick={() => navigate('/catalog')}><ArrowRight size={16} /> Back to catalog</button>
        <div className="checkout-layout">
          <form id="checkout-form" onSubmit={submitOrder}>
            <span className="overline">Checkout</span><h1>Where should we deliver?</h1>
            <div className="checkout-card">
              <h2>Delivery address</h2>
              <div className="form-grid">
                <label>Full name<input defaultValue={user.name} readOnly /></label>
                <label>Phone number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} minLength="7" maxLength="30" required placeholder="Enter your mobile number" /></label>
                {savedAddresses.length > 0 && <label className="span-2">Saved delivery location<select value={selectedAddressId} onChange={event => {
                  const address = savedAddresses.find(item => item._id === event.target.value);
                  setSelectedAddressId(event.target.value);
                  if (address) {
                    setDeliveryAddress(address.address);
                    setDeliveryCity(address.city);
                  } else {
                    setDeliveryAddress('');
                  }
                }}><option value="">Enter a different address</option>{savedAddresses.map(address => <option key={address._id} value={address._id}>{address.label} · {address.city}</option>)}</select></label>}
                <label className="span-2">Address<textarea name="address" value={deliveryAddress} onChange={event => { setDeliveryAddress(event.target.value); setSelectedAddressId(''); }} required minLength="8" maxLength="300" placeholder="House, street, area, and landmark" /></label>
                <label>City<select name="city" value={deliveryCity} onChange={event => { setDeliveryCity(event.target.value); setSelectedAddressId(''); }}>{[...new Set([...serviceAreas, deliveryCity].filter(Boolean))].map(city => <option key={city}>{city}</option>)}</select></label>
                <Link className="text-link checkout-profile-link" to="/profile">Manage saved addresses</Link>
              </div>
            </div>
            <div className="checkout-card">
              <h2>Preferred delivery</h2>
              <div className="delivery-options">
                {deliverySlots.map((slot, index) => <button type="button" key={slot.date.toISOString()} className={deliveryIndex === index ? 'active' : ''} onClick={() => setDeliveryIndex(index)}><CalendarDays size={18} /><span>{slot.label}</span>{deliveryIndex === index && <Check size={16} />}</button>)}
              </div>
            </div>
          </form>
          <aside className="order-summary">
            <h2>Order summary</h2>
            {cart.map(item => <div className="summary-item" key={item.id}><img src={item.image} alt="" /><div><strong>{item.name}</strong><span>{item.tenureMonths || 6} months · Qty {item.qty}</span></div><b>₹{(item.price * item.qty).toLocaleString('en-IN')}/mo</b></div>)}
            {cart.length === 0 && <p className="muted">Your cart is empty.</p>}
            <div className="summary-totals"><div><span>Monthly rent</span><strong>₹{subtotal.toLocaleString('en-IN')}</strong></div><div><span>Refundable deposit</span><strong>₹{deposit.toLocaleString('en-IN')}</strong></div><div className="total"><span>Due today</span><strong>₹{deposit.toLocaleString('en-IN')}</strong></div></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-btn full" type="submit" form="checkout-form" disabled={!cart.length || submitting}>{submitting ? 'Confirming rental…' : 'Confirm rental'} <ArrowRight size={18} /></button>
            <p className="secure-note"><ShieldCheck size={14} /> Secure checkout · Payment at delivery</p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function formatDate(date) {
  return date ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function Profile({ token, onProfileUpdated, onLogout }) {
  const [profile, setProfile] = useState({ name: '', phone: '', city: 'Bengaluru', savedAddresses: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/users/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => { if (active) setProfile(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load your profile.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);
  const updateAddress = (index, key, value) => setProfile(current => ({
    ...current,
    savedAddresses: current.savedAddresses.map((address, addressIndex) => ({
      ...address,
      ...(addressIndex === index ? { [key]: value } : {}),
      ...(key === 'isDefault' && value ? { isDefault: addressIndex === index } : {}),
    })),
  }));
  const submitProfile = async event => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await axios.patch('/api/v1/users/me', {
        name: profile.name,
        phone: profile.phone || '',
        city: profile.city,
        savedAddresses: profile.savedAddresses.map(({ label, address, city, isDefault }) => ({ label, address, city, isDefault })),
      }, { headers: { Authorization: `Bearer ${token}` } });
      setProfile(data.data);
      onProfileUpdated?.(data.data);
      setMessage('Profile and delivery locations saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <main className="dashboard-page">
      <div className="container profile-page">
        <div className="dashboard-head"><div><span className="overline">Account settings</span><h1>Your profile</h1>{!loading && <p className="profile-display-name">{profile.name}</p>}</div><div className="profile-head-actions"><Link className="secondary-btn" to="/rentals">Back to rentals</Link><button type="button" className="secondary-btn profile-signout-btn" onClick={onLogout}>Sign out</button></div></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading ? <p className="dashboard-empty">Loading profile…</p> : <form className="profile-form" onSubmit={submitProfile}>
          <section className="checkout-card"><h2>Personal details</h2><div className="form-grid">
            <label>Full name<input value={profile.name} onChange={event => setProfile(current => ({ ...current, name: event.target.value }))} minLength="2" maxLength="80" required /></label>
            <label>Email address<input value={profile.email || ''} readOnly /></label>
            <label>Phone number<input value={profile.phone || ''} onChange={event => setProfile(current => ({ ...current, phone: event.target.value }))} maxLength="30" /></label>
            <label>Home city<input value={profile.city} onChange={event => setProfile(current => ({ ...current, city: event.target.value }))} minLength="2" maxLength="80" required /></label>
          </div></section>
          <section className="checkout-card saved-addresses"><div className="panel-head"><div><span className="overline">Faster checkout</span><h2>Saved delivery locations</h2></div><button type="button" className="secondary-btn" disabled={profile.savedAddresses.length >= 10} onClick={() => setProfile(current => ({ ...current, savedAddresses: [...current.savedAddresses, { label: '', address: '', city: current.city || 'Bengaluru', isDefault: current.savedAddresses.length === 0 }] }))}><Plus size={16} /> Add location</button></div>
            {profile.savedAddresses.map((address, index) => <div className="saved-address-card" key={address._id || index}>
              <div className="saved-address-head"><strong>Location {index + 1}</strong><div><label className="default-address"><input type="radio" name="defaultAddress" checked={Boolean(address.isDefault)} onChange={() => updateAddress(index, 'isDefault', true)} /> Default</label><button type="button" className="text-link" onClick={() => setProfile(current => ({ ...current, savedAddresses: current.savedAddresses.filter((_, addressIndex) => addressIndex !== index) }))}>Remove</button></div></div>
              <div className="form-grid">
                <label>Label<input value={address.label} onChange={event => updateAddress(index, 'label', event.target.value)} required minLength="2" maxLength="40" placeholder="Home, Office" /></label>
                <label>City<input value={address.city} onChange={event => updateAddress(index, 'city', event.target.value)} required minLength="2" maxLength="80" /></label>
                <label className="span-2">Full address<textarea value={address.address} onChange={event => updateAddress(index, 'address', event.target.value)} required minLength="8" maxLength="300" /></label>
              </div>
            </div>)}
            {!profile.savedAddresses.length && <p className="dashboard-empty">No saved locations yet. Add an address to make checkout faster.</p>}
          </section>
          {message && <p className="form-success" role="status">{message}</p>}
          <button className="primary-btn" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
        </form>}
      </div>
    </main>
  );
}

function Rentals({ user, token }) {
  const [dashboard, setDashboard] = useState(null);
  const [rentalHistory, setRentalHistory] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busyRental, setBusyRental] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      axios.get('/api/v1/dashboard', { headers }),
      axios.get('/api/v1/rentals', { headers }),
      axios.get('/api/v1/disputes', { headers }),
    ])
      .then(([dashboardResponse, rentalResponse, disputeResponse]) => {
        if (active) {
          setDashboard(dashboardResponse.data.data);
          setRentalHistory(rentalResponse.data.data);
          setDisputes(disputeResponse.data.data);
        }
      })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load your dashboard. Please try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, revision]);

  const rentals = dashboard?.activeRentals || [];
  const deliveries = dashboard?.upcomingDeliveries || [];
  const requests = dashboard?.maintenanceRequests || [];
  const monthlyValue = rentals.reduce((sum, rental) => sum + rental.monthlyPrice, 0);
  const refreshDashboard = () => {
    setError('');
    setRevision(value => value + 1);
  };
  const updateRental = async (rentalId, action) => {
    setBusyRental(rentalId);
    setError('');
    try {
      await axios.post(`/api/v1/rentals/${rentalId}/${action}`, action === 'extend' ? { additionalMonths: 1 } : {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      refreshDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update this rental.');
    } finally {
      setBusyRental('');
    }
  };
  const submitMaintenance = async (event) => {
    event.preventDefault();
    setRequestMessage('');
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await axios.post('/api/v1/maintenance', {
        rentalId: form.get('rentalId'),
        title: form.get('title'),
        description: form.get('description'),
      }, { headers: { Authorization: `Bearer ${token}` } });
      formElement.reset();
      setRequestMessage('Maintenance request submitted.');
      refreshDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not submit your maintenance request.');
    }
  };
  const submitDispute = async event => {
    event.preventDefault();
    setRequestMessage('');
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await axios.post('/api/v1/disputes', {
        rentalId: form.get('disputeRentalId'),
        title: form.get('disputeTitle'),
        description: form.get('disputeDescription'),
      }, { headers: { Authorization: `Bearer ${token}` } });
      formElement.reset();
      setRequestMessage('Your case has been submitted for review.');
      refreshDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not submit your case.');
    }
  };
  return (
    <main className="dashboard-page">
      <div className="container dashboard-layout">
        <aside className="side-nav"><div className="profile-mini"><span>{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.email}</small></div></div><nav aria-label="Account navigation"><button className="active"><LayoutDashboard size={18} />Overview</button><Link to="/catalog"><PackageCheck size={18} />Browse catalog</Link></nav></aside>
        <section className="dashboard-main">
          <div className="dashboard-head"><div><span className="overline">Your account</span><h1>Welcome, {user.name.split(' ')[0]}</h1></div><div className="dashboard-head-actions"><Link className="primary-btn" to="/catalog">Rent something</Link></div></div>
          {error && <div className="dashboard-error" role="alert">{error}<button onClick={() => { setError(''); setRevision(value => value + 1); }}>Try again</button></div>}
          <div className="stat-grid">
            <div><span>Active rentals</span><strong>{loading ? '—' : rentals.length}</strong><small>Monthly value {loading ? '—' : formatCurrency(monthlyValue)}</small></div>
            <div><span>Next delivery</span><strong>{loading ? '—' : deliveries.length ? formatDate(deliveries[0].scheduledAt) : 'None'}</strong><small>{deliveries.length ? deliveries[0].product?.name || 'Scheduled delivery' : 'No upcoming deliveries'}</small></div>
            <div><span>Open requests</span><strong>{loading ? '—' : requests.length}</strong><small>Maintenance and service</small></div>
          </div>
          <h2>Your rentals</h2>
          <div className="rental-list">
            {rentalHistory.map(rental => <article className="rental-row" key={rental.id}><img src={rental.productId?.image} alt="" /><div className="rental-name"><span className={`status ${rental.status !== 'ACTIVE' ? 'pending' : ''}`}><span /> {rental.status.replace('_', ' ')}</span><h3>{rental.productId?.name || 'Rental item'}</h3><small>Since {formatDate(rental.startDate)} · Until {formatDate(rental.endDate)} · {rental.tenureMonths} months</small></div><div><span>Monthly rent</span><strong>{formatCurrency(rental.monthlyPrice)}</strong></div><div><span>Rental status</span><strong>{rental.status.replace('_', ' ')}</strong></div><div className="rental-actions">{rental.status === 'ACTIVE' && <><button disabled={busyRental === rental.id} onClick={() => updateRental(rental.id, 'extend')}>Extend 1 month</button><button disabled={busyRental === rental.id} onClick={() => updateRental(rental.id, 'return')}>Request return</button></>}</div></article>)}
            {!loading && rentalHistory.length === 0 && !error && <p className="dashboard-empty">You don’t have any rentals yet. Browse the collection to find your first item.</p>}
            {loading && <p className="dashboard-empty">Loading your rentals…</p>}
          </div>
          <h2>Request maintenance</h2>
          {rentals.length > 0 ? <form className="maintenance-request-form" onSubmit={submitMaintenance}>
            <label>Rental<select name="rentalId" required>{rentals.map(rental => <option value={rental.id} key={rental.id}>{rental.product?.name || 'Rental item'}</option>)}</select></label>
            <label>What needs attention?<input name="title" minLength="5" maxLength="160" required placeholder="A short description" /></label>
            <label>Details<textarea name="description" minLength="10" maxLength="2000" required placeholder="Describe the issue and when it started" /></label>
            {requestMessage && <p className="form-success" role="status">{requestMessage}</p>}
            <button className="primary-btn">Submit request</button>
          </form> : <p className="dashboard-empty">You can request maintenance for active rentals.</p>}
          <h2>Maintenance requests</h2>
          <div className="maintenance-list">
            {requests.map(request => <div className="maintenance-panel" key={request.id}><div><span className={`status ${request.status === 'OPEN' ? 'pending' : ''}`}><span /> {request.status.replace('_', ' ')}</span><h3>{request.title}</h3><p>{request.product?.name || 'Rental item'} · Opened {formatDate(request.openedAt)}</p></div></div>)}
            {!loading && requests.length === 0 && <p className="dashboard-empty">No open maintenance requests.</p>}
          </div>
          <h2>Support cases</h2>
          <form className="dispute-form" onSubmit={submitDispute}>
            <label>Rental<select name="disputeRentalId" required>{rentalHistory.map(rental => <option value={rental._id} key={rental._id}>{rental.productId?.name || 'Rental item'}</option>)}</select></label>
            <label>Issue<input name="disputeTitle" required minLength="5" maxLength="160" placeholder="Describe the issue briefly" /></label>
            <label>Details<textarea name="disputeDescription" required minLength="10" maxLength="2000" placeholder="Tell us what happened and what support you need" /></label>
            <button className="primary-btn" disabled={!rentalHistory.length}>Submit a case</button>
          </form>
          <div className="maintenance-list">
            {disputes.map(dispute => <article className="maintenance-panel dispute-row" key={dispute.id}><div><span className={`status ${dispute.status === 'OPEN' ? 'pending' : ''}`}><span /> {dispute.status.replace('_', ' ')}</span><h3>{dispute.title}</h3><p>{dispute.resolution || dispute.description}</p></div></article>)}
            {!disputes.length && <p className="dashboard-empty">No support cases.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}

function VendorDeliveryManager({ token }) {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [savingId, setSavingId] = useState('');
  const headers = { Authorization: `Bearer ${token}` };
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/vendor/deliveries', { headers })
      .then(({ data }) => { if (active) setDeliveries(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load the schedule.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, refresh]);
  const updateDelivery = async (delivery, update) => {
    setSavingId(delivery.id);
    setError('');
    try {
      await axios.patch(`/api/v1/vendor/deliveries/${delivery.id}`, update, { headers });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update this schedule.');
    } finally {
      setSavingId('');
    }
  };
  return (
    <section className="inventory-manager schedule-manager">
      <div className="panel-head"><div><span className="overline">Operations calendar</span><h2>Deliveries & pickups</h2></div><span className="chart-caption">{deliveries.length} scheduled jobs</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="dashboard-empty">Loading delivery calendar…</p>}
      {!loading && deliveries.map(delivery => <article className="schedule-row" key={delivery.id}>
        <div className="schedule-details"><span className={`status ${delivery.status === 'SCHEDULED' ? 'pending' : ''}`}><span /> {delivery.status.replace('_', ' ')}</span><h3>{delivery.kind === 'PICKUP' ? 'Pickup' : 'Delivery'} · {delivery.product}</h3><p>{delivery.customer}{delivery.phone ? ` · ${delivery.phone}` : ''} · {delivery.address}, {delivery.city}</p><time>{new Date(delivery.scheduledAt).toLocaleString()}</time></div>
        <div className="schedule-controls"><label>Reschedule<input aria-label={`Reschedule ${delivery.product}`} type="datetime-local" value={delivery.draftSchedule ?? new Date(new Date(delivery.scheduledAt).getTime() - new Date(delivery.scheduledAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={event => setDeliveries(items => items.map(item => item.id === delivery.id ? { ...item, draftSchedule: event.target.value } : item))} /></label>
          <div className="schedule-actions">
            <button className="secondary-btn" disabled={savingId === delivery.id || !delivery.draftSchedule} onClick={() => updateDelivery(delivery, { scheduledAt: new Date(delivery.draftSchedule).toISOString() })}>{savingId === delivery.id ? 'Saving…' : 'Save time'}</button>
            {delivery.status === 'SCHEDULED' && <button className="secondary-btn" disabled={savingId === delivery.id} onClick={() => updateDelivery(delivery, { status: 'IN_TRANSIT' })}>Start job</button>}
            {['SCHEDULED', 'IN_TRANSIT'].includes(delivery.status) && <button className="primary-btn" disabled={savingId === delivery.id} onClick={() => updateDelivery(delivery, { status: 'DELIVERED' })}>{delivery.kind === 'PICKUP' ? 'Confirm pickup' : 'Complete delivery'}</button>}
          </div>
        </div>
      </article>)}
      {!loading && deliveries.length === 0 && <p className="dashboard-empty">No delivery or pickup jobs are scheduled.</p>}
    </section>
  );
}

function ServiceAreaManager({ token }) {
  const [areas, setAreas] = useState([]);
  const [draft, setDraft] = useState({ city: '', isActive: true, deliveryStartHour: 9, deliveryEndHour: 18 });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);
  const headers = { Authorization: `Bearer ${token}` };
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/admin/service-areas', { headers })
      .then(({ data }) => { if (active) setAreas(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load service areas.'); });
    return () => { active = false; };
  }, [token, refresh]);
  const saveArea = async (area, id = 'new') => {
    setError('');
    setMessage('');
    try {
      await axios.put(`/api/v1/admin/service-areas/${id}`, {
        city: area.city,
        isActive: Boolean(area.isActive),
        deliveryStartHour: Number(area.deliveryStartHour),
        deliveryEndHour: Number(area.deliveryEndHour),
      }, { headers });
      setMessage(`${area.city} service area saved.`);
      setDraft({ city: '', isActive: true, deliveryStartHour: 9, deliveryEndHour: 18 });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save the service area.');
    }
  };
  return (
    <section className="inventory-manager service-area-manager">
      <div className="panel-head"><div><span className="overline">Coverage</span><h2>Service areas & delivery hours</h2></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}
      <div className="service-area-list">{areas.map(area => <ServiceAreaRow key={area.id} area={area} onSave={saveArea} />)}</div>
      <form className="service-area-add" onSubmit={event => { event.preventDefault(); saveArea(draft); }}>
        <label>City<input value={draft.city} onChange={event => setDraft(current => ({ ...current, city: event.target.value }))} required minLength="2" /></label>
        <label>Start hour<input type="number" min="6" max="20" value={draft.deliveryStartHour} onChange={event => setDraft(current => ({ ...current, deliveryStartHour: event.target.value }))} required /></label>
        <label>End hour<input type="number" min="7" max="22" value={draft.deliveryEndHour} onChange={event => setDraft(current => ({ ...current, deliveryEndHour: event.target.value }))} required /></label>
        <button className="primary-btn">Add service area</button>
      </form>
    </section>
  );
}

function ServiceAreaRow({ area, onSave }) {
  const [draft, setDraft] = useState(area);
  useEffect(() => setDraft(area), [area]);
  return <div className="service-area-row">
    <strong>{area.city}</strong><label>Start hour<input aria-label={`${area.city} start hour`} type="number" min="6" max="20" value={draft.deliveryStartHour} onChange={event => setDraft(current => ({ ...current, deliveryStartHour: event.target.value }))} /></label>
    <label>End hour<input aria-label={`${area.city} end hour`} type="number" min="7" max="22" value={draft.deliveryEndHour} onChange={event => setDraft(current => ({ ...current, deliveryEndHour: event.target.value }))} /></label>
    <label className="service-area-active"><input type="checkbox" checked={draft.isActive} onChange={event => setDraft(current => ({ ...current, isActive: event.target.checked }))} /> Active</label>
    <button className="secondary-btn" onClick={() => onSave(draft, area.id)}>Save</button>
  </div>;
}

function AdminUserManager({ token, currentUserId }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const headers = { Authorization: `Bearer ${token}` };
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/admin/users', { headers })
      .then(({ data }) => { if (active) setUsers(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load accounts.'); });
    return () => { active = false; };
  }, [token, refresh]);
  const updateUser = async (user, updates) => {
    setError('');
    try {
      await axios.patch(`/api/v1/admin/users/${user.id}`, updates, { headers });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update this account.');
    }
  };
  return <section className="inventory-manager admin-user-manager">
    <div className="panel-head"><div><span className="overline">Platform controls</span><h2>User accounts</h2></div><span className="chart-caption">{users.length} recent accounts</span></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {users.map(user => <article className="admin-user-row" key={user.id}>
      <div><strong>{user.name}{user.id === currentUserId ? ' (you)' : ''}</strong><span>{user.email} · {user.city}</span></div>
      <select aria-label={`Role for ${user.name}`} value={user.role} disabled={user.id === currentUserId} onChange={event => updateUser(user, { role: event.target.value })}><option>RENTER</option><option>VENDOR_ADMIN</option><option>PLATFORM_ADMIN</option></select>
      <button className="secondary-btn" disabled={user.id === currentUserId} onClick={() => updateUser(user, { isActive: !user.isActive })}>{user.isActive ? 'Deactivate' : 'Reactivate'}</button>
    </article>)}
    {!users.length && <p className="dashboard-empty">No accounts found.</p>}
  </section>;
}

function DisputeManager({ token }) {
  const [disputes, setDisputes] = useState([]);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const headers = { Authorization: `Bearer ${token}` };
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/disputes', { headers })
      .then(({ data }) => { if (active) setDisputes(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load support cases.'); });
    return () => { active = false; };
  }, [token, refresh]);
  const updateDispute = async (dispute, status, resolution) => {
    setError('');
    try {
      await axios.patch(`/api/v1/disputes/${dispute.id}`, { status, resolution }, { headers });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update this case.');
    }
  };
  return <section className="inventory-manager dispute-manager">
    <div className="panel-head"><div><span className="overline">Customer care</span><h2>Disputes & damage claims</h2></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {disputes.map(dispute => <DisputeAdminRow key={dispute.id} dispute={dispute} onUpdate={updateDispute} />)}
    {!disputes.length && <p className="dashboard-empty">No support cases need attention.</p>}
  </section>;
}

function DisputeAdminRow({ dispute, onUpdate }) {
  const [status, setStatus] = useState(dispute.status === 'OPEN' ? 'UNDER_REVIEW' : dispute.status);
  const [resolution, setResolution] = useState(dispute.resolution || '');
  return <article className="dispute-admin-row"><div><span className={`status ${dispute.status === 'OPEN' ? 'pending' : ''}`}><span /> {dispute.status.replace('_', ' ')}</span><h3>{dispute.title}</h3><p>{dispute.rentalId?.productId?.name || 'Rental item'} · {dispute.userId?.name || 'Customer'} · {dispute.description}</p></div>
    {dispute.status !== 'RESOLVED' && dispute.status !== 'REJECTED' && <div className="dispute-admin-controls"><select aria-label={`Status for ${dispute.title}`} value={status} onChange={event => setStatus(event.target.value)}><option>UNDER_REVIEW</option><option>RESOLVED</option><option>REJECTED</option></select><input aria-label={`Resolution for ${dispute.title}`} value={resolution} onChange={event => setResolution(event.target.value)} placeholder="Resolution notes" maxLength="1000" /><button className="secondary-btn" onClick={() => onUpdate(dispute, status, resolution)}>Save update</button></div>}
    {dispute.resolution && <p className="dispute-resolution">{dispute.resolution}</p>}
  </article>;
}

function AdminReports({ token }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/admin/reports', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => { if (active) setReport(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load reports.'); });
    return () => { active = false; };
  }, [token]);
  return <section className="inventory-manager report-manager">
    <div className="panel-head"><div><span className="overline">Marketplace health</span><h2>Orders & service report</h2></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!report ? <p className="dashboard-empty">{error ? '' : 'Loading reports…'}</p> : <>
      <div className="stat-grid report-stats"><div><span>Confirmed orders</span><strong>{report.orders}</strong></div><div><span>Monthly contract value</span><strong>{formatCurrency(report.monthlyValue)}</strong></div><div><span>Deposits committed</span><strong>{formatCurrency(report.deposits)}</strong></div><div><span>Open maintenance</span><strong>{report.openMaintenance}</strong></div></div>
      <div className="report-breakdowns"><div><h3>Rental lifecycle</h3>{Object.entries(report.rentals).map(([status, count]) => <p key={status}>{status.replace('_', ' ')} <strong>{count}</strong></p>)}</div><div><h3>Delivery activity</h3>{report.deliveries.map(item => <p key={`${item.kind}-${item.status}`}>{item.kind} · {item.status.replace('_', ' ')} <strong>{item.count}</strong></p>)}</div><div><h3>Support cases</h3>{Object.entries(report.disputes).map(([status, count]) => <p key={status}>{status.replace('_', ' ')} <strong>{count}</strong></p>)}</div></div>
    </>}
  </section>;
}

function Admin({ token, user }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    axios.get('/api/v1/admin/overview', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => { if (active) setOverview(data.data); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load admin overview.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, revision]);

  const data = overview || {};
  const chartRows = data.monthlyValueByMonth || [];
  const maxMonthlyValue = Math.max(...chartRows.map(row => row.monthlyValue), 1);
  return (
    <main className="dashboard-page admin-page">
      <div className="container dashboard-layout">
        <aside className="side-nav"><Logo /><nav aria-label="Admin navigation"><button className="active"><LayoutDashboard size={18} />Overview</button><Link to="/catalog"><Boxes size={18} />Inventory catalog</Link></nav></aside>
        <section className="dashboard-main">
          <div className="dashboard-head"><div><span className="overline">Admin console</span><h1>Marketplace overview</h1></div><Link className="primary-btn" to="/catalog"><Plus size={17} /> Browse inventory</Link></div>
          {error && <div className="dashboard-error" role="alert">{error}<button onClick={() => { setError(''); setRevision(value => value + 1); }}>Try again</button></div>}
          <div className="stat-grid admin-stats"><div><span>Active rentals</span><strong>{loading ? '—' : data.activeRentals ?? 0}</strong><small>Current database total</small></div><div><span>Monthly rental value</span><strong>{loading ? '—' : formatCurrency(data.monthlyRevenue)}</strong><small>Active monthly rent</small></div><div><span>Utilization</span><strong>{loading ? '—' : `${data.utilizationRate ?? 0}%`}</strong><small>Active rentals / listed stock ({data.inventoryUnits ?? 0})</small></div><div><span>Open requests</span><strong>{loading ? '—' : data.openRequests ?? 0}</strong><small>Maintenance requests</small></div></div>
          <div className="admin-grid"><section className="chart-panel"><div className="panel-head"><div><span className="overline">Database totals</span><h2>New monthly rental value</h2></div><span className="chart-caption">Monthly value of rentals created</span></div>{chartRows.length ? <div className="chart"><div className="chart-lines"><span /><span /><span /><span /></div>{chartRows.map(row=><div className="bar-wrap" key={row.month}><div className="bar" style={{ '--bar-height': `${Math.max(row.monthlyValue / maxMonthlyValue * 100, row.monthlyValue ? 4 : 0)}%` }} title={`${row.month}: ${formatCurrency(row.monthlyValue)} · ${row.rentals} rentals`} /><small>{row.month}</small></div>)}</div> : <p className="dashboard-empty">{loading ? 'Loading rental data…' : 'No rental activity to chart yet.'}</p>}</section><section className="activity-panel"><div className="panel-head"><div><span className="overline">Scheduled</span><h2>Upcoming deliveries</h2></div></div>{(data.upcomingDeliveries || []).map(delivery=><div className="activity-row" key={delivery.id}><time>{new Date(delivery.scheduledAt).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}</time><div><strong>{delivery.customerName}</strong><span>{delivery.address} · {delivery.productName}</span></div></div>)}{!loading && !(data.upcomingDeliveries || []).length && <p className="dashboard-empty">No upcoming deliveries.</p>}</section></div>
          <InventoryManager token={token} />
          <VendorMaintenance token={token} />
          <VendorDeliveryManager token={token} />
          <DisputeManager token={token} />
          <AdminReports token={token} />
          {user.role === 'PLATFORM_ADMIN' && <ServiceAreaManager token={token} />}
          {user.role === 'PLATFORM_ADMIN' && <AdminUserManager token={token} currentUserId={user.id} />}
        </section>
      </div>
    </main>
  );
}

const maxProductImageSize = 20 * 1024 * 1024;
const maxProductImageDataLength = 2 * 1024 * 1024;

async function compressProductImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.');
  }
  if (file.size > maxProductImageSize) {
    throw new Error('Choose an image smaller than 20 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const source = new Image();
      source.onload = () => resolve(source);
      source.onerror = () => reject(new Error('Could not read this image. Try another file.'));
      source.src = objectUrl;
    });
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('Could not read this image. Try another file.');
    }

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable in this browser.');
    const initialScale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const scale = initialScale * (0.82 ** attempt);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          result => result ? resolve(result) : reject(new Error('Could not optimize this image. Try another file.')),
          'image/webp',
          Math.max(0.47, 0.82 - attempt * 0.07),
        );
      });
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read this image. Try another file.'));
        reader.readAsDataURL(blob);
      });
      if (dataUrl.length <= maxProductImageDataLength) return dataUrl;
    }
    throw new Error('This image could not be reduced enough. Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function InventoryManager({ token }) {
  const blank = { name: '', category: 'Furniture', type: '', price: '', deposit: '', image: '', rating: '0', stock: '1', color: '', serviceCities: 'Bengaluru' };
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [uploadedImage, setUploadedImage] = useState('');
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const imageInputRef = useRef(null);
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    let active = true;
    axios.get('/api/v1/vendor/products', { headers })
      .then(({ data }) => { if (active) setItems(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load inventory.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, refresh]);

  const updateForm = (event) => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const updateImageUrl = event => {
    setUploadedImage('');
    updateForm(event);
  };
  const selectProductImage = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessingImage(true);
    try {
      setUploadedImage(await compressProductImage(file));
    } catch (imageError) {
      setUploadedImage('');
      setError(imageError.message);
      event.target.value = '';
    } finally {
      setProcessingImage(false);
    }
  };
  const resetProductForm = () => {
    setForm(blank);
    setUploadedImage('');
    setEditingId('');
    if (imageInputRef.current) imageInputRef.current.value = '';
  };
  const submitProduct = async (event) => {
    event.preventDefault();
    setError('');
    const image = uploadedImage || form.image.trim();
    if (!image) {
      setError('Upload an image or enter an image URL.');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      image,
      price: Number(form.price),
      deposit: Number(form.deposit),
      rating: Number(form.rating),
      stock: Number(form.stock),
      serviceCities: form.serviceCities.split(',').map(city => city.trim()).filter(Boolean),
    };
    try {
      if (editingId) await axios.patch(`/api/v1/products/${editingId}`, payload, { headers });
      else await axios.post('/api/v1/products', payload, { headers });
      resetProductForm();
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save this product.');
    } finally {
      setSaving(false);
    }
  };
  const editProduct = (product) => {
    setEditingId(product.id);
    const isUploadedImage = product.image.startsWith('data:image/');
    setUploadedImage(isUploadedImage ? product.image : '');
    setForm({
      name: product.name,
      category: product.category,
      type: product.type,
      price: String(product.price),
      deposit: String(product.deposit),
      image: isUploadedImage ? '' : product.image,
      rating: String(product.rating),
      stock: String(product.stock),
      color: product.color || '',
      serviceCities: (product.serviceCities || []).join(', '),
    });
  };
  const deleteProduct = async (product) => {
    setError('');
    try {
      await axios.delete(`/api/v1/products/${product.id}`, { headers });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not remove this product.');
    }
  };

  return (
    <section className="inventory-manager">
      <div className="panel-head"><div><span className="overline">Vendor tools</span><h2>Inventory</h2></div><span className="chart-caption">{items.length} products</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <form className="product-form" onSubmit={submitProduct}>
        <h3>{editingId ? 'Update product' : 'Add a product'}</h3>
        <div className="form-grid">
          <label>Product name<input name="name" value={form.name} onChange={updateForm} required minLength="2" /></label>
          <label>Category<select name="category" value={form.category} onChange={updateForm}><option>Furniture</option><option>Appliances</option></select></label>
          <label>Room or type<input name="type" value={form.type} onChange={updateForm} required /></label>
          <label>Color<input name="color" value={form.color} onChange={updateForm} /></label>
          <label>Monthly rent (₹)<input name="price" type="number" min="1" step="1" value={form.price} onChange={updateForm} required /></label>
          <label>Refundable deposit (₹)<input name="deposit" type="number" min="0" step="1" value={form.deposit} onChange={updateForm} required /></label>
          <label>Units in stock<input name="stock" type="number" min="0" step="1" value={form.stock} onChange={updateForm} required /></label>
          <div className="span-2 product-image-upload-field">
            <label htmlFor="product-image-file">Upload product image</label>
            <input ref={imageInputRef} id="product-image-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectProductImage} disabled={processingImage || saving} aria-describedby="product-image-help" />
            <span id="product-image-help" className="product-image-help">Choose a JPG, PNG, or WebP image up to 20 MB. It will be optimized before saving.</span>
            {(uploadedImage || form.image) && <img className="product-image-preview" src={uploadedImage || form.image} alt="Product image preview" />}
          </div>
          <label className="span-2">Or use an image URL<input name="image" type="url" value={form.image} onChange={updateImageUrl} placeholder="https://example.com/product.jpg" /></label>
          <label className="span-2">Service cities (comma separated)<input name="serviceCities" value={form.serviceCities} onChange={updateForm} required placeholder="Bengaluru, Mumbai" /></label>
        </div>
        <div className="inventory-form-actions"><button className="primary-btn" disabled={saving || processingImage}>{processingImage ? 'Optimizing image…' : saving ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}</button>{editingId && <button type="button" className="secondary-btn" onClick={resetProductForm}>Cancel edit</button>}</div>
      </form>
      <div className="inventory-list">
        {loading && <p className="dashboard-empty">Loading inventory…</p>}
        {!loading && items.map(product => <article className="inventory-item" key={product.id}>
          <img src={product.image} alt="" />
          <div className="inventory-item-name"><strong>{product.name}</strong><span>{product.category} · {product.type}{product.isDemo ? ' · Sample' : ''}</span></div>
          <span>{formatCurrency(product.price)}/mo</span>
          <span>{product.isActive ? `${product.stock} in stock` : 'Archived'}</span>
          <div className="inventory-actions"><button type="button" onClick={() => editProduct(product)}>Edit</button>{product.isActive && <button type="button" onClick={() => deleteProduct(product)}>Archive</button>}</div>
        </article>)}
        {!loading && items.length === 0 && <p className="dashboard-empty">No inventory yet. Add the first product above.</p>}
      </div>
    </section>
  );
}

function VendorMaintenance({ token }) {
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const headers = { Authorization: `Bearer ${token}` };
  useEffect(() => {
    let active = true;
    axios.get('/api/v1/maintenance', { headers })
      .then(({ data }) => { if (active) setRequests(data.data); })
      .catch(requestError => { if (active) setError(requestError.response?.data?.error || 'Could not load maintenance requests.'); });
    return () => { active = false; };
  }, [token, refresh]);
  const updateStatus = async (requestId, status) => {
    setError('');
    try {
      await axios.patch(`/api/v1/maintenance/${requestId}/status`, { status }, { headers });
      setRefresh(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update maintenance status.');
    }
  };
  return (
    <section className="inventory-manager">
      <div className="panel-head"><div><span className="overline">Service</span><h2>Maintenance requests</h2></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {requests.map(request => <article className="maintenance-panel" key={request.id}>
        <div><span className={`status ${request.status === 'OPEN' ? 'pending' : ''}`}><span /> {request.status.replace('_', ' ')}</span><h3>{request.title}</h3><p>{request.rentalId?.productId?.name || 'Rental item'} · {request.userId?.name || 'Customer'}</p></div>
        {request.status !== 'RESOLVED' && <button onClick={() => updateStatus(request.id, request.status === 'OPEN' ? 'IN_PROGRESS' : 'RESOLVED')}>{request.status === 'OPEN' ? 'Start work' : 'Mark resolved'}</button>}
      </article>)}
      {!requests.length && <p className="dashboard-empty">No maintenance requests.</p>}
    </section>
  );
}

export function AuthModal({ open, onClose, onLogin }) {
  const dialogRef = useRef(null);
  useDialogAccessibility(open, onClose, dialogRef);
  const initialToken = new URLSearchParams(window.location.search).get('resetToken') || '';
  const [mode, setMode] = useState(initialToken ? 'reset' : 'login');
  const [resetToken, setResetToken] = useState(initialToken);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    setMode(initialToken ? 'reset' : 'login');
    setResetToken(initialToken);
    setError('');
    setMessage('');
  }, [open, initialToken]);
  if (!open) return null;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      if (mode === 'forgot') {
        const { data } = await axios.post('/api/v1/auth/password-reset/request', { email: form.get('email') });
        setMessage(data.data.message);
        if (data.data.developmentToken) {
          setResetToken(data.data.developmentToken);
          setMode('reset');
          setMessage('Development reset token received. Choose your new password below.');
        }
        return;
      }
      if (mode === 'reset') {
        await axios.post('/api/v1/auth/password-reset', {
          token: form.get('token'),
          password: form.get('password'),
        });
        setMode('login');
        setMessage('Password changed. Sign in with your new password.');
        setResetToken('');
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }

      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = mode === 'login'
        ? { email: form.get('email'), password: form.get('password') }
        : {
            name: form.get('name'),
            email: form.get('email'),
            phone: form.get('phone') || '',
            password: form.get('password'),
            city: form.get('city'),
          };
      const { data } = await axios.post(endpoint, payload);
      if (!data.success) throw new Error(data.error);
      onLogin(data.data);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const title = {
    login: 'Welcome back',
    signup: 'Create your account',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  }[mode];
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div ref={dialogRef} className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title" tabIndex={-1} onMouseDown={event => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <Logo />
        <h2 id="auth-dialog-title">{title}</h2>
        <p>{mode === 'login' ? 'Sign in to manage your rentals.' : mode === 'signup' ? 'Join RentEase and furnish life on your terms.' : 'We’ll help you get back into your account securely.'}</p>
        <form aria-label="Account form" onSubmit={submit}>
          <div className="auth-fields">
            {mode === 'signup' && <>
              <label>Full name<input name="name" required minLength="2" autoComplete="name" /></label>
              <label>Phone number (optional)<input name="phone" autoComplete="tel" /></label>
              <label>City<select name="city" defaultValue="Bengaluru"><option>Bengaluru</option><option>Delhi</option><option>Mumbai</option><option>Hyderabad</option></select></label>
            </>}
            {(mode === 'login' || mode === 'signup' || mode === 'forgot') && <label>Email address<input name="email" type="email" required autoComplete="email" /></label>}
            {mode === 'reset' && <label>Reset token<input name="token" required minLength="20" defaultValue={resetToken} /></label>}
            {(mode === 'login' || mode === 'signup' || mode === 'reset') && <label>{mode === 'reset' ? 'New password' : 'Password'}<input name="password" type="password" required minLength={mode === 'login' ? 1 : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-success" role="status">{message}</p>}
          <button className="primary-btn full" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset instructions' : 'Update password'} <ArrowRight size={18} /></button>
          {mode === 'login' && <button type="button" className="auth-switch" onClick={() => { setError(''); setMessage(''); setMode('forgot'); }}>Forgot password?</button>}
          <button type="button" className="auth-switch" onClick={() => { setError(''); setMessage(''); setMode(mode === 'login' ? 'signup' : 'login'); }}>{mode === 'login' ? 'New to RentEase? Create account' : 'Back to sign in'}</button>
        </form>
      </div>
    </div>
  );
}

const informationPages = {
  '/about': {
    eyebrow: 'About RentEase',
    title: 'A more flexible way to furnish your home.',
    introduction: 'RentEase is a furniture and appliance rental marketplace built around monthly rentals, scheduled delivery, and renter support.',
    sections: [
      {
        title: 'Browse with clarity',
        body: 'Explore furniture and appliances by category, delivery city, availability, and monthly price. Product details show the monthly rent, refundable deposit, and available rental tenures.',
      },
      {
        title: 'Rent with a plan',
        body: 'Add products to your cart, choose delivery details at checkout, and manage your rentals from your account. The application currently records payment as payment at delivery; online payment is not available.',
      },
      {
        title: 'Support throughout the rental',
        body: 'Renters can request a rental extension or return, submit a maintenance request, and raise a support case from their rentals dashboard.',
      },
    ],
    action: { to: '/catalog', label: 'Browse the collection' },
  },
  '/careers': {
    eyebrow: 'Careers',
    title: 'Build a more flexible way to live.',
    introduction: 'We’re glad you’re interested in working with RentEase.',
    sections: [
      {
        title: 'Current opportunities',
        body: 'There are no open positions published in the application right now. Please check back later for updates.',
      },
      {
        title: 'Interested in RentEase?',
        body: 'You can explore the current product experience and learn how the marketplace works while we prepare future opportunities.',
      },
    ],
    action: { to: '/catalog', label: 'Explore RentEase' },
  },
  '/support': {
    eyebrow: 'Customer support',
    title: 'Help with your rental.',
    introduction: 'RentEase support tools are available from your account. Sign in to see your orders and send a request tied to the right rental.',
    sections: [
      {
        title: 'Maintenance or service issue',
        body: 'Open My rentals and submit a maintenance request. You can review its status in the same dashboard.',
      },
      {
        title: 'Question about a rental or return',
        body: 'From My rentals, request an extension or return, or submit a support case with the details of your issue.',
      },
      {
        title: 'Checkout and delivery',
        body: 'Checkout shows the selected delivery address, available delivery time options, monthly rent, and refundable deposit before you confirm.',
      },
    ],
    action: { to: '/rentals', label: 'Go to my rentals' },
  },
  '/privacy': {
    eyebrow: 'Privacy information',
    title: 'How RentEase uses your information.',
    introduction: 'This page describes information handled by the current RentEase application. It is a product summary, not a substitute for a reviewed privacy policy.',
    sections: [
      {
        title: 'Account and rental information',
        body: 'The application stores account details such as name, email, optional phone number, and city. If you use the service, it also stores saved delivery locations and information needed to manage orders, rentals, deliveries, maintenance, notifications, and support cases.',
      },
      {
        title: 'Cart and sign-in state',
        body: 'The shopping cart is stored in this browser so it can remain available after a refresh. The current application clears the sign-in session when the page is reloaded.',
      },
      {
        title: 'Payments and email',
        body: 'Online card payments are not currently integrated. Password-reset emails may be sent through the SMTP provider configured by the operator. Do not send payment-card details through support forms.',
      },
      {
        title: 'Questions and production policy',
        body: 'The production operator should publish its verified contact details, retention periods, data-rights process, and final privacy policy before opening the service to customers.',
      },
    ],
    action: { to: '/support', label: 'View support options' },
  },
  '/terms': {
    eyebrow: 'Terms of use',
    title: 'Using the RentEase application.',
    introduction: 'These notes explain the current application workflow. They are not a final rental contract or legal terms of service.',
    sections: [
      {
        title: 'Listings and availability',
        body: 'Product names, monthly prices, deposits, service cities, and available units are shown in the catalog. Availability is checked when an order is submitted; a cart does not reserve inventory.',
      },
      {
        title: 'Orders and payment',
        body: 'Checkout records a rental order and delivery details. Payment is currently handled at delivery; the application does not collect online payments.',
      },
      {
        title: 'Rental changes and support',
        body: 'Renters can submit extension and return requests, maintenance requests, and support cases from their account. Submitting a request does not itself confirm that it has been approved or completed.',
      },
      {
        title: 'Before a public launch',
        body: 'The service operator must publish and obtain legal review of the actual rental agreement, fees, cancellation and return rules, delivery terms, and dispute process before accepting customers.',
      },
    ],
    action: { to: '/catalog', label: 'Return to the catalog' },
  },
};

export function InfoPage() {
  const { pathname } = useLocation();
  const page = informationPages[pathname];
  if (!page) return <Navigate to="/" replace />;
  return (
    <main className="info-page">
      <div className="container">
        <header className="info-page-heading">
          <span className="overline">{page.eyebrow}</span>
          <h1>{page.title}</h1>
          <p>{page.introduction}</p>
        </header>
        <div className="info-page-sections">
          {page.sections.map(section => (
            <section className="info-card" key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
        </div>
        <Link className="primary-btn info-page-action" to={page.action.to}>{page.action.label} <ArrowRight size={18} /></Link>
      </div>
    </main>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div><Logo inverse /><p>Furniture and appliances for the life you’re building.</p></div>
        <div><h2>Explore</h2><Link to="/catalog">Furniture</Link><Link to="/catalog">Appliances</Link><Link to="/rentals">My rentals</Link></div>
        <div><h2>Company</h2><Link to="/about">About us</Link><Link to="/careers">Careers</Link><Link to="/support">Support</Link></div>
        <div><h2>Stay in the loop</h2><p>Explore the latest furniture and appliances available to rent.</p><Link to="/catalog">Browse the collection <ArrowRight size={14} /></Link></div>
      </div>
      <div className="container footer-bottom"><span>© 2027 RentEase</span><div><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></div>
    </footer>
  );
}

export default function App() {
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('rentease-cart') || '[]');
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(window.location.search).has('resetToken'));
  const [session, setSession] = useState(null);
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    localStorage.removeItem('rentease-session');
  }, []);

  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    axios.get('/api/v1/products')
      .then(({ data }) => {
        if (active) setProducts(data.data);
      })
      .catch(requestError => {
        if (active) setCatalogError(requestError.response?.data?.error || 'Could not load the catalog. Check your connection and try again.');
      })
      .finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, [catalogRevision]);

  const user = session?.user || null;
  const setSessionAndStore = (nextSession) => {
    setSession(nextSession);
  };
  const updateProfile = updatedProfile => setSession(current => current
    ? { ...current, user: { ...current.user, ...updatedProfile } }
    : current);
  const logout = async () => {
    try {
      if (session?.token) {
        await axios.post('/api/v1/auth/logout', {}, {
          headers: { Authorization: `Bearer ${session.token}` },
        });
      }
      setNotice('You have been signed out.');
    } catch (requestError) {
      setNotice(requestError.response?.data?.error || 'Signed out on this device, but the server could not revoke the session.');
    } finally {
      setSession(null);
      localStorage.removeItem('rentease-session');
    }
  };
  const closeAuth = () => {
    setAuthOpen(false);
    if (new URLSearchParams(window.location.search).has('resetToken')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };
  const setCartAndStore = (update) => {
    setCart(current => {
      const next = typeof update === 'function' ? update(current) : update;
      localStorage.setItem('rentease-cart', JSON.stringify(next));
      return next;
    });
  };
  const addToCart = (product, tenureMonths = 6) => {
    setCartAndStore(items => items.some(item => item.id === product.id)
      ? items.map(item => item.id === product.id ? { ...item, qty: item.qty + 1, tenureMonths } : item)
      : [...items, { ...product, qty: 1, tenureMonths }]);
    setCartOpen(true);
  };
  return (
    <>
      <Header cartCount={cart.reduce((sum, item) => sum + item.qty, 0)} onCart={() => setCartOpen(true)} onAuth={() => setAuthOpen(true)} user={user} token={session?.token} />
      {notice && <div className="app-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      <Routes>
        <Route path="/" element={<Home onAdd={addToCart} products={products} loading={catalogLoading} error={catalogError} onRetry={() => { setCatalogError(''); setCatalogRevision(value => value + 1); }} />} />
        <Route path="/catalog" element={<Catalog onAdd={addToCart} products={products} loading={catalogLoading} error={catalogError} onRetry={() => { setCatalogError(''); setCatalogRevision(value => value + 1); }} />} />
        <Route path="/checkout" element={<Checkout cart={cart} setCart={setCartAndStore} user={user} token={session?.token} onRequireAuth={() => setAuthOpen(true)} onProfileUpdated={updateProfile} />} />
        <Route path="/rentals" element={user ? <Rentals user={user} token={session.token} /> : <Navigate to="/" replace />} />
        <Route path="/profile" element={user ? <Profile token={session.token} onProfileUpdated={updateProfile} onLogout={logout} /> : <Navigate to="/" replace />} />
        <Route path="/admin" element={user && ['VENDOR_ADMIN', 'PLATFORM_ADMIN'].includes(user.role) ? <Admin token={session.token} user={user} /> : <Navigate to="/" replace />} />
        <Route path="/about" element={<InfoPage />} />
        <Route path="/careers" element={<InfoPage />} />
        <Route path="/support" element={<InfoPage />} />
        <Route path="/privacy" element={<InfoPage />} />
        <Route path="/terms" element={<InfoPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} setCart={setCartAndStore} />
      <AuthModal open={authOpen} onClose={closeAuth} onLogin={setSessionAndStore} />
    </>
  );
}
