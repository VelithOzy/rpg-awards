/** Fotografa scripts/arte/og.html em public/og.png. Precisa do `npm run dev` no ar: node scripts/arte/og.mjs [http://localhost:5173] */
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const destino = join(dirname(fileURLToPath(import.meta.url)), '../../public/og.png');
const navegador = await chromium.launch({ channel: 'chrome' });
const p = await navegador.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await p.goto(`${process.argv[2] ?? 'http://localhost:5173'}/scripts/arte/og.html`, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(1500);
const foto = await p.screenshot();
await navegador.close();
// Paleta indexada: o PNG cheio passaria de 1MB, e o WhatsApp descarta imagem acima de 300KB.
let cores = 256, png;
do {
  png = await sharp(foto).resize(1200, 630).png({ palette: true, colours: cores, dither: 0.6, effort: 10, compressionLevel: 9 }).toBuffer();
  cores -= 32;
} while (png.length > 300 * 1024 && cores >= 64);
await writeFile(destino, png);
console.log(`og.png ${(png.length / 1024).toFixed(0)}KB, ${cores + 32} cores`);
