import { useEffect, useState, type FormEvent } from 'react';
import type { UserRole } from '../../types/auth';
import type { NewUserInput } from '../../types/managedUser';
import CustomSelect, { type CustomSelectOption } from '../CustomSelect';
import './UserFormModal.css';

const ROLE_OPTIONS: CustomSelectOption<UserRole>[] = [
  { value: 'user', label: 'พนักงาน' },
  { value: 'admin', label: 'แอดมิน' },
];

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: NewUserInput) => void;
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

export default function AddUserModal({
  isOpen,
  onClose,
  onSubmit,
}: AddUserModalProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setPassword('');
    setConfirmPassword('');
    setRole('user');
    setShowConfirmPassword(false);
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('กรุณากรอกชื่อผู้ใช้');
      return;
    }
    if (password.length < 8) {
      setError('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    onSubmit({
      name: name.trim(),
      password,
      role,
    });
  };

  return (
    <div
      className="user-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-user-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="user-modal-card">
        <div className="user-modal__handle" aria-hidden="true" />
        <h2 id="add-user-modal-title" className="user-modal__title">
          เพิ่มผู้ใช้
        </h2>

        <form className="user-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="user-modal__field">
            <label htmlFor="new-user-name">ชื่อ</label>
            <input
              id="new-user-name"
              type="text"
              className="user-modal__input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
          </div>

          <div className="user-modal__field">
            <label htmlFor="new-user-password">รหัสผ่าน (อย่างน้อย 8 ตัว)</label>
            <input
              id="new-user-password"
              type={showConfirmPassword ? 'text' : 'password'}
              className="user-modal__input"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
            />
          </div>

          <div className="user-modal__field">
            <label htmlFor="new-user-confirm-password">ยืนยันรหัสผ่าน</label>
            <div className="user-modal__password-wrap">
              <input
                id="new-user-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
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
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
          </div>

          <div className="user-modal__field">
            <label htmlFor="new-user-role">สิทธิ์</label>
            <div className="user-modal__select-wrap">
              <select
                id="new-user-role"
                className="user-modal__select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                <option value="user">พนักงาน</option>
                <option value="staff">พนักงานรับมอบหมาย</option>
                <option value="admin">แอดมิน</option>
              </select>
              <SelectChevron />
            </div>
            <CustomSelect
              id="new-user-role"
              value={role}
              options={ROLE_OPTIONS}
              onChange={(next) => setRole(next)}
              ariaLabel="สิทธิ์"
              variant="soft"
              preferredPlacement="top"
            />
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
            >
              ยกเลิก
            </button>
            <button type="submit" className="user-modal__btn user-modal__btn--save">
              บันทึก
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
