/**
 * T13 phase 4 — an 80 mm receipt as a real PDF, with no new dependency.
 *
 * A single page 80 mm wide (226.77 pt) and as tall as its lines, in the built-in Courier font
 * (every PDF reader has it; nothing is embedded). Lines are plain text in a monospaced grid of
 * 32 characters at 9 pt, which is what an 80 mm thermal roll prints. The file is PDF 1.4 with a
 * correct cross-reference table, so any reader (and `pdftotext`) opens it. Characters outside
 * Latin-1 are written as "?" (Courier's standard encoding has no others).
 */
const MM = 72 / 25.4;
export const PAGE_WIDTH_PT = 80 * MM; // 226.77
const FONT_SIZE = 9;
const LEADING = 11;
const MARGIN = 4 * MM;
export const CHARS_PER_LINE = 32;

function escapePdfText(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === '\\' || ch === '(' || ch === ')') out += `\\${ch}`;
    else if (c >= 32 && c <= 126) out += ch;
    else if (c >= 160 && c <= 255) out += `\\${c.toString(8).padStart(3, '0')}`;
    else out += '?';
  }
  return out;
}

/** Bold lines start with "**" (drawn in Courier-Bold). */
export function pdf80mm(lines: string[], title: string): Buffer {
  const height = Math.max(120, MARGIN * 2 + lines.length * LEADING + 8);
  const ops: string[] = [
    'BT',
    `${LEADING} TL`,
    `${MARGIN.toFixed(2)} ${(height - MARGIN - FONT_SIZE).toFixed(2)} Td`,
  ];
  let bold = false;
  for (const raw of lines) {
    const isBold = raw.startsWith('**');
    const text = isBold ? raw.slice(2) : raw;
    if (isBold !== bold || ops.length === 3) {
      ops.push(`/${isBold ? 'F2' : 'F1'} ${FONT_SIZE} Tf`);
      bold = isBold;
    }
    ops.push(`(${escapePdfText(text)}) Tj T*`);
  }
  ops.push('ET');
  const content = ops.join('\n');

  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH_PT.toFixed(2)} ${height.toFixed(2)}] ` +
      '/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
  );
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
  );
  objects.push(
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
  );
  objects.push(`<< /Title (${escapePdfText(title)}) /Producer (Nimbus POS) >>`);

  let body = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(body, 'latin1');
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

/** "Name ......... 18,000" fitted to the 32-character line. */
export function row(left: string, right: string, width = CHARS_PER_LINE): string {
  const r = right.slice(0, width);
  const room = Math.max(1, width - r.length - 1);
  const l = left.length > room ? left.slice(0, room) : left;
  return l + ' '.repeat(width - l.length - r.length) + r;
}

export function centre(text: string, width = CHARS_PER_LINE): string {
  const t = text.slice(0, width);
  const pad = Math.floor((width - t.length) / 2);
  return ' '.repeat(pad) + t;
}
