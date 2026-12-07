import { useEffect, useState, type FormEvent } from 'react';
import type { ProductRequest } from '../../types/request';
import './AdminReviewModal.css';

interface AdminReviewModalProps {
  mode: 'approve' | 'reject' | null;
  request: ProductRequest | null;
  onClose: () => void;
  onConfirm: (note: string) => void;
}

const REJECT_PRESETS = [
  'ไม่จำเป็น',
  'สินค้าในคลังมีเพียงพอแล้ว',
  'งบประมาณไม่เพียงพอในรอบนี้',
];

export default function AdminReviewModal({
  mode,
  request,
  onClose,
  onConfirm,
}: AdminReviewModalProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode || !request) return;
    setError(null);
    setNote('');
  }, [mode, request]);

  useEffect(() => {
    if (!mode) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mode, onClose]);

  if (!mode || !request) return null;

  const isApprove = mode === 'approve';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isApprove) {
      onConfirm('');
      return;
    }
    if (!note.trim()) {
      setError('กรุณาระบุเหตุผลที่ไม่อนุมัติ');
      return;
    }
    onConfirm(note.trim());
  };

  return (
    <div
      className="review-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="review-modal">
        <div className="review-modal__header">
          <h2 id="review-modal-title">
            {isApprove ? 'ยืนยันการอนุมัติคำขอ' : 'ปฏิเสธคำขอสินค้า'}
          </h2>
          <button
            type="button"
            className="review-modal__close"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <div className="review-modal__summary">
          <strong>{request.productName}</strong> ({request.quantity} {request.unit}) ·
          โดย {request.requesterName}
        </div>

        <form className="review-modal__form" onSubmit={handleSubmit}>
          {isApprove ? (
            <p className="review-modal__confirm-text">
              คุณต้องการอนุมัติคำขอสินค้ารายการนี้ใช่หรือไม่?
            </p>
          ) : (
            <>
              <div className="review-modal__field">
                <label htmlFor="review-note">เหตุผลที่ไม่อนุมัติ *</label>
                <textarea
                  id="review-note"
                  rows={3}
                  placeholder="ระบุเหตุผล เช่น ไม่จำเป็น หรือ สินค้าในคลังไม่เพียงพอ"
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                />
              </div>

              <div className="review-modal__presets">
                {REJECT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="review-modal__preset-chip"
                    onClick={() => {
                      setNote(preset);
                      if (error) setError(null);
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </>
          )}

          {error && (
            <p className="review-modal__error" role="alert">
              {error}
            </p>
          )}

          <div className="review-modal__actions">
            <button
              type="button"
              className="review-modal__btn review-modal__btn--cancel"
              onClick={onClose}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className={`review-modal__btn ${
                isApprove ? 'review-modal__btn--approve' : 'review-modal__btn--reject'
              }`}
              autoFocus={isApprove}
            >
              {isApprove ? '✓ ยืนยัน' : '✕ ยืนยันปฏิเสธ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
