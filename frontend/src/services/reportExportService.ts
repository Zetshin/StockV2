function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildReportTableHtml(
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
      @media print {
        body { margin: 12mm; }
      }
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

export function exportReportToExcel(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
  filename: string,
): void {
  const html = buildReportTableHtml(title, subtitle, headers, rows);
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

export function exportReportToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
): boolean {
  const html = buildReportTableHtml(title, subtitle, headers, rows);
  const printWindow = window.open('', '_blank', 'width=920,height=700');
  if (!printWindow) {
    return false;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => {
    printWindow.print();
  }, 250);
  return true;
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
