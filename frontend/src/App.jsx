import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { haptics } from './haptics.js';
import { Icon, ProductVisual } from './ProductVisual.jsx';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'collection', label: 'Shop' },
  { id: 'engineering', label: 'Craft' },
  { id: 'ledger', label: 'Orders' },
  { id: 'telemetry', label: 'Status' },
];

const CATEGORIES = ['All', 'Input', 'Displays'];

const SERVICES = [
  { id: 'catalog', label: 'Catalog', role: 'Node.js · Product directory', route: 'catalog:3000' },
  { id: 'inventory', label: 'Inventory', role: 'Go · Live stock counts', route: 'inventory:8081' },
  { id: 'orders', label: 'Orders', role: 'Java · Order processing', route: 'orders:8082' },
];

const HARDWARE_SPECS = {
  keyboard: {
    category: 'Input',
    desc: 'Compact 75% wireless mechanical keyboard with tactile sage PBT keycaps',
    feel: 'Tactile hot-swap switches',
    connectivity: 'Tri-mode wireless & USB-C',
    finish: 'Anodized charcoal aluminum',
    hotspot: { top: '91%', left: '71%' },
  },
  mouse: {
    category: 'Input',
    desc: 'Sculpted quiet-click wireless mouse shaped for all-day comfort',
    feel: 'Ergonomic palm contour',
    connectivity: 'Low-latency wireless & USB-C',
    finish: 'Matte slate soft-touch shell',
    hotspot: { top: '94%', left: '88.5%' },
  },
  monitor: {
    category: 'Displays',
    desc: '27-inch anti-glare studio display with natural color calibration',
    feel: 'Flicker-free matte glass',
    connectivity: 'Single-cable 96W USB-C',
    finish: 'Brushed aluminum stand',
    hotspot: { top: '47%', left: '66.5%' },
  },
};

function getSpec(name) {
  const lower = (name || '').toLowerCase();
  for (const [k, v] of Object.entries(HARDWARE_SPECS)) {
    if (lower.includes(k)) return v;
  }
  return {
    category: 'Hardware',
    desc: 'Studio desk peripheral built for everyday work',
    feel: 'Precision calibrated',
    connectivity: 'USB-C standard',
    finish: 'Matte anodized finish',
    hotspot: { top: '50%', left: '65%' },
  };
}

function formatPrice(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Rs 0';
  return `Rs ${Math.round(num).toLocaleString('en-US')}`;
}

function ToastRegion({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span className="toast-icon">
            <Icon name={t.type === 'error' ? 'alert' : 'check'} size={18} />
          </span>
          <div className="toast-body">
            <p className="toast-title">{t.title}</p>
            {t.desc && <p className="toast-desc">{t.desc}</p>}
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <Icon name="x" size={16} />
          </button>
          <span className="toast-progress" />
        </div>
      ))}
    </div>
  );
}

