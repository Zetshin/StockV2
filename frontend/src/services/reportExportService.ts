import siamItLogo from '../assets/siamit-logo.png';

export type PdfBadgeTone =
  | 'blue'
  | 'amber'
  | 'green'
  | 'red'
  | 'purple'
  | 'slate';

export interface PdfBadge {
  text: string;
  tone: PdfBadgeTone;
}

export interface PdfSummaryItem {
  label: string;
  value: string;
  tone?: PdfBadgeTone;
}

export interface PdfCellData {
  text: string;
  subText?: string;
  badges?: PdfBadge[];
  align?: 'left' | 'center' | 'right';
  emphasis?: boolean;
  checkbox?: boolean;
  nowrap?: boolean;
}

export interface PdfColumnDef {
  label: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

export interface PdfReportOptions {
  documentTag: string;
  title: string;
  subtitle: string;
  printedBy?: string;
  filterSummary?: string[];
  summaryItems?: PdfSummaryItem[];
  columns: PdfColumnDef[];
  rows: PdfCellData[][];
  emptyMessage?: string;
  footerNote?: string;
  showSignOff?: boolean;
}

export interface PdfManualQuickStartItem {
  number: number;
  title: string;
  description: string;
}

export interface PdfManualSectionItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  steps: { title: string; detail: string }[];
  tips?: string[];
}

export interface PdfManualPermissionRow {
  feature: string;
  user: string;
  staff: string;
  admin: string;
}

export interface PdfManualFaqItem {
  question: string;
  answer: string;
}

export interface PdfManualOptions {
  documentTag: string;
  title: string;
  subtitle: string;
  roleLabel: string;
  printedBy?: string;
  filterSummary?: string[];
  summaryItems?: PdfSummaryItem[];
  summaryTitle?: string;
  summaryPoints?: string[];
  quickStart?: PdfManualQuickStartItem[];
  sections: PdfManualSectionItem[];
  permissionMatrix?: PdfManualPermissionRow[];
  faqs?: PdfManualFaqItem[];
  emptyMessage?: string;
  footerNote?: string;
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatThaiPrintedAt(now: Date = new Date()): {
  dateLabel: string;
  timeLabel: string;
} {
  const day = now.getDate();
  const month = THAI_SHORT_MONTHS[now.getMonth()];
  const yearBE = now.getFullYear() + 543;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    dateLabel: `${day} ${month} ${yearBE}`,
    timeLabel: `${hh}:${mm} น.`,
  };
}

function resolveLogoUrl(): string {
  try {
    return new URL(siamItLogo, window.location.href).href;
  } catch {
    return siamItLogo;
  }
}

