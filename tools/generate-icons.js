// Generates the app icon + splash PNGs from the shared lotus geometry (needs rsvg-convert: brew install librsvg).
// Run: node tools/generate-icons.js
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { PETAL, PETALS, WATER, COLORS, transformOf } = require('../src/ui/lotusGeometry');

const out = path.join(__dirname, '..', 'assets');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'icons-'));

/** Lotus markup in 0..100 space. mode: 'gold' (gradient) | 'mono' (solid black silhouette for the themed icon). */
function lotus(mode, halo, id) {
  const fill = mode === 'mono' ? '#000' : `url(#${id})`;
  const stroke = mode === 'mono' ? '#000' : COLORS.stroke;
  const petals = PETALS.map((p) => `<g transform="${transformOf(p)}"><path d="${PETAL}" fill="${fill}" stroke="${mode === 'mono' ? '#000' : COLORS.stroke}" stroke-width="${1.6 / p.s}" stroke-linejoin="round"/></g>`).join('');
  return `
  ${halo ? `<circle cx="50" cy="50" r="47" fill="none" stroke="${stroke}" stroke-width="${mode === 'mono' ? 2.4 : 1.4}"/>` : ''}
  ${petals}
  <path d="${WATER}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`;
}
const defs = (id) => `<defs>
  <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COLORS.top}"/><stop offset="1" stop-color="${COLORS.bottom}" stop-opacity="0.85"/></linearGradient>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5E3F94"/><stop offset="1" stop-color="#2E1B52"/></linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stop-color="#F6DDA2" stop-opacity="0.45"/><stop offset="1" stop-color="#F6DDA2" stop-opacity="0"/></radialGradient>
</defs>`;

/** Place the 100-unit lotus group centred on the 1024 canvas at `scale` (fraction of the canvas). */
const place = (inner, scale) => `<g transform="translate(${512 - 512 * scale} ${512 - 512 * scale}) scale(${(1024 * scale) / 100})">${inner}</g>`;

const files = {
  'icon.png': `<rect width="1024" height="1024" fill="url(#bg)"/><circle cx="512" cy="540" r="400" fill="url(#glow)"/>${place(lotus('gold', true, 'g'), 0.78)}`,
  'android-icon-background.png': `<rect width="1024" height="1024" fill="url(#bg)"/><circle cx="512" cy="540" r="400" fill="url(#glow)"/>`,
  // Adaptive icons are masked to ~66% of the canvas, so keep the artwork inside that.
  'android-icon-foreground.png': place(lotus('gold', true, 'g'), 0.6),
  'android-icon-monochrome.png': place(lotus('mono', true, 'g'), 0.6),
  // Native splash image: transparent, drawn over the ivory splash background.
  'splash-icon.png': place(lotus('gold', true, 'g'), 0.7),
};

for (const [name, body] of Object.entries(files)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${defs('g')}${body}</svg>`;
  const f = path.join(tmp, name.replace('.png', '.svg'));
  fs.writeFileSync(f, svg);
  const px = { 'android-icon-background.png': 256, 'android-icon-foreground.png': 512, 'android-icon-monochrome.png': 512, 'splash-icon.png': 512 }[name] || 1024;
  execFileSync('rsvg-convert', ['-w', String(px), '-h', String(px), '-o', path.join(out, name), f]);
  console.log('wrote', name);
}
