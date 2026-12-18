import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fs from 'node:fs';
async function make(name, n, label) {
  const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) { const p = d.addPage([595, 842]); p.drawText(`${label} page ${i} of ${n}`, { x: 60, y: 760, size: 24, font: f, color: rgb(0.1, 0.2, 0.3) }); p.drawText('The quick brown fox jumps over the lazy dog.', { x: 60, y: 700, size: 14, font: f }); }
  fs.writeFileSync('test/fixtures/' + name, await d.save());
}
await make('three.pdf', 3, 'Alpha'); await make('two.pdf', 2, 'Beta'); await make('five.pdf', 5, 'Gamma');
