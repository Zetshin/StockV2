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
