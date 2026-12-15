import '../ExportDropdown.css';

export interface TextReportPayload {
  title: string;
  content: string;
  filename: string;
}

interface TextReportModalProps {
  report: TextReportPayload | null;
  copied: boolean;
  onClose: () => void;
  onDownload: () => void;
  onCopy: () => void;
}

export default function TextReportModal({
  report,
  copied,
  onClose,
  onDownload,
  onCopy,
}: TextReportModalProps) {
  if (!report) return null;

  return (
    <div
      className="text-export-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="text-export-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="text-export-modal">
        <div className="text-export-modal__header">
          <h2 id="text-export-title">{report.title}</h2>
          <button
            type="button"
            className="text-export-modal__close"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <textarea
          className="text-export-modal__textarea"
          value={report.content}
          readOnly
          rows={11}
          aria-label="ข้อความรายงานที่จัดเรียงแล้ว"
          onFocus={(e) => e.currentTarget.select()}
        />

        <div className="text-export-modal__actions">
          <button
            type="button"
            className="text-export-btn text-export-btn--download"
            onClick={onDownload}
          >
            ดาวน์โหลด .txt
          </button>
          <button
            type="button"
            className="text-export-btn text-export-btn--copy"
            onClick={onCopy}
          >
            {copied ? '✓ คัดลอกข้อความแล้ว' : 'คัดลอกข้อความ'}
          </button>
        </div>
      </div>
    </div>
  );
}
