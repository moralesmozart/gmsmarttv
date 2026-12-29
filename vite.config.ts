import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative paths, so the same build works on GitHub Pages, on a hotel's own domain and inside a TV app.
  base: './',
  plugins: [preact()],
  // Hotel TVs keep their browser for years: LG webOS 5 is Chrome 68, Samsung Tizen 5.5 is Chrome 69.
  build: { target: 'chrome68', cssTarget: 'chrome68' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
