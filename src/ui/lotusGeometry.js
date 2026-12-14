// Single source of truth for the KriyaFlow lotus (viewBox 0 0 100 100).
// Used by src/ui/Lotus.tsx (in-app) and tools/generate-icons.js (icon/splash PNGs).
const BASE = { x: 50, y: 84 };
const PETAL = 'M50 84 C37 68 36 42 50 20 C64 42 63 68 50 84 Z';
// Drawn back to front.
const PETALS = [
  { rot: -60, s: 0.74 },
  { rot: 60, s: 0.74 },
  { rot: -30, s: 0.9 },
  { rot: 30, s: 0.9 },
  { rot: 0, s: 1 },
];
const WATER = 'M24 89 Q50 95 76 89';
const COLORS = { stroke: '#B98A3E', top: '#F6DDA2', bottom: '#D9A94E' };
const transformOf = (p) => `translate(${BASE.x} ${BASE.y}) rotate(${p.rot}) scale(${p.s}) translate(${-BASE.x} ${-BASE.y})`;
module.exports = { BASE, PETAL, PETALS, WATER, COLORS, transformOf };
