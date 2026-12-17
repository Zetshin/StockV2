interface TourMascotProps {
  size?: number;
  mood?: 'happy' | 'excited' | 'celebrate';
  className?: string;
}

/**
 * Dignified executive guide emblem (architectural compass / verification seal)
 * matching SiamIT Stock's corporate navy & sapphire identity.
 */
export default function TourMascot({
  size = 44,
  mood = 'happy',
  className = '',
}: TourMascotProps) {
  if (mood === 'celebrate') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 56 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`tour-emblem ${className}`}
        aria-hidden="true"
      >
        <circle cx="28" cy="28" r="26" fill="#ecfdf5" stroke="#86efac" strokeWidth="1.5" />
        <circle cx="28" cy="28" r="20" fill="#15803d" />
        <path
          d="M20.5 28.5L25.5 33.5L36 23"
          stroke="#ffffff"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`tour-emblem ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="guide-emblem-bg" x1="6" y1="6" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16356b" />
          <stop offset="100%" stopColor="#0b1e40" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="52" height="52" rx="15" fill="url(#guide-emblem-bg)" />
      <rect
        x="3"
        y="3"
        width="50"
        height="50"
        rx="14"
        stroke="#93c5fd"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />

      {/* Outer precision compass ring */}
      <circle
        cx="28"
        cy="28"
        r="14.5"
        stroke="#bfdbfe"
        strokeOpacity="0.7"
        strokeWidth="1.6"
      />

      {/* Cardinal ticks */}
      <line x1="28" y1="10.5" x2="28" y2="13.5" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="28" y1="42.5" x2="28" y2="45.5" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="10.5" y1="28" x2="13.5" y2="28" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="42.5" y1="28" x2="45.5" y2="28" stroke="#dbeafe" strokeWidth="1.6" strokeLinecap="round" />

      {/* Compass Needle */}
      <path d="M34.5 21.5L29.8 30.2L21.5 34.5L26.2 25.8L34.5 21.5Z" fill="#ffffff" />
      <path d="M34.5 21.5L29.8 30.2L26.2 25.8L34.5 21.5Z" fill="#93c5fd" />
      <circle cx="28" cy="28" r="2.1" fill="#0b1e40" />
    </svg>
  );
}
