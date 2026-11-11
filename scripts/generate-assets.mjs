// Renders SVG brand sources (assets/brand/*.svg) to PNGs with @resvg/resvg-js.
// Usage: npm run assets:generate
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { crc32, deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const p = (...s) => join(root, ...s);
const fontFiles = [
  p('node_modules/@expo-google-fonts/secular-one/400Regular/SecularOne_400Regular.ttf'),
  p('node_modules/@expo-google-fonts/heebo/700Bold/Heebo_700Bold.ttf'),
];

function render(svgFile, width, background) {
  const resvg = new Resvg(readFileSync(p('assets/brand', svgFile)), {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Heebo' },
    ...(background ? { background } : {}),
  });
  return resvg.render().asPng();
}

/** Encode raw RGBA pixels as an opaque 8-bit RGB PNG (no alpha channel; App Store rejects icons with alpha). */
function encodeRgbPng(rgba, width, height) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const o = y * (width * 3 + 1);
    raw[o] = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      raw.set([rgba[i], rgba[i + 1], rgba[i + 2]], o + 1 + x * 3);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit, truecolor RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(p('store/assets'), { recursive: true });
// App Store icon: opaque (flattened on the noir background), square, no rounded corners.
const iconImg = new Resvg(readFileSync(p('assets/brand/icon.svg')), {
  fitTo: { mode: 'width', value: 1024 },
  background: '#0B0B0D',
}).render();
const icon = encodeRgbPng(iconImg.pixels, iconImg.width, iconImg.height);
writeFileSync(p('assets/icon.png'), icon);
writeFileSync(p('store/assets/app-icon-1024.png'), icon);
// Splash mark: transparent background.
writeFileSync(p('assets/splash-icon.png'), render('splash.svg', 1024));
// In-app logo (stacked), transparent.
writeFileSync(p('assets/brand/logo.png'), render('logo.svg', 1024));
console.log(
  'Generated assets/icon.png, assets/splash-icon.png, assets/brand/logo.png, store/assets/app-icon-1024.png',
);