function OrderSummaryContent({
  bagItems,
  bagCount,
  bagTotal,
  checkingOut,
  onAdjustBag,
  onRemoveBag,
  onClearBag,
  onLoadStudioSet,
  onCheckout,
  hasProducts,
}) {
  return (
    <>
      <div className="summary-header">
        <h3 className="summary-title">Your bag ({bagCount})</h3>
        {bagCount > 0 && (
          <button type="button" className="text-action-btn" onClick={onClearBag}>
            Clear
          </button>
        )}
      </div>

      <div className="summary-body">
        {bagItems.length === 0 ? (
          <div className="summary-empty">
            <p>Your bag is empty. Add desk gear from the catalog or load a starter pair.</p>
            {hasProducts && (
              <button type="button" className="btn btn-surface btn-sm" onClick={onLoadStudioSet}>
                <Icon name="plus" size={14} />
                <span>Add starter pair</span>
              </button>
            )}
          </div>
        ) : (
          bagItems.map(({ product, qty }) => {
            const max = typeof product.stock === 'number' ? Math.max(1, product.stock) : 99;
            return (
              <div key={product.id} className="bag-item-row">
                <div className="bag-item-thumb">
                  <ProductVisual name={product.name} />
                </div>
                <div>
                  <p className="bag-item-title">{product.name}</p>
                  <p className="bag-item-sub tabular">{formatPrice(product.price)} each</p>
                  <div className="stepper" role="group" aria-label={`Bag quantity for ${product.name}`}>
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => onAdjustBag(product, -1)}
                      aria-label={`Decrease ${product.name} in bag`}
                    >
                      <Icon name="minus" size={12} />
                    </button>
                    <span className="stepper-val tabular">{qty}</span>
                    <button
                      type="button"
                      className="stepper-btn"
                      disabled={qty >= max}
                      onClick={() => onAdjustBag(product, 1)}
                      aria-label={`Increase ${product.name} in bag`}
                    >
                      <Icon name="plus" size={12} />
                    </button>
                  </div>
                </div>
                <div className="bag-item-right">
                  <button
                    type="button"
                    className="text-action-btn"
                    onClick={() => onRemoveBag(product.id)}
                    aria-label={`Remove ${product.name}`}
                  >
                    <Icon name="x" size={14} />
                  </button>
                  <span className="bag-item-total tabular">
                    {formatPrice(Number(product.price) * qty)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="summary-footer">
        <div className="summary-line">
          <span>Subtotal</span>
          <span className="mono tabular">{formatPrice(bagTotal)}</span>
        </div>
        <div className="summary-line">
          <span>Shipping</span>
          <span>Free express delivery</span>
        </div>
        <div className="summary-line grand">
          <span>Total</span>
          <span className="mono tabular">{formatPrice(bagTotal)}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={bagItems.length === 0 || checkingOut}
          onClick={onCheckout}
        >
          <span>{checkingOut ? 'Placing order...' : 'Place order'}</span>
          <Icon name="arrow-right" size={15} />
        </button>
      </div>
    </>
  );
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeSection, setActiveSection] = useState('overview');
  const [navGlider, setNavGlider] = useState({ left: 4, width: 88, ready: false });
  const navRefs = useRef({});
  const navLockUntil = useRef(0);

  const [category, setCategory] = useState('All');
  const [catGlider, setCatGlider] = useState({ left: 0, width: 44 });
  const catRefs = useRef({});
  const [search, setSearch] = useState('');

  const [activeHeroId, setActiveHeroId] = useState(null);
  const [activeSpecimenId, setActiveSpecimenId] = useState(null);

  const [cardQty, setCardQty] = useState({});
  const [bag, setBag] = useState({});
  const [bagOpen, setBagOpen] = useState(false);
  const [bagBump, setBagBump] = useState(false);
  const [orderingId, setOrderingId] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [toasts, setToasts] = useState([]);
  const toastTimers = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ type = 'success', title, desc }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, title, desc }]);
      const timer = setTimeout(() => dismissToast(id), 4000);
      toastTimers.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => () => toastTimers.current.forEach((t) => clearTimeout(t)), []);

  useEffect(() => {
    const check = () =>
      SERVICES.forEach((s) => {
        const t0 = performance.now();
        api
          .health(s.id)
          .then((b) => {
            const ms = Math.max(1, Math.round(performance.now() - t0));
            setStatus((prev) => ({ ...prev, [s.id]: { ok: b.status === 'ok', ms } }));
          })
          .catch(() => {
            setStatus((prev) => ({ ...prev, [s.id]: { ok: false, ms: null } }));
          });
      });
    check();
    const timer = setInterval(check, 5000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const list = await api.products();
      const withStock = await Promise.all(
        list.map((p) =>
          api
            .stock(p.id)
            .then((s) => ({ ...p, stock: s.quantity }))
            .catch(() => p),
        ),
      );
      setProducts(withStock);
      setOrders(await api.orders().catch(() => []));
      setLoadError('');
    } catch (err) {
      setLoadError(`Could not load catalog: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  useEffect(() => {
    if (products.length > 0) {
      setActiveHeroId((prev) => (prev && products.some((p) => p.id === prev) ? prev : products[0].id));
      setActiveSpecimenId((prev) => (prev && products.some((p) => p.id === prev) ? prev : products[0].id));
    }
  }, [products]);

  const syncNavGlider = useCallback(() => {
    const el = navRefs.current[activeSection];
    if (el) {
      setNavGlider({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    }
  }, [activeSection]);

  useLayoutEffect(() => {
    syncNavGlider();
  }, [syncNavGlider]);

  useEffect(() => {
    window.addEventListener('resize', syncNavGlider);
    return () => window.removeEventListener('resize', syncNavGlider);
  }, [syncNavGlider]);

  const syncCatGlider = useCallback(() => {
    const el = catRefs.current[category];
    if (el) {
      setCatGlider({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [category]);

  useLayoutEffect(() => {
    syncCatGlider();
  }, [syncCatGlider]);

  useEffect(() => {
    window.addEventListener('resize', syncCatGlider);
    return () => window.removeEventListener('resize', syncCatGlider);
  }, [syncCatGlider]);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean);
    if (sections.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < navLockUntil.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const navigateTo = useCallback(
    (id) => {
      if (soundOn) haptics.tap();
      setActiveSection(id);
      navLockUntil.current = Date.now() + 700;
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [soundOn],
  );

  const triggerBagBump = useCallback(() => {
    setBagBump(false);
    requestAnimationFrame(() => setBagBump(true));
  }, []);

  const addToBag = useCallback(
    (product, qtyToAdd = 1) => {
      const stock = typeof product.stock === 'number' ? product.stock : 99;
      if (stock <= 0) {
        if (soundOn) haptics.error();
        pushToast({ type: 'error', title: `${product.name} is sold out`, desc: 'Zero units remaining in stock' });
        return;
      }
      setBag((prev) => {
        const current = prev[product.id] || 0;
        const next = Math.min(stock, current + qtyToAdd);
        return { ...prev, [product.id]: next };
      });
      if (soundOn) haptics.tap();
      triggerBagBump();
      pushToast({
        type: 'success',
        title: `Added ${product.name} to bag`,
        desc: `${qtyToAdd} × ${formatPrice(product.price)}`,
      });
    },
    [pushToast, soundOn, triggerBagBump],
  );

  const adjustBag = useCallback(
    (product, delta) => {
      const stock = typeof product.stock === 'number' ? product.stock : 99;
      if (soundOn) haptics.tap();
      setBag((prev) => {
        const next = (prev[product.id] || 0) + delta;
        if (next <= 0) {
          const copy = { ...prev };
          delete copy[product.id];
          return copy;
        }
        return { ...prev, [product.id]: Math.min(stock, next) };
      });
    },
    [soundOn],
  );

  const removeBag = useCallback(
    (productId) => {
      if (soundOn) haptics.tap();
      setBag((prev) => {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      });
    },
    [soundOn],
  );

  const clearBag = useCallback(() => {
    if (soundOn) haptics.tap();
    setBag({});
  }, [soundOn]);

  const loadStudioSet = useCallback(() => {
    const next = {};
    products.slice(0, 2).forEach((p) => {
      if (typeof p.stock !== 'number' || p.stock > 0) {
        next[p.id] = 1;
      }
    });
    if (Object.keys(next).length > 0) {
      if (soundOn) haptics.tap();
      setBag(next);
      triggerBagBump();
      pushToast({ type: 'success', title: 'Starter pair added', desc: 'Keyboard and Mouse added to your bag' });
    }
  }, [products, pushToast, soundOn, triggerBagBump]);

  const handleInstantOrder = useCallback(
    async (product, qty) => {
      if (soundOn) haptics.tap();
      setOrderingId(product.id);
      try {
        const order = await api.createOrder(product.id, qty);
        if (soundOn) haptics.success();
        pushToast({
          type: 'success',
          title: `Order #${order.id} placed`,
          desc: `${qty} × ${product.name} · ${formatPrice(order.total)}`,
        });
        setCardQty((prev) => ({ ...prev, [product.id]: 1 }));
        await load(false);
      } catch (err) {
        if (soundOn) haptics.error();
        pushToast({
          type: 'error',
          title: `Could not order ${product.name}`,
          desc: err.message || 'Check stock or service status',
        });
      } finally {
        setOrderingId(null);
      }
    },
    [load, pushToast, soundOn],
  );

  const bagItems = useMemo(
    () =>
      Object.entries(bag)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ product: products.find((p) => p.id === Number(id)), qty }))
        .filter((item) => Boolean(item.product)),
    [bag, products],
  );

  const bagCount = useMemo(() => bagItems.reduce((sum, item) => sum + item.qty, 0), [bagItems]);
  const bagTotal = useMemo(
    () => bagItems.reduce((sum, item) => sum + Number(item.product.price) * item.qty, 0),
    [bagItems],
  );

  const handleCheckout = useCallback(async () => {
    if (bagItems.length === 0) return;
    if (soundOn) haptics.tap();
    setCheckingOut(true);

    const committed = [];
    const failed = [];
    const remainingBag = { ...bag };

    for (const { product, qty } of bagItems) {
      try {
        const order = await api.createOrder(product.id, qty);
        committed.push(order);
        delete remainingBag[product.id];
      } catch (err) {
        failed.push(`${product.name}: ${err.message}`);
      }
    }

    setBag(remainingBag);

    if (committed.length > 0) {
      const committedTotal = committed.reduce((s, o) => s + Number(o.total || 0), 0);
      if (soundOn) haptics.success();
      pushToast({
        type: 'success',
        title: `Placed ${committed.length} order${committed.length > 1 ? 's' : ''}`,
        desc: `Total ${formatPrice(committedTotal)} confirmed`,
      });
      setBagOpen(false);
    }

    if (failed.length > 0) {
      if (soundOn) haptics.error();
      pushToast({
        type: 'error',
        title: 'Some items could not be ordered',
        desc: failed[0],
      });
    }

    await load(false);
    setCheckingOut(false);
  }, [bag, bagItems, load, pushToast, soundOn]);

  const productById = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const spec = getSpec(p.name);
      const matchesCat = category === 'All' || spec.category === category;
      const matchesQ = !q || p.name.toLowerCase().includes(q) || spec.desc.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [products, category, search]);

  const heroProduct = useMemo(
    () => products.find((p) => p.id === activeHeroId) || products[0] || null,
    [products, activeHeroId],
  );

  const specimenProduct = useMemo(
    () => products.find((p) => p.id === activeSpecimenId) || products[0] || null,
    [products, activeSpecimenId],
  );

  const healthyServices = SERVICES.filter((s) => status[s.id]?.ok === true);
  const avgRtt = useMemo(() => {
    const times = healthyServices.map((s) => status[s.id]?.ms).filter((ms) => typeof ms === 'number');
    if (times.length === 0) return null;
    return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  }, [healthyServices, status]);

  const totalLedgerValue = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.total || 0), 0),
    [orders],
  );

  return (
    <>
      <header className="topbar">
        <a
          href="#overview"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('overview');
          }}
        >
          <span className="brand-word">
            Shop<span className="brand-word-serif">Lite</span>
          </span>
        </a>

        <nav className="topbar-nav-wrap" aria-label="Primary navigation">
          <div className="nav-track">
            <span
              className="nav-glider"
              style={{
                width: `${navGlider.width}px`,
                transform: `translate3d(${navGlider.left}px, 0, 0)`,
                opacity: navGlider.ready ? 1 : 0,
              }}
              aria-hidden="true"
            />
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                ref={(el) => {
                  navRefs.current[item.id] = el;
                }}
                type="button"
                className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
                aria-current={activeSection === item.id ? 'page' : undefined}
                onClick={() => navigateTo(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <div className="topbar-actions">
          <a
            href="#telemetry"
            className="status-strip tabular"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('telemetry');
            }}
            title="Service telemetry and latency"
          >
            <span
              className={`svc-dot ${
                healthyServices.length === SERVICES.length
                  ? 'up'
                  : healthyServices.length === 0 && Object.keys(status).length > 0
                    ? 'down'
                    : ''
              }`}
            />
            <span className="status-strip-text">
              {healthyServices.length}/{SERVICES.length} online{avgRtt ? ` · ${avgRtt}ms` : ''}
            </span>
          </a>

          <button
            type="button"
            className="icon-square-btn"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) haptics.tap();
            }}
            aria-label={soundOn ? 'Mute tactile sound' : 'Enable tactile sound'}
            title={soundOn ? 'Tactile feedback on' : 'Tactile feedback muted'}
          >
            <Icon name={soundOn ? 'volume-on' : 'volume-off'} size={16} />
          </button>

          <button
            type="button"
            className={`bag-trigger tabular ${bagBump ? 'bump' : ''}`}
            onAnimationEnd={() => setBagBump(false)}
            onClick={() => {
              if (soundOn) haptics.tap();
              setBagOpen(true);
            }}
          >
            <Icon name="bag" size={15} />
            <span>Bag ({bagCount})</span>
          </button>
        </div>
      </header>

      <main className="page-canvas">
        {/* ── Hero Section (Full Image Background with Text Layered Over) ── */}
        <section id="overview" className="hero-card hero-overlay-card">
          <img
            src="/images/hero-desk.webp"
            alt="Sunlit workspace desk featuring monitor, sage mechanical keyboard, and wireless mouse"
            className="hero-backdrop-img"
            width={1280}
            height={714}
          />

          <div className="hero-overlay-content">
            <div className="hero-glass-panel">
              <div className="hero-content">
                <span className="hero-kicker">Precision Studio Hardware</span>
                <h1 className="hero-headline">
                  Hardware built for <em>focus</em>
                </h1>
                <p className="hero-lead">
                  Tactile mechanical keyboards, quiet contoured mice, and anti-glare displays. Calibrated for performance.
                </p>
                <div className="hero-cta-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigateTo('collection')}
                  >
                    <span>Explore Catalog</span>
                    <Icon name="arrow-right" size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-surface"
                    onClick={() => {
                      if (soundOn) haptics.tap();
                      setBagOpen(true);
                    }}
                  >
                    View bag ({bagCount})
                  </button>
                </div>
              </div>

              <div className="hero-meta-strip" aria-live="polite">
                <div className="hero-meta-col">
                  <span className="hero-meta-label">Hardware Focus</span>
                  <span className="hero-meta-value">
                    {heroProduct ? `${heroProduct.name} · ${formatPrice(heroProduct.price)}` : 'Studio Desk'}
                  </span>
                </div>
                <div className="hero-meta-col">
                  <span className="hero-meta-label">Stock Status</span>
                  <span className="hero-meta-value tabular">
                    {heroProduct?.stock != null ? `${heroProduct.stock} units ready` : 'Available'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="hero-hotspots-layer" aria-label="Interactive hardware stage">
            {products.map((p, idx) => {
              const spec = getSpec(p.name);
              const active = heroProduct?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`hotspot-pin ${active ? 'active' : ''}`}
                  style={{ top: spec.hotspot.top, left: spec.hotspot.left }}
                  aria-label={`Inspect ${p.name}`}
                  onClick={() => {
                    if (soundOn) haptics.tap();
                    setActiveHeroId(p.id);
                    setActiveSpecimenId(p.id);
                  }}
                >
                  {idx + 1}
                  <span className="hotspot-tooltip">{p.name} · {formatPrice(p.price)}</span>
                </button>
              );
            })}

            {heroProduct && (
              <div key={heroProduct.id} className="hero-floating-card">
                <div className="hero-floating-thumb">
                  <ProductVisual name={heroProduct.name} />
                </div>
                <div>
                  <p className="hero-floating-title">{heroProduct.name}</p>
                  <p className="hero-floating-sub tabular">
                    {formatPrice(heroProduct.price)} · {heroProduct.stock ?? '—'} in stock
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={typeof heroProduct.stock === 'number' && heroProduct.stock <= 0}
                  onClick={() => addToBag(heroProduct, 1)}
                >
                  + Add
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ── Catalog & Sticky Order Summary ───────────────────────────── */}
        <section id="collection" className="storefront-section">
          <div className="storefront-head">
            <div>
              <h2 className="section-heading">
                Desk <em>Essentials</em>
              </h2>
              <p className="section-sub">
                Calibrated hardware. In stock and ready to ship.
              </p>
            </div>

            <div className="toolbar-controls">
              <div className="cat-tabs-wrap" role="tablist" aria-label="Filter by category">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    ref={(el) => {
                      catRefs.current[cat] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={category === cat}
                    className={`cat-tab-btn ${category === cat ? 'active' : ''}`}
                    onClick={() => {
                      if (soundOn) haptics.tap();
                      setCategory(cat);
                    }}
                  >
                    {cat}
                  </button>
                ))}
                <span
                  className="cat-glider"
                  style={{
                    width: `${catGlider.width}px`,
                    transform: `translate3d(${catGlider.left}px, 0, 0)`,
                  }}
                  aria-hidden="true"
                />
              </div>

              <div className="search-field">
                <span className="search-field-icon">
                  <Icon name="search" size={15} />
                </span>
                <input
                  type="search"
                  placeholder="Search products"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search products"
                />
                {search && (
                  <button
                    type="button"
                    className="search-field-clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    <Icon name="x" size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="storefront-split">
            <div>
              {loadError ? (
                <div className="ledger-card empty-box" role="alert">
                  <p>{loadError}</p>
                  <button type="button" className="btn btn-surface btn-sm" onClick={() => load(true)}>
                    <Icon name="refresh" size={14} />
                    <span>Retry connection</span>
                  </button>
                </div>
              ) : loading ? (
                <div className="ledger-card empty-box">Loading catalog...</div>
              ) : filteredProducts.length === 0 ? (
                <div className="ledger-card empty-box">
                  <p>No products match your current filter.</p>
                  <button
                    type="button"
                    className="btn btn-surface btn-sm"
                    onClick={() => {
                      setSearch('');
                      setCategory('All');
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="catalog-grid">
                  {filteredProducts.map((p) => {
                    const spec = getSpec(p.name);
                    const qty = cardQty[p.id] ?? 1;
                    const stock = p.stock;
                    const knownStock = typeof stock === 'number';
                    const out = knownStock && stock <= 0;
                    const low = knownStock && stock > 0 && stock <= 5;
                    const max = knownStock ? Math.max(1, stock) : 99;
                    const ordering = orderingId === p.id;

                    const adjustCardQty = (delta) => {
                      const next = Math.min(max, Math.max(1, qty + delta));
                      if (next !== qty) {
                        if (soundOn) haptics.tap();
                        setCardQty((prev) => ({ ...prev, [p.id]: next }));
                      }
                    };

                    return (
                      <article key={p.id} className="product-card">
                        <div className="product-media">
                          <ProductVisual name={p.name} />
                        </div>

                        <div className="product-body">
                          <div className="product-top-row">
                            <h3 className="product-title">{p.name}</h3>
                            <span className="product-price tabular">{formatPrice(p.price)}</span>
                          </div>

                          <div className={`product-stock-row tabular ${out ? 'out' : low ? 'low' : ''}`}>
                            <span className={`stock-dot ${out ? 'out' : low ? 'low' : 'ok'}`} />
                            <span>
                              {!knownStock
                                ? 'Checking stock'
                                : out
                                  ? 'Sold out'
                                  : low
                                    ? `Only ${stock} units left`
                                    : `${stock} units available`}
                            </span>
                          </div>

                          <p className="product-desc">{spec.desc}</p>

                          <div className="product-controls">
                            <div className="product-primary-row">
                              <div className="stepper" role="group" aria-label={`Quantity for ${p.name}`}>
                                <button
                                  type="button"
                                  className="stepper-btn"
                                  disabled={out || qty <= 1 || ordering}
                                  onClick={() => adjustCardQty(-1)}
                                  aria-label={`Decrease ${p.name} quantity`}
                                >
                                  <Icon name="minus" size={13} />
                                </button>
                                <span className="stepper-val tabular">{qty}</span>
                                <button
                                  type="button"
                                  className="stepper-btn"
                                  disabled={out || qty >= max || ordering}
                                  onClick={() => adjustCardQty(1)}
                                  aria-label={`Increase ${p.name} quantity`}
                                >
                                  <Icon name="plus" size={13} />
                                </button>
                              </div>

                              <button
                                type="button"
                                className="btn btn-primary btn-sm tabular"
                                style={{ flex: 1 }}
                                disabled={out || ordering}
                                onClick={() => addToBag(p, qty)}
                              >
                                {out ? 'Unavailable' : `+ Add · ${formatPrice(Number(p.price) * qty)}`}
                              </button>
                            </div>

                            <button
                              type="button"
                              className="instant-buy-link"
                              disabled={out || ordering}
                              onClick={() => handleInstantOrder(p, qty)}
                            >
                              <span>{ordering ? 'Placing order...' : `Buy ${qty} now`}</span>
                              <Icon name="arrow-up-right" size={13} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            <aside className="summary-card" aria-label="Order summary">
              <OrderSummaryContent
                bagItems={bagItems}
                bagCount={bagCount}
                bagTotal={bagTotal}
                checkingOut={checkingOut}
                onAdjustBag={adjustBag}
                onRemoveBag={removeBag}
                onClearBag={clearBag}
                onLoadStudioSet={loadStudioSet}
                onCheckout={handleCheckout}
                hasProducts={products.length > 0}
              />
            </aside>
          </div>
        </section>

        {/* ── Deep Evergreen Craftsmanship Spotlight ───────────────────── */}
        <section id="engineering" className="canopy-section">
          <div>
            <p className="canopy-kicker">Material Architecture</p>
            <h2 className="canopy-heading">
              Engineered for <em>precision</em>
            </h2>

            <div className="specimen-tabs" role="tablist" aria-label="Product craft details">
              {products.map((p) => {
                const active = specimenProduct?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`specimen-tab ${active ? 'active' : ''}`}
                    onClick={() => {
                      if (soundOn) haptics.tap();
                      setActiveSpecimenId(p.id);
                      setActiveHeroId(p.id);
                    }}
                  >
                    <span>{p.name}</span>
                    <span className="mono tabular" style={{ fontSize: 13 }}>
                      {formatPrice(p.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="canopy-center">
            {specimenProduct && (
              <div key={specimenProduct.id} className="spotlight-frame">
                <ProductVisual name={specimenProduct.name} variant="dark" />
              </div>
            )}
          </div>

          <div className="canopy-right">
            {specimenProduct && (
              <>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 600, color: '#ffffff' }}>
                    {specimenProduct.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: 14, color: 'rgba(246, 246, 242, 0.78)' }}>
                    {getSpec(specimenProduct.name).desc}
                  </p>
                </div>

                <div className="spec-matrix">
                  <div className="spec-row">
                    <span className="spec-key">Feel & build</span>
                    <span className="spec-val">{getSpec(specimenProduct.name).feel}</span>
                  </div>
                  <div className="spec-row">
                    <span className="spec-key">Connectivity</span>
                    <span className="spec-val">{getSpec(specimenProduct.name).connectivity}</span>
                  </div>
                  <div className="spec-row">
                    <span className="spec-key">Finish</span>
                    <span className="spec-val">{getSpec(specimenProduct.name).finish}</span>
                  </div>
                  <div className="spec-row">
                    <span className="spec-key">Availability</span>
                    <span className="spec-val mono tabular">
                      {typeof specimenProduct.stock === 'number'
                        ? `${specimenProduct.stock} units ready`
                        : 'Checking'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-mint"
                  style={{ width: '100%' }}
                  disabled={typeof specimenProduct.stock === 'number' && specimenProduct.stock <= 0}
                  onClick={() => addToBag(specimenProduct, 1)}
                >
                  <span>Add {specimenProduct.name} to bag · {formatPrice(specimenProduct.price)}</span>
                  <Icon name="arrow-right" size={15} />
                </button>
              </>
            )}
          </div>
        </section>

        {/* ── Recent Orders Ledger ─────────────────────────────────────── */}
        <section id="ledger" className="ledger-section">
          <div className="band-header">
            <div>
              <h2 className="section-heading">
                Order <em>Ledger</em>
              </h2>
              <p className="section-sub">Verified orders processed by Java and persisted in PostgreSQL.</p>
            </div>

            <div className="band-meta tabular">
              <span>
                {orders.length} orders · {formatPrice(totalLedgerValue)} total
              </span>
              <button
                type="button"
                className="btn btn-surface btn-sm"
                onClick={() => {
                  if (soundOn) haptics.tap();
                  load(false);
                }}
              >
                <Icon name="refresh" size={14} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="ledger-card">
            {orders.length === 0 ? (
              <div className="empty-box">No orders placed yet. Add an item above to get started.</div>
            ) : (
              <div className="ledger-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Item</th>
                      <th className="num-col">Qty</th>
                      <th className="num-col">Total</th>
                      <th className="num-col">Placed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const prod = productById[o.productId];
                      const prodName = prod?.name || `Product #${o.productId}`;
                      return (
                        <tr key={o.id}>
                          <td className="mono tabular">#{o.id}</td>
                          <td>
                            <div className="ledger-product-cell">
                              <span className="ledger-thumb">
                                <ProductVisual name={prodName} />
                              </span>
                              <span>{prodName}</span>
                            </div>
                          </td>
                          <td className="num-col">{o.quantity}</td>
                          <td className="num-col">{formatPrice(o.total)}</td>
                          <td className="num-col">
                            {new Date(o.createdAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* ── Live Service Status ──────────────────────────────────────── */}
        <section id="telemetry" className="telemetry-section">
          <div className="band-header">
            <div>
              <h2 className="section-heading">
                System <em>Telemetry</em>
              </h2>
              <p className="section-sub">Live microservices latency and upstream gateway routing.</p>
            </div>
            <div className="band-meta">
              <Icon name="activity" size={15} />
              <span>{healthyServices.length} of {SERVICES.length} services healthy</span>
            </div>
          </div>

          <div className="telemetry-grid">
            {SERVICES.map((s) => {
              const st = status[s.id];
              const isHealthy = st?.ok;
              const stateClass = !st ? 'pending' : isHealthy ? 'up' : 'down';
              const latencyMs = st?.ms ?? null;
              const barWidth = latencyMs ? Math.min(100, Math.max(12, Math.round((latencyMs / 120) * 100))) : 20;

              return (
                <div key={s.id} className="telemetry-card">
                  <div className="telemetry-header">
                    <div>
                      <div className="telemetry-title-row">
                        <h3 className="telemetry-name">{s.label}</h3>
                        <span className="telemetry-port-pill mono">:{s.route.split(':')[1]}</span>
                      </div>
                      <p className="telemetry-stack">{s.role}</p>
                    </div>

                    <div className={`telemetry-status-tag ${stateClass}`}>
                      <span className={`svc-dot ${stateClass}`} />
                      <span className="telemetry-status-label">
                        {!st ? 'CHECKING' : isHealthy ? 'OPERATIONAL' : 'DEGRADED'}
                      </span>
                    </div>
                  </div>

                  <div className="telemetry-metrics">
                    <div className="telemetry-metric-item">
                      <span className="metric-label">Latency</span>
                      <span className="metric-value mono tabular">
                        {latencyMs ? `${latencyMs}ms` : '—'}
                      </span>
                    </div>
                    <div className="telemetry-metric-item">
                      <span className="metric-label">Protocol</span>
                      <span className="metric-value mono">HTTP/REST</span>
                    </div>
                    <div className="telemetry-metric-item">
                      <span className="metric-label">Health</span>
                      <span className="metric-value mono">
                        {isHealthy ? '200 OK' : !st ? 'Polling' : 'Error'}
                      </span>
                    </div>
                  </div>

                  <div className="telemetry-latency-track" aria-hidden="true">
                    <div
                      className={`telemetry-latency-fill ${stateClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="telemetry-footer">
                    <span className="telemetry-footer-label">Upstream Gateway</span>
                    <code className="telemetry-route-code mono">{s.route}</code>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <span>ShopLite · Studio Desk Hardware</span>
        <span>Free express shipping · 2-year warranty</span>
      </footer>

      {bagOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Order bag drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBagOpen(false);
          }}
        >
          <div className="drawer-panel">
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px 0' }}>
              <button
                type="button"
                className="icon-square-btn"
                onClick={() => setBagOpen(false)}
                aria-label="Close bag drawer"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <OrderSummaryContent
              bagItems={bagItems}
              bagCount={bagCount}
              bagTotal={bagTotal}
              checkingOut={checkingOut}
              onAdjustBag={adjustBag}
              onRemoveBag={removeBag}
              onClearBag={clearBag}
              onLoadStudioSet={loadStudioSet}
              onCheckout={handleCheckout}
              hasProducts={products.length > 0}
            />
          </div>
        </div>
      )}

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
