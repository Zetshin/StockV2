import { useEffect, useState, type FormEvent } from 'react';
import { USER_ROLE_LABELS, type ManagedUser } from '../../types/managedUser';
import './UserFormModal.css';

interface ChangePasswordModalProps {
  targetUser: ManagedUser | null;
  onClose: () => void;
  onSubmit: (userId: string, newPassword: string) => Promise<void> | void;
}

function EyeIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export default function ChangePasswordModal({
  targetUser,
  onClose,
  onSubmit,
}: ChangePasswordModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!targetUser) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
    setIsSubmitting(false);
  }, [targetUser]);

  useEffect(() => {
    if (!targetUser) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [targetUser, onClose]);

  if (!targetUser) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (password.length < 6) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit(targetUser.id, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนรหัสผ่านได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="user-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="user-modal-card">
        <div className="user-modal__handle" aria-hidden="true" />
        <h2 id="change-pw-title" className="user-modal__title">
          เปลี่ยนรหัสผ่าน
        </h2>
        <p className="user-modal__subtitle">
          ผู้ใช้: <strong>{targetUser.name}</strong> ({USER_ROLE_LABELS[targetUser.role]})
        </p>

        <form className="user-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="user-modal__field">
            <label htmlFor="reset-password">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</label>
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              className="user-modal__input"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
          </div>

          <div className="user-modal__field">
            <label htmlFor="reset-confirm-password">ยืนยันรหัสผ่านใหม่</label>
            <div className="user-modal__password-wrap">
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                className="user-modal__input user-modal__input--with-icon"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError(null);
                }}
              />
              <button
                type="button"
                className="user-modal__eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
          </div>

          {error && (
            <p className="user-modal__error" role="alert">
              {error}
            </p>
          )}

          <div className="user-modal__actions">
            <button
              type="button"
              className="user-modal__btn user-modal__btn--cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="user-modal__btn user-modal__btn--save"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
