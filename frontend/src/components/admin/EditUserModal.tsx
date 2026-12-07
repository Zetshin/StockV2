import { useEffect, useState, type FormEvent } from 'react';
import type { UserRole } from '../../types/auth';
import type { ManagedUser, UpdateUserInput } from '../../types/managedUser';
import './UserFormModal.css';

interface EditUserModalProps {
  targetUser: ManagedUser | null;
  isSelf?: boolean;
  onClose: () => void;
  onSubmit: (userId: string, input: UpdateUserInput) => Promise<void> | void;
}

function SelectChevron() {
  return (
    <svg
      className="user-modal__chevron"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default function EditUserModal({
  targetUser,
  isSelf = false,
  onClose,
  onSubmit,
}: EditUserModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!targetUser) return;
    setName(targetUser.name);
    setRole(targetUser.role);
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
    if (!name.trim()) {
      setError('กรุณากรอกชื่อที่แสดง');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit(targetUser.id, {
        name: name.trim(),
        role: isSelf ? targetUser.role : role,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถแก้ไขข้อมูลผู้ใช้ได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="user-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-user-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="user-modal-card">
        <div className="user-modal__handle" aria-hidden="true" />
        <h2 id="edit-user-modal-title" className="user-modal__title">
          แก้ไขข้อมูลผู้ใช้
        </h2>

        <form className="user-modal__form" onSubmit={handleSubmit} noValidate>
          <div className="user-modal__field">
            <label htmlFor="edit-user-username">ชื่อผู้ใช้งาน (Username)</label>
            <input
              id="edit-user-username"
              type="text"
              className="user-modal__input"
              value={`@${targetUser.username}`}
              disabled
            />
          </div>

          <div className="user-modal__field">
            <label htmlFor="edit-user-name">ชื่อที่แสดง</label>
            <input
              id="edit-user-name"
              type="text"
              className="user-modal__input"
              placeholder="กรอกชื่อที่แสดง"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="user-modal__field">
            <label htmlFor="edit-user-role">สิทธิ์การใช้งาน</label>
            <div className="user-modal__select-wrap">
              <select
                id="edit-user-role"
                className="user-modal__select"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as UserRole);
                  if (error) setError(null);
                }}
                disabled={isSelf || isSubmitting}
              >
                <option value="user">พนักงาน</option>
                <option value="admin">แอดมิน</option>
              </select>
              <SelectChevron />
            </div>
            {isSelf && (
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                ไม่สามารถเปลี่ยนสิทธิ์บัญชีที่กำลังใช้งานอยู่ได้
              </span>
            )}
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
