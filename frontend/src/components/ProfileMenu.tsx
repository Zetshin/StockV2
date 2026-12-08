import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import EditProfileModal from './EditProfileModal';
import { MoonIcon, SunIcon } from './ThemeToggleButton';
import './ProfileMenu.css';

interface ProfileMenuProps {
  /** Popover horizontal alignment: 'left' (Admin header) or 'responsive' (User header: left on mobile, right on PC) */
  align?: 'left' | 'responsive';
  onRequestLogout: () => void;
}

function DefaultAvatarSmall() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill="#EDF2E8" />
      <path
        d="M9 37C10.5 31.2 14.8 28.5 20 28.5C25.2 28.5 29.5 31.2 31 37H9Z"
        fill="#23532F"
      />
      <path d="M16.5 28.8L20 33L23.5 28.8" fill="#183D22" />
      <rect x="17.5" y="24.5" width="5" height="4.5" rx="2" fill="#F2C6A0" />
      <circle cx="20" cy="19" r="6.8" fill="#F6D1AE" />
      <circle cx="17.8" cy="18.6" r="0.9" fill="#1F2937" />
      <circle cx="22.2" cy="18.6" r="0.9" fill="#1F2937" />
      <path
        d="M18 21.6C18.6 22.3 21.4 22.3 22 21.6"
        stroke="#8B5A3C"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M12.5 16.2C12.8 11.4 16 9 20 9C24 9 27.2 11.4 27.5 16.2H12.5Z"
        fill="#2B6137"
      />
      <path
        d="M12 15.8C15.5 14.5 24.5 14.5 28.2 16.2C26.2 17.1 14 17.1 12 15.8Z"
        fill="#1D4727"
      />
    </svg>
  );
}

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`profile-menu__chevron ${rotated ? 'profile-menu__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function EditProfileIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

function LogoutMenuIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function ProfileMenu({
  align = 'left',
  onRequestLogout,
}: ProfileMenuProps) {
  const { user, updateProfile } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const displayName = user?.name || user?.username || 'Donut';
  const roleLabel = user?.role === 'admin' ? 'แอดมิน' : 'พนักงาน';

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  return (
    <>
      <div className="profile-menu" ref={rootRef}>
        <button
          type="button"
          className={`profile-menu__trigger ${menuOpen ? 'profile-menu__trigger--open' : ''}`}
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <span className="profile-menu__avatar">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={displayName} />
            ) : (
              <DefaultAvatarSmall />
            )}
          </span>
          <span className="profile-menu__greeting">สวัสดี {displayName}</span>
          <ChevronDownIcon rotated={menuOpen} />
        </button>

        {menuOpen && (
          <div
            className={`profile-menu__popover profile-menu__popover--${align}`}
            role="menu"
            aria-label="เมนูโปรไฟล์"
          >
            <div className="profile-menu__summary">
              <span className="profile-menu__summary-avatar">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={displayName} />
                ) : (
                  <DefaultAvatarSmall />
                )}
              </span>
              <div className="profile-menu__summary-info">
                <strong>{displayName}</strong>
                <span>@{user?.username || 'user'}</span>
              </div>
              <span
                className={`profile-menu__role-badge profile-menu__role-badge--${user?.role ?? 'user'}`}
              >
                {roleLabel}
              </span>
            </div>

            <div className="profile-menu__divider" />

            <button
              type="button"
              role="menuitem"
              className="profile-menu__item"
              onClick={() => {
                setMenuOpen(false);
                setEditOpen(true);
              }}
            >
              <EditProfileIcon />
              <span>แก้ไขโปรไฟล์</span>
            </button>

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={isDark}
              className="profile-menu__item profile-menu__item--theme"
              onClick={toggleTheme}
            >
              <span className="profile-menu__theme-left">
                {isDark ? <SunIcon size={17} /> : <MoonIcon size={17} />}
                <span>{isDark ? 'ธีมมืด' : 'ธีมสว่าง'}</span>
              </span>
              <span
                className={`profile-menu__switch ${
                  isDark ? 'profile-menu__switch--on' : ''
                }`}
                aria-hidden="true"
              >
                <span className="profile-menu__switch-thumb" />
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-menu__item profile-menu__item--danger"
              onClick={() => {
                setMenuOpen(false);
                onRequestLogout();
              }}
            >
              <LogoutMenuIcon />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        )}
      </div>

      <EditProfileModal
        isOpen={editOpen}
        user={user}
        onClose={() => setEditOpen(false)}
        onSave={({ name, avatarUrl, passwordChanged }) => {
          updateProfile({ name, avatarUrl });
          setEditOpen(false);
          showToast(
            passwordChanged
              ? 'บันทึกโปรไฟล์และเปลี่ยนรหัสผ่านเรียบร้อยแล้ว'
              : 'บันทึกโปรไฟล์เรียบร้อยแล้ว',
          );
        }}
      />

      {toastMessage &&
        createPortal(
          <div className="profile-menu-toast" role="status" aria-live="polite">
            {toastMessage}
          </div>,
          document.body,
        )}
    </>
  );
}
