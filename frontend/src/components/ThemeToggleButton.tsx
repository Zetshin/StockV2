import { useTheme } from '../context/ThemeContext';
import './ThemeToggleButton.css';

interface ThemeToggleButtonProps {
  variant?: 'icon' | 'pill';
  className?: string;
}

export function SunIcon({ size = 19 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

export function MoonIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export default function ThemeToggleButton({
  variant = 'icon',
  className = '',
}: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'สลับเป็นธีมสว่าง' : 'สลับเป็นธีมมืด';

  return (
    <button
      type="button"
      className={`theme-toggle theme-toggle--${variant} ${
        isDark ? 'theme-toggle--dark' : 'theme-toggle--light'
      } ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
    >
      <span className="theme-toggle__icon">
        {isDark ? <SunIcon size={variant === 'pill' ? 16 : 19} /> : <MoonIcon size={variant === 'pill' ? 16 : 18} />}
      </span>
      {variant === 'pill' && (
        <span className="theme-toggle__label">
          {isDark ? 'ธีมสว่าง' : 'ธีมมืด'}
        </span>
      )}
    </button>
  );
}
