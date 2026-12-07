interface ClearStockLogsModalProps {
  isOpen: boolean;
  startDate: string;
  endDate: string;
  error: string | null;
  isSubmitting: boolean;
  onChangeStartDate: (value: string) => void;
  onChangeEndDate: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ClearStockLogsModal({
  isOpen,
  startDate,
  endDate,
  error,
  isSubmitting,
  onChangeStartDate,
  onChangeEndDate,
  onClose,
  onConfirm,
}: ClearStockLogsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="text-export-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-logs-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="clear-logs-modal">
        <div className="text-export-modal__header">
          <h2 id="clear-logs-title">ล้างประวัติการเปลี่ยนแปลงสต๊อก</h2>
          <button
            type="button"
            className="text-export-modal__close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <p className="clear-logs-modal__desc">
          เลือกช่วงวันที่ที่ต้องการลบประวัติออกจากฐานข้อมูลอย่างถาวร (ไม่สามารถกู้คืนได้)
        </p>

        <div className="clear-logs-modal__dates">
          <label>
            <span>ตั้งแต่วันที่</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => onChangeStartDate(e.target.value)}
              disabled={isSubmitting}
            />
          </label>
          <label>
            <span>ถึงวันที่</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onChangeEndDate(e.target.value)}
              disabled={isSubmitting}
            />
          </label>
        </div>

        {error && (
          <p className="clear-logs-modal__error" role="alert">
            {error}
          </p>
        )}

        <div className="clear-logs-modal__actions">
          <button
            type="button"
            className="clear-logs-btn clear-logs-btn--cancel"
            onClick={onClose}
            disabled={isSubmitting}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="clear-logs-btn clear-logs-btn--danger"
            onClick={onConfirm}
            disabled={isSubmitting || !startDate || !endDate}
          >
            {isSubmitting ? 'กำลังลบ...' : 'ยืนยันล้างประวัติ'}
          </button>
        </div>
      </div>
    </div>
  );
}
