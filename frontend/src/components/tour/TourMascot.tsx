interface TourMascotProps {
  size?: number;
  mood?: 'happy' | 'excited' | 'celebrate';
  className?: string;
}

/**
 * Friendly game-tutorial guide character ("น้องสต๊อก") rendered in pure SVG.
 * Uses SiamIT Stock's navy/blue/cyan/amber palette so it feels native & lively.
 */
export default function TourMascot({
  size = 52,
  mood = 'happy',
  className = '',
}: TourMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`tour-mascot ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mascot-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#0f2554" />
        </linearGradient>
        <linearGradient id="mascot-visor" x1="16" y1="24" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="mascot-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
      </defs>

      {/* Soft halo ring */}
      <circle cx="32" cy="32" r="30" fill="url(#mascot-bg)" />
      <circle
        cx="32"
        cy="32"
        r="28.5"
        stroke="url(#mascot-glow)"
        strokeWidth="2"
        strokeOpacity="0.85"
      />

      {/* Antenna / Compass Beacon */}
      <line x1="32" y1="10" x2="32" y2="17" stroke="#93c5fd" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="8.5" r="3.4" fill="#fbbf24" />
      <circle cx="32" cy="8.5" r="5.5" stroke="#fde68a" strokeWidth="1" strokeOpacity="0.6" />

      {/* Ears / Headphones */}
      <rect x="10" y="27" width="5" height="12" rx="2.5" fill="#60a5fa" />
      <rect x="49" y="27" width="5" height="12" rx="2.5" fill="#60a5fa" />

      {/* Head Shell (Box-bot inspired by Stock cube) */}
      <rect
        x="14"
        y="17"
        width="36"
        height="30"
        rx="11"
        fill="#f8fafc"
        stroke="#bfdbfe"
        strokeWidth="1.5"
      />

      {/* Screen Visor */}
      <rect x="18" y="22" width="28" height="18" rx="6.5" fill="url(#mascot-visor)" />

      {/* Expressive Glowing Eyes */}
      {mood === 'celebrate' ? (
        <>
          <path
            d="M23 31.5C24.2 28.8 26.8 28.8 28 31.5"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M36 31.5C37.2 28.8 39.8 28.8 41 31.5"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      ) : mood === 'excited' ? (
        <>
          <circle cx="25.5" cy="30.5" r="3" fill="#38bdf8" />
          <circle cx="38.5" cy="30.5" r="3" fill="#38bdf8" />
          <circle cx="26.5" cy="29.5" r="1" fill="#ffffff" />
          <circle cx="39.5" cy="29.5" r="1" fill="#ffffff" />
        </>
      ) : (
        <>
          <rect x="23" y="27.5" width="5" height="6" rx="2.5" fill="#38bdf8" />
          <rect x="36" y="27.5" width="5" height="6" rx="2.5" fill="#38bdf8" />
          <circle cx="26.3" cy="29.3" r="1" fill="#ffffff" />
          <circle cx="39.3" cy="29.3" r="1" fill="#ffffff" />
        </>
      )}

      {/* Smile */}
      <path
        d={mood === 'celebrate' ? 'M27.5 35.2C29.5 38 34.5 38 36.5 35.2' : 'M28.5 35.8C30.3 37.4 33.7 37.4 35.5 35.8'}
        stroke="#fbbf24"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Little collar / shoulders */}
      <path
        d="M20 53C22.2 48.2 26.6 46.5 32 46.5C37.4 46.5 41.8 48.2 44 53"
        fill="#2563eb"
        stroke="#93c5fd"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Chest badge star */}
      <circle cx="32" cy="50.5" r="2.1" fill="#fbbf24" />

      {/* Sparkle stars for celebrate / excited */}
      {mood !== 'happy' && (
        <>
          <path
            d="M52 13L53.2 15.8L56 17L53.2 18.2L52 21L50.8 18.2L48 17L50.8 15.8L52 13Z"
            fill="#fbbf24"
          />
          <circle cx="12" cy="17" r="2" fill="#38bdf8" />
        </>
      )}
    </svg>
  );
}