function buildExcelTableHtml(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
): string {
  const headerCells = headers
    .map(
      (h) =>
        `<th style="background:#132b5e;color:#ffffff;padding:10px 12px;text-align:left;border:1px solid #cbd5e1;font-weight:700;">${escapeHtml(h)}</th>`,
    )
    .join('');

  const bodyRows =
    rows.length === 0
      ? `<tr><td colspan="${headers.length}" style="padding:16px;text-align:center;color:#64748b;border:1px solid #e2e8f0;">ไม่พบข้อมูล</td></tr>`
      : rows
          .map(
            (row, idx) =>
              `<tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${row
                .map(
                  (cell) =>
                    `<td style="padding:9px 12px;border:1px solid #e2e8f0;color:#0f172a;vertical-align:top;">${escapeHtml(cell)}</td>`,
                )
                .join('')}</tr>`,
          )
          .join('');

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: 'Noto Sans Thai', 'Segoe UI', sans-serif; color: #0f172a; margin: 24px; }
      h1 { margin: 0 0 4px; font-size: 20px; color: #0b224b; }
      p { margin: 0 0 16px; font-size: 13px; color: #64748b; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
    </style>
  </head>
  <body>
    <h1>SiamIT Stock — ${escapeHtml(title)}</h1>
    <p>${escapeHtml(subtitle)}</p>
    <table>
      <thead><tr>${headerCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>
  </body>
</html>`;
}

function renderCellHtml(cell: PdfCellData, defaultAlign?: 'left' | 'center' | 'right'): string {
  const align = cell.align ?? defaultAlign ?? 'left';
  const classes = [
    'doc-td',
    `doc-align-${align}`,
    cell.nowrap ? 'doc-nowrap' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (cell.checkbox) {
    return `<td class="${classes}"><span class="print-check" aria-hidden="true"></span></td>`;
  }

  const parts: string[] = [];

  if (cell.badges && cell.badges.length > 0) {
    const badgesHtml = cell.badges
      .map(
        (badge) =>
          `<span class="doc-badge doc-badge--${badge.tone}">${escapeHtml(badge.text)}</span>`,
      )
      .join('');
    parts.push(`<div class="doc-badge-group">${badgesHtml}</div>`);
  }

  if (cell.text) {
    const textClass = cell.emphasis ? 'doc-cell-main doc-cell-main--emphasis' : 'doc-cell-main';
    parts.push(`<div class="${textClass}">${escapeHtml(cell.text)}</div>`);
  }

  if (cell.subText) {
    parts.push(`<div class="doc-cell-sub">${escapeHtml(cell.subText)}</div>`);
  }

  return `<td class="${classes}">${parts.join('')}</td>`;
}

function buildPdfPrintHtml(options: PdfReportOptions): string {
  const { dateLabel, timeLabel } = formatThaiPrintedAt();
  const logoUrl = resolveLogoUrl();
  const totalRows = options.rows.length;
  const emptyMessage = options.emptyMessage || 'ไม่พบข้อมูลตามเงื่อนไขที่เลือก';

  const colgroupHtml = options.columns
    .map((col) =>
      col.width ? `<col style="width:${escapeHtml(col.width)};" />` : '<col />',
    )
    .join('');

  const headerCellsHtml = options.columns
    .map((col) => {
      const align = col.align ?? 'left';
      return `<th class="doc-th doc-align-${align}">${escapeHtml(col.label)}</th>`;
    })
    .join('');

  const bodyRowsHtml =
    totalRows === 0
      ? `<tr><td colspan="${options.columns.length}" class="doc-empty">${escapeHtml(emptyMessage)}</td></tr>`
      : options.rows
          .map((row) => {
            const cellsHtml = row
              .map((cell, colIdx) => renderCellHtml(cell, options.columns[colIdx]?.align))
              .join('');
            return `<tr>${cellsHtml}</tr>`;
          })
          .join('');

  const summaryHtml =
    options.summaryItems && options.summaryItems.length > 0
      ? `<section class="summary-grid" aria-label="สรุปข้อมูลรายงาน">
          ${options.summaryItems
            .map(
              (item) => `
            <div class="summary-card summary-card--${item.tone ?? 'slate'}">
              <div class="summary-card__label">${escapeHtml(item.label)}</div>
              <div class="summary-card__value">${escapeHtml(item.value)}</div>
            </div>`,
            )
            .join('')}
        </section>`
      : '';

  const filterHtml =
    options.filterSummary && options.filterSummary.length > 0
      ? `<div class="filter-strip">
          <span class="filter-strip__label">เงื่อนไขรายงาน:</span>
          ${options.filterSummary
            .map((chip) => `<span class="filter-chip">${escapeHtml(chip)}</span>`)
            .join('')}
        </div>`
      : '';

  const signOffHtml = options.showSignOff
    ? `<div class="signoff-grid">
        <div class="signoff-item">
          <span class="signoff-item__label">ผู้จัดทำรายงาน</span>
          <span class="signoff-item__line"></span>
        </div>
        <div class="signoff-item">
          <span class="signoff-item__label">ผู้จัดซื้อ / ตรวจสอบ</span>
          <span class="signoff-item__line"></span>
        </div>
        <div class="signoff-item">
          <span class="signoff-item__label">วันที่จัดซื้อ / รับเข้าคลัง</span>
          <span class="signoff-item__line"></span>
        </div>
      </div>`
    : '';

  const footerNote = options.footerNote || 'เอกสารสร้างจากระบบ SiamIT Stock';

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <title>SiamIT Stock — ${escapeHtml(options.title)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
    <style>
      @page {
        size: A4 portrait;
        margin: 12mm 13mm 14mm 13mm;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        background: #eef2f7;
        color: #0f172a;
        font-family: 'Noto Sans Thai', 'Plus Jakarta Sans', 'Sarabun', 'Leelawadee UI', 'Segoe UI', Tahoma, sans-serif;
        font-size: 13px;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
        text-rendering: optimizeLegibility;
      }

      /* Screen-only toolbar */
      .print-toolbar {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: #0f172a;
        color: #ffffff;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
      }

      .print-toolbar__info {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .print-toolbar__title {
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }

      .print-toolbar__hint {
        font-size: 12px;
        color: #cbd5e1;
      }

      .print-toolbar__actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .toolbar-btn {
        border: 1px solid transparent;
        border-radius: 8px;
        padding: 8px 16px;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .toolbar-btn--primary {
        background: #2563eb;
        color: #ffffff;
      }

      .toolbar-btn--primary:hover {
        background: #1d4ed8;
      }

      .toolbar-btn--secondary {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.22);
        color: #ffffff;
      }

      .toolbar-btn--secondary:hover {
        background: rgba(255, 255, 255, 0.2);
      }

      /* A4 document sheet */
      .doc-sheet {
        width: 100%;
        max-width: 210mm;
        margin: 22px auto 34px;
        padding: 14mm 15mm;
        background: #ffffff;
        border-radius: 10px;
        box-shadow: 0 12px 36px rgba(15, 23, 42, 0.12);
      }

      /* Header */
      .doc-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 18px;
        padding: 14px 0 16px;
        border-top: 4px solid #132b5e;
        border-bottom: 1.5px solid #cbd5e1;
      }

      .doc-header__left {
        flex: 1;
        min-width: 0;
      }

      .doc-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
      }

      .doc-logo {
        height: 30px;
        width: auto;
        display: block;
        object-fit: contain;
      }

      .doc-brand-sep {
        width: 1px;
        height: 24px;
        background: #cbd5e1;
      }

      .doc-brand-name {
        font-family: 'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif;
        font-size: 14px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.2;
      }

      .doc-brand-sub {
        font-size: 11px;
        font-weight: 500;
        color: #475569;
        line-height: 1.3;
      }

      .doc-title {
        margin: 0 0 4px;
        font-size: 21px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.28;
        letter-spacing: -0.01em;
      }

      .doc-subtitle {
        margin: 0;
        font-size: 13px;
        font-weight: 500;
        color: #334155;
        line-height: 1.45;
      }

      .doc-meta-box {
        flex-shrink: 0;
        min-width: 196px;
        padding: 10px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
      }

      .doc-tag {
        display: inline-block;
        margin-bottom: 7px;
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid #93c5fd;
        background: #eff6ff;
        color: #132b5e;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }

      .doc-meta-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11.5px;
      }

      .doc-meta-table td {
        padding: 1.5px 0;
        vertical-align: top;
      }

      .doc-meta-table td:first-child {
        color: #475569;
        padding-right: 10px;
        white-space: nowrap;
      }

      .doc-meta-table td:last-child {
        color: #0f172a;
        font-weight: 700;
        text-align: right;
      }

      /* Filter strip */
      .filter-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 12px;
        padding: 8px 11px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        font-size: 12px;
      }

      .filter-strip__label {
        font-weight: 700;
        color: #334155;
      }

      .filter-chip {
        display: inline-block;
        padding: 1px 8px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #0f172a;
        font-weight: 600;
      }

      /* Summary cards */
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin-top: 14px;
      }

      .summary-card {
        padding: 9px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-left-width: 4px;
        border-radius: 7px;
      }

      .summary-card--blue {
        border-left-color: #1d5fe0;
      }

      .summary-card--amber {
        border-left-color: #d97706;
      }

      .summary-card--green {
        border-left-color: #15803d;
      }

      .summary-card--purple {
        border-left-color: #7c3aed;
      }

      .summary-card--red {
        border-left-color: #dc2626;
      }

      .summary-card--slate {
        border-left-color: #132b5e;
      }

      .summary-card__label {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
        line-height: 1.35;
      }

      .summary-card__value {
        margin-top: 2px;
        font-size: 16px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.3;
      }

      /* Report table */
      .doc-table-wrap {
        margin-top: 14px;
      }

      .doc-table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        border: 1px solid #94a3b8;
      }

      .doc-table thead {
        display: table-header-group;
      }

      .doc-table tbody tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .doc-table tbody tr:nth-child(even) td {
        background-color: #f8fafc;
      }

      .doc-th {
        background-color: #eef3fb;
        color: #0b224b;
        font-size: 12.5px;
        font-weight: 800;
        padding: 9px 10px;
        border-top: 1.5px solid #132b5e;
        border-bottom: 2px solid #132b5e;
        border-left: 1px solid #cbd5e1;
        border-right: 1px solid #cbd5e1;
        line-height: 1.35;
        vertical-align: middle;
      }

      .doc-td {
        padding: 9px 10px;
        border: 1px solid #cbd5e1;
        color: #0f172a;
        font-size: 13px;
        line-height: 1.45;
        vertical-align: middle;
        overflow-wrap: anywhere;
        word-break: break-word;
      }

      .doc-align-left {
        text-align: left;
      }

      .doc-align-center {
        text-align: center;
      }

      .doc-align-right {
        text-align: right;
      }

      .doc-nowrap {
        white-space: nowrap;
        overflow-wrap: normal;
        word-break: normal;
      }

      .doc-cell-main {
        font-weight: 600;
        color: #0f172a;
        line-height: 1.45;
      }

      .doc-cell-main--emphasis {
        font-size: 13.5px;
        font-weight: 800;
        color: #0b224b;
      }

      .doc-cell-sub {
        margin-top: 2px;
        font-size: 11.5px;
        font-weight: 500;
        color: #475569;
        line-height: 1.4;
      }

      .doc-badge-group {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 4px;
        justify-content: center;
      }

      .doc-align-left .doc-badge-group {
        justify-content: flex-start;
      }

      .doc-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 700;
        line-height: 1.35;
        border: 1px solid #cbd5e1;
        white-space: nowrap;
      }

      .doc-badge--blue {
        background: #eff6ff;
        border-color: #93c5fd;
        color: #1e40af;
      }

      .doc-badge--amber {
        background: #fffbeb;
        border-color: #fcd34d;
        color: #92400e;
      }

      .doc-badge--green {
        background: #f0fdf4;
        border-color: #86efac;
        color: #166534;
      }

      .doc-badge--red {
        background: #fef2f2;
        border-color: #fca5a5;
        color: #991b1b;
      }

      .doc-badge--purple {
        background: #f5f3ff;
        border-color: #c4b5fd;
        color: #5b21b6;
      }

      .doc-badge--slate {
        background: #f1f5f9;
        border-color: #94a3b8;
        color: #1e293b;
      }

      .print-check {
        display: inline-block;
        width: 15px;
        height: 15px;
        border: 1.6px solid #334155;
        border-radius: 3.5px;
        background: #ffffff;
        vertical-align: middle;
      }

      .doc-empty {
        padding: 24px 14px;
        text-align: center;
        color: #475569;
        font-size: 13.5px;
        font-weight: 600;
      }

      /* Footer & Sign-off */
      .doc-footer {
        margin-top: 16px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .doc-total-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        font-size: 12.5px;
      }

      .doc-total-bar strong {
        color: #0b224b;
        font-weight: 800;
      }

      .doc-total-bar__note {
        color: #475569;
        font-size: 11.5px;
      }

      .signoff-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 18px;
        margin-top: 22px;
        padding: 14px 14px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
      }

      .signoff-item {
        display: flex;
        flex-direction: column;
        gap: 24px;
      }

      .signoff-item__label {
        font-size: 11.5px;
        font-weight: 700;
        color: #334155;
      }

      .signoff-item__line {
        display: block;
        border-bottom: 1px dashed #64748b;
        height: 1px;
      }

      @media print {
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        html,
        body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        .no-print {
          display: none !important;
        }

        .doc-sheet {
          max-width: none !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
      }
    </style>
  </head>
  <body>
    <div class="print-toolbar no-print">
      <div class="print-toolbar__info">
        <span class="print-toolbar__title">ตัวอย่างเอกสารพร้อมพิมพ์ — ${escapeHtml(options.title)}</span>
        <span class="print-toolbar__hint">แนะนำ: ตั้งค่าขนาดกระดาษ A4 · แนวตั้ง (Portrait) เพื่อความคมชัดสูงสุด</span>
      </div>
      <div class="print-toolbar__actions">
        <button type="button" class="toolbar-btn toolbar-btn--primary" onclick="window.print()">พิมพ์ / บันทึก PDF</button>
        <button type="button" class="toolbar-btn toolbar-btn--secondary" onclick="window.close()">ปิดหน้าต่าง</button>
      </div>
    </div>

    <main class="doc-sheet">
      <header class="doc-header">
        <div class="doc-header__left">
          <div class="doc-brand">
            <img src="${escapeHtml(logoUrl)}" alt="SiamIT" class="doc-logo" onerror="this.style.display='none'" />
            <span class="doc-brand-sep" aria-hidden="true"></span>
            <div>
              <div class="doc-brand-name">SiamIT Stock</div>
              <div class="doc-brand-sub">ระบบจัดการและตรวจสอบคลังสินค้า</div>
            </div>
          </div>
          <h1 class="doc-title">${escapeHtml(options.title)}</h1>
          <p class="doc-subtitle">${escapeHtml(options.subtitle)}</p>
        </div>

        <aside class="doc-meta-box" aria-label="ข้อมูลเอกสาร">
          <span class="doc-tag">${escapeHtml(options.documentTag)}</span>
          <table class="doc-meta-table">
            <tbody>
              <tr>
                <td>วันที่พิมพ์</td>
                <td>${escapeHtml(dateLabel)}</td>
              </tr>
              <tr>
                <td>เวลา</td>
                <td>${escapeHtml(timeLabel)}</td>
              </tr>
              ${
                options.printedBy
                  ? `<tr>
                <td>ผู้พิมพ์</td>
                <td>${escapeHtml(options.printedBy)}</td>
              </tr>`
                  : ''
              }
              <tr>
                <td>จำนวนรายการ</td>
                <td>${totalRows} รายการ</td>
              </tr>
            </tbody>
          </table>
        </aside>
      </header>

      ${filterHtml}
      ${summaryHtml}

      <section class="doc-table-wrap" aria-label="ตารางข้อมูลรายงาน">
        <table class="doc-table">
          <colgroup>${colgroupHtml}</colgroup>
          <thead>
            <tr>${headerCellsHtml}</tr>
          </thead>
          <tbody>
            ${bodyRowsHtml}
          </tbody>
        </table>
      </section>

      <footer class="doc-footer">
        <div class="doc-total-bar">
          <span>รวมข้อมูลในรายงานทั้งหมด <strong>${totalRows} รายการ</strong></span>
          <span class="doc-total-bar__note">${escapeHtml(footerNote)}</span>
        </div>
        ${signOffHtml}
      </footer>
    </main>
  </body>
</html>`;
}

function waitForPrintAssetsAndPrint(printWindow: Window): void {
  let printed = false;
  const triggerPrint = () => {
    if (printed || printWindow.closed) return;
    printed = true;
    printWindow.focus();
    printWindow.print();
  };

  const doc = printWindow.document;
  const imagePromises = Array.from(doc.images).map(
    (img) =>
      new Promise<void>((resolve) => {
        if (img.complete) {
          resolve();
          return;
        }
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }),
  );

  const fontsReady: Promise<unknown> = doc.fonts?.ready
    ? doc.fonts.ready.catch(() => undefined)
    : Promise.resolve();

  const timeoutPromise = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 900);
  });

  void Promise.race([
    Promise.all([...imagePromises, fontsReady]),
    timeoutPromise,
  ]).then(() => {
    window.setTimeout(triggerPrint, 60);
  });
}

