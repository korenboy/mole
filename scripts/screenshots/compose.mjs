// Composes App Store marketing screenshots from raw simulator captures.
//   node scripts/screenshots/compose.mjs [--lang en|he] [--dummy]
// Input : store/screenshots/raw/<lang>/NN.png   (any iPhone-shaped capture, ideally 1320x2868)
// Output: store/screenshots/final/<lang>/6.9/NN.png (1320x2868) and /6.5/NN.png (1284x2778)
// Captions: scripts/screenshots/captions.json (keyed by shot number, per language).
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const p = (...s) => join(root, ...s);
const captions = JSON.parse(readFileSync(p('scripts/screenshots/captions.json'), 'utf8'));
const fontFiles = [
  p('node_modules/@expo-google-fonts/secular-one/400Regular/SecularOne_400Regular.ttf'),
  p('node_modules/@expo-google-fonts/heebo/700Bold/Heebo_700Bold.ttf'),
];
const SIZES = { 6.9: [1320, 2868], 6.5: [1284, 2778] };
const argLang = process.argv.includes('--lang')
  ? process.argv[process.argv.indexOf('--lang') + 1]
  : null;
const langs = argLang ? [argLang] : ['en', 'he'];

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function composeSvg({ W, H, lang, lines, shotB64 }) {
  const rtl = lang === 'he';
  const fs = Math.round(W * 0.078);
  const lh = Math.round(fs * 1.2);
  const textTop = Math.round(H * 0.045) + fs;
  const phoneW = Math.round(W * 0.8);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(textTop + lh * (lines.length - 1) + H * 0.04);
  const bezel = Math.round(W * 0.016);
  const rOuter = Math.round(phoneW * 0.15);
  const rInner = rOuter - bezel;
  const imgW = phoneW - bezel * 2;
  const imgH = Math.round((imgW * 2868) / 1320);
  const text = lines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${textTop + i * lh}" text-anchor="middle" direction="${rtl ? 'rtl' : 'ltr'}" font-family="Secular One" font-size="${fs}" fill="${i === lines.length - 1 ? '#E0A526' : '#E9E1CF'}">${esc(l)}</text>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="g1" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#23202B"/><stop offset="0.6" stop-color="#101014"/><stop offset="1" stop-color="#0B0B0D"/></radialGradient>
    <radialGradient id="gr" cx="90%" cy="95%" r="60%"><stop offset="0" stop-color="#C8102E" stop-opacity=".35"/><stop offset="1" stop-color="#C8102E" stop-opacity="0"/></radialGradient>
    <radialGradient id="ga" cx="5%" cy="5%" r="55%"><stop offset="0" stop-color="#E0A526" stop-opacity=".18"/><stop offset="1" stop-color="#E0A526" stop-opacity="0"/></radialGradient>
    <clipPath id="clipImg"><rect x="${phoneX + bezel}" y="${phoneY + bezel}" width="${imgW}" height="${imgH}" rx="${rInner}"/></clipPath>
    <filter id="shadow" x="-20%" y="-10%" width="140%" height="130%"><feGaussianBlur stdDeviation="${Math.round(W * 0.02)}"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#0B0B0D"/>
  <rect width="${W}" height="${H}" fill="url(#g1)"/>
  <rect width="${W}" height="${H}" fill="url(#gr)"/>
  <rect width="${W}" height="${H}" fill="url(#ga)"/>
  ${text}
  <rect x="${phoneX}" y="${phoneY + 30}" width="${phoneW}" height="${imgH + bezel * 2}" rx="${rOuter}" fill="#000" fill-opacity=".6" filter="url(#shadow)"/>
  <rect x="${phoneX}" y="${phoneY}" width="${phoneW}" height="${imgH + bezel * 2}" rx="${rOuter}" fill="#1A1A1F" stroke="#3A3A44" stroke-width="4"/>
  <image x="${phoneX + bezel}" y="${phoneY + bezel}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMin slice" clip-path="url(#clipImg)" xlink:href="data:image/png;base64,${shotB64}"/>
</svg>`;
}

let count = 0;
for (const lang of langs) {
  const dir = p('store/screenshots/raw', lang);
  if (!existsSync(dir)) continue;
  const files = readdirSync(dir)
    .filter((f) => /^\d\d\.png$/.test(f))
    .sort();
  for (const f of files) {
    const n = f.slice(0, 2);
    const lines = captions[n]?.[lang];
    if (!lines) {
      console.warn(`No caption for shot ${n} (${lang}); skipping`);
      continue;
    }
    const shotB64 = readFileSync(join(dir, f)).toString('base64');
    for (const [label, [W, H]] of Object.entries(SIZES)) {
      const svg = composeSvg({ W, H, lang, lines, shotB64 });
      const png = new Resvg(svg, {
        fitTo: { mode: 'original' },
        font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Heebo' },
      })
        .render()
        .asPng();
      const out = p('store/screenshots/final', lang, label);
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, f), png);
      count++;
    }
  }
}
console.log(`Composed ${count} image(s) into store/screenshots/final/`);
