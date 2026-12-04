import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './LogoutConfirmModal.css';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  userName?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

function LogoutDialogIcon() {
  return (
    <svg
      width="24"
      height="24"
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

export default function LogoutConfirmModal({
  isOpen,
  userName,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="logout-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="logout-modal">
        <div className="logout-modal__icon" aria-hidden="true">
          <LogoutDialogIcon />
        </div>

        <h2 id="logout-confirm-title" className="logout-modal__title">
          ยืนยันการออกจากระบบ
        </h2>
        <p className="logout-modal__desc">
          {userName
            ? `คุณต้องการออกจากระบบบัญชี "${userName}" ใช่หรือไม่?`
            : 'คุณต้องการออกจากระบบใช่หรือไม่?'}
        </p>

        <div className="logout-modal__actions">
          <button
            type="button"
            className="logout-modal__btn logout-modal__btn--cancel"
            onClick={onCancel}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="logout-modal__btn logout-modal__btn--confirm"
            onClick={onConfirm}
            autoFocus
          >
            ออกจากระบบ
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
