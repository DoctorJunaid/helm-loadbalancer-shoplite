// Crisp 1.5px-stroke inline icons + real studio product photography mapping

export function Icon({ name, size = 16, className = '' }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': true,
  };

  switch (name) {
    case 'search':
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'minus':
      return (
        <svg {...props}>
          <path d="M5 12h14" />
        </svg>
      );
    case 'arrow-right':
      return (
        <svg {...props}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case 'arrow-up-right':
      return (
        <svg {...props}>
          <path d="M7 17 17 7M9 7h8v8" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...props}>
          <path d="M6 8h12l1 12H5L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case 'check':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4M12 16h.01" />
        </svg>
      );
    case 'x':
      return (
        <svg {...props}>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...props}>
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
      );
    case 'volume-on':
      return (
        <svg {...props}>
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
        </svg>
      );
    case 'volume-off':
      return (
        <svg {...props}>
          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
          <path d="m22 9-6 6M16 9l6 6" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...props}>
          <path d="M4 7h16M4 17h16" />
          <circle cx="9" cy="7" r="2.2" fill="currentColor" />
          <circle cx="15" cy="17" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'activity':
    default:
      return (
        <svg {...props}>
          <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
        </svg>
      );
  }
}

export function ProductVisual({ name, variant = 'light', className = '' }) {
  const key = (name || '').toLowerCase();

  if (key.includes('keyboard')) {
    return (
      <img
        src="/images/keyboard.webp"
        alt="Compact 75% wireless mechanical keyboard with anodized charcoal frame and sage keycaps"
        className={className}
        loading="eager"
      />
    );
  }

  if (key.includes('mouse')) {
    return (
      <img
        src={variant === 'dark' ? '/images/mouse-dark.webp' : '/images/mouse.webp'}
        alt="Sculpted wireless precision desk mouse in studio finish"
        className={className}
        loading="eager"
      />
    );
  }

  if (key.includes('monitor')) {
    return (
      <img
        src="/images/monitor.webp"
        alt="27-inch brushed aluminum studio display monitor"
        className={className}
        loading="eager"
      />
    );
  }

  return (
    <div className={`product-fallback ${className}`} aria-label={name}>
      <span>{(name || 'HW').slice(0, 2).toUpperCase()}</span>
    </div>
  );
}
