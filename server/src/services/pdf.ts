import PDFDocument from 'pdfkit';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Writable } from 'node:stream';

// DejaVu covers ₹ and other characters the built-in PDF fonts cannot draw.
const require = createRequire(import.meta.url);
const fonts = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf');

export interface ReportSection { title: string; status?: string; lines: string[] }
export function writePdf(out: Writable, title: string, subtitle: string, sections: ReportSection[]) {
  const doc = new PDFDocument({ size: 'A4', margin: 56, bufferPages: true });
  doc.registerFont('body', path.join(fonts, 'DejaVuSans.ttf'));
  doc.registerFont('bold', path.join(fonts, 'DejaVuSans-Bold.ttf'));
  doc.pipe(out);
  doc.font('bold').fontSize(9).fillColor('#4f6bff').text('BRIEFREADY  ·  PROJECT BRIEF');
  doc.moveDown(0.5).fontSize(22).fillColor('#0f172a').text(title);
  doc.font('body').fontSize(10).fillColor('#64748b').text(subtitle).moveDown();
  for (const s of sections) {
    if (doc.y > 700) doc.addPage();
    doc.moveDown(0.8).font('bold').fontSize(13).fillColor('#1e293b').text(s.title + (s.status && s.status !== 'draft' ? `  [${s.status}]` : ''));
    doc.moveDown(0.3).font('body').fontSize(11).fillColor('#334155');
    for (const line of s.lines.length ? s.lines : ['None']) doc.text(`•  ${line}`, { indent: 0, paragraphGap: 3 });
  }
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    doc.font('body').fontSize(8).fillColor('#94a3b8').text(`Page ${i + 1} of ${range.count}`, 56, doc.page.height - 36, { lineBreak: false });
  }
  doc.end();
}