export function exportReportToExcel(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
  filename: string,
): void {
  const html = buildExcelTableHtml(title, subtitle, headers, rows);
  const blob = new Blob(['\ufeff', html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportFormattedReportToPdf(options: PdfReportOptions): boolean {
  const html = buildPdfPrintHtml(options);
  const printWindow = window.open('', '_blank', 'width=980,height=780');
  if (!printWindow) {
    return false;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  waitForPrintAssetsAndPrint(printWindow);
  return true;
}

function buildManualPdfPrintHtml(options: PdfManualOptions): string {
  const { dateLabel, timeLabel } = formatThaiPrintedAt();
  const logoUrl = resolveLogoUrl();
  const emptyMessage = options.emptyMessage || 'ไม่พบหัวข้อคู่มือตามเงื่อนไขที่เลือก';
  const footerNote = options.footerNote || 'เอกสารคู่มือการใช้งานระบบ SiamIT Stock';

  const filterHtml =
    options.filterSummary && options.filterSummary.length > 0
      ? `<div class="filter-strip">
          <span class="filter-strip__label">เงื่อนไขคู่มือ:</span>
          ${options.filterSummary
            .map((chip) => `<span class="filter-chip">${escapeHtml(chip)}</span>`)
            .join('')}
        </div>`
      : '';

  const summaryHtml =
    options.summaryItems && options.summaryItems.length > 0
      ? `<section class="summary-grid" aria-label="สรุปข้อมูลคู่มือ">
          ${options.summaryItems
            .map(
              (item) => `
            <div class="summary-card summary-card--${item.tone ?? 'slate'}">
              <div class="summary-card__label">${escapeHtml(item.label)}</div>
              <div class="summary-card__value">${escapeHtml(item.value)}</div>
            </div>`,
            )
            .join('')}
        </section>`
      : '';

  const summaryPointsHtml =
    options.summaryPoints && options.summaryPoints.length > 0
      ? `<section class="manual-pdf-block">
          <h2 class="manual-pdf-heading">${escapeHtml(
            options.summaryTitle || 'สิ่งที่ทำได้ในสิทธิ์นี้',
          )}</h2>
          <ul class="manual-pdf-checklist">
            ${options.summaryPoints
              .map(
                (point) =>
                  `<li><span class="manual-pdf-check" aria-hidden="true">✓</span><span>${escapeHtml(point)}</span></li>`,
              )
              .join('')}
          </ul>
        </section>`
      : '';

  const quickStartHtml =
    options.quickStart && options.quickStart.length > 0
      ? `<section class="manual-pdf-block">
          <h2 class="manual-pdf-heading">เริ่มต้นใช้งานใน ${options.quickStart.length} ขั้นตอน</h2>
          <div class="manual-pdf-qs-grid">
            ${options.quickStart
              .map(
                (step) => `
              <div class="manual-pdf-qs-card">
                <div class="manual-pdf-qs-card__top">
                  <span class="manual-pdf-qs-num">${step.number}</span>
                  <strong class="manual-pdf-qs-title">${escapeHtml(step.title)}</strong>
                </div>
                <p class="manual-pdf-qs-desc">${escapeHtml(step.description)}</p>
              </div>`,
              )
              .join('')}
          </div>
        </section>`
      : '';

  const sectionsHtml =
    options.sections.length === 0
      ? `<section class="manual-pdf-block"><div class="doc-empty manual-pdf-empty">${escapeHtml(emptyMessage)}</div></section>`
      : `<section class="manual-pdf-block">
          <h2 class="manual-pdf-heading">คู่มือการใช้งานแต่ละเมนู</h2>
          <div class="manual-pdf-sections">
            ${options.sections
              .map((sec) => {
                const statusLegendHtml =
                  sec.id === 'stock-status-guide'
                    ? `<div class="manual-pdf-status-grid">
                        <div class="manual-pdf-status manual-pdf-status--green">
                          <span class="doc-badge doc-badge--green">มีพอ / ปกติ</span>
                          <span>จำนวนคงเหลือมากกว่าขั้นต่ำ พร้อมใช้งาน</span>
                        </div>
                        <div class="manual-pdf-status manual-pdf-status--amber">
                          <span class="doc-badge doc-badge--amber">ใกล้หมด</span>
                          <span>คงเหลือน้อยกว่าหรือเท่ากับขั้นต่ำ ควรเตรียมสั่งซื้อ</span>
                        </div>
                        <div class="manual-pdf-status manual-pdf-status--red">
                          <span class="doc-badge doc-badge--red">หมด</span>
                          <span>คงเหลือ 0 ต้องเติมสินค้าโดยด่วน</span>
                        </div>
                      </div>`
                    : '';

                const stepsHtml = sec.steps
                  .map(
                    (step, idx) => `
                  <li class="manual-pdf-step">
                    <span class="manual-pdf-step__num">${idx + 1}</span>
                    <div class="manual-pdf-step__body">
                      <div class="manual-pdf-step__title">${escapeHtml(step.title)}</div>
                      <div class="manual-pdf-step__detail">${escapeHtml(step.detail)}</div>
                    </div>
                  </li>`,
                  )
                  .join('');

                const tipsHtml =
                  sec.tips && sec.tips.length > 0
                    ? `<div class="manual-pdf-tips">
                        <div class="manual-pdf-tips__title">เคล็ดลับการใช้งาน</div>
                        <ul>
                          ${sec.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
                        </ul>
                      </div>`
                    : '';

                return `
                <article class="manual-pdf-sec">
                  <div class="manual-pdf-sec__head">
                    <div class="manual-pdf-sec__title-row">
                      <h3 class="manual-pdf-sec__title">${escapeHtml(sec.title)}</h3>
                      ${
                        sec.badge
                          ? `<span class="doc-badge doc-badge--blue">${escapeHtml(sec.badge)}</span>`
                          : ''
                      }
                    </div>
                    <p class="manual-pdf-sec__sub">${escapeHtml(sec.subtitle)}</p>
                  </div>
                  ${statusLegendHtml}
                  <ol class="manual-pdf-steps">${stepsHtml}</ol>
                  ${tipsHtml}
                </article>`;
              })
              .join('')}
          </div>
        </section>`;

  const permissionMatrixHtml =
    options.permissionMatrix && options.permissionMatrix.length > 0
      ? `<section class="manual-pdf-block">
          <h2 class="manual-pdf-heading">ตารางเปรียบเทียบสิทธิ์การใช้งานทั้ง 3 ระดับ</h2>
          <table class="doc-table">
            <colgroup>
              <col />
              <col style="width:105px;" />
              <col style="width:128px;" />
              <col style="width:105px;" />
            </colgroup>
            <thead>
              <tr>
                <th class="doc-th doc-align-left">ความสามารถในระบบ</th>
                <th class="doc-th doc-align-center">พนักงานทั่วไป</th>
                <th class="doc-th doc-align-center">พนักงานรับมอบหมาย</th>
                <th class="doc-th doc-align-center">ผู้ดูแลระบบ</th>
              </tr>
            </thead>
            <tbody>
              ${options.permissionMatrix
                .map(
                  (row) => `
                <tr>
                  <td class="doc-td doc-align-left"><div class="doc-cell-main">${escapeHtml(row.feature)}</div></td>
                  <td class="doc-td doc-align-center doc-nowrap"><span class="${
                    row.user === '—' ? 'manual-pdf-no' : 'manual-pdf-yes'
                  }">${escapeHtml(row.user)}</span></td>
                  <td class="doc-td doc-align-center doc-nowrap"><span class="${
                    row.staff === '—' ? 'manual-pdf-no' : 'manual-pdf-yes'
                  }">${escapeHtml(row.staff)}</span></td>
                  <td class="doc-td doc-align-center doc-nowrap"><span class="${
                    row.admin === '—' ? 'manual-pdf-no' : 'manual-pdf-yes'
                  }">${escapeHtml(row.admin)}</span></td>
                </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </section>`
      : '';

  const faqHtml =
    options.faqs && options.faqs.length > 0
      ? `<section class="manual-pdf-block">
          <h2 class="manual-pdf-heading">คำถามที่พบบ่อย (FAQ)</h2>
          <div class="manual-pdf-faqs">
            ${options.faqs
              .map(
                (faq, idx) => `
              <div class="manual-pdf-faq">
                <div class="manual-pdf-faq__q">Q${idx + 1}. ${escapeHtml(faq.question)}</div>
                <div class="manual-pdf-faq__a">${escapeHtml(faq.answer)}</div>
              </div>`,
              )
              .join('')}
          </div>
        </section>`
      : '';

  const totalSummaryText =
    options.faqs && options.faqs.length > 0
      ? `${options.sections.length} หัวข้อ · ${options.faqs.length} คำถามที่พบบ่อย`
      : `${options.sections.length} หัวข้อ`;

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <title>SiamIT Stock — ${escapeHtml(options.title)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
    <style>
      @page {
        size: A4 portrait;
        margin: 12mm 13mm 14mm 13mm;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        background: #eef2f7;
        color: #0f172a;
        font-family: 'Noto Sans Thai', 'Plus Jakarta Sans', 'Sarabun', 'Leelawadee UI', 'Segoe UI', Tahoma, sans-serif;
        font-size: 12.5px;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
        text-rendering: optimizeLegibility;
      }

      .print-toolbar {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: #0f172a;
        color: #ffffff;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
      }

      .print-toolbar__info {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .print-toolbar__title {
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }

      .print-toolbar__hint {
        font-size: 12px;
        color: #cbd5e1;
      }

      .print-toolbar__actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .toolbar-btn {
        border: 1px solid transparent;
        border-radius: 8px;
        padding: 8px 16px;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .toolbar-btn--primary {
        background: #2563eb;
        color: #ffffff;
      }

      .toolbar-btn--primary:hover {
        background: #1d4ed8;
      }

      .toolbar-btn--secondary {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.22);
        color: #ffffff;
      }

      .toolbar-btn--secondary:hover {
        background: rgba(255, 255, 255, 0.2);
      }

      .doc-sheet {
        width: 100%;
        max-width: 210mm;
        margin: 22px auto 34px;
        padding: 14mm 15mm;
        background: #ffffff;
        border-radius: 10px;
        box-shadow: 0 12px 36px rgba(15, 23, 42, 0.12);
      }

      .doc-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 18px;
        padding: 14px 0 16px;
        border-top: 4px solid #132b5e;
        border-bottom: 1.5px solid #cbd5e1;
      }

      .doc-header__left {
        flex: 1;
        min-width: 0;
      }

      .doc-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
      }

      .doc-logo {
        height: 30px;
        width: auto;
        display: block;
        object-fit: contain;
      }

      .doc-brand-sep {
        width: 1px;
        height: 24px;
        background: #cbd5e1;
      }

      .doc-brand-name {
        font-family: 'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif;
        font-size: 14px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.2;
      }

      .doc-brand-sub {
        font-size: 11px;
        font-weight: 500;
        color: #475569;
        line-height: 1.3;
      }

      .doc-title {
        margin: 0 0 4px;
        font-size: 20px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.28;
        letter-spacing: -0.01em;
      }

      .doc-subtitle {
        margin: 0;
        font-size: 12.5px;
        font-weight: 500;
        color: #334155;
        line-height: 1.45;
      }

      .doc-meta-box {
        flex-shrink: 0;
        min-width: 196px;
        padding: 10px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
      }

      .doc-tag {
        display: inline-block;
        margin-bottom: 7px;
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid #93c5fd;
        background: #eff6ff;
        color: #132b5e;
        font-size: 11px;
        font-weight: 700;
      }

      .doc-meta-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11.5px;
      }

      .doc-meta-table td {
        padding: 1.5px 0;
        vertical-align: top;
      }

      .doc-meta-table td:first-child {
        color: #475569;
        padding-right: 10px;
        white-space: nowrap;
      }

      .doc-meta-table td:last-child {
        color: #0f172a;
        font-weight: 700;
        text-align: right;
      }

      .filter-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 12px;
        padding: 8px 11px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        font-size: 12px;
      }

      .filter-strip__label {
        font-weight: 700;
        color: #334155;
      }

      .filter-chip {
        display: inline-block;
        padding: 1px 8px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #0f172a;
        font-weight: 600;
      }

      .summary-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin-top: 14px;
      }

      .summary-card {
        padding: 9px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-left-width: 4px;
        border-radius: 7px;
      }

      .summary-card--blue { border-left-color: #1d5fe0; }
      .summary-card--amber { border-left-color: #d97706; }
      .summary-card--green { border-left-color: #15803d; }
      .summary-card--purple { border-left-color: #7c3aed; }
      .summary-card--red { border-left-color: #dc2626; }
      .summary-card--slate { border-left-color: #132b5e; }

      .summary-card__label {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
        line-height: 1.35;
      }

      .summary-card__value {
        margin-top: 2px;
        font-size: 16px;
        font-weight: 800;
        color: #0b224b;
        line-height: 1.3;
      }

      .doc-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1.35;
        border: 1px solid #cbd5e1;
        white-space: nowrap;
      }

      .doc-badge--blue { background: #eff6ff; border-color: #93c5fd; color: #1e40af; }
      .doc-badge--amber { background: #fffbeb; border-color: #fcd34d; color: #92400e; }
      .doc-badge--green { background: #f0fdf4; border-color: #86efac; color: #166534; }
      .doc-badge--red { background: #fef2f2; border-color: #fca5a5; color: #991b1b; }

      /* Manual-specific print layout */
      .manual-pdf-block {
        margin-top: 16px;
      }

      .manual-pdf-heading {
        margin: 0 0 9px;
        padding-bottom: 5px;
        border-bottom: 1.5px solid #dbe6f6;
        font-size: 14.5px;
        font-weight: 800;
        color: #0b224b;
        break-after: avoid;
        page-break-after: avoid;
      }

      .manual-pdf-checklist {
        list-style: none;
        margin: 0;
        padding: 10px 12px;
        background: #f8fafd;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-checklist li {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 12px;
        color: #1e293b;
      }

      .manual-pdf-check {
        width: 17px;
        height: 17px;
        border-radius: 999px;
        background: #dbeafe;
        color: #1d4ed8;
        font-size: 10px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-top: 1px;
      }

      .manual-pdf-qs-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-qs-card {
        padding: 9px 11px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
      }

      .manual-pdf-qs-card__top {
        display: flex;
        align-items: center;
        gap: 7px;
        margin-bottom: 4px;
      }

      .manual-pdf-qs-num {
        width: 21px;
        height: 21px;
        border-radius: 6px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .manual-pdf-qs-title {
        font-size: 12.5px;
        font-weight: 700;
        color: #0b224b;
      }

      .manual-pdf-qs-desc {
        margin: 0;
        font-size: 11.5px;
        color: #475569;
        line-height: 1.45;
      }

      .manual-pdf-sections {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .manual-pdf-sec {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 11px 13px;
        background: #ffffff;
      }

      .manual-pdf-sec__head {
        padding-bottom: 7px;
        margin-bottom: 9px;
        border-bottom: 1px solid #e2e8f0;
        break-after: avoid;
        page-break-after: avoid;
      }

      .manual-pdf-sec__title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
      }

      .manual-pdf-sec__title {
        margin: 0;
        font-size: 13.5px;
        font-weight: 800;
        color: #0b224b;
      }

      .manual-pdf-sec__sub {
        margin: 2px 0 0;
        font-size: 11.5px;
        color: #475569;
      }

      .manual-pdf-status-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 7px;
        margin-bottom: 9px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-status {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        padding: 7px 9px;
        border-radius: 7px;
        font-size: 11px;
        color: #334155;
      }

      .manual-pdf-status--green { background: #f0fdf4; border: 1px solid #bbf7d0; }
      .manual-pdf-status--amber { background: #fffbeb; border: 1px solid #fde68a; }
      .manual-pdf-status--red { background: #fef2f2; border: 1px solid #fecaca; }

      .manual-pdf-steps {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .manual-pdf-step {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-step__num {
        width: 20px;
        height: 20px;
        border-radius: 999px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        font-size: 11px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-top: 1px;
      }

      .manual-pdf-step__body {
        flex: 1;
        min-width: 0;
      }

      .manual-pdf-step__title {
        font-size: 12.2px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 1px;
      }

      .manual-pdf-step__detail {
        font-size: 11.8px;
        color: #334155;
        line-height: 1.5;
      }

      .manual-pdf-tips {
        margin-top: 9px;
        padding: 8px 11px;
        background: #f8fafd;
        border: 1px solid #dbe6f6;
        border-left: 3.5px solid #2563eb;
        border-radius: 7px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-tips__title {
        font-size: 11.5px;
        font-weight: 800;
        color: #1d4ed8;
        margin-bottom: 4px;
      }

      .manual-pdf-tips ul {
        margin: 0;
        padding-left: 16px;
        font-size: 11.5px;
        color: #334155;
        line-height: 1.48;
      }

      .manual-pdf-tips li + li {
        margin-top: 2px;
      }

      /* Permission Matrix Table */
      .doc-table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        border: 1px solid #94a3b8;
      }

      .doc-table thead {
        display: table-header-group;
      }

      .doc-table tbody tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .doc-table tbody tr:nth-child(even) td {
        background-color: #f8fafc;
      }

      .doc-th {
        background-color: #eef3fb;
        color: #0b224b;
        font-size: 12px;
        font-weight: 800;
        padding: 8px 9px;
        border-top: 1.5px solid #132b5e;
        border-bottom: 2px solid #132b5e;
        border-left: 1px solid #cbd5e1;
        border-right: 1px solid #cbd5e1;
        vertical-align: middle;
      }

      .doc-td {
        padding: 7px 9px;
        border: 1px solid #cbd5e1;
        color: #0f172a;
        font-size: 12px;
        line-height: 1.4;
        vertical-align: middle;
      }

      .doc-align-left { text-align: left; }
      .doc-align-center { text-align: center; }
      .doc-nowrap { white-space: nowrap; }

      .doc-cell-main {
        font-weight: 600;
        color: #0f172a;
      }

      .manual-pdf-yes {
        color: #15803d;
        font-weight: 700;
      }

      .manual-pdf-no {
        color: #94a3b8;
        font-weight: 600;
      }

      /* FAQ */
      .manual-pdf-faqs {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .manual-pdf-faq {
        padding: 9px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #ffffff;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .manual-pdf-faq__q {
        font-size: 12.2px;
        font-weight: 700;
        color: #0b224b;
        margin-bottom: 3px;
      }

      .manual-pdf-faq__a {
        font-size: 11.8px;
        color: #334155;
        line-height: 1.5;
      }

      .doc-empty {
        padding: 24px 14px;
        text-align: center;
        color: #475569;
        font-size: 13px;
        font-weight: 600;
      }

      .manual-pdf-empty {
        border: 1px dashed #cbd5e1;
        border-radius: 8px;
      }

      /* Footer */
      .doc-footer {
        margin-top: 16px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .doc-total-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 12px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 7px;
        font-size: 12px;
      }

      .doc-total-bar strong {
        color: #0b224b;
        font-weight: 800;
      }

      .doc-total-bar__note {
        color: #475569;
        font-size: 11.5px;
      }

      @media print {
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        html,
        body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        .no-print {
          display: none !important;
        }

        .doc-sheet {
          max-width: none !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
      }
    </style>
  </head>
  <body>
    <div class="print-toolbar no-print">
      <div class="print-toolbar__info">
        <span class="print-toolbar__title">ตัวอย่างเอกสารพร้อมพิมพ์ — ${escapeHtml(options.title)}</span>
        <span class="print-toolbar__hint">แนะนำ: ตั้งค่าขนาดกระดาษ A4 · แนวตั้ง (Portrait) เพื่อความคมชัดสูงสุด</span>
      </div>
      <div class="print-toolbar__actions">
        <button type="button" class="toolbar-btn toolbar-btn--primary" onclick="window.print()">พิมพ์ / บันทึก PDF</button>
        <button type="button" class="toolbar-btn toolbar-btn--secondary" onclick="window.close()">ปิดหน้าต่าง</button>
      </div>
    </div>

    <main class="doc-sheet">
      <header class="doc-header">
        <div class="doc-header__left">
          <div class="doc-brand">
            <img src="${escapeHtml(logoUrl)}" alt="SiamIT" class="doc-logo" onerror="this.style.display='none'" />
            <span class="doc-brand-sep" aria-hidden="true"></span>
            <div>
              <div class="doc-brand-name">SiamIT Stock</div>
              <div class="doc-brand-sub">ระบบจัดการและตรวจสอบคลังสินค้า</div>
            </div>
          </div>
          <h1 class="doc-title">${escapeHtml(options.title)}</h1>
          <p class="doc-subtitle">${escapeHtml(options.subtitle)}</p>
        </div>

        <aside class="doc-meta-box" aria-label="ข้อมูลเอกสาร">
          <span class="doc-tag">${escapeHtml(options.documentTag)}</span>
          <table class="doc-meta-table">
            <tbody>
              <tr>
                <td>วันที่พิมพ์</td>
                <td>${escapeHtml(dateLabel)}</td>
              </tr>
              <tr>
                <td>เวลา</td>
                <td>${escapeHtml(timeLabel)}</td>
              </tr>
              ${
                options.printedBy
                  ? `<tr>
                <td>ผู้พิมพ์</td>
                <td>${escapeHtml(options.printedBy)}</td>
              </tr>`
                  : ''
              }
              <tr>
                <td>สิทธิ์คู่มือ</td>
                <td>${escapeHtml(options.roleLabel)}</td>
              </tr>
              <tr>
                <td>จำนวนหัวข้อ</td>
                <td>${options.sections.length} หัวข้อ</td>
              </tr>
            </tbody>
          </table>
        </aside>
      </header>

      ${filterHtml}
      ${summaryHtml}
      ${summaryPointsHtml}
      ${quickStartHtml}
      ${sectionsHtml}
      ${permissionMatrixHtml}
      ${faqHtml}

      <footer class="doc-footer">
        <div class="doc-total-bar">
          <span>สรุปเนื้อหาในคู่มือ <strong>${escapeHtml(totalSummaryText)}</strong></span>
          <span class="doc-total-bar__note">${escapeHtml(footerNote)}</span>
        </div>
      </footer>
    </main>
  </body>
</html>`;
}

export function exportManualToPdf(options: PdfManualOptions): boolean {
  const html = buildManualPdfPrintHtml(options);
  const printWindow = window.open('', '_blank', 'width=980,height=780');
  if (!printWindow) {
    return false;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  waitForPrintAssetsAndPrint(printWindow);
  return true;
}

export function exportReportToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
): boolean {
  return exportFormattedReportToPdf({
    documentTag: 'รายงานระบบคลัง',
    title,
    subtitle,
    columns: [
      { label: 'ลำดับ', width: '52px', align: 'center' },
      ...headers.map((label) => ({ label, align: 'left' as const })),
    ],
    rows: rows.map((row, idx) => [
      { text: String(idx + 1), align: 'center', nowrap: true },
      ...row.map((cell, cellIdx) => ({
        text: cell,
        emphasis: cellIdx === 0,
      })),
    ]),
  });
}

export function exportReportToTxt(content: string, filename: string): void {
  const blob = new Blob(['\ufeff', content], {
    type: 'text/plain;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
