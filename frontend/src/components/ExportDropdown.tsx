import { useEffect, useRef, useState } from 'react';
import {
  ChevronDownIcon,
  ExportIcon,
  PdfFileIcon,
  TxtFileIcon,
  XlsFileIcon,
} from './admin/ReportIcons';
import './ExportDropdown.css';

interface ExportDropdownProps {
  onExportText: () => void | Promise<void>;
  onExportExcel: () => void;
  onExportPdf: () => void;
  /** Optional value that automatically closes the menu whenever it changes (e.g. active tab/role) */
  closeSignal?: string | number;
  label?: string;
}

export default function ExportDropdown({
  onExportText,
  onExportExcel,
  onExportPdf,
  closeSignal,
  label = 'ส่งออก',
}: ExportDropdownProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [closeSignal]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="reports-export-dropdown" ref={menuRef} data-tour="reports-export">
      <button
        type="button"
        className={`export-trigger-btn ${open ? 'export-trigger-btn--open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <ExportIcon />
        <span>{label}</span>
        <span
          className={`export-trigger-btn__chevron ${
            open ? 'export-trigger-btn__chevron--open' : ''
          }`}
        >
          <ChevronDownIcon />
        </span>
      </button>

      {open && (
        <div
          className="export-dropdown-menu"
          role="menu"
          aria-label="เลือกประเภทไฟล์ส่งออก"
        >
          <div className="export-dropdown-menu__header">ประเภทไฟล์ส่งออก</div>

          <button
            type="button"
            role="menuitem"
            className="export-menu-item export-menu-item--txt"
            onClick={() => {
              setOpen(false);
              void onExportText();
            }}
          >
            <span className="export-menu-item__icon export-menu-item__icon--txt">
              <TxtFileIcon />
            </span>
            <span className="export-menu-item__body">
              <span className="export-menu-item__title-row">
                <strong className="export-menu-item__title">Text</strong>
                <span className="export-menu-item__badge export-menu-item__badge--txt">
                  .TXT
                </span>
              </span>
              <span className="export-menu-item__desc">
                คัดลอกข้อความหรือบันทึกไฟล์ข้อความ
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="export-menu-item export-menu-item--xls"
            onClick={() => {
              setOpen(false);
              onExportExcel();
            }}
          >
            <span className="export-menu-item__icon export-menu-item__icon--xls">
              <XlsFileIcon />
            </span>
            <span className="export-menu-item__body">
              <span className="export-menu-item__title-row">
                <strong className="export-menu-item__title">Excel</strong>
                <span className="export-menu-item__badge export-menu-item__badge--xls">
                  .XLS
                </span>
              </span>
              <span className="export-menu-item__desc">
                ไฟล์ตาราง Microsoft Excel สำหรับสรุปข้อมูล
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="export-menu-item export-menu-item--pdf"
            onClick={() => {
              setOpen(false);
              onExportPdf();
            }}
          >
            <span className="export-menu-item__icon export-menu-item__icon--pdf">
              <PdfFileIcon />
            </span>
            <span className="export-menu-item__body">
              <span className="export-menu-item__title-row">
                <strong className="export-menu-item__title">PDF</strong>
                <span className="export-menu-item__badge export-menu-item__badge--pdf">
                  .PDF
                </span>
              </span>
              <span className="export-menu-item__desc">
                เหมาะสำหรับเอกสารและการพิมพ์
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
